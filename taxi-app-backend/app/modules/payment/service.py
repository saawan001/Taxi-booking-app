import hashlib
import hmac
from datetime import datetime, timezone
from decimal import Decimal
from typing import Any, Dict, Optional
from uuid import uuid4

import httpx
from fastapi import HTTPException, status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.websocket import ws_manager
from app.models.booking import Booking
from app.models.payment import PaymentTransaction
from app.models.platform_setting import PlatformSetting
from app.models.user import User, UserRole
from app.modules.payment import finance_service
from app.modules.payment.schema import (
    CreatePaymentOrderRequest,
    RefundPaymentRequest,
    VerifyPaymentRequest,
    WalletTopupRequest,
)
from app.services.notifications import create_notification

_ONLINE_METHODS = {"razorpay", "card", "upi", "netbanking", "online"}


def _razorpay_configured() -> bool:
    return (
        settings.PAYMENT_GATEWAY.lower() == "razorpay"
        and bool(settings.RAZORPAY_KEY_ID)
        and bool(settings.RAZORPAY_KEY_SECRET)
    )


async def create_payment_order(
    db: Session,
    *,
    current_user: User,
    payload: CreatePaymentOrderRequest,
) -> Dict[str, Any]:
    booking = db.get(Booking, payload.booking_id)
    if not booking:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Booking not found",
        )

    is_admin = int(current_user.role) == int(UserRole.ADMIN)
    if not is_admin and booking.customer_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not authorized to pay for this booking",
        )

    if booking.status == "cancelled":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot create payment order for a cancelled booking",
        )

    if booking.payment_status == "paid":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Booking has already been paid",
        )

    amount = round(float(booking.final_fare), 2)
    if payload.amount is not None and abs(payload.amount - amount) > 0.5:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Payment amount must match booking fare ({amount})",
        )

    method = payload.method.strip().lower()
    if method not in _ONLINE_METHODS | {"wallet", "cash"}:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unsupported payment method. Use razorpay, card, upi, wallet, or cash",
        )

    if method == "wallet":
        if float(current_user.wallet_balance or 0) < amount:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Insufficient wallet balance",
            )
        order_id = f"wlt_ord_{uuid4().hex[:14]}"
        tx = PaymentTransaction(
            booking_id=booking.id,
            user_id=booking.customer_id,
            order_id=order_id,
            amount=amount,
            currency="INR",
            method="wallet",
            gateway="wallet",
            status="created",
        )
        db.add(tx)
        db.commit()
        db.refresh(tx)
        return {
            "order_id": tx.order_id,
            "amount": tx.amount,
            "currency": tx.currency,
            "method": tx.method,
            "gateway": tx.gateway,
            "booking_id": tx.booking_id,
            "key_id": None,
            "status": tx.status,
        }

    if method == "cash":
        existing_cash = db.execute(
            select(PaymentTransaction).where(
                PaymentTransaction.booking_id == booking.id,
                PaymentTransaction.gateway == "cash",
                PaymentTransaction.status == "pending",
            )
        ).scalar_one_or_none()
        if existing_cash:
            return {
                "order_id": existing_cash.order_id,
                "amount": existing_cash.amount,
                "currency": existing_cash.currency,
                "method": existing_cash.method,
                "gateway": existing_cash.gateway,
                "booking_id": existing_cash.booking_id,
                "key_id": None,
                "status": existing_cash.status,
            }
        order_id = f"csh_ord_{uuid4().hex[:14]}"
        tx = PaymentTransaction(
            booking_id=booking.id,
            user_id=booking.customer_id,
            driver_id=booking.driver_id,
            order_id=order_id,
            amount=amount,
            currency="INR",
            method="cash",
            gateway="cash",
            status="pending",
        )
        db.add(tx)
        booking.preferred_payment_method = "cash"
        db.commit()
        db.refresh(tx)
        return {
            "order_id": tx.order_id,
            "amount": tx.amount,
            "currency": tx.currency,
            "method": tx.method,
            "gateway": tx.gateway,
            "booking_id": tx.booking_id,
            "key_id": None,
            "status": tx.status,
        }

    # Online payment gateway path
    if not _razorpay_configured():
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=(
                "Online payment gateway credentials are not configured. "
                "Set PAYMENT_GATEWAY=razorpay, RAZORPAY_KEY_ID, and RAZORPAY_KEY_SECRET in .env "
                "(or use 'wallet' or 'cash' payment method)."
            ),
        )

    async with httpx.AsyncClient(timeout=10.0) as client:
        resp = await client.post(
            "https://api.razorpay.com/v1/orders",
            auth=(settings.RAZORPAY_KEY_ID, settings.RAZORPAY_KEY_SECRET),
            json={
                "amount": int(round(amount * 100)),
                "currency": "INR",
                "receipt": f"booking_{booking.id}",
            },
        )
    if resp.status_code not in (200, 201):
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Payment gateway failed to create order",
        )

    rzp_order = resp.json()
    tx = PaymentTransaction(
        booking_id=booking.id,
        user_id=booking.customer_id,
        order_id=rzp_order["id"],
        amount=amount,
        currency=rzp_order.get("currency", "INR"),
        method=method,
        gateway="razorpay",
        status="created",
    )
    db.add(tx)
    db.commit()
    db.refresh(tx)
    return {
        "order_id": tx.order_id,
        "amount": tx.amount,
        "currency": tx.currency,
        "method": tx.method,
        "gateway": tx.gateway,
        "booking_id": tx.booking_id,
        "key_id": settings.RAZORPAY_KEY_ID,
        "status": tx.status,
    }


def _credit_driver_for_booking(db: Session, booking: Booking, amount: float) -> None:
    """Credit driver's wallet_balance minus platform commission when payment is verified."""
    if not booking.driver_id or amount <= 0:
        return
    driver = db.execute(
        select(User).where(User.id == booking.driver_id).with_for_update()
    ).scalar_one_or_none()
    if not driver:
        return
    setting = db.execute(select(PlatformSetting).limit(1)).scalar_one_or_none()
    commission_pct = float(setting.base_commission_percentage) if setting else 15.0
    driver_share = Decimal(str(round(amount * max(0.0, 1.0 - commission_pct / 100.0), 2)))
    driver.wallet_balance = Decimal(str(driver.wallet_balance or 0)) + driver_share


def verify_payment(
    db: Session,
    *,
    current_user: User,
    payload: VerifyPaymentRequest,
) -> PaymentTransaction:
    tx = db.execute(
        select(PaymentTransaction)
        .where(
            PaymentTransaction.order_id == payload.order_id,
            PaymentTransaction.booking_id == payload.booking_id,
        )
        .with_for_update()
    ).scalar_one_or_none()
    if not tx:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Payment order not found",
        )

    booking = db.execute(
        select(Booking).where(Booking.id == tx.booking_id).with_for_update()
    ).scalar_one_or_none()
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found")

    is_admin = int(current_user.role) == int(UserRole.ADMIN)
    is_owner = tx.user_id == current_user.id
    is_assigned_driver = booking.driver_id == current_user.id

    if tx.status == "paid":
        return tx
    if booking.payment_status == "paid":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Payment has already been completed for this booking",
        )

    if tx.gateway == "wallet":
        if not (is_owner or is_admin):
            raise HTTPException(status_code=403, detail="Not authorized to verify this wallet payment")
        payer = db.execute(
            select(User).where(User.id == tx.user_id).with_for_update()
        ).scalar_one_or_none()
        if not payer or Decimal(str(payer.wallet_balance)) < Decimal(str(tx.amount)):
            raise HTTPException(status_code=400, detail="Insufficient wallet balance")
        payer.wallet_balance = Decimal(str(payer.wallet_balance)) - Decimal(str(tx.amount))
        tx.payment_id = payload.payment_id or f"wlt_pay_{uuid4().hex[:12]}"
        tx.status = "paid"
        booking.payment_status = "paid"
        finance_service.apply_ride_commission(
            db, tx=tx, booking=booking, is_cash=False, actor_id=current_user.id
        )
        finance_service.record_audit_log(
            db,
            action="wallet_payment_verified",
            amount=float(tx.amount),
            actor_id=current_user.id,
            driver_id=booking.driver_id,
            booking_id=booking.id,
            transaction_id=tx.id,
            details=f"Wallet payment ₹{tx.amount:.2f} verified",
        )

    elif tx.gateway == "cash":
        if not (is_assigned_driver or is_admin):
            raise HTTPException(
                status_code=403,
                detail="Only the assigned driver or admin can confirm cash payment",
            )
        tx.payment_id = payload.payment_id or f"csh_pay_{uuid4().hex[:12]}"
        tx.status = "paid"
        tx.confirmed_by_driver_id = current_user.id
        tx.confirmed_at = datetime.now(timezone.utc)
        booking.payment_status = "paid"
        finance_service.apply_ride_commission(
            db, tx=tx, booking=booking, is_cash=True, actor_id=current_user.id
        )
        finance_service.record_audit_log(
            db,
            action="cash_payment_confirmed",
            amount=float(tx.amount),
            actor_id=current_user.id,
            driver_id=booking.driver_id,
            booking_id=booking.id,
            transaction_id=tx.id,
            details=f"Cash payment ₹{tx.amount:.2f} confirmed",
        )

    elif tx.gateway == "razorpay":
        if not (is_owner or is_admin):
            raise HTTPException(status_code=403, detail="Not authorized to verify this payment")
        if not _razorpay_configured():
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Payment gateway credentials are not configured for signature verification",
            )
        if not payload.payment_id or not payload.signature:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="payment_id and signature are required to verify gateway payment",
            )
        expected_sig = hmac.new(
            settings.RAZORPAY_KEY_SECRET.encode("utf-8"),
            f"{payload.order_id}|{payload.payment_id}".encode("utf-8"),
            hashlib.sha256,
        ).hexdigest()
        if not hmac.compare_digest(expected_sig, payload.signature):
            tx.status = "failed"
            finance_service.record_audit_log(
                db,
                action="online_payment_failed",
                amount=float(tx.amount),
                actor_id=current_user.id,
                driver_id=booking.driver_id,
                booking_id=booking.id,
                transaction_id=tx.id,
                details="Invalid Razorpay signature",
            )
            db.commit()
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid payment signature",
            )
        tx.payment_id = payload.payment_id
        tx.signature = payload.signature
        tx.status = "paid"
        booking.payment_status = "paid"
        finance_service.apply_ride_commission(
            db, tx=tx, booking=booking, is_cash=False, actor_id=current_user.id
        )
        finance_service.record_audit_log(
            db,
            action="online_payment_verified",
            amount=float(tx.amount),
            actor_id=current_user.id,
            driver_id=booking.driver_id,
            booking_id=booking.id,
            transaction_id=tx.id,
            details=f"Razorpay payment {payload.payment_id} verified",
        )

    create_notification(
        db,
        user_id=tx.user_id,
        title="Payment Successful",
        message=f"Payment of {tx.amount:.2f} {tx.currency} for booking #{tx.booking_id} was verified.",
        notification_type="payment",
        reference_id=tx.booking_id,
    )
    db.commit()
    db.refresh(tx)

    ws_manager.emit_from_sync(
        ws_manager.send_to_user(
            tx.user_id,
            "payment_verified",
            {"booking_id": tx.booking_id, "order_id": tx.order_id, "status": tx.status},
        )
    )
    return tx


def list_payment_history(
    db: Session,
    *,
    current_user: User,
    status_filter: Optional[str] = None,
    page: int = 1,
    limit: int = 20,
) -> Dict[str, Any]:
    filters = []
    role = int(current_user.role)
    if role == int(UserRole.CUSTOMER):
        filters.append(PaymentTransaction.user_id == current_user.id)
    elif role == int(UserRole.RIDER):
        driver_booking_ids = select(Booking.id).where(Booking.driver_id == current_user.id)
        filters.append(PaymentTransaction.booking_id.in_(driver_booking_ids))

    if status_filter and status_filter.strip():
        filters.append(PaymentTransaction.status == status_filter.strip().lower())

    total = db.scalar(select(func.count(PaymentTransaction.id)).where(*filters)) or 0
    offset = (page - 1) * limit
    items = list(
        db.scalars(
            select(PaymentTransaction)
            .where(*filters)
            .order_by(PaymentTransaction.id.desc())
            .offset(offset)
            .limit(limit)
        ).all()
    )
    return {"results": items, "count": total}


async def refund_payment(
    db: Session,
    *,
    current_user: User,
    payload: RefundPaymentRequest,
) -> PaymentTransaction:
    ident = payload.payment_id.strip()
    conditions = [
        PaymentTransaction.payment_id == ident,
        PaymentTransaction.order_id == ident,
    ]
    if ident.isdigit():
        conditions.append(PaymentTransaction.id == int(ident))

    tx = db.execute(select(PaymentTransaction).where(or_(*conditions))).scalar_one_or_none()
    if not tx:
        raise HTTPException(status_code=404, detail="Payment transaction not found")

    is_admin = int(current_user.role) == int(UserRole.ADMIN)
    if not is_admin and tx.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not authorized to refund this payment")

    if tx.status == "refunded":
        raise HTTPException(status_code=400, detail="Payment has already been refunded")
    if tx.status != "paid":
        raise HTTPException(status_code=400, detail="Only paid transactions can be refunded")

    booking = db.get(Booking, tx.booking_id)

    if tx.gateway == "wallet":
        payer = db.get(User, tx.user_id)
        if payer:
            payer.wallet_balance = Decimal(str(payer.wallet_balance)) + Decimal(str(tx.amount))
        tx.refund_id = f"wlt_rfnd_{uuid4().hex[:12]}"
    elif tx.gateway == "cash":
        if not is_admin:
            raise HTTPException(status_code=403, detail="Admin authorization required for cash refund")
        tx.refund_id = f"csh_rfnd_{uuid4().hex[:12]}"
    elif tx.gateway == "razorpay":
        if not _razorpay_configured():
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Payment gateway credentials are not configured for refunds",
            )
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.post(
                f"https://api.razorpay.com/v1/payments/{tx.payment_id}/refund",
                auth=(settings.RAZORPAY_KEY_ID, settings.RAZORPAY_KEY_SECRET),
                json={"amount": int(round(tx.amount * 100))},
            )
        if resp.status_code not in (200, 201):
            raise HTTPException(status_code=502, detail="Payment gateway refund failed")
        tx.refund_id = resp.json().get("id")

    tx.status = "refunded"
    tx.refund_reason = payload.reason.strip() if payload.reason else None
    tx.refunded_at = datetime.now(timezone.utc)
    if booking:
        booking.payment_status = "refunded"

    finance_service.record_audit_log(
        db,
        action="payment_refunded",
        amount=float(tx.amount),
        actor_id=current_user.id,
        driver_id=tx.driver_id,
        booking_id=tx.booking_id,
        transaction_id=tx.id,
        details=tx.refund_reason or f"Refunded {tx.amount:.2f} {tx.currency}",
    )

    create_notification(
        db,
        user_id=tx.user_id,
        title="Payment Refunded",
        message=f"Refund of {tx.amount:.2f} {tx.currency} for booking #{tx.booking_id} was processed.",
        notification_type="payment",
        reference_id=tx.booking_id,
    )
    db.commit()
    db.refresh(tx)
    return tx


def topup_wallet(db: Session, *, current_user: User, payload: WalletTopupRequest) -> Dict[str, Any]:
    user = db.execute(select(User).where(User.id == current_user.id).with_for_update()).scalar_one()
    added = Decimal(str(round(payload.amount, 2)))
    user.wallet_balance = Decimal(str(user.wallet_balance or 0)) + added
    create_notification(
        db,
        user_id=user.id,
        title="Wallet Topped Up",
        message=f"{float(added):.2f} INR added to your wallet.",
        notification_type="payment",
    )
    db.commit()
    db.refresh(user)
    return {
        "wallet_balance": float(user.wallet_balance),
        "added_amount": float(added),
        "currency": "INR",
    }


def get_payment_receipt(db: Session, *, transaction_id: int, current_user: User) -> Dict[str, Any]:
    tx = db.get(PaymentTransaction, transaction_id)
    if not tx:
        raise HTTPException(status_code=404, detail="Payment transaction not found")
    booking = db.get(Booking, tx.booking_id)
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found")

    is_admin = int(current_user.role) == int(UserRole.ADMIN)
    if not (is_admin or tx.user_id == current_user.id or booking.driver_id == current_user.id):
        raise HTTPException(status_code=403, detail="Not authorized to view this receipt")

    customer = db.get(User, booking.customer_id)
    driver = db.get(User, booking.driver_id) if booking.driver_id else None
    return {
        "transaction_id": tx.id,
        "order_id": tx.order_id,
        "payment_id": tx.payment_id,
        "booking_id": booking.id,
        "customer_name": customer.full_name if customer else "Customer",
        "driver_name": driver.full_name if driver else None,
        "pickup_address": booking.pickup_address,
        "dropoff_address": booking.dropoff_address,
        "distance_km": booking.distance_km,
        "duration_minutes": booking.duration_minutes,
        "base_fare": booking.base_fare,
        "additional_charges": booking.additional_charges,
        "discount": booking.discount,
        "amount_paid": float(tx.amount),
        "currency": tx.currency,
        "method": tx.method,
        "gateway": tx.gateway,
        "status": tx.status,
        "paid_at": tx.updated_at or tx.created_at,
    }
