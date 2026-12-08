import asyncio
import logging
from collections import defaultdict
from typing import Any

from fastapi import WebSocket

logger = logging.getLogger(__name__)


class ConnectionManager:
    """Manages authenticated WebSocket connections for users, drivers, admins, and booking rooms."""

    def __init__(self) -> None:
        self.user_connections: dict[int, set[WebSocket]] = defaultdict(set)
        self.driver_user_ids: set[int] = set()
        self.admin_user_ids: set[int] = set()
        self.booking_connections: dict[int, set[WebSocket]] = defaultdict(set)
        self._loop: asyncio.AbstractEventLoop | None = None

    def set_loop(self, loop: asyncio.AbstractEventLoop) -> None:
        self._loop = loop

    def _capture_loop(self) -> None:
        if self._loop is None:
            try:
                self._loop = asyncio.get_running_loop()
            except RuntimeError:
                pass

    async def connect_user(self, websocket: WebSocket, user_id: int, role: int) -> None:
        self._capture_loop()
        await websocket.accept()
        self.user_connections[user_id].add(websocket)
        if role == 2:  # UserRole.RIDER
            self.driver_user_ids.add(user_id)
        elif role == 0:  # UserRole.ADMIN
            self.admin_user_ids.add(user_id)

    def disconnect_user(self, websocket: WebSocket, user_id: int, role: int) -> None:
        conns = self.user_connections.get(user_id)
        if conns:
            conns.discard(websocket)
            if not conns:
                self.user_connections.pop(user_id, None)
                self.driver_user_ids.discard(user_id)
                self.admin_user_ids.discard(user_id)

    async def connect_booking(self, websocket: WebSocket, booking_id: int) -> None:
        self._capture_loop()
        await websocket.accept()
        self.booking_connections[booking_id].add(websocket)

    def disconnect_booking(self, websocket: WebSocket, booking_id: int) -> None:
        conns = self.booking_connections.get(booking_id)
        if conns:
            conns.discard(websocket)
            if not conns:
                self.booking_connections.pop(booking_id, None)

    async def _send_safe(self, ws: WebSocket, message: dict[str, Any]) -> bool:
        try:
            await ws.send_json(message)
            return True
        except Exception:
            return False

    async def send_to_user(self, user_id: int, event: str, data: dict[str, Any]) -> None:
        conns = list(self.user_connections.get(user_id, ()))
        if not conns:
            return
        payload = {"event": event, "data": data}
        dead: list[WebSocket] = []
        for ws in conns:
            if not await self._send_safe(ws, payload):
                dead.append(ws)
        for ws in dead:
            self.user_connections.get(user_id, set()).discard(ws)

    async def broadcast_to_drivers(
        self,
        event: str,
        data: dict[str, Any],
        driver_ids: list[int] | set[int] | None = None,
    ) -> None:
        targets = set(driver_ids) if driver_ids is not None else set(self.driver_user_ids)
        for uid in targets:
            await self.send_to_user(uid, event, data)

    async def broadcast_to_admins(self, event: str, data: dict[str, Any]) -> None:
        for uid in list(self.admin_user_ids):
            await self.send_to_user(uid, event, data)

    async def broadcast_to_booking(self, booking_id: int, event: str, data: dict[str, Any]) -> None:
        conns = list(self.booking_connections.get(booking_id, ()))
        if not conns:
            return
        payload = {"event": event, "data": data}
        dead: list[WebSocket] = []
        for ws in conns:
            if not await self._send_safe(ws, payload):
                dead.append(ws)
        for ws in dead:
            self.booking_connections.get(booking_id, set()).discard(ws)

    def emit_from_sync(self, coro: Any) -> None:
        """Schedule an async broadcast coroutine from a synchronous FastAPI route/service."""
        loop = self._loop
        if loop is not None and loop.is_running():
            try:
                asyncio.run_coroutine_threadsafe(coro, loop)
                return
            except Exception as exc:
                logger.debug("Failed to schedule WebSocket broadcast: %s", exc)
        # Close unawaited coroutine if no running loop is available (e.g. unit tests)
        try:
            coro.close()
        except Exception:
            pass


ws_manager = ConnectionManager()
