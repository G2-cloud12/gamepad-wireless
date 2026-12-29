import React, { useRef, useState } from 'react';
import { computeAnalogStick } from '../utils/math';
import { triggerHaptic } from '../utils/haptics';

interface AnalogStickProps {
  label: string;
  clickLabel: 'L3' | 'R3';
  deadZone: number;
  sensitivity: number;
  scale: number;
  hapticsEnabled: boolean;
  disabled?: boolean;
  onChange: (x: number, y: number) => void;
  onStickClickChange: (pressed: boolean) => void;
}

export const AnalogStick: React.FC<AnalogStickProps> = ({
  label,
  clickLabel,
  deadZone,
  sensitivity,
  scale,
  hapticsEnabled,
  disabled = false,
  onChange,
  onStickClickChange,
}) => {
  const baseRef = useRef<HTMLDivElement | null>(null);
  const activePointerId = useRef<number | null>(null);
  const centerRef = useRef<{ x: number; y: number; radius: number }>({ x: 0, y: 0, radius: 48 });

  const [knobPos, setKnobPos] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [normValues, setNormValues] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isActive, setIsActive] = useState(false);
  const [stickPressed, setStickPressed] = useState(false);

  const sizePx = Math.round(124 * scale);
  const knobSizePx = Math.round(54 * scale);

  const updateFromPointer = (clientX: number, clientY: number) => {
    const { x: cx, y: cy, radius } = centerRef.current;
    const dx = clientX - cx;
    const dy = clientY - cy;

    const result = computeAnalogStick(dx, dy, radius, deadZone, sensitivity);

    // Visual knob clamped to circle radius
    const dist = Math.hypot(dx, dy);
    const clampedDist = Math.min(dist, radius);
    const angle = Math.atan2(dy, dx);
    setKnobPos({
      x: clampedDist * Math.cos(angle),
      y: clampedDist * Math.sin(angle),
    });
    setNormValues({ x: result.x, y: result.y });
    onChange(result.x, result.y);
  };

  const resetStick = () => {
    activePointerId.current = null;
    setIsActive(false);
    setKnobPos({ x: 0, y: 0 });
    setNormValues({ x: 0, y: 0 });
    onChange(0, 0);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled || activePointerId.current !== null) return;
    e.preventDefault();
    e.stopPropagation();

    const el = baseRef.current;
    if (!el) return;
    el.setPointerCapture(e.pointerId);
    activePointerId.current = e.pointerId;

    const rect = el.getBoundingClientRect();
    const radius = Math.max(24, rect.width / 2 - knobSizePx / 4);
    centerRef.current = {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
      radius,
    };

    setIsActive(true);
    triggerHaptic(hapticsEnabled, 8);
    updateFromPointer(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerId.current !== e.pointerId) return;
    e.preventDefault();
    updateFromPointer(e.clientX, e.clientY);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerId.current !== e.pointerId) return;
    e.preventDefault();
    resetStick();
  };

  return (
    <div className="flex flex-col items-center gap-1.5 select-none">
      <div
        ref={baseRef}
        role="slider"
        aria-label={`${label} Analog Stick`}
        aria-valuetext={`X ${normValues.x.toFixed(2)}, Y ${normValues.y.toFixed(2)}`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onLostPointerCapture={resetStick}
        style={{ width: sizePx, height: sizePx }}
        className={`relative rounded-full flex items-center justify-center touch-none transition-colors duration-150 ${
          isActive
            ? 'bg-zinc-900/95 ring-2 ring-emerald-500/70 shadow-[0_0_24px_rgba(16,185,129,0.22)]'
            : 'bg-zinc-900/80 ring-1 ring-zinc-700/80 shadow-inner'
        }`}
      >
        {/* Crosshair & dead-zone guide */}
        <div className="absolute inset-3 rounded-full border border-zinc-800/90 pointer-events-none" />
        <div
          style={{
            width: `${Math.max(16, deadZone * 100)}%`,
            height: `${Math.max(16, deadZone * 100)}%`,
          }}
          className="absolute rounded-full border border-emerald-500/20 bg-emerald-500/5 pointer-events-none"
        />

        {/* Thumbstick Knob */}
        <div
          style={{
            width: knobSizePx,
            height: knobSizePx,
            transform: `translate(${knobPos.x}px, ${knobPos.y}px)`,
            transition: isActive ? 'none' : 'transform 110ms cubic-bezier(0.22, 1, 0.36, 1)',
          }}
          className={`rounded-full pointer-events-none flex items-center justify-center border ${
            isActive
              ? 'bg-gradient-to-b from-zinc-700 to-zinc-800 border-emerald-400/80 shadow-[0_4px_16px_rgba(0,0,0,0.7)]'
              : 'bg-gradient-to-b from-zinc-700/95 to-zinc-850 border-zinc-600/80 shadow-[0_6px_14px_rgba(0,0,0,0.6)]'
          }`}
        >
          <div className="w-3/5 h-3/5 rounded-full border border-zinc-600/50 bg-zinc-900/60" />
        </div>
      </div>

      {/* Stick Click (L3 / R3) + Live Readout */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onPointerDown={(e) => {
            if (disabled) return;
            e.preventDefault();
            e.currentTarget.setPointerCapture(e.pointerId);
            setStickPressed(true);
            triggerHaptic(hapticsEnabled, 12);
            onStickClickChange(true);
          }}
          onPointerUp={() => {
            setStickPressed(false);
            onStickClickChange(false);
          }}
          onPointerCancel={() => {
            setStickPressed(false);
            onStickClickChange(false);
          }}
          className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold tracking-wider border transition-all touch-none ${
            stickPressed
              ? 'bg-emerald-500 text-black border-emerald-400 scale-95'
              : 'bg-zinc-900/90 text-zinc-400 border-zinc-700/80 hover:text-zinc-200'
          }`}
        >
          {clickLabel}
        </button>
        <span className="text-[10px] font-mono text-zinc-500 w-20 text-center">
          {normValues.x.toFixed(2)},{normValues.y.toFixed(2)}
        </span>
      </div>
    </div>
  );
};
