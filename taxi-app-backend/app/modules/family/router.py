from datetime import datetime
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user
from app.core.websocket import ws_manager
from app.db.session import get_db
from app.models.booking import Booking
from app.models.emergency_contact import EmergencyContact
from app.models.family_member import FamilyMember
from app.models.sos_alert import SosAlert
from app.models.user import User
from app.modules.booking import service as booking_service
from app.services.notifications import notify_admins

router = APIRouter(prefix="/family", tags=["Family, Women Safety & SOS"])


class FamilyMemberCreate(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=120)
    phone: str = Field(..., min_length=7, max_length=30)
    relationship_type: str = Field(default="parent", pattern="^(parent|child|spouse|other)$")
    profile_type: str = Field(
        default="standard",
        pattern="^(senior_citizen|child|women_safety|standard)$",
    )
    age: Optional[int] = Field(default=None, ge=1, le=120)
    require_otp: bool = True
    auto_share_trip: bool = True
    women_driver_preferred: bool = False
    assistance_needed: bool = False
    max_fare_limit: Optional[float] = Field(default=None, gt=0)
    notes: Optional[str] = Field(default=None, max_length=300)


class FamilyMemberResponse(BaseModel):
    id: int
    owner_id: int
    full_name: str
    phone: str
    relationship_type: str
    profile_type: str
    age: Optional[int] = None
    require_otp: bool
    auto_share_trip: bool
    women_driver_preferred: bool
    assistance_needed: bool
    max_fare_limit: Optional[float] = None
    notes: Optional[str] = None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class EmergencyContactCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    phone: str = Field(..., min_length=7, max_length=30)
    relationship: str = Field(default="family", max_length=50)
    is_primary: bool = False


class EmergencyContactResponse(BaseModel):
    id: int
    user_id: int
    name: str
    phone: str
    relationship: str
    is_primary: bool
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class SosTriggerRequest(BaseModel):
    booking_id: Optional[int] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    message: Optional[str] = Field(default=None, max_length=500)


@router.get("/members/", response_model=List[FamilyMemberResponse])
@router.get("/members", response_model=List[FamilyMemberResponse], include_in_schema=False)
def list_family_members(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return list(
        db.scalars(
            select(FamilyMember)
            .where(FamilyMember.owner_id == current_user.id)
            .order_by(FamilyMember.id.desc())
        ).all()
    )


@router.post("/members/", response_model=FamilyMemberResponse, status_code=status.HTTP_201_CREATED)
@router.post("/members", response_model=FamilyMemberResponse, status_code=status.HTTP_201_CREATED, include_in_schema=False)
def create_family_member(
    payload: FamilyMemberCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    member = FamilyMember(
        owner_id=current_user.id,
        full_name=payload.full_name.strip(),
        phone=payload.phone.strip(),
        relationship_type=payload.relationship_type,
        profile_type=payload.profile_type,
        age=payload.age,
        require_otp=payload.require_otp,
        auto_share_trip=payload.auto_share_trip,
        women_driver_preferred=payload.women_driver_preferred or payload.profile_type == "women_safety",
        assistance_needed=payload.assistance_needed or payload.profile_type == "senior_citizen",
        max_fare_limit=payload.max_fare_limit,
        notes=payload.notes.strip() if payload.notes else None,
    )
    db.add(member)
    db.commit()
    db.refresh(member)
    return member


@router.delete("/members/{member_id}/", status_code=status.HTTP_200_OK)
@router.delete("/members/{member_id}", status_code=status.HTTP_200_OK, include_in_schema=False)
def delete_family_member(
    member_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    member = db.get(FamilyMember, member_id)
    if not member or member.owner_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Family profile not found")
    db.delete(member)
    db.commit()
    return {"message": "Family profile removed"}


@router.get("/emergency-contacts/", response_model=List[EmergencyContactResponse])
@router.get("/emergency-contacts", response_model=List[EmergencyContactResponse], include_in_schema=False)
def list_emergency_contacts(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return list(
        db.scalars(
            select(EmergencyContact)
            .where(EmergencyContact.user_id == current_user.id)
            .order_by(EmergencyContact.is_primary.desc(), EmergencyContact.id.desc())
        ).all()
    )


@router.post("/emergency-contacts/", response_model=EmergencyContactResponse, status_code=status.HTTP_201_CREATED)
@router.post("/emergency-contacts", response_model=EmergencyContactResponse, status_code=status.HTTP_201_CREATED, include_in_schema=False)
def create_emergency_contact(
    payload: EmergencyContactCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if payload.is_primary:
        existing_primaries = list(
            db.scalars(
                select(EmergencyContact).where(
                    EmergencyContact.user_id == current_user.id,
                    EmergencyContact.is_primary.is_(True),
                )
            ).all()
        )
        for ep in existing_primaries:
            ep.is_primary = False

    contact = EmergencyContact(
        user_id=current_user.id,
        name=payload.name.strip(),
        phone=payload.phone.strip(),
        relationship=payload.relationship.strip(),
        is_primary=payload.is_primary,
    )
    db.add(contact)
    db.commit()
    db.refresh(contact)
    return contact


@router.delete("/emergency-contacts/{contact_id}/", status_code=status.HTTP_200_OK)
@router.delete("/emergency-contacts/{contact_id}", status_code=status.HTTP_200_OK, include_in_schema=False)
def delete_emergency_contact(
    contact_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    contact = db.get(EmergencyContact, contact_id)
    if not contact or contact.user_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Emergency contact not found")
    db.delete(contact)
    db.commit()
    return {"message": "Emergency contact removed"}


@router.get("/rides/")
@router.get("/rides", include_in_schema=False)
def list_family_rides(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Return all rides booked by the user for family members (parents, children, spouse)."""
    bookings = list(
        db.scalars(
            select(Booking)
            .where(
                Booking.customer_id == current_user.id,
                Booking.family_member_id.is_not(None),
            )
            .order_by(Booking.id.desc())
            .limit(30)
        ).all()
    )
    return {"results": [booking_service.serialize_booking(b, viewer=current_user) for b in bookings]}


@router.post("/sos/", status_code=status.HTTP_201_CREATED)
@router.post("/sos", status_code=status.HTTP_201_CREATED, include_in_schema=False)
def trigger_sos(
    payload: SosTriggerRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Trigger an emergency SOS alert with live GPS, notifying Admin & returning emergency contacts."""
    alert = SosAlert(
        user_id=current_user.id,
        booking_id=payload.booking_id,
        latitude=payload.latitude,
        longitude=payload.longitude,
        message=payload.message or "Emergency SOS triggered from Rydr Safety Center",
        status="active",
    )
    db.add(alert)
    db.flush()

    contacts = list(
        db.scalars(
            select(EmergencyContact).where(EmergencyContact.user_id == current_user.id)
        ).all()
    )
    loc_text = (
        f"GPS ({payload.latitude:.5f}, {payload.longitude:.5f})"
        if payload.latitude is not None and payload.longitude is not None
        else "GPS unavailable"
    )
    notify_admins(
        db,
        title="EMERGENCY SOS ALERT",
        message=(
            f"SOS #{alert.id} by {current_user.full_name} ({current_user.phone}) · "
            f"{f'Ride #{payload.booking_id} · ' if payload.booking_id else ''}{loc_text}"
        ),
        notification_type="sos",
        reference_id=payload.booking_id or alert.id,
        commit=False,
    )
    db.commit()
    db.refresh(alert)

    ws_manager.emit_from_sync(
        ws_manager.broadcast_to_admins(
            "sos_alert",
            {
                "alert_id": alert.id,
                "user_id": current_user.id,
                "user_name": current_user.full_name,
                "user_phone": current_user.phone,
                "booking_id": payload.booking_id,
                "latitude": payload.latitude,
                "longitude": payload.longitude,
                "message": alert.message,
            },
        )
    )

    return {
        "alert_id": alert.id,
        "status": alert.status,
        "contacts_notified": len(contacts),
        "emergency_contacts": [
            {"id": c.id, "name": c.name, "phone": c.phone, "relationship": c.relationship}
            for c in contacts
        ],
    }


@router.get("/track-shared/{share_token}/")
@router.get("/track-shared/{share_token}", include_in_schema=False)
def track_shared_family_trip(
    share_token: str,
    db: Session = Depends(get_db),
):
    """Public read-only tracking snapshot for family members watching a shared trip."""
    booking = db.execute(
        select(Booking).where(Booking.share_token == share_token.strip())
    ).scalar_one_or_none()
    if not booking:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Shared trip not found")
    driver = db.get(User, booking.driver_id) if booking.driver_id else None
    return {
        "booking_id": booking.id,
        "status": booking.status,
        "passenger_name": booking.passenger_name,
        "pickup_address": booking.pickup_address,
        "dropoff_address": booking.dropoff_address,
        "women_driver_preferred": booking.women_driver_preferred,
        "senior_assistance_needed": booking.senior_assistance_needed,
        "driver": {
            "name": driver.full_name,
            "phone": driver.phone,
            "latitude": driver.current_latitude,
            "longitude": driver.current_longitude,
            "vehicle_model": driver.vehicle_model,
            "vehicle_plate": driver.vehicle_plate,
        }
        if driver
        else None,
    }
