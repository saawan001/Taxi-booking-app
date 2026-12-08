from datetime import datetime
from typing import List, Optional

from pydantic import BaseModel, Field

from app.modules.booking.schema import FareEstimateResponse


class AiRidePlanRequest(BaseModel):
    prompt: str = Field(..., min_length=3, max_length=600)
    pickup_latitude: Optional[float] = Field(default=None, ge=-90.0, le=90.0)
    pickup_longitude: Optional[float] = Field(default=None, ge=-180.0, le=180.0)
    pickup_address: Optional[str] = Field(default=None, max_length=500)


class AiResolvedLocation(BaseModel):
    label: str
    address: str
    latitude: float
    longitude: float


class AiRidePlanResponse(BaseModel):
    summary: str
    needs_clarification: bool = False
    pickup: Optional[AiResolvedLocation] = None
    dropoff: Optional[AiResolvedLocation] = None
    max_budget: Optional[float] = None
    within_budget: bool = True
    recommended_category: Optional[FareEstimateResponse] = None
    options: List[FareEstimateResponse] = []
    coupon_code: Optional[str] = None
    is_scheduled: bool = False
    scheduled_at: Optional[datetime] = None
