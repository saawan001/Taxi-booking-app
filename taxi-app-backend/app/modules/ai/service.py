import json
import logging
import re
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

import httpx
from sqlalchemy.orm import Session

from app.core.config import settings
from app.modules.ai.schema import AiResolvedLocation, AiRidePlanRequest
from app.modules.booking import service as booking_service
from app.modules.booking.schema import BatchFareEstimateRequest
from app.services.geocoding import geocoding_service

logger = logging.getLogger(__name__)


def _fallback_parse_prompt(prompt: str) -> Dict[str, Any]:
    """Deterministic regex fallback parser when Groq is unavailable or unconfigured."""
    text = prompt.strip()

    budget: Optional[float] = None
    budget_match = re.search(
        r"(?:budget|under|below|max|within|for|fare\s*(?:is|of)?)\s*(?:rs\.?|inr|₹|\$)?\s*(\d+(?:\.\d+)?)",
        text,
        re.IGNORECASE,
    )
    if not budget_match:
        budget_match = re.search(r"(?:₹|rs\.?|inr)\s*(\d+(?:\.\d+)?)", text, re.IGNORECASE)
    if budget_match:
        try:
            budget = float(budget_match.group(1))
        except ValueError:
            budget = None

    pickup: Optional[str] = None
    dropoff: Optional[str] = None
    route_match = re.search(
        r"\bfrom\s+(.+?)\s+\bto\s+([^,.;?!]+?)(?:\s+(?:with|under|below|for|in|budget|my|and|on)\b|$)",
        text,
        re.IGNORECASE,
    )
    if route_match:
        pickup = route_match.group(1).strip(" \"'")
        dropoff = route_match.group(2).strip(" \"'")
    else:
        to_match = re.search(
            r"\bto\s+([^,.;?!]+?)(?:\s+(?:with|under|below|for|in|budget|my|and|on)\b|$)",
            text,
            re.IGNORECASE,
        )
        if to_match:
            dropoff = to_match.group(1).strip(" \"'")

    vehicle_pref: Optional[str] = None
    for kw in ("bike", "moto", "scooter", "auto", "hatchback", "sedan", "suv", "xl", "prime"):
        if re.search(rf"\b{kw}\b", text, re.IGNORECASE):
            vehicle_pref = kw
            break

    coupon_match = re.search(r"\b(?:coupon|promo|code)\s+([A-Za-z0-9_-]{3,20})\b", text, re.IGNORECASE)
    coupon_code = coupon_match.group(1).upper() if coupon_match else None

    return {
        "pickup_query": pickup,
        "dropoff_query": dropoff,
        "max_budget": budget,
        "vehicle_preference": vehicle_pref,
        "coupon_code": coupon_code,
        "is_scheduled": False,
        "scheduled_at": None,
    }


async def _extract_ride_intent(prompt: str) -> Dict[str, Any]:
    """Use Groq LLM in JSON mode to extract ride intent, with deterministic fallback."""
    if not settings.GROQ_API_KEY:
        return _fallback_parse_prompt(prompt)

    system_prompt = (
        "You are a ride-booking intent parser for Rydr Taxi. "
        "Extract structured JSON from the user's ride request. Return ONLY a JSON object with keys:\n"
        '- "pickup_query": string or null (origin place/address; null if user says "here" / "my location" / not given)\n'
        '- "dropoff_query": string or null (destination place/address)\n'
        '- "max_budget": number or null (maximum fare budget in INR)\n'
        '- "vehicle_preference": string or null (e.g. "bike", "auto", "hatchback", "sedan", "suv")\n'
        '- "coupon_code": string or null\n'
        '- "is_scheduled": boolean\n'
        '- "scheduled_at": ISO-8601 datetime string or null (current UTC time is '
        f'{datetime.now(timezone.utc).isoformat()})'
    )

    try:
        async with httpx.AsyncClient(timeout=12.0) as client:
            res = await client.post(
                "https://api.groq.com/openai/v1/chat/completions",
                headers={
                    "Content-Type": "application/json",
                    "Authorization": f"Bearer {settings.GROQ_API_KEY}",
                },
                json={
                    "model": settings.GROQ_MODEL,
                    "response_format": {"type": "json_object"},
                    "messages": [
                        {"role": "system", "content": system_prompt},
                        {"role": "user", "content": prompt},
                    ],
                    "temperature": 0.1,
                    "max_tokens": 220,
                },
            )
        if res.status_code == 200:
            content = res.json()["choices"][0]["message"]["content"]
            parsed = json.loads(content)
            if isinstance(parsed, dict):
                return parsed
    except Exception as exc:
        logger.warning("Groq intent parsing failed, using fallback parser: %s", exc)

    return _fallback_parse_prompt(prompt)


async def _resolve_place(query: str) -> Optional[AiResolvedLocation]:
    results = await geocoding_service.autocomplete(query, limit=1)
    if not results:
        return None
    top = results[0]
    return AiResolvedLocation(
        label=str(top.get("name") or query),
        address=str(top.get("formatted_address") or top.get("name") or query),
        latitude=float(top["latitude"]),
        longitude=float(top["longitude"]),
    )


async def plan_ride_from_prompt(db: Session, payload: AiRidePlanRequest) -> Dict[str, Any]:
    """Parse a natural-language ride request, geocode locations, estimate fares, and match budget."""
    intent = await _extract_ride_intent(payload.prompt)

    pickup_query = intent.get("pickup_query")
    dropoff_query = intent.get("dropoff_query")
    max_budget_raw = intent.get("max_budget")
    max_budget: Optional[float] = float(max_budget_raw) if max_budget_raw is not None else None
    vehicle_pref = str(intent.get("vehicle_preference") or "").strip().lower() or None
    coupon_code = str(intent.get("coupon_code") or "").strip().upper() or None
    is_scheduled = bool(intent.get("is_scheduled", False))
    scheduled_at_raw = intent.get("scheduled_at")
    scheduled_at: Optional[datetime] = None
    if is_scheduled and isinstance(scheduled_at_raw, str):
        try:
            scheduled_at = datetime.fromisoformat(scheduled_at_raw.replace("Z", "+00:00"))
        except ValueError:
            scheduled_at = None
            is_scheduled = False

    pickup_loc: Optional[AiResolvedLocation] = None
    if pickup_query:
        pickup_loc = await _resolve_place(str(pickup_query))
    elif payload.pickup_latitude is not None and payload.pickup_longitude is not None:
        pickup_loc = AiResolvedLocation(
            label="Current Location",
            address=payload.pickup_address or "Current Location",
            latitude=payload.pickup_latitude,
            longitude=payload.pickup_longitude,
        )

    dropoff_loc: Optional[AiResolvedLocation] = None
    if dropoff_query:
        dropoff_loc = await _resolve_place(str(dropoff_query))

    if not pickup_loc or not dropoff_loc:
        missing = []
        if not pickup_loc:
            missing.append("pickup location")
        if not dropoff_loc:
            missing.append("destination")
        return {
            "summary": (
                f"I couldn't identify the {' and '.join(missing)}. "
                "Try something like: \"Book a ride from Railway Station to Model Town under ₹150\"."
            ),
            "needs_clarification": True,
            "pickup": pickup_loc,
            "dropoff": dropoff_loc,
            "max_budget": max_budget,
            "within_budget": True,
            "recommended_category": None,
            "options": [],
            "coupon_code": coupon_code,
            "is_scheduled": is_scheduled,
            "scheduled_at": scheduled_at,
        }

    batch = await booking_service.estimate_all_fares(
        db,
        BatchFareEstimateRequest(
            pickup_latitude=pickup_loc.latitude,
            pickup_longitude=pickup_loc.longitude,
            dropoff_latitude=dropoff_loc.latitude,
            dropoff_longitude=dropoff_loc.longitude,
            coupon_code=coupon_code,
        ),
    )
    estimates: List[Dict[str, Any]] = sorted(
        batch.get("estimates", []),
        key=lambda e: float(e.get("final_fare", 0.0)),
    )

    if not estimates:
        return {
            "summary": "No active vehicle categories are currently available for this route.",
            "needs_clarification": False,
            "pickup": pickup_loc,
            "dropoff": dropoff_loc,
            "max_budget": max_budget,
            "within_budget": False,
            "recommended_category": None,
            "options": [],
            "coupon_code": coupon_code,
            "is_scheduled": is_scheduled,
            "scheduled_at": scheduled_at,
        }

    recommended = estimates[0]
    within_budget = True

    if max_budget is not None:
        affordable = [e for e in estimates if float(e["final_fare"]) <= max_budget]
        if affordable:
            # Prefer matching vehicle preference if affordable, else highest-comfort option within budget
            pref_matches = (
                [e for e in affordable if vehicle_pref and vehicle_pref in e["vehicle_category"]["name"].lower()]
                if vehicle_pref
                else []
            )
            recommended = pref_matches[0] if pref_matches else affordable[-1]
            within_budget = True
            summary = (
                f"Found {len(affordable)} ride option(s) within your ₹{max_budget:.0f} budget "
                f"from {pickup_loc.label} to {dropoff_loc.label}. "
                f"Recommended: {recommended['vehicle_category']['name']} at ₹{recommended['final_fare']:.2f} "
                f"({recommended['distance_km']} km, ~{recommended['duration_minutes']} min)."
            )
        else:
            recommended = estimates[0]
            within_budget = False
            diff = round(float(recommended["final_fare"]) - max_budget, 2)
            summary = (
                f"No vehicle fits under ₹{max_budget:.0f} for {pickup_loc.label} to {dropoff_loc.label}. "
                f"Cheapest option is {recommended['vehicle_category']['name']} at ₹{recommended['final_fare']:.2f} "
                f"(₹{diff:.2f} over budget)."
            )
    else:
        if vehicle_pref:
            pref_matches = [e for e in estimates if vehicle_pref in e["vehicle_category"]["name"].lower()]
            if pref_matches:
                recommended = pref_matches[0]
        summary = (
            f"Best option from {pickup_loc.label} to {dropoff_loc.label}: "
            f"{recommended['vehicle_category']['name']} for ₹{recommended['final_fare']:.2f} "
            f"({recommended['distance_km']} km, ~{recommended['duration_minutes']} min)."
        )

    return {
        "summary": summary,
        "needs_clarification": False,
        "pickup": pickup_loc,
        "dropoff": dropoff_loc,
        "max_budget": max_budget,
        "within_budget": within_budget,
        "recommended_category": recommended,
        "options": estimates,
        "coupon_code": coupon_code,
        "is_scheduled": is_scheduled,
        "scheduled_at": scheduled_at,
    }
