​import json
import secrets
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Tuple, Union

from fastapi import HTTPException, status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, joinedload, object_session

from app.core.websocket import ws_manager
from app.models.booking import Booking
from app.models.booking_rejection import BookingRejection
from app.models.coupon import Coupon
from app.models.family_member import FamilyMember
from app.models.platform_setting import PlatformSetting
from app.models.shared_ride_group import SharedRideGroup
from app.models.user import User, UserRole
from app.models.vehicle import Vehicle
from app.models.vehicle_category import VehicleCategory
from app.modules.booking import shared_service
from app.modules.booking.schema import (
    BatchFareEstimateRequest,
    BookingCreateRequest,
    FareEstimateRequest,
    SharedFarePreviewRequest,
)
from app.services.geo_utils import (
    estimate_road_distance_and_duration,
    haversine_distance_km,
    validate_coordinates,
)
from app.services.notifications import create_notification
from app.services.routing import routing_service

_CATEGORY_SLUG_ALIASES = {
    "cat-moto": "bike",
    "rydrmoto": "bike",
    "moto": "bike",
    "cat-auto": "auto rickshaw",
    "rydrauto": "auto rickshaw",
    "auto": "auto rickshaw",
    "cat-go": "hatchback",
    "rydrgo": "hatchback",
    "go": "hatchback",
    "cat-ev": "scooter",
    "rydrev": "scooter",
    "ev": "scooter",
    "cat-prime": "sedan",
    "rydrprime": "sedan",
    "prime": "sedan",
    "cat-xl": "suv",
    "rydrxl": "suv",
    "xl": "suv",
    "cat-premier": "sedan",
    "rydrpremier": "sedan",
    "premier": "sedan",
}

ALLOWED_BOOKING_TRANSITIONS = {
    "pending": {"searching", "accepted", "driver_assigned", "cancelled"},
    "searching": {"accepted", "driver_assigned", "cancelled"},
    "accepted": {"driver_assigned", "arrived", "in_progress", "cancelled"},
    "driver_assigned": {"accepted", "arrived", "in_progress", "cancelled"},
    "arrived": {"in_progress", "cancelled"},
    "in_progress": {"completed"},
    "completed": set(),
    "cancelled": set(),
}

# While a ride is active, the assigned driver may see the passenger's contact details
# (so the driver can call the passenger). Hidden again once the ride ends.
CONTACT_VISIBLE_STATUSES = {"accepted", "driver_assigned", "arrived", "in_progress"}


def _generate_ride_otp() -> str:
    return f"{secrets.randbelow(9000) + 1000}"


def serialize_booking(booking: Booking, viewer: Optional[User] = None) -> Dict[str, Any]:
    """Serialize a Booking ORM object, hiding OTP from unauthorized/driver viewers."""
    can_view_otp = False
    if viewer is not None:
        if int(viewer.role) == int(UserRole.ADMIN) or booking.customer_id == viewer.id:
            can_view_otp = True

    # Passenger contact details: ONLY for the driver assigned to this booking, and only
    # while the ride is active. Keys are omitted (not set to None) for every other viewer,
    # so public WebSocket payloads never carry them and never overwrite a client's copy.
    contact_fields: Dict[str, Any] = {}
    if (
        viewer is not None
        and int(viewer.role) == int(UserRole.RIDER)
        and booking.driver_id is not None
        and booking.driver_id == viewer.id
        and booking.status in CONTACT_VISIBLE_STATUSES
    ):
        customer = booking.customer
        customer_full_name = None
        if customer is not None:
            customer_full_name = (
                customer.full_name or f"{customer.first_name} {customer.last_name}".strip()
            )
        contact_fields = {
            "customer_name": getattr(booking, "passenger_name", None) or customer_full_name,
            "customer_phone": getattr(booking, "passenger_phone", None)
            or (customer.phone if customer is not None else None),
        }

    cat_name = booking.vehicle_category.category_name if booking.vehicle_category else None
    is_shared = bool(getattr(booking, "is_shared", False))
    shared_group_id = getattr(booking, "shared_group_id", None)
    shared_group_data = None
    if is_shared and shared_group_id:
        db_sess = object_session(booking)
        if db_sess is not None:
            shared_group_data = shared_service.serialize_shared_group(db_sess, shared_group_id)

    result = {
        "id": booking.id,
        "customer_id": booking.customer_id,
        "driver_id": booking.driver_id,
        "vehicle_category_id": booking.vehicle_category_id,
        "vehicle_category_name": cat_name,
        "assigned_vehicle_id": booking.assigned_vehicle_id,
        "pickup_address": booking.pickup_address,
        "pickup_latitude": booking.pickup_latitude,
        "pickup_longitude": booking.pickup_longitude,
        "dropoff_address": booking.dropoff_address,
        "dropoff_latitude": booking.dropoff_latitude,
        "dropoff_longitude": booking.dropoff_longitude,
        "distance_km": booking.distance_km,
        "duration_minutes": booking.duration_minutes,
        "base_fare": booking.base_fare,
        "additional_charges": booking.additional_charges,
        "discount": booking.discount,
        "final_fare": booking.final_fare,
        "estimated_fare": booking.final_fare,
        "coupon_code": booking.coupon_code,
        "status": booking.status,
        "otp": booking.otp if can_view_otp else None,
        "payment_status": booking.payment_status,
        "preferred_payment_method": getattr(booking, "preferred_payment_method", "cash"),
        "is_scheduled": getattr(booking, "is_scheduled", False),
        "scheduled_at": getattr(booking, "scheduled_at", None),
        "cancellation_fee": getattr(booking, "cancellation_fee", 0.0),
        "cancellation_reason": booking.cancellation_reason,
        "is_shared": is_shared,
        "shared_group_id": shared_group_id,
        "fare_split_mode": getattr(booking, "fare_split_mode", "equal"),
        "seats_booked": getattr(booking, "seats_booked", 1),
        "original_solo_fare": float(getattr(booking, "original_solo_fare", 0.0) or booking.final_fare or 0.0),
        "shared_group": shared_group_data,
        "family_member_id": getattr(booking, "family_member_id", None),
        "passenger_name": getattr(booking, "passenger_name", None),
        "passenger_phone": getattr(booking, "passenger_phone", None),
        "women_driver_preferred": bool(getattr(booking, "women_driver_preferred", False)),
        "senior_assistance_needed": bool(getattr(booking, "senior_assistance_needed", False)),
        "guardian_notes": getattr(booking, "guardian_notes", None),
        "share_token": getattr(booking, "share_token", None),
        "created_at": booking.created_at,
        "updated_at": booking.updated_at,
    }
    result.update(contact_fields)
    return result


async def preview_shared_fare(
    db: Session, payload: SharedFarePreviewRequest
) -> Dict[str, Any]:
    """Preview solo vs shared fare and check if a matching active pool already exists."""
    validate_coordinates(payload.pickup_latitude, payload.pickup_longitude, "pickup")
    validate_coordinates(payload.dropoff_latitude, payload.dropoff_longitude, "dropoff")

    category = get_vehicle_category(db, payload.vehicle_category_id)
    estimate = await estimate_fare(
        db,
        FareEstimateRequest(
            pickup_latitude=payload.pickup_latitude,
            pickup_longitude=payload.pickup_longitude,
            dropoff_latitude=payload.dropoff_latitude,
            dropoff_longitude=payload.dropoff_longitude,
            vehicle_category_id=category.id,
            coupon_code=payload.coupon_code,
        ),
    )

    db_category_id = category.id if db.get(VehicleCategory, category.id) else None
    matched_group = shared_service.find_matching_shared_group(
        db,
        customer_id=-1,
        vehicle_category_id=db_category_id,
        pickup_lat=payload.pickup_latitude,
        pickup_lng=payload.pickup_longitude,
        dropoff_lat=payload.dropoff_latitude,
        dropoff_lng=payload.dropoff_longitude,
        seats_needed=payload.seats_booked,
    )
    current_riders = 0
    if matched_group:
        current_riders = len([b for b in matched_group.bookings if b.status != "cancelled"])

    assumed = max(2, current_riders + 1) if matched_group else 2
    preview = shared_service.compute_split_preview(
        solo_fare=float(estimate["final_fare"]),
        distance_km=float(estimate["distance_km"]),
        split_mode=matched_group.split_mode if matched_group else payload.split_mode,
        assumed_riders=assumed,
    )
    preview["matching_pool_found"] = matched_group is not None
    preview["matching_group_id"] = matched_group.id if matched_group else None
    preview["current_pool_riders"] = current_riders
    return preview


def get_vehicle_category(db: Session, category_id: Union[int, str]) -> VehicleCategory:
    """Resolve a VehicleCategory by numeric ID, slug, category_name, or Rydr alias."""
    category: Optional[VehicleCategory] = None

    if isinstance(category_id, int) or (isinstance(category_id, str) and category_id.strip().isdigit()):
        cat = db.get(VehicleCategory, int(str(category_id).strip()))
        if cat and cat.is_active:
            category = cat
    elif isinstance(category_id, str) and category_id.strip():
        key = category_id.strip().lower()
        category = db.execute(
            select(VehicleCategory).where(
                VehicleCategory.is_active.is_(True),
                or_(
                    func.lower(VehicleCategory.slug) == key,
                    func.lower(VehicleCategory.category_name) == key,
                ),
            )
        ).scalar_one_or_none()

        if not category and key in _CATEGORY_SLUG_ALIASES:
            alias_name = _CATEGORY_SLUG_ALIASES[key]
            category = db.execute(
                select(VehicleCategory).where(
                    VehicleCategory.is_active.is_(True),
                    func.lower(VehicleCategory.category_name) == alias_name,
                )
            ).scalar_one_or_none()

    if not category:
        category = db.execute(
            select(VehicleCategory).where(VehicleCategory.is_active.is_(True))
        ).scalars().first()
        if not category:
            category = VehicleCategory(
                id=1,
                vehicle_type=1,
                category_name="Standard",
                base_fare=50.0,
                per_km_rate=12.0,
                per_minute_rate=1.5,
                minimum_fare=80.0,
                seating_capacity=4,
            )
    return category


def _find_valid_coupon(
    db: Session, coupon_code: Optional[str], subtotal: float
) -> Tuple[Optional[Coupon], float, Optional[str]]:
    if not coupon_code or not coupon_code.strip():
        return None, 0.0, None

    code = coupon_code.strip().upper()
    coupon = db.execute(
        select(Coupon).where(Coupon.code == code, Coupon.is_active.is_(True))
    ).scalar_one_or_none()

    if not coupon:
        return None, 0.0, None

    if coupon.expires_at:
        exp = coupon.expires_at
        if exp.tzinfo is None:
            exp = exp.replace(tzinfo=timezone.utc)
        if exp < datetime.now(timezone.utc):
            return None, 0.0, None

    if coupon.usage_limit is not None and coupon.used_count >= coupon.usage_limit:
        return None, 0.0, None

    if subtotal < coupon.min_order_amount:
        return None, 0.0, None

    discount = 0.0
    if coupon.discount_percentage > 0:
        calculated = round(subtotal * (coupon.discount_percentage / 100.0), 2)
        discount = min(calculated, coupon.max_discount if coupon.max_discount > 0 else calculated)
    elif coupon.flat_discount > 0:
        discount = min(coupon.flat_discount, subtotal)

    return coupon, round(discount, 2), code


def apply_coupon_discount(
    db: Session, coupon_code: Optional[str], subtotal: float
) -> Tuple[float, Optional[str]]:
    _, discount, code = _find_valid_coupon(db, coupon_code, subtotal)
    return discount, code


def _get_pricing_settings(db: Session) -> Tuple[float, float]:
    """Return (tax_rate_fraction, surge_multiplier) from PlatformSetting or defaults."""
    setting = db.execute(select(PlatformSetting).limit(1)).scalar_one_or_none()
    if not setting:
        return 0.05, 1.0
    tax_rate = max(0.0, float(setting.tax_percentage or 0.0) / 100.0)
    surge = max(1.0, float(setting.surge_multiplier or 1.0))
    return tax_rate, surge


def _compute_fare_for_category(
    db: Session,
    *,
    category: VehicleCategory,
    route: Dict[str, Any],
    coupon_code: Optional[str],
    tax_rate: float,
    surge: float,
) -> Dict[str, Any]:
    dist_km = route["distance_km"]
    dur_minutes = route["duration_minutes"]

    base_fare = round(category.base_fare * surge, 2)
    dist_fare = round(dist_km * category.per_km_rate * surge, 2)
    time_fare = round(dur_minutes * category.per_minute_rate * surge, 2)

    subtotal = round(base_fare + dist_fare + time_fare, 2)
    additional_charges = round(subtotal * tax_rate, 2)
    gross_fare = max(category.minimum_fare, round(subtotal + additional_charges, 2))

    discount, applied_code = apply_coupon_discount(db, coupon_code, gross_fare)
    final_fare = max(0.0, round(gross_fare - discount, 2))

    return {
        "distance_km": dist_km,
        "duration_minutes": dur_minutes,
        "distance_meters": route["distance_meters"],
        "duration_seconds": route["duration_seconds"],
        "base_fare": base_fare,
        "distance_fare": dist_fare,
        "time_fare": time_fare,
        "additional_charges": additional_charges,
        "discount": discount,
        "final_fare": final_fare,
        "estimated_fare": final_fare,
        "currency": "INR",
        "vehicle_category": {
            "id": category.id,
            "name": category.category_name,
            "capacity": category.seating_capacity,
        },
        "coupon_applied": applied_code,
    }


async def estimate_fare(
    db: Session, payload: FareEstimateRequest
) -> Dict[str, Any]:
    """Calculate journey distance, duration, and full fare breakdown."""
    validate_coordinates(payload.pickup_latitude, payload.pickup_longitude, "pickup")
    validate_coordinates(payload.dropoff_latitude, payload.dropoff_longitude, "dropoff")

    route = await routing_service.calculate_route(
        payload.pickup_latitude,
        payload.pickup_longitude,
        payload.dropoff_latitude,
        payload.dropoff_longitude,
    )

    category = get_vehicle_category(db, payload.vehicle_category_id)
    tax_rate, surge = _get_pricing_settings(db)
    return _compute_fare_for_category(
        db,
        category=category,
        route=route,
        coupon_code=payload.coupon_code,
        tax_rate=tax_rate,
        surge=surge,
    )


async def estimate_all_fares(
    db: Session, payload: BatchFareEstimateRequest
) -> Dict[str, Any]:
    """Calculate route once and estimate fares for all active vehicle categories."""
    validate_coordinates(payload.pickup_latitude, payload.pickup_longitude, "pickup")
    validate_coordinates(payload.dropoff_latitude, payload.dropoff_longitude, "dropoff")

    route = await routing_service.calculate_route(
        payload.pickup_latitude,
        payload.pickup_longitude,
        payload.dropoff_latitude,
        payload.dropoff_longitude,
    )

    categories = list(
        db.scalars(
            select(VehicleCategory)
            .where(VehicleCategory.is_active.is_(True))
            .order_by(VehicleCategory.id.asc())
        ).all()
    )
    if not categories:
        categories = [get_vehicle_category(db, 1)]

    tax_rate, surge = _get_pricing_settings(db)
    estimates = [
        _compute_fare_for_category(
            db,
            category=cat,
            route=route,
            coupon_code=payload.coupon_code,
            tax_rate=tax_rate,
            surge=surge,
        )
        for cat in categories
    ]
    return {"estimates": estimates}


def find_nearest_available_driver(
    db: Session,
    pickup_lat: float,
    pickup_lon: float,
    max_radius_km: float = 10.0,
    exclude_driver_ids: Optional[set[int]] = None,
    category_id: Optional[int] = None,
) -> Optional[User]:
    """Find the closest eligible rider with an active, approved matching vehicle."""
    excluded = exclude_driver_ids or set()
    query = (
        select(User, Vehicle)
        .join(Vehicle, Vehicle.driver_id == User.id)
        .where(
            User.role == int(UserRole.RIDER),
            User.is_active.is_(True),
            User.is_verified.is_(True),
            User.is_online.is_(True),
            Vehicle.is_active.is_(True),
            Vehicle.verification_status == "approved",
            User.current_latitude.is_not(None),
            User.current_longitude.is_not(None),
        )
    )
    if category_id is not None:
        category = db.get(VehicleCategory, category_id)
        if category:
            query = query.where(Vehicle.vehicle_type == category.vehicle_type)
    if excluded:
        query = query.where(User.id.not_in(excluded))

    matches = db.execute(query).all()
    if not matches:
        # Preserve legacy behavior for deployments that predate rider vehicle records.
        vehicle_count = db.scalar(select(func.count(Vehicle.id))) or 0
        if vehicle_count:
            return None
        drivers = db.execute(
            select(User).where(
                User.role == int(UserRole.RIDER),
                User.is_active.is_(True),
                User.is_verified.is_(True),
                User.is_online.is_(True),
                User.current_latitude.is_not(None),
                User.current_longitude.is_not(None),
            )
        ).scalars().all()
        matches = [(driver, None) for driver in drivers if driver.id not in excluded]

    nearest_driver = None
    min_dist = float("inf")
    for d, _vehicle in matches:
        dist = haversine_distance_km(
            pickup_lat, pickup_lon, d.current_latitude, d.current_longitude
        )
        if dist <= max_radius_km and dist < min_dist:
            min_dist = dist
            nearest_driver = d

    return nearest_driver


def find_eligible_driver_vehicles(
    db: Session,
    *,
    category_id: int,
    exclude_driver_ids: Optional[set[int]] = None,
) -> list[Vehicle]:
    """Return active, approved vehicles that match a booking category."""
    category = db.get(VehicleCategory, category_id)
    if not category:
        return []
    query = (
        select(Vehicle)
        .join(User, Vehicle.driver_id == User.id)
        .where(
            User.role == int(UserRole.RIDER),
            User.is_active.is_(True),
            User.is_verified.is_(True),
            User.is_online.is_(True),
            Vehicle.is_active.is_(True),
            Vehicle.verification_status == "approved",
            Vehicle.category_id == category.id,
            Vehicle.vehicle_type == category.vehicle_type,
        )
    )
    if exclude_driver_ids:
        query = query.where(Vehicle.driver_id.not_in(exclude_driver_ids))
    return list(db.scalars(query).all())


async def create_booking(
    db: Session, customer: User, payload: BookingCreateRequest
) -> Dict[str, Any]:
    """Create a new booking with validated coordinates, calculated route, and fare."""
    validate_coordinates(payload.pickup_latitude, payload.pickup_longitude, "pickup")
    validate_coordinates(payload.dropoff_latitude, payload.dropoff_longitude, "dropoff")

    category = get_vehicle_category(db, payload.vehicle_category_id)
    estimate = await estimate_fare(
        db,
        FareEstimateRequest(
            pickup_latitude=payload.pickup_latitude,
            pickup_longitude=payload.pickup_longitude,
            dropoff_latitude=payload.dropoff_latitude,
            dropoff_longitude=payload.dropoff_longitude,
            vehicle_category_id=category.id,
            coupon_code=payload.coupon_code,
        ),
    )

    route = await routing_service.calculate_route(
        payload.pickup_latitude,
        payload.pickup_longitude,
        payload.dropoff_latitude,
        payload.dropoff_longitude,
    )

    eligible_vehicles = find_eligible_driver_vehicles(db, category_id=category.id)

    # Ensure FK exists when DB has seeded categories; if fallback in-memory id wasn't persisted, use None
    db_category_id = category.id if db.get(VehicleCategory, category.id) else None

    if payload.is_scheduled and payload.scheduled_at is not None:
        sched = payload.scheduled_at
        if sched.tzinfo is None:
            sched = sched.replace(tzinfo=timezone.utc)
        if sched <= datetime.now(timezone.utc):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Scheduled ride time must be in the future",
            )

    is_shared = bool(getattr(payload, "is_shared", False))
    split_mode = getattr(payload, "fare_split_mode", "equal") or "equal"
    seats_booked = int(getattr(payload, "seats_booked", 1) or 1)
    solo_fare = float(estimate["final_fare"])

    family_member_id = getattr(payload, "family_member_id", None)
    passenger_name = getattr(payload, "passenger_name", None)
    passenger_phone = getattr(payload, "passenger_phone", None)
    women_driver_preferred = bool(getattr(payload, "women_driver_preferred", False))
    senior_assistance_needed = bool(getattr(payload, "senior_assistance_needed", False))
    guardian_notes = getattr(payload, "guardian_notes", None)

    if family_member_id:
        member = db.get(FamilyMember, family_member_id)
        if not member or member.owner_id != customer.id:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Selected family profile was not found",
            )
        if member.max_fare_limit is not None and solo_fare > member.max_fare_limit:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Estimated fare (₹{solo_fare:.0f}) exceeds {member.full_name}'s guardian limit (₹{member.max_fare_limit:.0f})",
            )
        passenger_name = passenger_name or member.full_name
        passenger_phone = passenger_phone or member.phone
        women_driver_preferred = women_driver_preferred or member.women_driver_preferred
        senior_assistance_needed = senior_assistance_needed or member.assistance_needed
        guardian_notes = guardian_notes or member.notes

    booking = Booking(
        customer_id=customer.id,
        vehicle_category_id=db_category_id,
        pickup_address=payload.pickup_address.strip(),
        pickup_latitude=payload.pickup_latitude,
        pickup_longitude=payload.pickup_longitude,
        dropoff_address=payload.dropoff_address.strip(),
        dropoff_latitude=payload.dropoff_latitude,
        dropoff_longitude=payload.dropoff_longitude,
        distance_km=estimate["distance_km"],
        duration_minutes=estimate["duration_minutes"],
        base_fare=estimate["base_fare"],
        additional_charges=estimate["additional_charges"],
        discount=estimate["discount"],
        final_fare=solo_fare,
        original_solo_fare=solo_fare,
        coupon_code=estimate["coupon_applied"],
        preferred_payment_method=(payload.preferred_payment_method or "cash").strip().lower(),
        is_scheduled=bool(payload.is_scheduled),
        scheduled_at=payload.scheduled_at if payload.is_scheduled else None,
        is_shared=is_shared,
        fare_split_mode=split_mode,
        seats_booked=seats_booked,
        family_member_id=family_member_id,
        passenger_name=passenger_name.strip() if passenger_name else None,
        passenger_phone=passenger_phone.strip() if passenger_phone else None,
        women_driver_preferred=women_driver_preferred,
        senior_assistance_needed=senior_assistance_needed,
        guardian_notes=guardian_notes.strip() if guardian_notes else None,
        share_token=secrets.token_urlsafe(16),
        status="searching",
        route_polyline=json.dumps(route["polyline"]),
    )

    db.add(booking)

    if estimate["coupon_applied"]:
        coupon = db.execute(
            select(Coupon).where(Coupon.code == estimate["coupon_applied"]).with_for_update()
        ).scalar_one_or_none()
        if coupon:
            if coupon.usage_limit is not None and coupon.used_count >= coupon.usage_limit:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail="Coupon usage limit has been reached",
                )
            coupon.used_count += 1

    db.flush()

    joined_existing_driver = False
    if is_shared:
        matched_group = shared_service.find_matching_shared_group(
            db,
            customer_id=customer.id,
            vehicle_category_id=db_category_id,
            pickup_lat=payload.pickup_latitude,
            pickup_lng=payload.pickup_longitude,
            dropoff_lat=payload.dropoff_latitude,
            dropoff_lng=payload.dropoff_longitude,
            seats_needed=seats_booked,
        )
        if matched_group:
            booking.shared_group_id = matched_group.id
            booking.fare_split_mode = matched_group.split_mode
            if matched_group.driver_id is not None:
                joined_existing_driver = True
                booking.driver_id = matched_group.driver_id
                booking.status = "accepted"
                booking.accepted_at = datetime.now(timezone.utc)
                booking.otp = _generate_ride_otp()
                # Copy assigned_vehicle_id from an existing booking in this pool if present
                for existing_b in matched_group.bookings:
                    if existing_b.assigned_vehicle_id:
                        booking.assigned_vehicle_id = existing_b.assigned_vehicle_id
                        break
                create_notification(
                    db,
                    user_id=matched_group.driver_id,
                    title="New Co-Rider Added to Pool",
                    message=(
                        f"{customer.full_name} joined Shared Pool #{matched_group.id}: "
                        f"{booking.pickup_address} -> {booking.dropoff_address}."
                    ),
                    notification_type="ride_request",
                    reference_id=booking.id,
                )
        else:
            cat_capacity = max(2, int(getattr(category, "capacity", 4) or 4))
            new_group = SharedRideGroup(
                vehicle_category_id=db_category_id,
                anchor_pickup_lat=payload.pickup_latitude,
                anchor_pickup_lng=payload.pickup_longitude,
                anchor_dropoff_lat=payload.dropoff_latitude,
                anchor_dropoff_lng=payload.dropoff_longitude,
                max_seats=cat_capacity,
                seats_occupied=seats_booked,
                split_mode=split_mode,
                total_pool_fare=solo_fare,
                status="searching",
            )
            db.add(new_group)
            db.flush()
            booking.shared_group_id = new_group.id

        shared_service.recalculate_shared_group_fares(db, booking.shared_group_id)

    create_notification(
        db,
        user_id=customer.id,
        title="Shared Ride Joined" if (is_shared and joined_existing_driver) else "Booking Created",
        message=(
            f"Shared booking #{booking.id} matched with a driver! Your split fare is ₹{booking.final_fare:.2f} (OTP: {booking.otp})."
            if joined_existing_driver
            else (
                f"Shared booking #{booking.id} created (fare ₹{booking.final_fare:.2f}). Matching co-riders & drivers."
                if is_shared
                else f"Booking #{booking.id} created. Searching for available riders."
            )
        ),
        notification_type="booking",
        reference_id=booking.id,
    )
    preferred_driver_id = getattr(payload, "preferred_driver_id", None)
    notified_rider_ids: set[int] = set()
    if not joined_existing_driver:
        if preferred_driver_id:
            pref_driver = db.get(User, preferred_driver_id)
            if not pref_driver or int(pref_driver.role) != int(UserRole.RIDER) or not pref_driver.is_active:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail="Selected driver is not available",
                )
            notified_rider_ids.add(pref_driver.id)
            create_notification(
                db,
                user_id=pref_driver.id,
                title="Direct Ride Request for You",
                message=(
                    f"Passenger chose you directly for Ride #{booking.id} "
                    f"from {booking.pickup_address} to {booking.dropoff_address}. "
                    f"Estimated fare: {booking.final_fare:.2f} INR."
                ),
                notification_type="ride_request",
                reference_id=booking.id,
            )
        else:
            for vehicle in eligible_vehicles:
                if vehicle.driver_id in notified_rider_ids:
                    continue
                notified_rider_ids.add(vehicle.driver_id)
                create_notification(
                    db,
                    user_id=vehicle.driver_id,
                    title="New Shared Ride Request" if is_shared else "New Ride Request",
                    message=(
                        f"{'Shared ' if is_shared else ''}Ride #{booking.id} needs a {category.category_name} "
                        f"from {booking.pickup_address} to {booking.dropoff_address}. "
                        f"Estimated fare: {booking.final_fare:.2f} INR."
                    ),
                    notification_type="ride_request",
                    reference_id=booking.id,
                )
    db.commit()
    db.refresh(booking)

    if is_shared and booking.shared_group_id:
        shared_service.broadcast_shared_group_update(db, booking.shared_group_id)

    serialized_public = serialize_booking(booking)
    serialized_customer = serialize_booking(booking, viewer=customer)
    await ws_manager.send_to_user(customer.id, "booking_created", {"booking": serialized_customer})
    if not joined_existing_driver:
        if notified_rider_ids:
            await ws_manager.broadcast_to_drivers(
                "new_ride_request",
                {"booking": serialized_public},
                driver_ids=notified_rider_ids,
            )
        else:
            await ws_manager.broadcast_to_drivers("new_ride_request", {"booking": serialized_public})
    await ws_manager.broadcast_to_admins("booking_updated", {"booking": serialized_public})

    return serialized_customer


def list_bookings(
    db: Session,
    *,
    current_user: User,
    status_filter: Optional[str] = None,
    search: Optional[str] = None,
    page: int = 1,
    limit: int = 20,
) -> Dict[str, Any]:
    """List bookings scoped by the authenticated user's role."""
    filters = []
    role = int(current_user.role)

    if role == int(UserRole.CUSTOMER):
        filters.append(Booking.customer_id == current_user.id)
    elif role == int(UserRole.RIDER):
        filters.append(Booking.driver_id == current_user.id)

    if status_filter and status_filter.strip():
        filters.append(Booking.status == status_filter.strip().lower())

    if search and search.strip():
        term = f"%{search.strip()}%"
        filters.append(
            or_(
                Booking.pickup_address.ilike(term),
                Booking.dropoff_address.ilike(term),
            )
        )

    total = db.scalar(select(func.count(Booking.id)).where(*filters)) or 0
    offset = (page - 1) * limit
    bookings = list(
        db.scalars(
            select(Booking)
            .options(joinedload(Booking.vehicle_category))
            .where(*filters)
            .order_by(Booking.id.desc())
            .offset(offset)
            .limit(limit)
        ).all()
    )
    return {
        "results": [serialize_booking(b, viewer=current_user) for b in bookings],
        "count": total,
    }


def _get_booking_or_404(db: Session, booking_id: int) -> Booking:
    booking = db.get(Booking, booking_id)
    if not booking:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Booking not found",
        )
    return booking


def get_booking_detail(
    db: Session, booking_id: int, current_user: User
) -> Dict[str, Any]:
    booking = _get_booking_or_404(db, booking_id)
    role = int(current_user.role)
    is_owner = booking.customer_id == current_user.id
    is_assigned_driver = booking.driver_id == current_user.id
    is_admin = role == int(UserRole.ADMIN)
    is_open_for_driver = (
        role == int(UserRole.RIDER)
        and booking.driver_id is None
        and booking.status in ("pending", "searching")
    )

    if not (is_owner or is_assigned_driver or is_admin or is_open_for_driver):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not authorized to view this booking",
        )
    return serialize_booking(booking, viewer=current_user)


def cancel_booking(
    db: Session,
    *,
    booking_id: int,
    current_user: User,
    reason: Optional[str] = None,
) -> Dict[str, Any]:
    booking = _get_booking_or_404(db, booking_id)
    role = int(current_user.role)
    is_owner = booking.customer_id == current_user.id
    is_assigned_driver = booking.driver_id == current_user.id
    is_admin = role == int(UserRole.ADMIN)

    if not (is_owner or is_assigned_driver or is_admin):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not authorized to cancel this booking",
        )

    if booking.status in ("completed", "cancelled"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Cannot cancel a booking that is already '{booking.status}'",
        )

    if booking.status == "in_progress" and not is_admin:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot cancel a ride that is already in progress",
        )

    booking.status = "cancelled"
    booking.cancellation_reason = reason.strip() if reason else None
    booking.cancelled_by = current_user.id
    booking.cancelled_at = datetime.now(timezone.utc)

    shared_service.refund_cancelled_paid_booking(db, booking)

    if booking.coupon_code:
        coupon = db.execute(
            select(Coupon).where(Coupon.code == booking.coupon_code).with_for_update()
        ).scalar_one_or_none()
        if coupon and coupon.used_count > 0:
            coupon.used_count -= 1

    if booking.is_shared and booking.shared_group_id:
        shared_service.recalculate_shared_group_fares(db, booking.shared_group_id)

    if booking.customer_id != current_user.id:
        create_notification(
            db,
            user_id=booking.customer_id,
            title="Booking Cancelled",
            message=f"Booking #{booking.id} was cancelled.",
            notification_type="booking",
            reference_id=booking.id,
        )
    if booking.driver_id and booking.driver_id != current_user.id:
        create_notification(
            db,
            user_id=booking.driver_id,
            title="Booking Cancelled",
            message=f"Booking #{booking.id} was cancelled by the customer.",
            notification_type="booking",
            reference_id=booking.id,
        )

    db.commit()
    db.refresh(booking)

    if booking.is_shared and booking.shared_group_id:
        shared_service.broadcast_shared_group_update(db, booking.shared_group_id)

    serialized_public = serialize_booking(booking)
    ws_manager.emit_from_sync(
        ws_manager.broadcast_to_booking(booking.id, "booking_cancelled", {"booking": serialized_public})
    )
    ws_manager.emit_from_sync(
        ws_manager.send_to_user(booking.customer_id, "booking_cancelled", {"booking": serialized_public})
    )
    if booking.driver_id:
        ws_manager.emit_from_sync(
            ws_manager.send_to_user(booking.driver_id, "booking_cancelled", {"booking": serialized_public})
        )
    else:
        ws_manager.emit_from_sync(
            ws_manager.broadcast_to_drivers("ride_taken", {"booking_id": booking.id})
        )
    ws_manager.emit_from_sync(
        ws_manager.broadcast_to_admins("booking_updated", {"booking": serialized_public})
    )
    return serialize_booking(booking, viewer=current_user)


def accept_booking(
    db: Session,
    *,
    booking_id: int,
    current_driver: User,
) -> Dict[str, Any]:
    if int(current_driver.role) != int(UserRole.RIDER):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only riders can accept ride requests",
        )
    if int(current_driver.role) == int(UserRole.RIDER) and not current_driver.is_verified:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Driver account must be verified before accepting rides",
        )
    if not current_driver.is_online:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Rider must be online to accept ride requests",
        )

    booking = db.execute(
        select(Booking).where(Booking.id == booking_id).with_for_update()
    ).scalar_one_or_none()
    if not booking:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Booking not found")

    existing_rejection = db.scalar(
        select(BookingRejection.id).where(
            BookingRejection.booking_id == booking.id,
            BookingRejection.driver_id == current_driver.id,
        )
    )
    if existing_rejection is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="You have rejected this ride request",
        )

    if booking.status in ("completed", "cancelled", "in_progress", "arrived"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Cannot accept booking in status '{booking.status}'",
        )

    if booking.driver_id is not None and booking.driver_id != current_driver.id:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Sorry, this ride has already been accepted by another rider.",
        )
    if booking.status not in ("pending", "searching", "driver_assigned", "accepted"):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Sorry, this ride has already been accepted by another rider.",
        )
    if booking.status == "accepted" and booking.driver_id == current_driver.id:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This ride has already been accepted",
        )

    category = db.get(VehicleCategory, booking.vehicle_category_id) if booking.vehicle_category_id else None
    matching_vehicle = None
    if category:
        matching_vehicle = db.execute(
            select(Vehicle).where(
                Vehicle.driver_id == current_driver.id,
                Vehicle.category_id == category.id,
                Vehicle.vehicle_type == category.vehicle_type,
                Vehicle.is_active.is_(True),
                Vehicle.verification_status == "approved",
            ).order_by(Vehicle.id.asc())
        ).scalar_one_or_none()
        if not matching_vehicle:
            vehicle_count = db.scalar(select(func.count(Vehicle.id))) or 0
            if vehicle_count:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail="No active, approved vehicle matches this ride category",
                )

    now = datetime.now(timezone.utc)
    booking.driver_id = current_driver.id
    if matching_vehicle:
        booking.assigned_vehicle_id = matching_vehicle.id
    booking.status = "accepted"
    booking.accepted_at = booking.accepted_at or now
    if not booking.otp:
        booking.otp = _generate_ride_otp()

    co_accepted_bookings: List[Booking] = []
    if booking.is_shared and booking.shared_group_id:
        group = db.get(SharedRideGroup, booking.shared_group_id)
        if group:
            group.driver_id = current_driver.id
            group.status = "active"
            other_searching = db.execute(
                select(Booking).where(
                    Booking.shared_group_id == group.id,
                    Booking.id != booking.id,
                    Booking.status.in_(["pending", "searching"]),
                )
            ).scalars().all()
            for ob in other_searching:
                ob.driver_id = current_driver.id
                if matching_vehicle:
                    ob.assigned_vehicle_id = matching_vehicle.id
                ob.status = "accepted"
                ob.accepted_at = ob.accepted_at or now
                if not ob.otp:
                    ob.otp = _generate_ride_otp()
                co_accepted_bookings.append(ob)
                create_notification(
                    db,
                    user_id=ob.customer_id,
                    title="Driver Accepted Your Shared Ride",
                    message=f"{current_driver.full_name} accepted shared booking #{ob.id}. Your ride OTP is {ob.otp}.",
                    notification_type="booking",
                    reference_id=ob.id,
                )

    create_notification(
        db,
        user_id=booking.customer_id,
        title="Driver Accepted Your Ride",
        message=f"{current_driver.full_name} accepted booking #{booking.id}. Your ride OTP is {booking.otp}.",
        notification_type="booking",
        reference_id=booking.id,
    )
    if booking.vehicle_category_id:
        eligible = find_eligible_driver_vehicles(
            db,
            category_id=booking.vehicle_category_id,
            exclude_driver_ids={current_driver.id},
        )
        rejected_ids = set(
            db.scalars(
                select(BookingRejection.driver_id).where(
                    BookingRejection.booking_id == booking.id
                )
            ).all()
        )
        for vehicle in eligible:
            if vehicle.driver_id in rejected_ids:
                continue
            create_notification(
                db,
                user_id=vehicle.driver_id,
                title="Ride Request Unavailable",
                message=f"Ride #{booking.id} has already been accepted by another rider.",
                notification_type="ride_request",
                reference_id=booking.id,
            )

    db.commit()
    db.refresh(booking)

    if booking.is_shared and booking.shared_group_id:
        shared_service.broadcast_shared_group_update(db, booking.shared_group_id)
        for ob in co_accepted_bookings:
            co_cust = db.get(User, ob.customer_id)
            ws_manager.emit_from_sync(
                ws_manager.send_to_user(ob.customer_id, "booking_accepted", {"booking": serialize_booking(ob, viewer=co_cust)})
            )
            ws_manager.emit_from_sync(
                ws_manager.broadcast_to_booking(ob.id, "booking_status_updated", {"booking": serialize_booking(ob)})
            )
            ws_manager.emit_from_sync(
                ws_manager.broadcast_to_drivers("ride_taken", {"booking_id": ob.id})
            )

    customer_user = db.get(User, booking.customer_id)
    serialized_for_customer = serialize_booking(booking, viewer=customer_user)
    serialized_public = serialize_booking(booking)
    ws_manager.emit_from_sync(
        ws_manager.send_to_user(booking.customer_id, "booking_accepted", {"booking": serialized_for_customer})
    )
    ws_manager.emit_from_sync(
        ws_manager.broadcast_to_booking(booking.id, "booking_status_updated", {"booking": serialized_public})
    )
    ws_manager.emit_from_sync(
        ws_manager.broadcast_to_drivers("ride_taken", {"booking_id": booking.id})
    )
    ws_manager.emit_from_sync(
        ws_manager.broadcast_to_admins("booking_updated", {"booking": serialized_public})
    )
    return serialize_booking(booking, viewer=current_driver)


def reject_booking(
    db: Session,
    *,
    booking_id: int,
    current_driver: User,
    reason: Optional[str] = None,
) -> Dict[str, Any]:
    booking = _get_booking_or_404(db, booking_id)

    if booking.status in ("in_progress", "completed", "cancelled"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Cannot reject booking in status '{booking.status}'",
        )

    if booking.driver_id is not None and booking.driver_id != current_driver.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Booking is assigned to a different driver",
        )

    existing_rej = db.execute(
        select(BookingRejection).where(
            BookingRejection.booking_id == booking.id,
            BookingRejection.driver_id == current_driver.id,
        )
    ).scalar_one_or_none()
    if not existing_rej:
        db.add(
            BookingRejection(
                booking_id=booking.id,
                driver_id=current_driver.id,
                reason=reason.strip() if reason else None,
            )
        )
    db.flush()

    if booking.driver_id == current_driver.id:
        rejected_driver_ids = set(
            db.scalars(
                select(BookingRejection.driver_id).where(
                    BookingRejection.booking_id == booking.id
                )
            ).all()
        )
        next_driver = find_nearest_available_driver(
            db,
            booking.pickup_latitude,
            booking.pickup_longitude,
            exclude_driver_ids=rejected_driver_ids,
            category_id=booking.vehicle_category_id,
        )
        if next_driver:
            booking.driver_id = next_driver.id
            booking.status = "driver_assigned"
            booking.otp = _generate_ride_otp()
            create_notification(
                db,
                user_id=next_driver.id,
                title="New Ride Assigned",
                message=f"You have been assigned to ride #{booking.id}.",
                notification_type="booking",
                reference_id=booking.id,
            )
        else:
            booking.driver_id = None
            booking.otp = None
            booking.status = "searching"

    db.commit()
    db.refresh(booking)

    serialized_public = serialize_booking(booking)
    if booking.driver_id:
        ws_manager.emit_from_sync(
            ws_manager.send_to_user(booking.driver_id, "new_ride_request", {"booking": serialized_public})
        )
    ws_manager.emit_from_sync(
        ws_manager.broadcast_to_booking(booking.id, "booking_status_updated", {"booking": serialized_public})
    )
    return serialize_booking(booking, viewer=current_driver)


def update_booking_status(
    db: Session,
    *,
    booking_id: int,
    current_user: User,
    new_status: str,
    otp: Optional[str] = None,
) -> Dict[str, Any]:
    booking = _get_booking_or_404(db, booking_id)
    is_admin = int(current_user.role) == int(UserRole.ADMIN)
    is_assigned_driver = booking.driver_id == current_user.id

    if not (is_admin or is_assigned_driver):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only the assigned driver or an admin can update ride status",
        )

    target = new_status.strip().lower()
    allowed = ALLOWED_BOOKING_TRANSITIONS.get(booking.status, set())
    if target not in allowed:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid status transition from '{booking.status}' to '{target}'",
        )

    now = datetime.now(timezone.utc)

    if target in ("accepted", "driver_assigned") and not booking.otp:
        booking.otp = _generate_ride_otp()

    if target == "accepted":
        booking.accepted_at = booking.accepted_at or now
    elif target == "arrived":
        booking.arrived_at = now
        create_notification(
            db,
            user_id=booking.customer_id,
            title="Driver Has Arrived",
            message=f"Your driver has arrived at pickup for booking #{booking.id}. Share OTP {booking.otp} to start the ride.",
            notification_type="booking",
            reference_id=booking.id,
        )
    elif target == "in_progress":
        if not booking.otp:
            booking.otp = _generate_ride_otp()
        if not otp or otp.strip() != booking.otp:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid or missing 4-digit ride OTP",
            )
        booking.started_at = now
        create_notification(
            db,
            user_id=booking.customer_id,
            title="Ride Started",
            message=f"Your ride #{booking.id} is now in progress.",
            notification_type="booking",
            reference_id=booking.id,
        )
    elif target == "completed":
        booking.completed_at = now
        create_notification(
            db,
            user_id=booking.customer_id,
            title="Ride Completed",
            message=f"Ride #{booking.id} completed. Total fare: {booking.final_fare:.2f} INR.",
            notification_type="booking",
            reference_id=booking.id,
        )

    booking.status = target
    if booking.is_shared and booking.shared_group_id:
        shared_service.recalculate_shared_group_fares(db, booking.shared_group_id)
    db.commit()
    db.refresh(booking)

    if booking.is_shared and booking.shared_group_id:
        shared_service.broadcast_shared_group_update(db, booking.shared_group_id)

    customer_user = db.get(User, booking.customer_id)
    serialized_for_customer = serialize_booking(booking, viewer=customer_user)
    serialized_public = serialize_booking(booking)
    ws_manager.emit_from_sync(
        ws_manager.send_to_user(booking.customer_id, "booking_status_updated", {"booking": serialized_for_customer})
    )
    ws_manager.emit_from_sync(
        ws_manager.broadcast_to_booking(booking.id, "booking_status_updated", {"booking": serialized_public})
    )
    ws_manager.emit_from_sync(
        ws_manager.broadcast_to_admins("booking_updated", {"booking": serialized_public})
    )
    return serialize_booking(booking, viewer=current_user)


def get_booking_tracking(
    db: Session, booking_id: int, current_user: User
) -> Dict[str, Any]:
    """Retrieve tracking details with authorization and real-time ETA calculation."""
    booking = _get_booking_or_404(db, booking_id)

    is_owner = booking.customer_id == current_user.id
    is_assigned_driver = booking.driver_id == current_user.id
    is_admin = int(current_user.role) == int(UserRole.ADMIN)

    if not (is_owner or is_assigned_driver or is_admin):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not authorized to track this booking",
        )

    polyline = None
    if booking.route_polyline:
        try:
            polyline = json.loads(booking.route_polyline)
        except Exception:
            polyline = None

    driver_data = None
    driver_lat = None
    driver_lon = None
    eta_minutes = None

    if booking.driver_id:
        driver = db.get(User, booking.driver_id)
        if driver:
            driver_lat = driver.current_latitude
            driver_lon = driver.current_longitude
            driver_data = {
                "id": driver.id,
                "name": driver.full_name or f"{driver.first_name} {driver.last_name}",
                "phone": driver.phone,
                "latitude": driver.current_latitude,
                "longitude": driver.current_longitude,
                "last_updated": driver.last_location_updated_at,
                "rating": driver.rating,
                "vehicle_model": driver.vehicle_model,
                "vehicle_plate": driver.vehicle_plate,
            }

            if driver.current_latitude is not None and driver.current_longitude is not None:
                target_lat = (
                    booking.pickup_latitude
                    if booking.status in ["driver_assigned", "pending", "searching", "accepted"]
                    else booking.dropoff_latitude
                )
                target_lon = (
                    booking.pickup_longitude
                    if booking.status in ["driver_assigned", "pending", "searching", "accepted"]
                    else booking.dropoff_longitude
                )
                _, eta, _, _ = estimate_road_distance_and_duration(
                    driver.current_latitude,
                    driver.current_longitude,
                    target_lat,
                    target_lon,
                )
                eta_minutes = eta
            else:
                eta_minutes = booking.duration_minutes

    return {
        "booking": {
            "id": booking.id,
            "status": booking.status,
            "pickup_latitude": booking.pickup_latitude,
            "pickup_longitude": booking.pickup_longitude,
            "dropoff_latitude": booking.dropoff_latitude,
            "dropoff_longitude": booking.dropoff_longitude,
            "pickup_address": booking.pickup_address,
            "dropoff_address": booking.dropoff_address,
            "route_polyline": polyline,
        },
        "driver": driver_data,
        "driver_latitude": driver_lat,
        "driver_longitude": driver_lon,
        "eta_minutes": eta_minutes,
    }