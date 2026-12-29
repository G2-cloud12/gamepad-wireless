import React, { useRef, useState } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp } from 'lucide-react';
import { ButtonFlag } from '../types/controller';
import { triggerHaptic } from '../utils/haptics';

interface DPadProps {
  scale: number;
  hapticsEnabled: boolean;
  disabled?: boolean;
  onChange: (mask: number) => void;
}

export const DPad: React.FC<DPadProps> = ({
  scale,
  hapticsEnabled,
  disabled = false,
  onChange,
}) => {
  const padRef = useRef<HTMLDivElement | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const [activeMask, setActiveMask] = useState(0);

  const size = Math.round(112 * scale);

  const evaluatePointer = (clientX: number, clientY: number) => {
    const el = padRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const dead = rect.width * 0.14;

    let mask = 0;
    if (dy < -dead) mask |= ButtonFlag.DPadUp;
    if (dy > dead) mask |= ButtonFlag.DPadDown;
    if (dx < -dead) mask |= ButtonFlag.DPadLeft;
    if (dx > dead) mask |= ButtonFlag.DPadRight;

    if (mask !== activeMask) {
      if (mask !== 0) triggerHaptic(hapticsEnabled, 8);
      setActiveMask(mask);
      onChange(mask);
    }
  };

  const release = () => {
    pointerIdRef.current = null;
    setActiveMask(0);
    onChange(0);
  };

  const isUp = (activeMask & ButtonFlag.DPadUp) !== 0;
  const isDown = (activeMask & ButtonFlag.DPadDown) !== 0;
  const isLeft = (activeMask & ButtonFlag.DPadLeft) !== 0;
  const isRight = (activeMask & ButtonFlag.DPadRight) !== 0;

  return (
    <div
      ref={padRef}
      role="group"
      aria-label="D-Pad"
      onPointerDown={(e) => {
        if (disabled || pointerIdRef.current !== null) return;
        e.preventDefault();
        e.stopPropagation();
        e.currentTarget.setPointerCapture(e.pointerId);
        pointerIdRef.current = e.pointerId;
        evaluatePointer(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (pointerIdRef.current !== e.pointerId) return;
        e.preventDefault();
        evaluatePointer(e.clientX, e.clientY);
      }}
      onPointerUp={(e) => {
        if (pointerIdRef.current !== e.pointerId) return;
        e.preventDefault();
        release();
      }}
      onPointerCancel={release}
      onLostPointerCapture={release}
      style={{ width: size, height: size }}
      className="relative rounded-full bg-zinc-900/75 border border-zinc-800 shadow-inner flex items-center justify-center touch-none"
    >
      {/* Vertical bar */}
      <div className="absolute w-[34%] h-[82%] bg-zinc-800/95 rounded-lg border border-zinc-700/70 pointer-events-none" />
      {/* Horizontal bar */}
      <div className="absolute h-[34%] w-[82%] bg-zinc-800/95 rounded-lg border border-zinc-700/70 pointer-events-none" />
      {/* Center dish */}
      <div className="w-[26%] h-[26%] rounded-full bg-zinc-900/90 border border-zinc-700/60 z-10 pointer-events-none" />

      {/* Up */}
      <div
        className={`absolute top-1.5 left-1/2 -translate-x-1/2 p-1 rounded transition-colors pointer-events-none ${
          isUp ? 'text-emerald-400 scale-110' : 'text-zinc-400'
        }`}
      >
        <ChevronUp className="w-4 h-4" />
      </div>
      {/* Down */}
      <div
        className={`absolute bottom-1.5 left-1/2 -translate-x-1/2 p-1 rounded transition-colors pointer-events-none ${
          isDown ? 'text-emerald-400 scale-110' : 'text-zinc-400'
        }`}
      >
        <ChevronDown className="w-4 h-4" />
      </div>
      {/* Left */}
      <div
        className={`absolute left-1.5 top-1/2 -translate-y-1/2 p-1 rounded transition-colors pointer-events-none ${
          isLeft ? 'text-emerald-400 scale-110' : 'text-zinc-400'
        }`}
      >
        <ChevronLeft className="w-4 h-4" />
      </div>
      {/* Right */}
      <div
        className={`absolute right-1.5 top-1/2 -translate-y-1/2 p-1 rounded transition-colors pointer-events-none ${
          isRight ? 'text-emerald-400 scale-110' : 'text-zinc-400'
        }`}
      >
        <ChevronRight className="w-4 h-4" />
      </div>
    </div>
  );
};
