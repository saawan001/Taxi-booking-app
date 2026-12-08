from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user
from app.db.session import get_db
from app.models.user import User
from app.modules.ai import service as ai_service
from app.modules.ai.schema import AiRidePlanRequest, AiRidePlanResponse

router = APIRouter(prefix="/ai", tags=["AI Assistant"])


@router.post(
    "/plan-ride/",
    response_model=AiRidePlanResponse,
    status_code=status.HTTP_200_OK,
    summary="Parse a natural-language ride request with optional fare budget and return matched options",
)
@router.post(
    "/plan-ride",
    response_model=AiRidePlanResponse,
    status_code=status.HTTP_200_OK,
    include_in_schema=False,
)
async def plan_ride(
    payload: AiRidePlanRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return await ai_service.plan_ride_from_prompt(db, payload)
