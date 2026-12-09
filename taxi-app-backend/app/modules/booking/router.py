import asyncio
from typing import Optional

import jwt
from fastapi import APIRouter, Depends, Query, WebSocket, WebSocketDisconnect, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user, require_driver
from app.core.security import decode_access_token
from app.core.websocket import ws_manager
from app.db.session import SessionLocal, get_db
from app.models.revoked_token import RevokedToken
from app.models.user import User, UserRole
from app.modules.booking import service as booking_service
from app.modules.booking.schema import (
    BatchFareEstimateRequest,
    BatchFareEstimateResponse,
    BookingCancelRequest,
    BookingCreateRequest,
    BookingRejectRequest,
    BookingResponse,
    BookingStatusUpdateRequest,
    BookingTrackResponse,
    FareEstimateRequest,
    FareEstimateResponse,
    PaginatedBookingsResponse,
    SharedFarePreviewRequest,
    SharedFarePreviewResponse,
    SharedRideGroupSummary,
)

router = APIRouter(prefix="/bookings", tags=["Bookings & Tracking"])


@router.post(
    "/estimate/",
    response_model=FareEstimateResponse,
    status_code=status.HTTP_200_OK,
    summary="Estimate fare for route and vehicle category",
)
@router.post(
    "/estimate",
    response_model=FareEstimateResponse,
    status_code=status.HTTP_200_OK,
    include_in_schema=False,
)
async def estimate_fare(
    payload: FareEstimateRequest,
    db: Session = Depends(get_db),
):
    return await booking_service.estimate_fare(db, payload)


@router.post(
    "/estimate-all/",
    response_model=BatchFareEstimateResponse,
    status_code=status.HTTP_200_OK,
    summary="Estimate fares across all active vehicle categories in one request",
)
@router.post(
    "/estimate-all",
    response_model=BatchFareEstimateResponse,
    status_code=status.HTTP_200_OK,
    include_in_schema=False,
)
async def estimate_all_fares(
    payload: BatchFareEstimateRequest,
    db: Session = Depends(get_db),
):
    return await booking_service.estimate_all_fares(db, payload)


@router.post(
    "/shared/preview/",
    response_model=SharedFarePreviewResponse,
    status_code=status.HTTP_200_OK,
    summary="Preview shared ride fare split & check matching active pools",
)
@router.post(
    "/shared/preview",
    response_model=SharedFarePreviewResponse,
    status_code=status.HTTP_200_OK,
    include_in_schema=False,
)
async def preview_shared_fare(
    payload: SharedFarePreviewRequest,
    db: Session = Depends(get_db),
):
    return await booking_service.preview_shared_fare(db, payload)


@router.get(
    "/shared/{group_id}/",
    response_model=SharedRideGroupSummary,
    status_code=status.HTTP_200_OK,
    summary="Get shared ride pool manifest and fare distribution",
)
@router.get(
    "/shared/{group_id}",
    response_model=SharedRideGroupSummary,
    status_code=status.HTTP_200_OK,
    include_in_schema=False,
)
def get_shared_pool_summary(
    group_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    from fastapi import HTTPException
    from app.modules.booking import shared_service

    summary = shared_service.serialize_shared_group(db, group_id)
    if not summary:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Shared ride group not found")
    return summary


@router.post(
    "/",
    response_model=BookingResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a new ride booking",
)
@router.post(
    "",
    response_model=BookingResponse,
    status_code=status.HTTP_201_CREATED,
    include_in_schema=False,
)
async def create_booking(
    payload: BookingCreateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return await booking_service.create_booking(db, current_user, payload)


@router.get(
    "/",
    response_model=PaginatedBookingsResponse,
    status_code=status.HTTP_200_OK,
    summary="List bookings with pagination and filtering",
)
@router.get(
    "",
    response_model=PaginatedBookingsResponse,
    status_code=status.HTTP_200_OK,
    include_in_schema=False,
)
def list_bookings(
    status_filter: Optional[str] = Query(default=None, alias="status"),
    search: Optional[str] = Query(default=None),
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return booking_service.list_bookings(
        db,
        current_user=current_user,
        status_filter=status_filter,
        search=search,
        page=page,
        limit=limit,
    )


@router.get(
    "/{booking_id}/",
    response_model=BookingResponse,
    status_code=status.HTTP_200_OK,
    summary="Get booking details",
)
@router.get(
    "/{booking_id}",
    response_model=BookingResponse,
    status_code=status.HTTP_200_OK,
    include_in_schema=False,
)
def get_booking_detail(
    booking_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return booking_service.get_booking_detail(db, booking_id, current_user)


@router.post(
    "/{booking_id}/cancel/",
    response_model=BookingResponse,
    status_code=status.HTTP_200_OK,
    summary="Cancel a ride booking",
)
@router.post(
    "/{booking_id}/cancel",
    response_model=BookingResponse,
    status_code=status.HTTP_200_OK,
    include_in_schema=False,
)
def cancel_booking(
    booking_id: int,
    payload: BookingCancelRequest | None = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return booking_service.cancel_booking(
        db,
        booking_id=booking_id,
        current_user=current_user,
        reason=payload.reason if payload else None,
    )


@router.post(
    "/{booking_id}/accept/",
    response_model=BookingResponse,
    status_code=status.HTTP_200_OK,
    summary="Driver accepts a ride request",
)
@router.post(
    "/{booking_id}/accept",
    response_model=BookingResponse,
    status_code=status.HTTP_200_OK,
    include_in_schema=False,
)
def accept_booking(
    booking_id: int,
    db: Session = Depends(get_db),
    current_driver: User = Depends(require_driver),
):
    return booking_service.accept_booking(
        db, booking_id=booking_id, current_driver=current_driver
    )


@router.post(
    "/{booking_id}/reject/",
    response_model=BookingResponse,
    status_code=status.HTTP_200_OK,
    summary="Driver rejects a ride request",
)
@router.post(
    "/{booking_id}/reject",
    response_model=BookingResponse,
    status_code=status.HTTP_200_OK,
    include_in_schema=False,
)
def reject_booking(
    booking_id: int,
    payload: BookingRejectRequest | None = None,
    db: Session = Depends(get_db),
    current_driver: User = Depends(require_driver),
):
    return booking_service.reject_booking(
        db,
        booking_id=booking_id,
        current_driver=current_driver,
        reason=payload.reason if payload else None,
    )


@router.patch(
    "/{booking_id}/status/",
    response_model=BookingResponse,
    status_code=status.HTTP_200_OK,
    summary="Update booking ride lifecycle status (OTP required for in_progress)",
)
@router.patch(
    "/{booking_id}/status",
    response_model=BookingResponse,
    status_code=status.HTTP_200_OK,
    include_in_schema=False,
)
def update_booking_status(
    booking_id: int,
    payload: BookingStatusUpdateRequest,
    db: Session = Depends(get_db),
    current_driver: User = Depends(require_driver),
):
    return booking_service.update_booking_status(
        db,
        booking_id=booking_id,
        current_user=current_driver,
        new_status=payload.status,
        otp=payload.otp,
    )


@router.get(
    "/{booking_id}/track/",
    response_model=BookingTrackResponse,
    status_code=status.HTTP_200_OK,
    summary="Get live booking and driver tracking information",
)
@router.get(
    "/{booking_id}/track",
    response_model=BookingTrackResponse,
    status_code=status.HTTP_200_OK,
    include_in_schema=False,
)
def track_booking(
    booking_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return booking_service.get_booking_tracking(db, booking_id, current_user)


@router.websocket("/{booking_id}/ws/track")
async def websocket_track_booking(
    websocket: WebSocket,
    booking_id: int,
    token: Optional[str] = Query(default=None),
):
    """Authenticated WebSocket endpoint for real-time booking and driver location streaming."""
    raw_token = token
    if not raw_token:
        auth_header = websocket.headers.get("authorization", "")
        if auth_header.lower().startswith("bearer "):
            raw_token = auth_header[7:].strip()

    if not raw_token:
        await websocket.close(code=1008, reason="Authentication token missing")
        return

    db = SessionLocal()
    try:
        try:
            payload = decode_access_token(raw_token)
            user_id = int(payload.get("sub"))
            jti = payload.get("jti")
        except (jwt.PyJWTError, TypeError, ValueError):
            await websocket.close(code=1008, reason="Invalid or expired token")
            return

        if jti and db.scalar(select(RevokedToken.id).where(RevokedToken.jti == str(jti))) is not None:
            await websocket.close(code=1008, reason="Token has been revoked")
            return

        user = db.get(User, user_id)
        if not user or not user.is_active:
            await websocket.close(code=1008, reason="Unauthorized user")
            return

        booking = db.get(booking_service.Booking, booking_id)
        if not booking:
            await websocket.close(code=1008, reason="Booking not found")
            return

        is_authorized = (
            int(user.role) == int(UserRole.ADMIN)
            or booking.customer_id == user.id
            or booking.driver_id == user.id
        )
        if not is_authorized:
            await websocket.close(code=1008, reason="Not authorized to track this booking")
            return

        await ws_manager.connect_booking(websocket, booking_id)
        try:
            while True:
                db.expire_all()
                booking = db.get(booking_service.Booking, booking_id)
                if not booking:
                    await websocket.send_json({"event": "error", "data": {"message": "Booking not found"}})
                    break

                driver_info = None
                eta = None
                if booking.driver_id:
                    driver = db.get(User, booking.driver_id)
                    if driver:
                        driver_info = {
                            "id": driver.id,
                            "name": driver.full_name,
                            "phone": driver.phone,
                            "latitude": driver.current_latitude,
                            "longitude": driver.current_longitude,
                            "last_updated": driver.last_location_updated_at.isoformat() if driver.last_location_updated_at else None,
                            "rating": driver.rating,
                            "vehicle_model": driver.vehicle_model,
                            "vehicle_plate": driver.vehicle_plate,
                        }
                        if driver.current_latitude is not None and driver.current_longitude is not None:
                            target_lat = booking.pickup_latitude if booking.status in ("driver_assigned", "accepted", "arrived") else booking.dropoff_latitude
                            target_lon = booking.pickup_longitude if booking.status in ("driver_assigned", "accepted", "arrived") else booking.dropoff_longitude
                            _, dur_m, _, _ = booking_service.estimate_road_distance_and_duration(
                                driver.current_latitude, driver.current_longitude, target_lat, target_lon
                            )
                            eta = dur_m

                data = {
                    "booking": {
                        "id": booking.id,
                        "status": booking.status,
                        "pickup_latitude": booking.pickup_latitude,
                        "pickup_longitude": booking.pickup_longitude,
                        "dropoff_latitude": booking.dropoff_latitude,
                        "dropoff_longitude": booking.dropoff_longitude,
                    },
                    "driver": driver_info,
                    "eta_minutes": eta,
                }
                await websocket.send_json({"event": "tracking_snapshot", "data": data})
                if booking.status in ("completed", "cancelled"):
                    await asyncio.sleep(2)
                    break
                await asyncio.sleep(4)
        except WebSocketDisconnect:
            pass
        finally:
            ws_manager.disconnect_booking(websocket, booking_id)
    finally:
        db.close()
