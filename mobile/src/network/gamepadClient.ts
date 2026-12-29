import {
  NEUTRAL_CONTROLLER_STATE,
  type ConnectionInfo,
  type ConnectionStatus,
  type ControllerState,
} from '../types/controller';
import { statesEqual } from '../utils/math';

export interface ClientEvents {
  onStatusChange: (status: ConnectionStatus, detail?: string) => void;
  onLatencyChange: (latencyMs: number | null) => void;
  onServerInfo: (info: { serverName: string; driver: string; gamepadReady: boolean }) => void;
  onPacketSent?: (packet: string) => void;
}

export class GamepadWebSocketClient {
  private ws: WebSocket | null = null;
  private events: ClientEvents;
  private info: ConnectionInfo | null = null;
  private seq = 0;
  private lastSentState: ControllerState = { ...NEUTRAL_CONTROLLER_STATE };
  private currentState: ControllerState = { ...NEUTRAL_CONTROLLER_STATE };

  private keepaliveTimer: number | null = null;
  private pingTimer: number | null = null;
  private reconnectTimer: number | null = null;
  private connectTimeoutTimer: number | null = null;

  private manualDisconnect = false;
  private reconnectAttempts = 0;
  private readonly maxReconnectAttempts = 5;
  private isAuthenticated = false;

  constructor(events: ClientEvents) {
    this.events = events;
  }

  public connect(info: ConnectionInfo): void {
    this.manualDisconnect = false;
    this.reconnectAttempts = 0;
    this.info = { ...info };
    this.openSocket();
  }

  public disconnect(): void {
    this.manualDisconnect = true;
    this.clearTimers();

    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      try {
        // Send neutral state + disconnect before closing
        this.sendRaw({ t: 'in', s: ++this.seq, ts: Date.now(), lx: 0, ly: 0, rx: 0, ry: 0, lt: 0, rt: 0, b: 0 });
        this.sendRaw({ t: 'disconnect' });
      } catch {
        // Ignore
      }
      this.ws.close(1000, 'User disconnected');
    } else if (this.ws) {
      this.ws.close();
    }

    this.ws = null;
    this.isAuthenticated = false;
    this.events.onLatencyChange(null);
    this.events.onStatusChange('disconnected');
  }

  public updateState(state: ControllerState): void {
    this.currentState = state;
    if (!this.isAuthenticated || !this.ws || this.ws.readyState !== WebSocket.OPEN) {
      return;
    }

    if (statesEqual(state, this.lastSentState)) {
      return;
    }

    this.sendInputFrame(state);
  }

  private openSocket(): void {
    if (!this.info) return;
    this.clearTimers();
    this.isAuthenticated = false;

    const { ip, port } = this.info;
    if (!ip.trim()) {
      this.events.onStatusChange('error', 'Please enter your laptop IP address.');
      return;
    }

    this.events.onStatusChange(
      this.reconnectAttempts > 0 ? 'reconnecting' : 'connecting',
      `Connecting to ${ip}:${port}...`
    );

    let socket: WebSocket;
    try {
      socket = new WebSocket(`ws://${ip.trim()}:${port}/ws`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Blocked by browser security policy.';
      this.events.onStatusChange('error', msg);
      return;
    }

    this.ws = socket;

    this.connectTimeoutTimer = window.setTimeout(() => {
      if (socket.readyState === WebSocket.CONNECTING) {
        socket.close();
        this.events.onStatusChange('error', 'Connection timed out. Check Wi-Fi and Windows Firewall.');
      }
    }, 5000);

    socket.onopen = () => {
      if (this.connectTimeoutTimer) {
        clearTimeout(this.connectTimeoutTimer);
        this.connectTimeoutTimer = null;
      }
      this.events.onStatusChange('authenticating', 'Verifying pairing PIN...');
      this.sendRaw({
        t: 'auth',
        pin: this.info?.pin ?? '',
        device: this.getDeviceLabel(),
      });
    };

    socket.onmessage = (ev) => {
      try {
        const msg = JSON.parse(String(ev.data)) as Record<string, unknown>;
        switch (msg.t) {
          case 'auth_ok': {
            this.isAuthenticated = true;
            this.reconnectAttempts = 0;
            this.seq = 0;
            this.events.onServerInfo({
              serverName: String(msg.serverName ?? 'Windows PC'),
              driver: String(msg.driver ?? 'Virtual Xbox 360'),
              gamepadReady: Boolean(msg.gamepadReady),
            });
            this.events.onStatusChange('connected', String(msg.serverName ?? 'Connected'));
            this.startHeartbeats();
            this.sendInputFrame(this.currentState);
            break;
          }
          case 'pong': {
            const sentTs = Number(msg.ts ?? 0);
            if (sentTs > 0) {
              const rtt = Math.max(1, Math.round(Date.now() - sentTs));
              this.events.onLatencyChange(rtt);
              this.sendRaw({ t: 'latency', ts: rtt });
            }
            break;
          }
          case 'error': {
            const code = String(msg.code ?? 'ERROR');
            const message = String(msg.message ?? 'Connection error');
            if (code === 'INVALID_PIN' || code === 'LOCKED_OUT' || code === 'UNAUTHORIZED') {
              this.manualDisconnect = true;
              this.events.onStatusChange('error', message);
              socket.close();
            } else if (code === 'SERVER_DISCONNECT') {
              this.manualDisconnect = true;
              this.events.onStatusChange('disconnected', message);
            }
            break;
          }
        }
      } catch {
        // Ignore malformed frame
      }
    };

    socket.onerror = () => {
      // Handled in onclose
    };

    socket.onclose = () => {
      this.clearTimers();
      this.isAuthenticated = false;
      this.events.onLatencyChange(null);

      if (this.manualDisconnect) {
        return;
      }

      if (this.reconnectAttempts < this.maxReconnectAttempts) {
        this.reconnectAttempts++;
        const delayMs = Math.min(4000, 600 * this.reconnectAttempts);
        this.events.onStatusChange(
          'reconnecting',
          `Reconnecting (${this.reconnectAttempts}/${this.maxReconnectAttempts})...`
        );
        this.reconnectTimer = window.setTimeout(() => this.openSocket(), delayMs);
      } else {
        this.events.onStatusChange('error', 'Connection lost. Tap Connect to retry.');
      }
    };
  }

  private startHeartbeats(): void {
    this.keepaliveTimer = window.setInterval(() => {
      if (this.isAuthenticated && this.ws?.readyState === WebSocket.OPEN) {
        this.sendInputFrame(this.currentState);
      }
    }, 500);

    this.pingTimer = window.setInterval(() => {
      if (this.isAuthenticated && this.ws?.readyState === WebSocket.OPEN) {
        this.sendRaw({ t: 'ping', ts: Date.now() });
      }
    }, 2000);

    // Immediate first ping
    this.sendRaw({ t: 'ping', ts: Date.now() });
  }

  private sendInputFrame(state: ControllerState): void {
    const payload = {
      t: 'in',
      s: ++this.seq,
      ts: Date.now(),
      lx: state.lx,
      ly: state.ly,
      rx: state.rx,
      ry: state.ry,
      lt: state.lt,
      rt: state.rt,
      b: state.b,
    };
    this.lastSentState = { ...state };
    this.sendRaw(payload);
  }

  private sendRaw(obj: unknown): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    const json = JSON.stringify(obj);
    this.ws.send(json);
    this.events.onPacketSent?.(json);
  }

  private clearTimers(): void {
    if (this.keepaliveTimer !== null) clearInterval(this.keepaliveTimer);
    if (this.pingTimer !== null) clearInterval(this.pingTimer);
    if (this.reconnectTimer !== null) clearTimeout(this.reconnectTimer);
    if (this.connectTimeoutTimer !== null) clearTimeout(this.connectTimeoutTimer);
    this.keepaliveTimer = null;
    this.pingTimer = null;
    this.reconnectTimer = null;
    this.connectTimeoutTimer = null;
  }

  private getDeviceLabel(): string {
    const ua = navigator.userAgent;
    if (/Android/i.test(ua)) return 'Android Phone';
    if (/iPhone|iPad/i.test(ua)) return 'iOS Device';
    return 'Web Controller';
  }
}
