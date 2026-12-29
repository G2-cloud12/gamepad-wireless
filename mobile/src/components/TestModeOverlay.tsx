import React from 'react';
import { ButtonFlag, type ControllerState } from '../types/controller';

interface TestModeOverlayProps {
  state: ControllerState;
  lastPacket?: string;
}

const FLAG_NAMES: [number, string][] = [
  [ButtonFlag.A, 'A'],
  [ButtonFlag.B, 'B'],
  [ButtonFlag.X, 'X'],
  [ButtonFlag.Y, 'Y'],
  [ButtonFlag.LB, 'LB'],
  [ButtonFlag.RB, 'RB'],
  [ButtonFlag.Back, 'BACK'],
  [ButtonFlag.Start, 'START'],
  [ButtonFlag.Guide, 'GUIDE'],
  [ButtonFlag.L3, 'L3'],
  [ButtonFlag.R3, 'R3'],
  [ButtonFlag.DPadUp, 'UP'],
  [ButtonFlag.DPadDown, 'DOWN'],
  [ButtonFlag.DPadLeft, 'LEFT'],
  [ButtonFlag.DPadRight, 'RIGHT'],
];

export const TestModeOverlay: React.FC<TestModeOverlayProps> = ({ state, lastPacket }) => {
  const activeButtons = FLAG_NAMES.filter(([flag]) => (state.b & flag) !== 0).map(([, name]) => name);

  return (
    <div className="pointer-events-none fixed bottom-2 left-1/2 -translate-x-1/2 z-40 w-[min(92vw,540px)] rounded-xl bg-black/85 border border-emerald-500/40 backdrop-blur-md px-3 py-2 text-[10px] font-mono shadow-xl">
      <div className="flex items-center justify-between text-emerald-400 font-bold mb-1">
        <span>TEST MODE — LIVE INPUT TELEMETRY</span>
        <span>BITMASK: 0x{state.b.toString(16).toUpperCase().padStart(4, '0')}</span>
      </div>
      <div className="grid grid-cols-3 gap-2 text-zinc-300">
        <div>L-Stick: ({state.lx.toFixed(2)}, {state.ly.toFixed(2)})</div>
        <div>R-Stick: ({state.rx.toFixed(2)}, {state.ry.toFixed(2)})</div>
        <div>LT: {Math.round(state.lt * 100)}% | RT: {Math.round(state.rt * 100)}%</div>
      </div>
      <div className="mt-1 text-zinc-400 truncate">
        Buttons: {activeButtons.length > 0 ? activeButtons.join(' + ') : 'None'}
      </div>
      {lastPacket && (
        <div className="mt-0.5 text-zinc-500 truncate">Last TX: {lastPacket}</div>
      )}
    </div>
  );
};
