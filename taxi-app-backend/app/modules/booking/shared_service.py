from datetime import datetime, timezone
from decimal import Decimal
import secrets
from typing import Any, Dict, List, Optional

from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.core.websocket import ws_manager
from app.models.booking import Booking
from app.models.payment import PaymentTransaction
from app.models.shared_ride_group import SharedRideGroup
from app.models.user import User
from app.services.geo_utils import haversine_distance_km
from app.services.notifications import create_notification

POOL_PICKUP_RADIUS_KM = 4.0
POOL_DROPOFF_RADIUS_KM = 4.5


def _discount_factor_for_count(passenger_count: int) -> float:
    if passenger_count <= 1:
        return 1.0
    if passenger_count == 2:
        return 0.72
    if passenger_count == 3:
        return 0.62
    return 0.55


def compute_split_preview(
    solo_fare: float,
    distance_km: float,
    split_mode: str = "equal",
    assumed_riders: int = 2,
) -> Dict[str, Any]:
    """Compute a transparent solo vs shared fare preview before booking."""
    mode = "distance_proportional" if split_mode == "distance_proportional" else "equal"
    riders = max(2, min(4, assumed_riders))
    factor = _discount_factor_for_count(riders)
    # Estimate assuming co-riders have comparable route lengths
    estimated_pool_total = round(solo_fare * riders * factor, 2)
    estimated_share = round(min(solo_fare, estimated_pool_total / riders), 2)
    savings = round(max(0.0, solo_fare - estimated_share), 2)
    savings_pct = round((savings / solo_fare) * 100.0, 1) if solo_fare > 0 else 0.0
    return {
        "solo_fare": round(solo_fare, 2),
        "estimated_shared_fare": estimated_share,
        "estimated_pool_total": estimated_pool_total,
        "estimated_savings": savings,
        "savings_percent": savings_pct,
        "split_mode": mode,
        "assumed_riders": riders,
        "distance_km": round(distance_km, 2),
    }


def find_matching_shared_group(
    db: Session,
    *,
    customer_id: int,
    vehicle_category_id: Optional[int],
    pickup_lat: float,
    pickup_lng: float,
    dropoff_lat: float,
    dropoff_lng: float,
    seats_needed: int,
) -> Optional[SharedRideGroup]:
    """Find an open SharedRideGroup along the same corridor with available seats."""
    stmt = (
        select(SharedRideGroup)
        .options(joinedload(SharedRideGroup.bookings))
        .where(SharedRideGroup.status.in_(["searching", "active"]))
        .order_by(SharedRideGroup.created_at.desc())
    )
    if vehicle_category_id is not None:
        stmt = stmt.where(SharedRideGroup.vehicle_category_id == vehicle_category_id)

    candidates = db.execute(stmt).unique().scalars().all()
    best_group: Optional[SharedRideGroup] = None
    best_score = float("inf")

    for group in candidates:
        active_bookings = [b for b in group.bookings if b.status != "cancelled"]
        if not active_bookings:
            continue
        if any(b.customer_id == customer_id for b in active_bookings):
            continue
        occupied = sum(max(1, b.seats_booked) for b in active_bookings)
        if occupied + seats_needed > group.max_seats:
            continue
        # Don't match into a ride that is already completed or nearly finished
        if all(b.status in ("completed", "cancelled") for b in active_bookings):
            continue

        p_dist = haversine_distance_km(group.anchor_pickup_lat, group.anchor_pickup_lng, pickup_lat, pickup_lng)
        d_dist = haversine_distance_km(group.anchor_dropoff_lat, group.anchor_dropoff_lng, dropoff_lat, dropoff_lng)
        if p_dist <= POOL_PICKUP_RADIUS_KM and d_dist <= POOL_DROPOFF_RADIUS_KM:
            score = p_dist + d_dist
            if score < best_score:
                best_score = score
                best_group = group

    return best_group


def recalculate_shared_group_fares(db: Session, group_id: int) -> Optional[SharedRideGroup]:
    """Recalculate every active rider's fare share in a SharedRideGroup."""
    group = db.execute(
        select(SharedRideGroup)
        .options(joinedload(SharedRideGroup.bookings).joinedload(Booking.customer))
        .where(SharedRideGroup.id == group_id)
    ).unique().scalar_one_or_none()
    if not group:
        return None

    active_bookings = sorted(
        [b for b in group.bookings if b.status != "cancelled"],
        key=lambda b: b.id,
    )

    if not active_bookings:
        group.seats_occupied = 0
        group.total_pool_fare = 0.0
        group.status = "cancelled"
        db.flush()
        return group

    group.seats_occupied = sum(max(1, b.seats_booked) for b in active_bookings)
    for b in active_bookings:
        if not b.original_solo_fare or b.original_solo_fare <= 0:
            b.original_solo_fare = float(b.final_fare or b.base_fare or 0.0)

    if len(active_bookings) == 1:
        only = active_bookings[0]
        only.final_fare = round(only.original_solo_fare, 2)
        only.discount = round(max(0.0, (only.base_fare + only.additional_charges) - only.final_fare), 2)
        group.total_pool_fare = only.final_fare
    else:
        factor = _discount_factor_for_count(len(active_bookings))
        solo_sum = sum(b.original_solo_fare for b in active_bookings)
        pool_total = round(solo_sum * factor, 2)
        group.total_pool_fare = pool_total

        if group.split_mode == "distance_proportional":
            weights = [max(0.5, float(b.distance_km or 1.0)) for b in active_bookings]
        else:
            weights = [float(max(1, b.seats_booked)) for b in active_bookings]

        total_weight = sum(weights) or float(len(active_bookings))
        allocated = 0.0
        for idx, b in enumerate(active_bookings):
            if idx == len(active_bookings) - 1:
                raw_share = round(max(0.0, pool_total - allocated), 2)
            else:
                raw_share = round(pool_total * (weights[idx] / total_weight), 2)
            share = min(round(b.original_solo_fare, 2), raw_share)
            allocated += share
            b.final_fare = share
            b.discount = round(max(0.0, b.original_solo_fare - share), 2)

    if all(b.status == "completed" for b in active_bookings):
        group.status = "completed"
    elif group.driver_id is not None:
        group.status = "active"

    db.flush()
    return group


def serialize_shared_group(db: Session, group_id: int) -> Optional[Dict[str, Any]]:
    """Return full passenger manifest and fare distribution for a shared group."""
    group = db.execute(
        select(SharedRideGroup)
        .options(joinedload(SharedRideGroup.bookings).joinedload(Booking.customer))
        .where(SharedRideGroup.id == group_id)
    ).unique().scalar_one_or_none()
    if not group:
        return None

    active_bookings = sorted(
        [b for b in group.bookings if b.status != "cancelled"],
        key=lambda b: b.id,
    )
    passengers: List[Dict[str, Any]] = []
    for b in active_bookings:
        cust = b.customer
        full_name = f"{cust.first_name} {cust.last_name}".strip() if cust else f"Rider #{b.customer_id}"
        solo = round(float(b.original_solo_fare or b.final_fare or 0.0), 2)
        share = round(float(b.final_fare or 0.0), 2)
        passengers.append(
            {
                "booking_id": b.id,
                "customer_id": b.customer_id,
                "passenger_name": full_name,
                "passenger_phone": cust.phone if cust else None,
                "pickup_address": b.pickup_address,
                "pickup_latitude": b.pickup_latitude,
                "pickup_longitude": b.pickup_longitude,
                "dropoff_address": b.dropoff_address,
                "dropoff_latitude": b.dropoff_latitude,
                "dropoff_longitude": b.dropoff_longitude,
                "distance_km": round(float(b.distance_km or 0.0), 2),
                "seats_booked": b.seats_booked,
                "original_solo_fare": solo,
                "final_fare": share,
                "savings": round(max(0.0, solo - share), 2),
                "status": b.status,
                "payment_status": b.payment_status,
            }
        )

    return {
        "id": group.id,
        "driver_id": group.driver_id,
        "vehicle_category_id": group.vehicle_category_id,
        "max_seats": group.max_seats,
        "seats_occupied": group.seats_occupied,
        "split_mode": group.split_mode,
        "total_pool_fare": round(float(group.total_pool_fare or 0.0), 2),
        "status": group.status,
        "passenger_count": len(passengers),
        "passengers": passengers,
    }


def refund_cancelled_paid_booking(db: Session, booking: Booking) -> float:
    """Automatically refund wallet for a paid booking on cancellation."""
    if booking.payment_status != "paid":
        return 0.0

    refundable = round(max(0.0, float(booking.final_fare or 0.0) - float(booking.cancellation_fee or 0.0)), 2)
    if refundable <= 0:
        return 0.0

    customer = db.get(User, booking.customer_id)
    if customer:
        customer.wallet_balance = Decimal(str(customer.wallet_balance or 0)) + Decimal(str(refundable))

    booking.payment_status = "refunded"
    tx = PaymentTransaction(
        booking_id=booking.id,
        user_id=booking.customer_id,
        amount=refundable,
        currency="INR",
        method="wallet_refund",
        status="refunded",
        gateway_order_id=f"rfnd_{booking.id}_{secrets.token_hex(4)}",
        refund_id=f"rfnd_{secrets.token_hex(6)}",
        refund_reason=booking.cancellation_reason or "Shared ride cancelled",
        refunded_at=datetime.now(timezone.utc),
    )
    db.add(tx)
    create_notification(
        db,
        user_id=booking.customer_id,
        title="Refund Credited",
        message=f"₹{refundable:.2f} has been refunded to your Rydr wallet for cancelled booking #{booking.id}.",
        notification_type="payment",
        reference_id=booking.id,
    )
    db.flush()
    return refundable


def broadcast_shared_group_update(db: Session, group_id: int) -> None:
    """Emit real-time shared_ride_updated WebSocket events to all pool members and driver."""
    summary = serialize_shared_group(db, group_id)
    if not summary:
        return

    payload = {"shared_group": summary}
    for p in summary["passengers"]:
        ws_manager.emit_from_sync(ws_manager.send_to_user(p["customer_id"], "shared_ride_updated", payload))
        ws_manager.emit_from_sync(ws_manager.broadcast_to_booking(p["booking_id"], "shared_ride_updated", payload))
    if summary.get("driver_id"):
        ws_manager.emit_from_sync(ws_manager.send_to_user(summary["driver_id"], "shared_ride_updated", payload))
