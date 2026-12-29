import type { ConnectionInfo, ControllerSettings, LayoutPresetId } from '../types/controller';

const SETTINGS_KEY = 'gamepad_wireless_settings_v1';
const CONNECTION_KEY = 'gamepad_wireless_connection_v1';

export const PRESET_OFFSETS: Record<LayoutPresetId, Record<string, { x: number; y: number }>> = {
  standard: {},
  compact: {
    leftStick: { x: 14, y: -6 },
    dpad: { x: 10, y: -10 },
    abxy: { x: -14, y: -6 },
    rightStick: { x: -10, y: -10 },
  },
  fps: {
    leftStick: { x: 6, y: 8 },
    rightStick: { x: -16, y: -18 },
    abxy: { x: -8, y: 12 },
  },
  custom: {},
};

export const DEFAULT_SETTINGS: ControllerSettings = {
  leftDeadZone: 0.08,
  rightDeadZone: 0.08,
  leftSensitivity: 1.0,
  rightSensitivity: 1.1,
  buttonScale: 1.0,
  hapticsEnabled: true,
  preset: 'standard',
  offsets: {},
};

export function loadSettings(): ControllerSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<ControllerSettings>;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      offsets: parsed.offsets ?? {},
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: ControllerSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadSavedConnection(): ConnectionInfo {
  const params = new URLSearchParams(window.location.search);
  const urlIp = params.get('ip');
  const urlPort = params.get('port');
  const urlPin = params.get('pin');

  const hostFallback =
    window.location.protocol === 'http:' &&
    window.location.hostname &&
    window.location.hostname !== 'localhost'
      ? window.location.hostname
      : '';

  let stored: Partial<ConnectionInfo> = {};
  try {
    const raw = localStorage.getItem(CONNECTION_KEY);
    if (raw) stored = JSON.parse(raw) as Partial<ConnectionInfo>;
  } catch {
    // Ignore
  }

  return {
    ip: urlIp || hostFallback || stored.ip || '',
    port: Number(urlPort) || Number(window.location.port) || stored.port || 8765,
    pin: urlPin || stored.pin || '',
  };
}

export function saveConnection(info: ConnectionInfo): void {
  try {
    localStorage.setItem(CONNECTION_KEY, JSON.stringify(info));
  } catch {
    // Ignore
  }
}
