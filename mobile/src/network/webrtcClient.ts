import Peer, { type DataConnection } from 'peerjs';
import {
  NEUTRAL_CONTROLLER_STATE,
  type ConnectionStatus,
  type ControllerState,
} from '../types/controller';
import { statesEqual } from '../utils/math';

const ROOM_PREFIX = 'gpw-room-';

export function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

export interface WebRtcControllerEvents {
  onStatusChange: (status: ConnectionStatus, detail?: string) => void;
  onLatencyChange: (latencyMs: number | null) => void;
  onServerInfo: (info: { serverName: string; driver: string; gamepadReady: boolean }) => void;
  onPacketSent?: (packet: string) => void;
}

export class WebRtcControllerClient {
  private peer: Peer | null = null;
  private conn: DataConnection | null = null;
  private events: WebRtcControllerEvents;
  private seq = 0;
  private lastSentState: ControllerState = { ...NEUTRAL_CONTROLLER_STATE };
  private currentState: ControllerState = { ...NEUTRAL_CONTROLLER_STATE };
  private pingTimer: number | null = null;
  private keepaliveTimer: number | null = null;
  private isReady = false;

  constructor(events: WebRtcControllerEvents) {
    this.events = events;
  }

  public connect(roomCode: string): void {
    this.disconnect();
    const clean = roomCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (clean.length < 4) {
      this.events.onStatusChange('error', 'Enter a valid 6-character Room Code.');
      return;
    }

    this.events.onStatusChange('connecting', `Joining room ${clean}...`);
    const peer = new Peer();
    this.peer = peer;

    peer.on('open', () => {
      const conn = peer.connect(`${ROOM_PREFIX}${clean}`, { reliable: true });
      this.conn = conn;

      conn.on('open', () => {
        this.isReady = true;
        this.seq = 0;
        this.events.onServerInfo({
          serverName: `Browser Room ${clean}`,
          driver: 'WebRTC Online Receiver',
          gamepadReady: true,
        });
        this.events.onStatusChange('connected', `Room ${clean}`);
        this.sendRaw({ t: 'hello', device: this.getDeviceLabel() });
        this.startTimers();
        this.sendInputFrame(this.currentState);
      });

      conn.on('data', (raw) => {
        try {
          const msg = (typeof raw === 'string' ? JSON.parse(raw) : raw) as Record<string, unknown>;
          if (msg.t === 'pong' && typeof msg.ts === 'number') {
            const rtt = Math.max(1, Math.round(Date.now() - msg.ts));
            this.events.onLatencyChange(rtt);
            this.sendRaw({ t: 'latency', ts: rtt });
          } else if (msg.t === 'kick') {
            this.disconnect();
          }
        } catch {
          // Ignore malformed data
        }
      });

      conn.on('close', () => {
        this.cleanup();
        this.events.onStatusChange('disconnected', 'Room closed');
      });

      conn.on('error', (err) => {
        this.cleanup();
        this.events.onStatusChange('error', err.message || 'WebRTC connection failed.');
      });
    });

    peer.on('error', (err) => {
      this.cleanup();
      this.events.onStatusChange('error', err.message || 'Could not reach room.');
    });
  }

  public updateState(state: ControllerState): void {
    this.currentState = state;
    if (!this.isReady || !this.conn?.open) return;
    if (statesEqual(state, this.lastSentState)) return;
    this.sendInputFrame(state);
  }

  public disconnect(): void {
    if (this.conn?.open) {
      try {
        this.sendRaw({ t: 'in', s: ++this.seq, ts: Date.now(), lx: 0, ly: 0, rx: 0, ry: 0, lt: 0, rt: 0, b: 0 });
        this.sendRaw({ t: 'disconnect' });
      } catch {
        // Ignore
      }
    }
    this.cleanup();
    this.events.onStatusChange('disconnected');
  }

  private startTimers(): void {
    this.keepaliveTimer = window.setInterval(() => {
      if (this.isReady && this.conn?.open) {
        this.sendInputFrame(this.currentState);
      }
    }, 500);

    this.pingTimer = window.setInterval(() => {
      if (this.isReady && this.conn?.open) {
        this.sendRaw({ t: 'ping', ts: Date.now() });
      }
    }, 2000);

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
    if (!this.conn?.open) return;
    const json = JSON.stringify(obj);
    this.conn.send(json);
    this.events.onPacketSent?.(json);
  }

  private cleanup(): void {
    this.isReady = false;
    if (this.pingTimer !== null) clearInterval(this.pingTimer);
    if (this.keepaliveTimer !== null) clearInterval(this.keepaliveTimer);
    this.pingTimer = null;
    this.keepaliveTimer = null;
    this.conn?.close();
    this.conn = null;
    this.peer?.destroy();
    this.peer = null;
    this.events.onLatencyChange(null);
  }

  private getDeviceLabel(): string {
    if (/Android/i.test(navigator.userAgent)) return 'Android Browser';
    if (/iPhone|iPad/i.test(navigator.userAgent)) return 'iOS Browser';
    return 'Mobile Browser';
  }
}

export interface WebRtcReceiverEvents {
  onRoomReady: (roomCode: string) => void;
  onClientConnected: (deviceName: string) => void;
  onClientDisconnected: () => void;
  onStateChange: (state: ControllerState) => void;
  onLatencyChange: (latencyMs: number | null) => void;
  onError: (msg: string) => void;
}

export class WebRtcReceiverHost {
  private peer: Peer | null = null;
  private activeConn: DataConnection | null = null;
  private events: WebRtcReceiverEvents;
  private roomCode: string;
  private lastSeq = 0;
  private lastActivityMs = 0;
  private watchdogTimer: number | null = null;

  constructor(events: WebRtcReceiverEvents, roomCode?: string) {
    this.events = events;
    this.roomCode = roomCode || generateRoomCode();
  }

  public start(): void {
    const peer = new Peer(`${ROOM_PREFIX}${this.roomCode}`);
    this.peer = peer;

    peer.on('open', () => {
      this.events.onRoomReady(this.roomCode);
    });

    peer.on('connection', (conn) => {
      if (this.activeConn && this.activeConn.open) {
        try {
          this.activeConn.send(JSON.stringify({ t: 'kick' }));
          this.activeConn.close();
        } catch {
          // Ignore
        }
      }

      this.activeConn = conn;
      this.lastSeq = 0;
      this.lastActivityMs = Date.now();
      let deviceName = 'Phone Controller';

      conn.on('open', () => {
        this.events.onClientConnected(deviceName);
      });

      conn.on('data', (raw) => {
        this.lastActivityMs = Date.now();
        try {
          const msg = (typeof raw === 'string' ? JSON.parse(raw) : raw) as Record<string, unknown>;
          switch (msg.t) {
            case 'hello':
              deviceName = String(msg.device ?? 'Phone Controller');
              this.events.onClientConnected(deviceName);
              break;
            case 'in': {
              const s = Number(msg.s ?? 0);
              if (s > 0 && s <= this.lastSeq) break;
              if (s > 0) this.lastSeq = s;
              this.events.onStateChange({
                lx: Number(msg.lx ?? 0),
                ly: Number(msg.ly ?? 0),
                rx: Number(msg.rx ?? 0),
                ry: Number(msg.ry ?? 0),
                lt: Number(msg.lt ?? 0),
                rt: Number(msg.rt ?? 0),
                b: Number(msg.b ?? 0),
              });
              break;
            }
            case 'ping':
              conn.send(JSON.stringify({ t: 'pong', ts: msg.ts }));
              break;
            case 'latency':
              if (typeof msg.ts === 'number') {
                this.events.onLatencyChange(msg.ts);
              }
              break;
            case 'disconnect':
              conn.close();
              break;
          }
        } catch {
          // Ignore
        }
      });

      conn.on('close', () => {
        if (this.activeConn === conn) {
          this.activeConn = null;
          this.events.onStateChange(NEUTRAL_CONTROLLER_STATE);
          this.events.onLatencyChange(null);
          this.events.onClientDisconnected();
        }
      });
    });

    peer.on('error', (err) => {
      this.events.onError(err.message || 'Signaling error');
    });

    this.watchdogTimer = window.setInterval(() => {
      if (this.activeConn?.open && Date.now() - this.lastActivityMs > 1500) {
        this.events.onStateChange(NEUTRAL_CONTROLLER_STATE);
      }
    }, 300);
  }

  public disconnectClient(): void {
    if (this.activeConn?.open) {
      try {
        this.activeConn.send(JSON.stringify({ t: 'kick' }));
      } catch {
        // Ignore
      }
      this.activeConn.close();
    }
    this.activeConn = null;
    this.events.onStateChange(NEUTRAL_CONTROLLER_STATE);
    this.events.onLatencyChange(null);
    this.events.onClientDisconnected();
  }

  public destroy(): void {
    if (this.watchdogTimer !== null) clearInterval(this.watchdogTimer);
    this.watchdogTimer = null;
    this.activeConn?.close();
    this.activeConn = null;
    this.peer?.destroy();
    this.peer = null;
  }
}
