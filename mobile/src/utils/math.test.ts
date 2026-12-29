import { describe, expect, it } from 'vitest';
import { computeAnalogStick, statesEqual } from './math';
import { NEUTRAL_CONTROLLER_STATE } from '../types/controller';

describe('computeAnalogStick', () => {
  it('returns (0, 0) inside dead-zone', () => {
    const out = computeAnalogStick(3, 4, 100, 0.1, 1.0); // mag = 0.05 < 0.1
    expect(out.x).toBe(0);
    expect(out.y).toBe(0);
  });

  it('inverts screen Y so pushing up yields +1.0', () => {
    const out = computeAnalogStick(0, -100, 100, 0.08, 1.0);
    expect(out.x).toBe(0);
    expect(out.y).toBe(1);
  });

  it('handles 360-degree diagonal movement smoothly on unit circle', () => {
    const out = computeAnalogStick(80, 80, 100, 0.08, 1.0);
    expect(out.x).toBeGreaterThan(0.6);
    expect(out.y).toBeLessThan(-0.6);
    expect(Math.hypot(out.x, out.y)).toBeLessThanOrEqual(1.001);
  });
});

describe('statesEqual', () => {
  it('treats identical states as equal for delta suppression', () => {
    expect(statesEqual(NEUTRAL_CONTROLLER_STATE, { ...NEUTRAL_CONTROLLER_STATE })).toBe(true);
  });

  it('detects button or axis changes', () => {
    expect(statesEqual(NEUTRAL_CONTROLLER_STATE, { ...NEUTRAL_CONTROLLER_STATE, b: 1 })).toBe(false);
    expect(statesEqual(NEUTRAL_CONTROLLER_STATE, { ...NEUTRAL_CONTROLLER_STATE, rt: 0.5 })).toBe(false);
  });
});
