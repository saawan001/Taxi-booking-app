import { getWsBaseUrl } from "../constants/config";

export interface WsMessage<T = unknown> {
  event: string;
  data: T;
}

type Listener = (data: unknown) => void;

class MobileRealtimeSocket {
  private ws: WebSocket | null = null;
  private token: string | null = null;
  private listeners = new Map<string, Set<Listener>>();
  private attempts = 0;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private pingTimer: ReturnType<typeof setInterval> | null = null;
  private closed = false;

  connect(token: string) {
    if (!token) return;
    if (this.ws && this.token === token && this.ws.readyState <= WebSocket.OPEN) {
      return;
    }
    this.disconnect();
    this.token = token;
    this.closed = false;
    this.open();
  }

  private open() {
    if (!this.token || this.closed) return;
    const url = `${getWsBaseUrl()}/api/ws?token=${encodeURIComponent(this.token)}`;
    const socket = new WebSocket(url);
    this.ws = socket;

    socket.onopen = () => {
      this.attempts = 0;
      this.startPing();
      this.emit("ws_connected", {});
    };

    socket.onmessage = (evt) => {
      try {
        const msg = JSON.parse(String(evt.data)) as WsMessage;
        if (msg?.event) {
          this.emit(msg.event, msg.data);
        }
      } catch {
        // ignore malformed frames
      }
    };

    socket.onclose = () => {
      this.stopPing();
      if (!this.closed && this.token) {
        const delay = Math.min(30000, 1000 * Math.pow(2, this.attempts));
        this.attempts += 1;
        this.retryTimer = setTimeout(() => this.open(), delay);
      }
    };
  }

  private startPing() {
    this.stopPing();
    this.pingTimer = setInterval(() => {
      if (this.ws?.readyState === WebSocket.OPEN) {
        try {
          this.ws.send("ping");
        } catch {
          // ignore
        }
      }
    }, 25000);
  }

  private stopPing() {
    if (this.pingTimer) {
      clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
  }

  disconnect() {
    this.closed = true;
    this.token = null;
    this.stopPing();
    if (this.retryTimer) {
      clearTimeout(this.retryTimer);
      this.retryTimer = null;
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
    const fn = listener as Listener;
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    this.listeners.get(event)!.add(fn);
    return () => {
      this.listeners.get(event)?.delete(fn);
    };
  }

  private emit(event: string, data: unknown) {
    const set = this.listeners.get(event);
    if (!set) return;
    for (const fn of set) {
      try {
        fn(data);
      } catch {
        // isolate listener errors
      }
    }
  }
}

export const mobileSocket = new MobileRealtimeSocket();

export function subscribeBookingTracking(
  bookingId: number,
  token: string,
  onMessage: (msg: WsMessage) => void
): () => void {
  let closed = false;
  let ws: WebSocket | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let attempts = 0;

  const connect = () => {
    if (closed) return;
    const url = `${getWsBaseUrl()}/api/bookings/${bookingId}/ws/track?token=${encodeURIComponent(token)}`;
    ws = new WebSocket(url);

    ws.onopen = () => {
      attempts = 0;
    };
    ws.onmessage = (evt) => {
      try {
        const parsed = JSON.parse(String(evt.data)) as WsMessage;
        if (parsed?.event) {
          onMessage(parsed);
        }
      } catch {
        // ignore
      }
    };
    ws.onclose = () => {
      if (!closed && attempts < 5) {
        const delay = Math.min(15000, 1500 * Math.pow(2, attempts));
        attempts += 1;
        timer = setTimeout(connect, delay);
      }
    };
  };

  connect();

  return () => {
    closed = true;
    if (timer) clearTimeout(timer);
    if (ws) {
      try {
        ws.close();
      } catch {
        // ignore
      }
    }
  };
}
