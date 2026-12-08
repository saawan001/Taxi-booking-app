export interface WsEventMessage<T = unknown> {
  event: string;
  data: T;
}

type EventListener = (data: unknown) => void;

function buildWsBaseUrl(): string {
  const apiUrl = import.meta.env.VITE_API_BASE_URL || "http://localhost:8000";
  const cleaned = apiUrl.replace(/\/+$/, "");
  if (cleaned.startsWith("https://")) {
    return `wss://${cleaned.slice("https://".length)}`;
  }
  if (cleaned.startsWith("http://")) {
    return `ws://${cleaned.slice("http://".length)}`;
  }
  return `ws://${cleaned}`;
}

class RealtimeSocketClient {
  private ws: WebSocket | null = null;
  private token: string | null = null;
  private listeners = new Map<string, Set<EventListener>>();
  private reconnectAttempts = 0;
  private reconnectTimer: number | null = null;
  private pingTimer: number | null = null;
  private manuallyClosed = false;

  connect(token: string) {
    if (!token || token.startsWith("demo-access-")) {
      return;
    }
    if (this.ws && this.token === token && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }
    this.disconnect();
    this.token = token;
    this.manuallyClosed = false;
    this.openSocket();
  }

  private openSocket() {
    if (!this.token || this.manuallyClosed) return;

    const url = `${buildWsBaseUrl()}/api/ws?token=${encodeURIComponent(this.token)}`;
    const socket = new WebSocket(url);
    this.ws = socket;

    socket.onopen = () => {
      this.reconnectAttempts = 0;
      this.startHeartbeat();
      this.emit("ws_connected", {});
    };

    socket.onmessage = (evt) => {
      try {
        const msg = JSON.parse(evt.data) as WsEventMessage;
        if (msg?.event) {
          this.emit(msg.event, msg.data);
        }
      } catch {
        // Ignore malformed frames
      }
    };

    socket.onclose = () => {
      this.stopHeartbeat();
      if (!this.manuallyClosed && this.token) {
        this.scheduleReconnect();
      }
    };

    socket.onerror = () => {
      // onclose handles reconnect
    };
  }

  private startHeartbeat() {
    this.stopHeartbeat();
    this.pingTimer = window.setInterval(() => {
      if (this.ws?.readyState === WebSocket.OPEN) {
        try {
          this.ws.send("ping");
        } catch {
          // ignore
        }
      }
    }, 25000);
  }

  private stopHeartbeat() {
    if (this.pingTimer !== null) {
      window.clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
  }

  private scheduleReconnect() {
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
    }
    const delay = Math.min(30000, 1000 * Math.pow(2, this.reconnectAttempts));
    this.reconnectAttempts += 1;
    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null;
      this.openSocket();
    }, delay);
  }

  disconnect() {
    this.manuallyClosed = true;
    this.token = null;
    this.stopHeartbeat();
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        // ignore
      }
      this.ws = null;
    }
  }

  on<T = unknown>(event: string, listener: (data: T) => void): () => void {
    const typedListener = listener as EventListener;
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    this.listeners.get(event)!.add(typedListener);
    return () => {
      this.listeners.get(event)?.delete(typedListener);
    };
  }

  private emit(event: string, data: unknown) {
    const set = this.listeners.get(event);
    if (!set) return;
    for (const listener of set) {
      try {
        listener(data);
      } catch {
        // isolate listener errors
      }
    }
  }
}

export const realtimeSocket = new RealtimeSocketClient();

export function createBookingTrackingSocket(
  bookingId: string | number,
  token: string,
  onMessage: (msg: WsEventMessage) => void,
  onError?: () => void
): () => void {
  if (!token || token.startsWith("demo-access-")) {
    return () => {};
  }

  let closed = false;
  let ws: WebSocket | null = null;
  let retryTimer: number | null = null;
  let attempts = 0;

  const connect = () => {
    if (closed) return;
    const url = `${buildWsBaseUrl()}/api/bookings/${bookingId}/ws/track?token=${encodeURIComponent(token)}`;
    ws = new WebSocket(url);

    ws.onopen = () => {
      attempts = 0;
    };

    ws.onmessage = (evt) => {
      try {
        const parsed = JSON.parse(evt.data) as WsEventMessage;
        if (parsed?.event) {
          onMessage(parsed);
        }
      } catch {
        // ignore
      }
    };

    ws.onerror = () => {
      onError?.();
    };

    ws.onclose = () => {
      if (!closed && attempts < 5) {
        const delay = Math.min(15000, 1500 * Math.pow(2, attempts));
        attempts += 1;
        retryTimer = window.setTimeout(connect, delay);
      }
    };
  };

  connect();

  return () => {
    closed = true;
    if (retryTimer !== null) {
      window.clearTimeout(retryTimer);
    }
    if (ws) {
      try {
        ws.close();
      } catch {
        // ignore
      }
    }
  };
}
