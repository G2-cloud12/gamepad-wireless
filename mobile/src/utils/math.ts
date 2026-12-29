import type { ControllerState } from '../types/controller';

export interface StickOutput {
  x: number;
  y: number;
  rawX: number;
  rawY: number;
}

/**
 * Converts pointer delta (dx, dy in screen pixels where +dy is down)
 * into normalized Xbox analog coordinates [-1, 1] where +y is UP,
 * applying radial dead-zone and sensitivity scaling.
 */
export function computeAnalogStick(
  dx: number,
  dy: number,
  maxRadius: number,
  deadZone: number,
  sensitivity: number
): StickOutput {
  if (maxRadius <= 0) {
    return { x: 0, y: 0, rawX: 0, rawY: 0 };
  }

  const dist = Math.hypot(dx, dy);
  const clampedDist = Math.min(dist, maxRadius);
  const angle = Math.atan2(dy, dx);

  // Normalized raw coordinates on unit circle (invert Y so +1 is up)
  const normMag = clampedDist / maxRadius;
  const rawX = normMag * Math.cos(angle);
  const rawY = -normMag * Math.sin(angle);

  const dz = Math.max(0, Math.min(0.5, deadZone));
  if (normMag <= dz) {
    return { x: 0, y: 0, rawX, rawY };
  }

  // Rescale [deadZone, 1] -> [0, 1] smoothly
  const rescaled = (normMag - dz) / (1 - dz);
  const sens = Math.max(0.25, Math.min(3.0, sensitivity));
  const scaledMag = Math.min(1, Math.pow(rescaled, 1 / sens));

  const x = round3(scaledMag * Math.cos(angle));
  const y = round3(-scaledMag * Math.sin(angle));

  return { x, y, rawX, rawY };
}

export function round3(n: number): number {
  const v = Math.round(n * 1000) / 1000;
  return Object.is(v, -0) ? 0 : v;
}

export function statesEqual(a: ControllerState, b: ControllerState): boolean {
  return (
    a.b === b.b &&
    Math.abs(a.lx - b.lx) < 0.002 &&
    Math.abs(a.ly - b.ly) < 0.002 &&
    Math.abs(a.rx - b.rx) < 0.002 &&
    Math.abs(a.ry - b.ry) < 0.002 &&
    Math.abs(a.lt - b.lt) < 0.004 &&
    Math.abs(a.rt - b.rt) < 0.004
  );
}
