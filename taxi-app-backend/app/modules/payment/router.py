from typing import Optional

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user, require_admin, require_driver
from app.db.session import get_db
from app.models.user import User
from app.modules.payment import finance_service
from app.modules.payment import service as payment_service
from app.modules.payment.schema import (
    AdminSettleDriverRequest,
    ConfirmCashPaymentRequest,
    CreatePaymentOrderRequest,
    CreatePaymentOrderResponse,
    DriverExpenseCreateRequest,
    DriverSettlementRequest,
    PaginatedPaymentHistoryResponse,
    PaymentReceiptResponse,
    PaymentTransactionResponse,
    RefundPaymentRequest,
    VerifyPaymentRequest,
    WalletTopupRequest,
    WalletTopupResponse,
)

router = APIRouter(prefix="/payments", tags=["Payments"])


@router.post(
    "/create-order/",
    response_model=CreatePaymentOrderResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a payment order for a booking",
)
@router.post(
    "/create-order",
    response_model=CreatePaymentOrderResponse,
    status_code=status.HTTP_201_CREATED,
    include_in_schema=False,
)
async def create_order(
    payload: CreatePaymentOrderRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return await payment_service.create_payment_order(
        db, current_user=current_user, payload=payload
    )


@router.post(
    "/verify/",
    response_model=PaymentTransactionResponse,
    status_code=status.HTTP_200_OK,
    summary="Verify payment and mark booking paid",
)
@router.post(
    "/verify",
    response_model=PaymentTransactionResponse,
    status_code=status.HTTP_200_OK,
    include_in_schema=False,
)
def verify_payment(
    payload: VerifyPaymentRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return payment_service.verify_payment(
        db, current_user=current_user, payload=payload
    )


@router.get(
    "/history/",
    response_model=PaginatedPaymentHistoryResponse,
    status_code=status.HTTP_200_OK,
    summary="List payment transaction history",
)
@router.get(
    "/history",
    response_model=PaginatedPaymentHistoryResponse,
    status_code=status.HTTP_200_OK,
    include_in_schema=False,
)
def get_payment_history(
    status_filter: Optional[str] = Query(default=None, alias="status"),
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return payment_service.list_payment_history(
        db,
        current_user=current_user,
        status_filter=status_filter,
        page=page,
        limit=limit,
    )


@router.post(
    "/refund/",
    response_model=PaymentTransactionResponse,
    status_code=status.HTTP_200_OK,
    summary="Refund a completed payment",
)
@router.post(
    "/refund",
    response_model=PaymentTransactionResponse,
    status_code=status.HTTP_200_OK,
    include_in_schema=False,
)
async def refund_payment(
    payload: RefundPaymentRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return await payment_service.refund_payment(
        db, current_user=current_user, payload=payload
    )


@router.post(
    "/wallet/topup/",
    response_model=WalletTopupResponse,
    status_code=status.HTTP_200_OK,
    summary="Top up user wallet balance",
)
@router.post(
    "/wallet/topup",
    response_model=WalletTopupResponse,
    status_code=status.HTTP_200_OK,
    include_in_schema=False,
)
def wallet_topup(
    payload: WalletTopupRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return payment_service.topup_wallet(db, current_user=current_user, payload=payload)


@router.post(
    "/confirm-cash/",
    status_code=status.HTTP_200_OK,
    summary="Driver (or admin) confirms cash payment received for a ride",
)
@router.post(
    "/confirm-cash",
    status_code=status.HTTP_200_OK,
    include_in_schema=False,
)
def confirm_cash_payment(
    payload: ConfirmCashPaymentRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return finance_service.confirm_cash_payment(
        db,
        current_user=current_user,
        booking_id=payload.booking_id,
        amount_received=payload.amount_received,
        notes=payload.notes,
    )


@router.get(
    "/driver/summary/",
    status_code=status.HTTP_200_OK,
    summary="Driver financial summary, cash/online earnings, pending cash confirmations & settlements",
)
@router.get(
    "/driver/summary",
    status_code=status.HTTP_200_OK,
    include_in_schema=False,
)
def driver_financial_summary(
    db: Session = Depends(get_db),
    current_driver: User = Depends(require_driver),
):
    return finance_service.get_driver_financial_summary(db, current_driver)


@router.post(
    "/driver/expenses/",
    status_code=status.HTTP_201_CREATED,
    summary="Driver logs a fuel, maintenance, or operating expense",
)
@router.post(
    "/driver/expenses",
    status_code=status.HTTP_201_CREATED,
    include_in_schema=False,
)
def add_driver_expense(
    payload: DriverExpenseCreateRequest,
    db: Session = Depends(get_db),
    current_driver: User = Depends(require_driver),
):
    exp = finance_service.create_driver_expense(
        db,
        driver=current_driver,
        category=payload.category,
        amount=payload.amount,
        notes=payload.notes,
    )
    return {
        "id": exp.id,
        "category": exp.category,
        "amount": exp.amount,
        "notes": exp.notes,
        "expense_date": exp.expense_date,
        "created_at": exp.created_at,
    }


@router.delete(
    "/driver/expenses/{expense_id}/",
    status_code=status.HTTP_200_OK,
    summary="Delete a driver expense entry",
)
@router.delete(
    "/driver/expenses/{expense_id}",
    status_code=status.HTTP_200_OK,
    include_in_schema=False,
)
def remove_driver_expense(
    expense_id: int,
    db: Session = Depends(get_db),
    current_driver: User = Depends(require_driver),
):
    finance_service.delete_driver_expense(db, driver=current_driver, expense_id=expense_id)
    return {"message": "Expense deleted"}


@router.post(
    "/driver/settle/",
    status_code=status.HTTP_201_CREATED,
    summary="Driver settles outstanding platform commission",
)
@router.post(
    "/driver/settle",
    status_code=status.HTTP_201_CREATED,
    include_in_schema=False,
)
def driver_settle_commission(
    payload: DriverSettlementRequest,
    db: Session = Depends(get_db),
    current_driver: User = Depends(require_driver),
):
    s = finance_service.settle_driver_commission(
        db,
        driver=current_driver,
        amount=payload.amount,
        method=payload.method,
        actor=current_driver,
        reference_id=payload.reference_id,
        notes=payload.notes,
    )
    return {
        "id": s.id,
        "driver_id": s.driver_id,
        "amount": s.amount,
        "method": s.method,
        "reference_id": s.reference_id,
        "status": s.status,
        "created_at": s.created_at,
    }


@router.get(
    "/admin/overview/",
    status_code=status.HTTP_200_OK,
    summary="Admin payment, commission, driver-wise & date-wise financial overview",
)
@router.get(
    "/admin/overview",
    status_code=status.HTTP_200_OK,
    include_in_schema=False,
)
def admin_financial_overview(
    db: Session = Depends(get_db),
    _admin: User = Depends(require_admin),
):
    return finance_service.get_admin_financial_overview(db)


@router.post(
    "/admin/settle-driver/",
    status_code=status.HTTP_201_CREATED,
    summary="Admin records/approves a driver commission settlement",
)
@router.post(
    "/admin/settle-driver",
    status_code=status.HTTP_201_CREATED,
    include_in_schema=False,
)
def admin_settle_driver(
    payload: AdminSettleDriverRequest,
    db: Session = Depends(get_db),
    current_admin: User = Depends(require_admin),
):
    driver = db.get(User, payload.driver_id)
    if not driver:
        from fastapi import HTTPException

        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Driver not found")
    s = finance_service.settle_driver_commission(
        db,
        driver=driver,
        amount=payload.amount,
        method=payload.method,
        actor=current_admin,
        reference_id=payload.reference_id,
        notes=payload.notes,
    )
    return {
        "id": s.id,
        "driver_id": s.driver_id,
        "amount": s.amount,
        "method": s.method,
        "reference_id": s.reference_id,
        "status": s.status,
        "created_at": s.created_at,
    }


@router.get(
    "/{transaction_id}/receipt/",
    response_model=PaymentReceiptResponse,
    status_code=status.HTTP_200_OK,
    summary="Get structured receipt for a payment transaction",
)
@router.get(
    "/{transaction_id}/receipt",
    response_model=PaymentReceiptResponse,
    status_code=status.HTTP_200_OK,
    include_in_schema=False,
)
def get_receipt(
    transaction_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return payment_service.get_payment_receipt(
        db, transaction_id=transaction_id, current_user=current_user
    )
