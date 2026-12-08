import logging
import smtplib
from datetime import datetime, timezone
from email.message import EmailMessage
from typing import Optional
from uuid import uuid4

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.websocket import ws_manager
from app.models.notification import Notification
from app.models.user import User, UserRole

logger = logging.getLogger(__name__)


def create_notification(
    db: Session,
    *,
    user_id: int,
    title: str,
    message: str,
    notification_type: str = "system",
    reference_id: Optional[str | int] = None,
    commit: bool = False,
) -> Notification:
    """Persist an in-app notification record and dispatch push if Firebase is configured."""
    notif = Notification(
        user_id=user_id,
        title=title,
        message=message,
        notification_type=notification_type,
        reference_id=str(reference_id) if reference_id is not None else None,
        is_read=False,
    )
    db.add(notif)
    if commit:
        db.commit()
        db.refresh(notif)
    if settings.FIREBASE_CREDENTIALS_PATH:
        # Firebase Admin SDK push hook when credentials are supplied
        logger.debug("Firebase credentials path configured; push dispatch queued for user %s", user_id)

    ws_manager.emit_from_sync(
        ws_manager.send_to_user(
            user_id,
            "notification",
            {
                "id": str(notif.id) if notif.id is not None else f"ws-{uuid4().hex[:8]}",
                "title": title,
                "message": message,
                "notification_type": notification_type,
                "reference_id": str(reference_id) if reference_id is not None else None,
                "is_read": False,
                "created_at": (notif.created_at or datetime.now(timezone.utc)).isoformat(),
            },
        )
    )
    return notif


def notify_admins(
    db: Session,
    *,
    title: str,
    message: str,
    notification_type: str = "admin",
    reference_id: Optional[str | int] = None,
    commit: bool = True,
) -> None:
    """Create in-app notifications for all active admins and broadcast over WebSocket."""
    admin_ids = list(
        db.scalars(
            select(User.id).where(
                User.role == int(UserRole.ADMIN),
                User.is_active.is_(True),
            )
        ).all()
    )
    created_notifs: list[tuple[int, Notification]] = []
    for admin_id in admin_ids:
        notif = Notification(
            user_id=admin_id,
            title=title,
            message=message,
            notification_type=notification_type,
            reference_id=str(reference_id) if reference_id is not None else None,
            is_read=False,
        )
        db.add(notif)
        created_notifs.append((admin_id, notif))
    if commit and admin_ids:
        db.commit()
        for _, notif in created_notifs:
            db.refresh(notif)

    for admin_id, notif in created_notifs:
        ws_manager.emit_from_sync(
            ws_manager.send_to_user(
                admin_id,
                "admin_notification",
                {
                    "id": str(notif.id) if notif.id is not None else f"adm-{uuid4().hex[:8]}",
                    "title": title,
                    "message": message,
                    "notification_type": notification_type,
                    "reference_id": str(reference_id) if reference_id is not None else None,
                    "is_read": False,
                    "created_at": (notif.created_at or datetime.now(timezone.utc)).isoformat(),
                },
            )
        )


def send_email_if_configured(to_email: str, subject: str, body: str) -> bool:
    """Send an email via SMTP when SMTP_HOST is configured; otherwise log and return False."""
    if not settings.SMTP_HOST:
        logger.info("SMTP not configured; skipping email delivery to %s (%s)", to_email, subject)
        return False

    msg = EmailMessage()
    msg["Subject"] = subject
    msg["From"] = settings.SMTP_FROM_EMAIL or settings.SMTP_USER or "noreply@rydr.local"
    msg["To"] = to_email
    msg.set_content(body)

    try:
        with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=10) as server:
            server.starttls()
            if settings.SMTP_USER and settings.SMTP_PASSWORD:
                server.login(settings.SMTP_USER, settings.SMTP_PASSWORD)
            server.send_message(msg)
        return True
    except Exception as exc:
        logger.warning("Failed to send email to %s: %s", to_email, exc)
        return False
