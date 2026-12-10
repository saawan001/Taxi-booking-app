import asyncio
from contextlib import asynccontextmanager
from pathlib import Path

import jwt
from fastapi import FastAPI, Query, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from sqlalchemy import select

from app.core.config import settings
from app.core.exception_handlers import register_exception_handlers
from app.core.security import decode_access_token
from app.core.websocket import ws_manager
from app.db.session import SessionLocal
from app.models.revoked_token import RevokedToken
from app.models.user import User

from app.modules.address.router import router as address_router
from app.modules.admin.router.admin_router import router as admin_v1_router
from app.modules.admin_api.router import router as admin_api_router
from app.modules.ai.router import router as ai_router
from app.modules.auth.router import router as auth_router
from app.modules.booking.router import router as booking_router
from app.modules.coupon.router import router as coupon_router
from app.modules.customer.router.customer_router import router as customer_router
from app.modules.driver.router import router as driver_router
from app.modules.family.router import router as family_router
from app.modules.location.router import router as location_router
from app.modules.notification.router import router as notification_router
from app.modules.payment.router import router as payment_router
from app.modules.review.router import router as review_router
from app.modules.rider.router.rider_router import router as rider_router
from app.modules.route.router import router as route_router
from app.modules.support.router import router as support_router
from app.modules.user.router import router as user_router
from app.modules.vehicle.router import router as vehicle_router


@asynccontextmanager
async def lifespan(_app: FastAPI):
    ws_manager.set_loop(asyncio.get_running_loop())
    yield


app = FastAPI(
    title="Rydr Taxi Booking API",
    description=(
        "Complete backend API for Rydr (Customer, Rider/Driver, and Manager/Admin portals) "
        "with JWT authentication, Leaflet/OSRM routing, ride lifecycle & OTP, payments, "
        "notifications, reviews, coupons, support tickets, and admin analytics."
    ),
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
    openapi_url="/openapi.json",
    lifespan=lifespan,
)

# Enable CORS for configured frontend origins (no unrestricted wildcard with credentials)
cors_kwargs = {
    "allow_origins": settings.cors_origins_list,
    "allow_credentials": True,
    "allow_methods": ["*"],
    "allow_headers": ["Authorization", "Content-Type", "Accept", "Origin", "X-Requested-With"],
    "expose_headers": ["*"],
}
if settings.CORS_ALLOW_ORIGIN_REGEX:
    cors_kwargs["allow_origin_regex"] = settings.CORS_ALLOW_ORIGIN_REGEX

app.add_middleware(CORSMiddleware, **cors_kwargs)

register_exception_handlers(app)

Path("uploads").mkdir(parents=True, exist_ok=True)
app.mount("/uploads", StaticFiles(directory="uploads"), name="uploads")

# Existing v1 module routers (preserved for backward compatibility)
app.include_router(customer_router, prefix="/api/v1")
app.include_router(rider_router, prefix="/api/v1")
app.include_router(admin_v1_router, prefix="/api/v1")

# Rydr Frontend-Contract APIs (/api/*)
app.include_router(auth_router, prefix="/api")
app.include_router(user_router, prefix="/api")
app.include_router(vehicle_router, prefix="/api")
app.include_router(payment_router, prefix="/api")
app.include_router(notification_router, prefix="/api")
app.include_router(review_router, prefix="/api")
app.include_router(coupon_router, prefix="/api")
app.include_router(support_router, prefix="/api")
app.include_router(admin_api_router, prefix="/api")
app.include_router(ai_router, prefix="/api")

# Map, Location, Booking, and Driver Routers (mounted under /api and /api/v1)
app.include_router(location_router, prefix="/api")
app.include_router(route_router, prefix="/api")
app.include_router(address_router, prefix="/api")
app.include_router(booking_router, prefix="/api")
app.include_router(driver_router, prefix="/api")
app.include_router(family_router, prefix="/api")

for legacy_router in (location_router, route_router, address_router, booking_router, driver_router):
    app.include_router(legacy_router, prefix="/api/v1", include_in_schema=False)


@app.websocket("/api/ws")
async def websocket_events(websocket: WebSocket, token: str | None = Query(default=None)):
    """Authenticated general WebSocket for live notifications, ride requests, and status updates."""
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

        user_role = int(user.role)
    finally:
        db.close()

    await ws_manager.connect_user(websocket, user_id, user_role)
    try:
        await websocket.send_json({"event": "connected", "data": {"user_id": user_id, "role": user_role}})
        while True:
            msg = await websocket.receive_text()
            if msg == "ping":
                await websocket.send_json({"event": "pong", "data": {}})
    except WebSocketDisconnect:
        pass
    finally:
        ws_manager.disconnect_user(websocket, user_id, user_role)


@app.get("/", tags=["Health"])
def root():
    return {
        "message": "Rydr Taxi Booking API is running",
        "docs": "/docs",
        "openapi": "/openapi.json",
        "apps": ["customer", "rider", "driver", "manager", "admin"],
        "modules": [
            "auth",
            "users",
            "locations",
            "routes",
            "vehicles",
            "bookings",
            "drivers",
            "payments",
            "notifications",
            "reviews",
            "coupons",
            "support",
            "admin",
        ],
    }
