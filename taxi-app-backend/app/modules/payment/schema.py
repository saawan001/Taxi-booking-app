from datetime import datetime
from typing import List, Optional

from pydantic import BaseModel, ConfigDict, Field


class CreatePaymentOrderRequest(BaseModel):
    booking_id: int = Field(..., ge=1)
    amount: Optional[float] = Field(default=None, gt=0)
    method: str = Field(
        default="razorpay",
        description="Payment method: razorpay, card, upi, wallet, or cash",
    )


class CreatePaymentOrderResponse(BaseModel):
    order_id: str
    amount: float
    currency: str = "INR"
    method: str
    gateway: str
    booking_id: int
    key_id: Optional[str] = None
    status: str


class VerifyPaymentRequest(BaseModel):
    booking_id: int = Field(..., ge=1)
    order_id: str = Field(..., min_length=1, max_length=100)
    payment_id: Optional[str] = Field(default=None, max_length=100)
    signature: Optional[str] = Field(default=None, max_length=255)


class RefundPaymentRequest(BaseModel):
    payment_id: str = Field(..., min_length=1, max_length=100, description="Payment transaction ID, order_id, or gateway payment_id")
    reason: Optional[str] = Field(default=None, max_length=500)


class PaymentTransactionResponse(BaseModel):
    id: int
    booking_id: int
    user_id: int
    driver_id: Optional[int] = None
    order_id: str
    payment_id: Optional[str] = None
    amount: float
    commission_rate: float = 0.0
    platform_commission: float = 0.0
    driver_earning: float = 0.0
    currency: str
    method: str
    gateway: str
    status: str
    confirmed_at: Optional[datetime] = None
    refund_id: Optional[str] = None
    refund_reason: Optional[str] = None
    refunded_at: Optional[datetime] = None
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class ConfirmCashPaymentRequest(BaseModel):
    booking_id: int = Field(..., ge=1)
    amount_received: Optional[float] = Field(default=None, gt=0)
    notes: Optional[str] = Field(default=None, max_length=300)


class DriverSettlementRequest(BaseModel):
    amount: float = Field(..., gt=0)
    method: str = Field(default="wallet", description="wallet | online | cash_to_admin | bank_transfer")
    reference_id: Optional[str] = Field(default=None, max_length=120)
    notes: Optional[str] = Field(default=None, max_length=300)


class AdminSettleDriverRequest(BaseModel):
    driver_id: int = Field(..., ge=1)
    amount: float = Field(..., gt=0)
    method: str = Field(default="cash_to_admin")
    reference_id: Optional[str] = Field(default=None, max_length=120)
    notes: Optional[str] = Field(default=None, max_length=300)


class DriverExpenseCreateRequest(BaseModel):
    category: str = Field(default="fuel", pattern="^(fuel|maintenance|other)$")
    amount: float = Field(..., gt=0)
    notes: Optional[str] = Field(default=None, max_length=300)


class PaginatedPaymentHistoryResponse(BaseModel):
    results: List[PaymentTransactionResponse]
    count: int


class WalletTopupRequest(BaseModel):
    amount: float = Field(..., gt=0, le=50000)


class WalletTopupResponse(BaseModel):
    wallet_balance: float
    added_amount: float
    currency: str = "INR"


class PaymentReceiptResponse(BaseModel):
    transaction_id: int
    order_id: str
    payment_id: Optional[str] = None
    booking_id: int
    customer_name: str
    driver_name: Optional[str] = None
    pickup_address: str
    dropoff_address: str
    distance_km: float
    duration_minutes: int
    base_fare: float
    additional_charges: float
    discount: float
    amount_paid: float
    currency: str
    method: str
    gateway: str
    status: str
    paid_at: datetime
