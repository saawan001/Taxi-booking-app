from collections import defaultdict
from datetime import datetime, timedelta, timezone
from decimal import Decimal
from typing import Any, Dict, List, Optional
from uuid import uuid4

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.websocket import ws_manager
from app.models.booking import Booking
from app.models.commission_settlement import CommissionSettlement
from app.models.driver_expense import DriverExpense
from app.models.financial_audit_log import FinancialAuditLog
from app.models.payment import PaymentTransaction
from app.models.platform_setting import PlatformSetting
from app.models.user import User, UserRole
from app.services.notifications import create_notification, notify_admins


def get_commission_rate(db: Session) -> float:
    setting = db.execute(select(PlatformSetting).limit(1)).scalar_one_or_none()
    return float(setting.base_commission_percentage) if setting else 15.0


def record_audit_log(
    db: Session,
    *,
    action: str,
    amount: float = 0.0,
    actor_id: Optional[int] = None,
    driver_id: Optional[int] = None,
    booking_id: Optional[int] = None,
    transaction_id: Optional[int] = None,
    settlement_id: Optional[int] = None,
    details: Optional[str] = None,
) -> FinancialAuditLog:
    entry = FinancialAuditLog(
        actor_id=actor_id,
        driver_id=driver_id,
        booking_id=booking_id,
        transaction_id=transaction_id,
        settlement_id=settlement_id,
        action=action,
        amount=round(float(amount), 2),
        details=details,
    )
    db.add(entry)
    return entry


def apply_ride_commission(
    db: Session,
    *,
    tx: PaymentTransaction,
    booking: Booking,
    is_cash: bool,
    actor_id: Optional[int] = None,
) -> None:
    """Idempotently calculate platform commission & driver earning once per ride."""
    if tx.commission_recorded:
        return

    already_recorded = db.execute(
        select(PaymentTransaction.id).where(
            PaymentTransaction.booking_id == booking.id,
            PaymentTransaction.commission_recorded.is_(True),
            PaymentTransaction.id != tx.id,
        )
    ).scalar_one_or_none()
    if already_recorded is not None:
        return

    amount = round(float(tx.amount or booking.final_fare or 0.0), 2)
    if amount <= 0:
        return

    rate = get_commission_rate(db)
    commission = round(amount * max(0.0, rate) / 100.0, 2)
    driver_earning = round(max(0.0, amount - commission), 2)

    tx.driver_id = booking.driver_id
    tx.commission_rate = rate
    tx.platform_commission = commission
    tx.driver_earning = driver_earning
    tx.commission_recorded = True

    if booking.driver_id:
        driver = db.execute(
            select(User).where(User.id == booking.driver_id).with_for_update()
        ).scalar_one_or_none()
        if driver:
            if is_cash:
                # Driver collected 100% cash from customer; platform commission is owed to admin
                driver.commission_due = Decimal(str(driver.commission_due or 0)) + Decimal(str(commission))
            else:
                # Platform collected online/wallet; credit net earning to driver wallet
                driver.wallet_balance = Decimal(str(driver.wallet_balance or 0)) + Decimal(str(driver_earning))

    record_audit_log(
        db,
        action="commission_recorded",
        amount=commission,
        actor_id=actor_id,
        driver_id=booking.driver_id,
        booking_id=booking.id,
        transaction_id=tx.id,
        details=f"Mode={'cash' if is_cash else tx.gateway}; Fare=₹{amount:.2f}; Rate={rate:.1f}%; Commission=₹{commission:.2f}; DriverNet=₹{driver_earning:.2f}",
    )


def confirm_cash_payment(
    db: Session,
    *,
    current_user: User,
    booking_id: int,
    amount_received: Optional[float] = None,
    notes: Optional[str] = None,
) -> Dict[str, Any]:
    """Driver (or Admin) confirms cash received from passenger for a completed/in-progress ride."""
    booking = db.execute(
        select(Booking).where(Booking.id == booking_id).with_for_update()
    ).scalar_one_or_none()
    if not booking:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Booking not found")

    is_admin = int(current_user.role) == int(UserRole.ADMIN)
    is_assigned_driver = booking.driver_id == current_user.id
    if not (is_assigned_driver or is_admin):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only the assigned driver or admin can confirm cash payment",
        )

    if booking.status not in ("in_progress", "completed"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cash payment can only be confirmed for an in-progress or completed ride",
        )

    expected_fare = round(float(booking.final_fare or 0.0), 2)
    if amount_received is not None and abs(float(amount_received) - expected_fare) > 0.5:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Confirmed cash amount must match ride fare (₹{expected_fare:.2f})",
        )

    tx = db.execute(
        select(PaymentTransaction)
        .where(
            PaymentTransaction.booking_id == booking.id,
            PaymentTransaction.gateway == "cash",
        )
        .order_by(PaymentTransaction.id.desc())
        .with_for_update()
    ).scalar_one_or_none()

    if booking.payment_status == "paid" and tx and tx.status == "paid":
        return {
            "booking_id": booking.id,
            "transaction_id": tx.id,
            "order_id": tx.order_id,
            "amount": tx.amount,
            "platform_commission": tx.platform_commission,
            "driver_earning": tx.driver_earning,
            "status": tx.status,
            "confirmed_at": tx.confirmed_at,
        }

    if not tx:
        tx = PaymentTransaction(
            booking_id=booking.id,
            user_id=booking.customer_id,
            driver_id=booking.driver_id,
            order_id=f"csh_ord_{uuid4().hex[:14]}",
            amount=expected_fare,
            currency="INR",
            method="cash",
            gateway="cash",
            status="pending",
        )
        db.add(tx)
        db.flush()

    now = datetime.now(timezone.utc)
    tx.payment_id = tx.payment_id or f"csh_pay_{uuid4().hex[:12]}"
    tx.status = "paid"
    tx.confirmed_by_driver_id = current_user.id
    tx.confirmed_at = now
    booking.payment_status = "paid"
    booking.preferred_payment_method = "cash"

    apply_ride_commission(db, tx=tx, booking=booking, is_cash=True, actor_id=current_user.id)

    record_audit_log(
        db,
        action="cash_payment_confirmed",
        amount=expected_fare,
        actor_id=current_user.id,
        driver_id=booking.driver_id,
        booking_id=booking.id,
        transaction_id=tx.id,
        details=notes or f"Driver #{current_user.id} confirmed ₹{expected_fare:.2f} cash received",
    )

    create_notification(
        db,
        user_id=booking.customer_id,
        title="Cash Payment Confirmed",
        message=f"Your ₹{expected_fare:.2f} cash payment for ride #{booking.id} has been confirmed.",
        notification_type="payment",
        reference_id=booking.id,
    )
    notify_admins(
        db,
        title="Driver Confirmed Cash Payment",
        message=(
            f"Driver #{booking.driver_id} confirmed ₹{expected_fare:.2f} cash for ride #{booking.id}. "
            f"Platform commission ₹{tx.platform_commission:.2f} added to driver's due balance."
        ),
        notification_type="payment",
        reference_id=booking.id,
        commit=False,
    )

    db.commit()
    db.refresh(tx)

    ws_manager.emit_from_sync(
        ws_manager.broadcast_to_admins(
            "payment_confirmed",
            {
                "booking_id": booking.id,
                "driver_id": booking.driver_id,
                "amount": tx.amount,
                "platform_commission": tx.platform_commission,
                "method": "cash",
            },
        )
    )
    ws_manager.emit_from_sync(
        ws_manager.send_to_user(
            booking.customer_id,
            "booking_status_updated",
            {"booking": {"id": booking.id, "payment_status": "paid", "status": booking.status}},
        )
    )

    return {
        "booking_id": booking.id,
        "transaction_id": tx.id,
        "order_id": tx.order_id,
        "amount": tx.amount,
        "platform_commission": tx.platform_commission,
        "driver_earning": tx.driver_earning,
        "status": tx.status,
        "confirmed_at": tx.confirmed_at,
    }


def settle_driver_commission(
    db: Session,
    *,
    driver: User,
    amount: float,
    method: str,
    actor: User,
    reference_id: Optional[str] = None,
    notes: Optional[str] = None,
) -> CommissionSettlement:
    """Settle a driver's outstanding platform commission via wallet, online, or admin-approved method."""
    locked_driver = db.execute(
        select(User).where(User.id == driver.id).with_for_update()
    ).scalar_one_or_none()
    if not locked_driver:
        raise HTTPException(status_code=404, detail="Driver not found")

    due = round(float(locked_driver.commission_due or 0.0), 2)
    settle_amt = round(float(amount), 2)
    if settle_amt <= 0:
        raise HTTPException(status_code=400, detail="Settlement amount must be positive")
    if due <= 0:
        raise HTTPException(status_code=400, detail="No outstanding commission due")
    if settle_amt > due + 0.01:
        raise HTTPException(
            status_code=400,
            detail=f"Settlement amount (₹{settle_amt:.2f}) exceeds outstanding commission (₹{due:.2f})",
        )
    settle_amt = min(settle_amt, due)

    norm_method = method.strip().lower()
    if norm_method not in {"wallet", "online", "cash_to_admin", "bank_transfer"}:
        raise HTTPException(
            status_code=400,
            detail="Unsupported settlement method. Use wallet, online, cash_to_admin, or bank_transfer",
        )

    is_admin = int(actor.role) == int(UserRole.ADMIN)
    if norm_method in {"cash_to_admin", "bank_transfer"} and not is_admin:
        # Drivers can request offline settlement or settle instantly via wallet/online
        pass

    if norm_method == "wallet":
        bal = Decimal(str(locked_driver.wallet_balance or 0))
        if bal < Decimal(str(settle_amt)):
            raise HTTPException(
                status_code=400,
                detail=f"Insufficient driver wallet balance (₹{float(bal):.2f}) to settle ₹{settle_amt:.2f}",
            )
        locked_driver.wallet_balance = bal - Decimal(str(settle_amt))

    locked_driver.commission_due = max(
        Decimal("0.00"),
        Decimal(str(locked_driver.commission_due or 0)) - Decimal(str(settle_amt)),
    )

    settlement = CommissionSettlement(
        driver_id=locked_driver.id,
        amount=settle_amt,
        method=norm_method,
        reference_id=reference_id or f"stl_{uuid4().hex[:14]}",
        status="completed",
        approved_by=actor.id if is_admin else None,
        notes=notes,
    )
    db.add(settlement)
    db.flush()

    record_audit_log(
        db,
        action="commission_settled",
        amount=settle_amt,
        actor_id=actor.id,
        driver_id=locked_driver.id,
        settlement_id=settlement.id,
        details=f"Method={norm_method}; Settled=₹{settle_amt:.2f}; RemainingDue=₹{float(locked_driver.commission_due):.2f}",
    )

    notify_admins(
        db,
        title="Driver Commission Settled",
        message=f"Driver {locked_driver.full_name} settled ₹{settle_amt:.2f} via {norm_method}. Remaining due: ₹{float(locked_driver.commission_due):.2f}.",
        notification_type="payment",
        reference_id=settlement.id,
        commit=False,
    )
    if actor.id != locked_driver.id:
        create_notification(
            db,
            user_id=locked_driver.id,
            title="Commission Settlement Recorded",
            message=f"Admin recorded your ₹{settle_amt:.2f} commission settlement. Remaining due: ₹{float(locked_driver.commission_due):.2f}.",
            notification_type="payment",
            reference_id=settlement.id,
        )

    db.commit()
    db.refresh(settlement)
    return settlement


def get_driver_financial_summary(db: Session, driver: User) -> Dict[str, Any]:
    """Return complete driver financial metrics, pending cash rides, and settlement history."""
    rate = get_commission_rate(db)
    bookings = list(
        db.scalars(
            select(Booking)
            .where(Booking.driver_id == driver.id)
            .order_by(Booking.id.desc())
        ).all()
    )
    completed = [b for b in bookings if b.status == "completed"]

    txs = list(
        db.scalars(
            select(PaymentTransaction)
            .where(PaymentTransaction.driver_id == driver.id)
            .order_by(PaymentTransaction.id.desc())
        ).all()
    )
    paid_tx_by_booking: Dict[int, PaymentTransaction] = {}
    for tx in txs:
        if tx.status == "paid" and tx.booking_id not in paid_tx_by_booking:
            paid_tx_by_booking[tx.booking_id] = tx

    total_cash_collected = 0.0
    total_online_earnings = 0.0
    total_online_gross = 0.0
    total_commission_payable = 0.0
    pending_cash_rides: List[Dict[str, Any]] = []

    now = datetime.now(timezone.utc)
    start_of_day = now.replace(hour=0, minute=0, second=0, microsecond=0)
    start_of_week = start_of_day - timedelta(days=start_of_day.weekday())
    start_of_month = start_of_day.replace(day=1)
    daily_earnings = 0.0
    weekly_earnings = 0.0
    monthly_earnings = 0.0

    for b in completed:
        fare = float(b.final_fare or 0.0)
        ts = b.completed_at or b.updated_at or b.created_at
        if ts:
            if ts.tzinfo is None:
                ts = ts.replace(tzinfo=timezone.utc)
            if ts >= start_of_day:
                daily_earnings += fare
            if ts >= start_of_week:
                weekly_earnings += fare
            if ts >= start_of_month:
                monthly_earnings += fare

    for b in bookings:
        if b.status in ("in_progress", "completed") and (b.preferred_payment_method or "cash") == "cash" and b.payment_status != "paid":
            pending_cash_rides.append(
                {
                    "booking_id": b.id,
                    "pickup_address": b.pickup_address,
                    "dropoff_address": b.dropoff_address,
                    "final_fare": round(float(b.final_fare or 0.0), 2),
                    "status": b.status,
                    "payment_status": b.payment_status,
                }
            )

    for tx in txs:
        if tx.status != "paid":
            continue
        if tx.gateway == "cash":
            total_cash_collected += float(tx.amount or 0.0)
        else:
            total_online_gross += float(tx.amount or 0.0)
            total_online_earnings += float(tx.driver_earning or tx.amount or 0.0)
        total_commission_payable += float(tx.platform_commission or 0.0)

    expenses = list(
        db.scalars(
            select(DriverExpense)
            .where(DriverExpense.driver_id == driver.id)
            .order_by(DriverExpense.expense_date.desc(), DriverExpense.id.desc())
            .limit(50)
        ).all()
    )
    fuel_expenses = sum(float(e.amount) for e in expenses if e.category == "fuel")
    maintenance_expenses = sum(float(e.amount) for e in expenses if e.category == "maintenance")
    other_expenses = sum(float(e.amount) for e in expenses if e.category not in ("fuel", "maintenance"))
    total_expenses = fuel_expenses + maintenance_expenses + other_expenses

    gross_revenue = total_cash_collected + total_online_gross
    net_profit = round(gross_revenue - total_commission_payable - total_expenses, 2)

    settlements = list(
        db.scalars(
            select(CommissionSettlement)
            .where(CommissionSettlement.driver_id == driver.id)
            .order_by(CommissionSettlement.id.desc())
            .limit(30)
        ).all()
    )

    return {
        "completed_rides": len(completed),
        "daily_earnings": round(daily_earnings, 2),
        "weekly_earnings": round(weekly_earnings, 2),
        "monthly_earnings": round(monthly_earnings, 2),
        "total_cash_collected": round(total_cash_collected, 2),
        "total_online_earnings": round(total_online_earnings, 2),
        "total_commission_payable": round(total_commission_payable, 2),
        "outstanding_commission": round(float(driver.commission_due or 0.0), 2),
        "wallet_balance": round(float(driver.wallet_balance or 0.0), 2),
        "commission_rate": rate,
        "fuel_expenses": round(fuel_expenses, 2),
        "maintenance_expenses": round(maintenance_expenses, 2),
        "other_expenses": round(other_expenses, 2),
        "total_expenses": round(total_expenses, 2),
        "net_profit": net_profit,
        "pending_cash_rides": pending_cash_rides,
        "expenses": [
            {
                "id": e.id,
                "category": e.category,
                "amount": round(float(e.amount), 2),
                "notes": e.notes,
                "expense_date": e.expense_date,
                "created_at": e.created_at,
            }
            for e in expenses
        ],
        "settlements": [
            {
                "id": s.id,
                "driver_id": s.driver_id,
                "amount": round(float(s.amount), 2),
                "method": s.method,
                "reference_id": s.reference_id,
                "status": s.status,
                "notes": s.notes,
                "created_at": s.created_at,
            }
            for s in settlements
        ],
        "recent_transactions": [
            {
                "id": tx.id,
                "booking_id": tx.booking_id,
                "amount": round(float(tx.amount), 2),
                "platform_commission": round(float(tx.platform_commission or 0.0), 2),
                "driver_earning": round(float(tx.driver_earning or 0.0), 2),
                "method": tx.method,
                "gateway": tx.gateway,
                "status": tx.status,
                "confirmed_at": tx.confirmed_at,
                "created_at": tx.created_at,
            }
            for tx in txs[:25]
        ],
    }


def get_admin_financial_overview(db: Session) -> Dict[str, Any]:
    """Return full platform revenue, cash vs online split, commissions, driver reports, and audit logs."""
    rate = get_commission_rate(db)
    txs = list(
        db.scalars(select(PaymentTransaction).order_by(PaymentTransaction.id.desc())).all()
    )
    drivers = list(
        db.scalars(select(User).where(User.role == int(UserRole.RIDER)).order_by(User.id.asc())).all()
    )
    completed_bookings = list(
        db.scalars(select(Booking).where(Booking.status == "completed")).all()
    )
    settlements = list(
        db.scalars(select(CommissionSettlement).order_by(CommissionSettlement.id.desc()).limit(50)).all()
    )
    audit_logs = list(
        db.scalars(select(FinancialAuditLog).order_by(FinancialAuditLog.id.desc()).limit(50)).all()
    )

    total_ride_revenue = 0.0
    total_online_payments = 0.0
    total_cash_payments = 0.0
    total_platform_commission = 0.0
    total_driver_earnings = 0.0
    status_counts = {"pending": 0, "paid": 0, "failed": 0, "refunded": 0}
    daily_map: Dict[str, Dict[str, float]] = defaultdict(lambda: {"revenue": 0.0, "commission": 0.0, "cash": 0.0, "online": 0.0})

    driver_stats: Dict[int, Dict[str, float]] = defaultdict(
        lambda: {"completed_rides": 0, "cash_collected": 0.0, "online_earnings": 0.0, "commission_payable": 0.0}
    )

    for b in completed_bookings:
        if b.driver_id:
            driver_stats[b.driver_id]["completed_rides"] += 1

    for tx in txs:
        st = (tx.status or "pending").lower()
        if st in status_counts:
            status_counts[st] += 1
        elif st in ("created", "pending"):
            status_counts["pending"] += 1

        if st != "paid":
            continue

        amt = float(tx.amount or 0.0)
        comm = float(tx.platform_commission or 0.0)
        drv_net = float(tx.driver_earning or max(0.0, amt - comm))
        total_ride_revenue += amt
        total_platform_commission += comm
        total_driver_earnings += drv_net

        day_key = (tx.created_at.date().isoformat() if tx.created_at else "unknown")
        daily_map[day_key]["revenue"] += amt
        daily_map[day_key]["commission"] += comm

        if tx.gateway == "cash":
            total_cash_payments += amt
            daily_map[day_key]["cash"] += amt
            if tx.driver_id:
                driver_stats[tx.driver_id]["cash_collected"] += amt
        else:
            total_online_payments += amt
            daily_map[day_key]["online"] += amt
            if tx.driver_id:
                driver_stats[tx.driver_id]["online_earnings"] += drv_net

        if tx.driver_id:
            driver_stats[tx.driver_id]["commission_payable"] += comm

    driver_reports = []
    total_outstanding_commissions = 0.0
    driver_name_map = {d.id: d.full_name for d in drivers}

    for d in drivers:
        due = round(float(d.commission_due or 0.0), 2)
        total_outstanding_commissions += due
        st = driver_stats[d.id]
        driver_reports.append(
            {
                "driver_id": d.id,
                "driver_name": d.full_name,
                "email": d.email,
                "phone": d.phone,
                "completed_rides": int(st["completed_rides"]),
                "cash_collected": round(st["cash_collected"], 2),
                "online_earnings": round(st["online_earnings"], 2),
                "commission_payable": round(st["commission_payable"], 2),
                "outstanding_commission": due,
                "wallet_balance": round(float(d.wallet_balance or 0.0), 2),
            }
        )

    daily_reports = [
        {
            "date": day,
            "revenue": round(vals["revenue"], 2),
            "commission": round(vals["commission"], 2),
            "cash": round(vals["cash"], 2),
            "online": round(vals["online"], 2),
        }
        for day, vals in sorted(daily_map.items(), reverse=True)[:30]
    ]

    return {
        "commission_rate": rate,
        "total_ride_revenue": round(total_ride_revenue, 2),
        "total_online_payments": round(total_online_payments, 2),
        "total_cash_payments": round(total_cash_payments, 2),
        "total_platform_commission": round(total_platform_commission, 2),
        "total_driver_earnings": round(total_driver_earnings, 2),
        "total_outstanding_commissions": round(total_outstanding_commissions, 2),
        "status_counts": status_counts,
        "driver_reports": driver_reports,
        "daily_reports": daily_reports,
        "settlements": [
            {
                "id": s.id,
                "driver_id": s.driver_id,
                "driver_name": driver_name_map.get(s.driver_id, f"Driver #{s.driver_id}"),
                "amount": round(float(s.amount), 2),
                "method": s.method,
                "reference_id": s.reference_id,
                "status": s.status,
                "notes": s.notes,
                "created_at": s.created_at,
            }
            for s in settlements
        ],
        "audit_logs": [
            {
                "id": a.id,
                "actor_id": a.actor_id,
                "driver_id": a.driver_id,
                "booking_id": a.booking_id,
                "transaction_id": a.transaction_id,
                "settlement_id": a.settlement_id,
                "action": a.action,
                "amount": round(float(a.amount), 2),
                "details": a.details,
                "created_at": a.created_at,
            }
            for a in audit_logs
        ],
    }


def create_driver_expense(
    db: Session,
    *,
    driver: User,
    category: str,
    amount: float,
    notes: Optional[str] = None,
) -> DriverExpense:
    norm_cat = category.strip().lower()
    if norm_cat not in {"fuel", "maintenance", "other"}:
        raise HTTPException(status_code=400, detail="Category must be fuel, maintenance, or other")
    expense = DriverExpense(
        driver_id=driver.id,
        category=norm_cat,
        amount=round(float(amount), 2),
        notes=notes.strip() if notes else None,
        expense_date=datetime.now(timezone.utc),
    )
    db.add(expense)
    db.flush()
    record_audit_log(
        db,
        action="driver_expense_logged",
        amount=expense.amount,
        actor_id=driver.id,
        driver_id=driver.id,
        details=f"Category={norm_cat}; Notes={expense.notes or '-'}",
    )
    db.commit()
    db.refresh(expense)
    return expense


def delete_driver_expense(db: Session, *, driver: User, expense_id: int) -> None:
    expense = db.get(DriverExpense, expense_id)
    if not expense or expense.driver_id != driver.id:
        raise HTTPException(status_code=404, detail="Expense not found")
    db.delete(expense)
    db.commit()
