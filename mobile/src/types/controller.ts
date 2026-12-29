export const ButtonFlag = {
  None: 0,
  A: 1 << 0,
  B: 1 << 1,
  X: 1 << 2,
  Y: 1 << 3,
  LB: 1 << 4,
  RB: 1 << 5,
  Back: 1 << 6,
  Start: 1 << 7,
  Guide: 1 << 8,
  L3: 1 << 9,
  R3: 1 << 10,
  DPadUp: 1 << 11,
  DPadDown: 1 << 12,
  DPadLeft: 1 << 13,
  DPadRight: 1 << 14,
} as const;

export type ButtonFlagValue = (typeof ButtonFlag)[keyof typeof ButtonFlag];

export interface ControllerState {
  lx: number; // -1 to 1
  ly: number; // -1 to 1 (+1 is up)
  rx: number; // -1 to 1
  ry: number; // -1 to 1 (+1 is up)
  lt: number; // 0 to 1
  rt: number; // 0 to 1
  b: number;  // 15-bit button bitmask
}

export const NEUTRAL_CONTROLLER_STATE: ControllerState = {
  lx: 0,
  ly: 0,
  rx: 0,
  ry: 0,
  lt: 0,
  rt: 0,
  b: 0,
};

export type LayoutPresetId = 'standard' | 'compact' | 'fps' | 'custom';

export interface ElementOffset {
  x: number; // px offset
  y: number; // px offset
}

export interface ControllerSettings {
  leftDeadZone: number;   // 0.0 to 0.35
  rightDeadZone: number;  // 0.0 to 0.35
  leftSensitivity: number;  // 0.5 to 2.0
  rightSensitivity: number; // 0.5 to 2.0
  buttonScale: number;    // 0.75 to 1.35
  hapticsEnabled: boolean;
  preset: LayoutPresetId;
  offsets: Record<string, ElementOffset>;
}

export type ConnectionStatus =
  | 'disconnected'
  | 'connecting'
  | 'authenticating'
  | 'connected'
  | 'reconnecting'
  | 'error';

export interface ConnectionInfo {
  ip: string;
  port: number;
  pin: string;
}
