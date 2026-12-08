from typing import Optional

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.core.dependencies import require_admin
from app.db.session import get_db
from app.models.user import User
from app.modules.admin_api import service as admin_api_service
from app.modules.admin_api.schema import (
    AdminDashboardStatsResponse,
    AdminDriverVerifyRequest,
    PaginatedAdminBookingsResponse,
    PaginatedAdminCustomersResponse,
    PaginatedAdminDriversResponse,
    PlatformSettingsResponse,
    PlatformSettingsUpdateRequest,
)
from app.modules.driver.schema import DriverProfileResponse

router = APIRouter(prefix="/admin", tags=["Admin Management"])


@router.get(
    "/drivers/",
    response_model=PaginatedAdminDriversResponse,
    status_code=status.HTTP_200_OK,
    summary="List drivers with search, status filter, and pagination",
)
@router.get(
    "/drivers",
    response_model=PaginatedAdminDriversResponse,
    status_code=status.HTTP_200_OK,
    include_in_schema=False,
)
def list_drivers(
    search: Optional[str] = Query(default=None),
    status_filter: Optional[str] = Query(default=None, alias="status"),
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_admin: User = Depends(require_admin),
):
    return admin_api_service.list_drivers(
        db,
        search=search,
        status_filter=status_filter,
        page=page,
        limit=limit,
    )


@router.patch(
    "/drivers/{driver_id}/verify/",
    response_model=DriverProfileResponse,
    status_code=status.HTTP_200_OK,
    summary="Approve or reject a driver account",
)
@router.patch(
    "/drivers/{driver_id}/verify",
    response_model=DriverProfileResponse,
    status_code=status.HTTP_200_OK,
    include_in_schema=False,
)
def verify_driver(
    driver_id: int,
    payload: AdminDriverVerifyRequest,
    db: Session = Depends(get_db),
    current_admin: User = Depends(require_admin),
):
    return admin_api_service.verify_driver(
        db, driver_id=driver_id, payload=payload
    )


@router.get(
    "/dashboard/",
    response_model=AdminDashboardStatsResponse,
    status_code=status.HTTP_200_OK,
    summary="Get admin dashboard statistics",
)
@router.get(
    "/dashboard",
    response_model=AdminDashboardStatsResponse,
    status_code=status.HTTP_200_OK,
    include_in_schema=False,
)
def get_dashboard(
    db: Session = Depends(get_db),
    current_admin: User = Depends(require_admin),
):
    return admin_api_service.get_dashboard_stats(db, current_admin)


@router.get(
    "/customers/",
    response_model=PaginatedAdminCustomersResponse,
    status_code=status.HTTP_200_OK,
    summary="List customers with search and pagination",
)
@router.get(
    "/customers",
    response_model=PaginatedAdminCustomersResponse,
    status_code=status.HTTP_200_OK,
    include_in_schema=False,
)
def list_customers(
    search: Optional[str] = Query(default=None),
    status_filter: Optional[str] = Query(default=None, alias="status"),
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_admin: User = Depends(require_admin),
):
    return admin_api_service.list_customers(
        db,
        search=search,
        status_filter=status_filter,
        page=page,
        limit=limit,
    )


@router.get(
    "/bookings/",
    response_model=PaginatedAdminBookingsResponse,
    status_code=status.HTTP_200_OK,
    summary="List all bookings for admin",
)
@router.get(
    "/bookings",
    response_model=PaginatedAdminBookingsResponse,
    status_code=status.HTTP_200_OK,
    include_in_schema=False,
)
def list_bookings(
    search: Optional[str] = Query(default=None),
    status_filter: Optional[str] = Query(default=None, alias="status"),
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_admin: User = Depends(require_admin),
):
    return admin_api_service.list_all_bookings(
        db,
        admin_user=current_admin,
        search=search,
        status_filter=status_filter,
        page=page,
        limit=limit,
    )


@router.get(
    "/settings/",
    response_model=PlatformSettingsResponse,
    status_code=status.HTTP_200_OK,
    summary="Get platform settings",
)
@router.get(
    "/settings",
    response_model=PlatformSettingsResponse,
    status_code=status.HTTP_200_OK,
    include_in_schema=False,
)
def get_settings(
    db: Session = Depends(get_db),
    current_admin: User = Depends(require_admin),
):
    return admin_api_service.get_or_create_settings(db)


@router.put(
    "/settings/",
    response_model=PlatformSettingsResponse,
    status_code=status.HTTP_200_OK,
    summary="Update platform settings",
)
@router.put(
    "/settings",
    response_model=PlatformSettingsResponse,
    status_code=status.HTTP_200_OK,
    include_in_schema=False,
)
def update_settings(
    payload: PlatformSettingsUpdateRequest,
    db: Session = Depends(get_db),
    current_admin: User = Depends(require_admin),
):
    return admin_api_service.update_settings(db, payload)


@router.patch(
    "/customers/{user_id}/status/",
    status_code=status.HTTP_200_OK,
    summary="Activate or block a customer/user account",
)
@router.patch(
    "/customers/{user_id}/status",
    status_code=status.HTTP_200_OK,
    include_in_schema=False,
)
def toggle_customer_status(
    user_id: int,
    payload: dict,
    db: Session = Depends(get_db),
    current_admin: User = Depends(require_admin),
):
    from fastapi import HTTPException
    from app.modules.auth.service import serialize_auth_user

    target = db.get(User, user_id)
    if not target:
        raise HTTPException(status_code=404, detail="User not found")
    if target.id == current_admin.id:
        raise HTTPException(status_code=400, detail="Cannot deactivate your own admin account")
    is_active = payload.get("is_active")
    if is_active is None:
        target.is_active = not target.is_active
    else:
        target.is_active = bool(is_active)
    db.commit()
    db.refresh(target)
    return serialize_auth_user(target)


@router.patch(
    "/support/tickets/{ticket_id}/",
    status_code=status.HTTP_200_OK,
    summary="Update support ticket status and admin reply/notes",
)
@router.patch(
    "/support/tickets/{ticket_id}",
    status_code=status.HTTP_200_OK,
    include_in_schema=False,
)
def update_support_ticket(
    ticket_id: int,
    payload: dict,
    db: Session = Depends(get_db),
    current_admin: User = Depends(require_admin),
):
    from fastapi import HTTPException
    from app.models.support_ticket import SupportTicket
    from app.services.notifications import create_notification

    ticket = db.get(SupportTicket, ticket_id)
    if not ticket:
        raise HTTPException(status_code=404, detail="Support ticket not found")

    if "status" in payload and payload["status"]:
        allowed_statuses = {"open", "in_progress", "resolved", "closed"}
        new_status = str(payload["status"]).strip().lower()
        if new_status not in allowed_statuses:
            raise HTTPException(status_code=400, detail="Invalid ticket status")
        ticket.status = new_status

    if "admin_notes" in payload:
        ticket.admin_notes = str(payload["admin_notes"]).strip() if payload["admin_notes"] is not None else None

    create_notification(
        db,
        user_id=ticket.user_id,
        title="Support Ticket Updated",
        message=f"Ticket #{ticket.id} ({ticket.subject}) is now {ticket.status}.",
        notification_type="support",
        reference_id=ticket.id,
    )
    db.commit()
    db.refresh(ticket)
    return ticket
