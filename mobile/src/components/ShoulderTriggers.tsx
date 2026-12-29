import React, { useRef, useState } from 'react';
import { triggerHaptic } from '../utils/haptics';

interface AnalogTriggerProps {
  label: 'LT' | 'RT';
  hapticsEnabled: boolean;
  disabled?: boolean;
  onChange: (value: number) => void;
}

export const AnalogTrigger: React.FC<AnalogTriggerProps> = ({
  label,
  hapticsEnabled,
  disabled = false,
  onChange,
}) => {
  const ref = useRef<HTMLDivElement | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const [pressure, setPressure] = useState(0);

  const computePressure = (clientY: number, rect: DOMRect) => {
    // Top of trigger = 0.25 (tap gives full 1.0 if stationary, dragging down increases 0->1)
    const rel = Math.max(0.15, Math.min(1, (clientY - rect.top) / rect.height));
    // Map [0.15..0.85] -> [0.2..1.0], or if user taps near bottom/middle give responsive pull
    const val = Math.round(Math.min(1, Math.max(0, (rel - 0.08) / 0.78)) * 100) / 100;
    return val;
  };

  const release = () => {
    pointerIdRef.current = null;
    setPressure(0);
    onChange(0);
  };

  return (
    <div
      ref={ref}
      role="slider"
      aria-label={`${label} Analog Trigger`}
      aria-valuemin={0}
      aria-valuemax={1}
      aria-valuenow={pressure}
      onPointerDown={(e) => {
        if (disabled || pointerIdRef.current !== null) return;
        e.preventDefault();
        e.stopPropagation();
        e.currentTarget.setPointerCapture(e.pointerId);
        pointerIdRef.current = e.pointerId;
        const rect = e.currentTarget.getBoundingClientRect();
        // Initial tap defaults to full pull (1.0) if near bottom/center, or proportional on slide
        const initial = Math.max(0.85, computePressure(e.clientY, rect));
        setPressure(initial);
        triggerHaptic(hapticsEnabled, 10);
        onChange(initial);
      }}
      onPointerMove={(e) => {
        if (pointerIdRef.current !== e.pointerId || !ref.current) return;
        e.preventDefault();
        const val = computePressure(e.clientY, ref.current.getBoundingClientRect());
        setPressure(val);
        onChange(val);
      }}
      onPointerUp={(e) => {
        if (pointerIdRef.current !== e.pointerId) return;
        e.preventDefault();
        release();
      }}
      onPointerCancel={release}
      onLostPointerCapture={release}
      className={`relative w-24 h-11 rounded-xl border overflow-hidden flex items-center justify-between px-3 touch-none cursor-pointer transition-all ${
        pressure > 0
          ? 'border-emerald-400 bg-zinc-900 shadow-[0_0_16px_rgba(34,197,94,0.35)]'
          : 'border-zinc-700/80 bg-zinc-900/90 hover:border-zinc-600'
      }`}
    >
      {/* Analog pressure fill bar */}
      <div
        style={{ width: `${pressure * 100}%` }}
        className="absolute inset-y-0 left-0 bg-emerald-500/30 transition-[width] duration-75 pointer-events-none"
      />
      <span className="relative z-10 text-xs font-extrabold tracking-wider text-zinc-200">
        {label}
      </span>
      <span className="relative z-10 text-[10px] font-mono text-emerald-400">
        {Math.round(pressure * 100)}%
      </span>
    </div>
  );
};

interface BumperButtonProps {
  label: 'LB' | 'RB';
  hapticsEnabled: boolean;
  disabled?: boolean;
  onChange: (pressed: boolean) => void;
}

export const BumperButton: React.FC<BumperButtonProps> = ({
  label,
  hapticsEnabled,
  disabled = false,
  onChange,
}) => {
  const [pressed, setPressed] = useState(false);

  return (
    <button
      type="button"
      aria-label={`${label} Bumper`}
      aria-pressed={pressed}
      onPointerDown={(e) => {
        if (disabled) return;
        e.preventDefault();
        e.stopPropagation();
        e.currentTarget.setPointerCapture(e.pointerId);
        setPressed(true);
        triggerHaptic(hapticsEnabled, 10);
        onChange(true);
      }}
      onPointerUp={() => {
        setPressed(false);
        onChange(false);
      }}
      onPointerCancel={() => {
        setPressed(false);
        onChange(false);
      }}
      onLostPointerCapture={() => {
        setPressed(false);
        onChange(false);
      }}
      className={`w-24 h-9 rounded-xl border font-extrabold text-xs tracking-wider transition-all touch-none ${
        pressed
          ? 'bg-emerald-500 text-black border-emerald-300 scale-95 shadow-[0_0_16px_rgba(34,197,94,0.5)]'
          : 'bg-zinc-900/90 text-zinc-300 border-zinc-700/80 hover:border-zinc-500'
      }`}
    >
      {label}
    </button>
  );
};
