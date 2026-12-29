import React, { useRef, useState } from 'react';
import { ButtonFlag } from '../types/controller';
import { triggerHaptic } from '../utils/haptics';

interface ActionButtonsProps {
  scale: number;
  hapticsEnabled: boolean;
  disabled?: boolean;
  onChange: (mask: number) => void;
}

interface FaceButtonDef {
  label: 'A' | 'B' | 'X' | 'Y';
  flag: number;
  posClass: string;
  baseColor: string;
  activeColor: string;
}

const FACE_BUTTONS: FaceButtonDef[] = [
  {
    label: 'Y',
    flag: ButtonFlag.Y,
    posClass: 'top-0 left-1/2 -translate-x-1/2',
    baseColor: 'border-amber-500/60 text-amber-400 bg-zinc-900/95',
    activeColor: 'bg-amber-500 text-black border-amber-300 shadow-[0_0_20px_rgba(245,158,11,0.65)] scale-92',
  },
  {
    label: 'X',
    flag: ButtonFlag.X,
    posClass: 'left-0 top-1/2 -translate-y-1/2',
    baseColor: 'border-blue-500/60 text-blue-400 bg-zinc-900/95',
    activeColor: 'bg-blue-500 text-white border-blue-300 shadow-[0_0_20px_rgba(59,130,246,0.65)] scale-92',
  },
  {
    label: 'B',
    flag: ButtonFlag.B,
    posClass: 'right-0 top-1/2 -translate-y-1/2',
    baseColor: 'border-red-500/60 text-red-400 bg-zinc-900/95',
    activeColor: 'bg-red-500 text-white border-red-300 shadow-[0_0_20px_rgba(239,68,68,0.65)] scale-92',
  },
  {
    label: 'A',
    flag: ButtonFlag.A,
    posClass: 'bottom-0 left-1/2 -translate-x-1/2',
    baseColor: 'border-emerald-500/70 text-emerald-400 bg-zinc-900/95',
    activeColor: 'bg-emerald-500 text-black border-emerald-300 shadow-[0_0_20px_rgba(34,197,94,0.7)] scale-92',
  },
];

export const ActionButtons: React.FC<ActionButtonsProps> = ({
  scale,
  hapticsEnabled,
  disabled = false,
  onChange,
}) => {
  // Track pointerId -> button flag for true multi-touch simultaneous presses
  const activePointers = useRef<Map<number, number>>(new Map());
  const [pressedMask, setPressedMask] = useState(0);

  const clusterSize = Math.round(146 * scale);
  const btnSize = Math.round(48 * scale);

  const syncMask = () => {
    let mask = 0;
    for (const flag of activePointers.current.values()) {
      mask |= flag;
    }
    setPressedMask(mask);
    onChange(mask);
  };

  return (
    <div
      style={{ width: clusterSize, height: clusterSize }}
      className="relative select-none touch-none"
      role="group"
      aria-label="ABXY Face Buttons"
    >
      {FACE_BUTTONS.map((btn) => {
        const isPressed = (pressedMask & btn.flag) !== 0;
        return (
          <button
            key={btn.label}
            type="button"
            aria-label={`Button ${btn.label}`}
            aria-pressed={isPressed}
            style={{ width: btnSize, height: btnSize }}
            onPointerDown={(e) => {
              if (disabled) return;
              e.preventDefault();
              e.stopPropagation();
              e.currentTarget.setPointerCapture(e.pointerId);
              activePointers.current.set(e.pointerId, btn.flag);
              triggerHaptic(hapticsEnabled, 12);
              syncMask();
            }}
            onPointerUp={(e) => {
              if (activePointers.current.delete(e.pointerId)) {
                syncMask();
              }
            }}
            onPointerCancel={(e) => {
              if (activePointers.current.delete(e.pointerId)) {
                syncMask();
              }
            }}
            onLostPointerCapture={(e) => {
              if (activePointers.current.delete(e.pointerId)) {
                syncMask();
              }
            }}
            className={`absolute ${btn.posClass} rounded-full border-2 font-black text-lg flex items-center justify-center transition-all duration-75 touch-none shadow-lg ${
              isPressed ? btn.activeColor : btn.baseColor
            }`}
          >
            {btn.label}
          </button>
        );
      })}
    </div>
  );
};
