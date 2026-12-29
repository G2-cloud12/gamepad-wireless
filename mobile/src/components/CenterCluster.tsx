import React, { useState } from 'react';
import {
  Activity,
  Maximize2,
  Minimize2,
  Menu,
  Power,
  Settings,
  Sliders,
  Unplug,
  View,
  Wifi,
  WifiOff,
} from 'lucide-react';
import type { ConnectionStatus } from '../types/controller';
import { triggerHaptic } from '../utils/haptics';

interface CenterClusterProps {
  status: ConnectionStatus;
  statusDetail?: string;
  latencyMs: number | null;
  serverName?: string;
  hapticsEnabled: boolean;
  testMode: boolean;
  editMode: boolean;
  isFullscreen: boolean;
  onToggleTestMode: () => void;
  onToggleFullscreen: () => void;
  onOpenConnect: () => void;
  onDisconnect: () => void;
  onOpenCustomize: () => void;
  onFinishEdit: () => void;
  onBackChange: (pressed: boolean) => void;
  onStartChange: (pressed: boolean) => void;
  onGuideChange: (pressed: boolean) => void;
}

export const CenterCluster: React.FC<CenterClusterProps> = ({
  status,
  statusDetail,
  latencyMs,
  serverName,
  hapticsEnabled,
  testMode,
  editMode,
  isFullscreen,
  onToggleTestMode,
  onToggleFullscreen,
  onOpenConnect,
  onDisconnect,
  onOpenCustomize,
  onFinishEdit,
  onBackChange,
  onStartChange,
  onGuideChange,
}) => {
  const [backPressed, setBackPressed] = useState(false);
  const [startPressed, setStartPressed] = useState(false);
  const [guidePressed, setGuidePressed] = useState(false);

  const isConnected = status === 'connected';
  const statusColor =
    status === 'connected'
      ? 'text-emerald-400 border-emerald-500/40 bg-emerald-500/10'
      : status === 'connecting' || status === 'authenticating' || status === 'reconnecting'
      ? 'text-amber-400 border-amber-500/40 bg-amber-500/10'
      : status === 'error'
      ? 'text-red-400 border-red-500/40 bg-red-500/10'
      : 'text-zinc-400 border-zinc-700 bg-zinc-900/80';

  return (
    <div className="flex flex-col items-center justify-between h-full py-1 px-2 min-w-[200px]">
      {/* Top Status & Action Bar */}
      <div className="flex flex-col items-center gap-1.5">
        <button
          type="button"
          onClick={onOpenConnect}
          className={`flex items-center gap-1.5 px-3 py-1 rounded-full border text-[11px] font-semibold transition-all ${statusColor}`}
        >
          {isConnected ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
          <span className="truncate max-w-[120px]">
            {isConnected ? serverName || 'Connected' : statusDetail || 'Tap to Connect'}
          </span>
          {isConnected && latencyMs !== null && (
            <span className="ml-1 px-1.5 py-0.2 rounded bg-black/40 font-mono text-[10px] text-emerald-300">
              {latencyMs}ms
            </span>
          )}
        </button>

        <div className="flex items-center gap-1.5">
          {isConnected && (
            <button
              type="button"
              onClick={onDisconnect}
              title="Disconnect"
              className="flex items-center gap-1 px-2 py-1 rounded-lg bg-red-500/15 hover:bg-red-500/25 border border-red-500/40 text-red-300 text-[10px] font-bold"
            >
              <Unplug className="w-3 h-3" />
              Disconnect
            </button>
          )}
          <button
            type="button"
            onClick={onToggleTestMode}
            title="Test Mode"
            className={`flex items-center gap-1 px-2 py-1 rounded-lg border text-[10px] font-semibold transition-colors ${
              testMode
                ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                : 'bg-zinc-900/80 border-zinc-700/80 text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Activity className="w-3 h-3" />
            Test
          </button>
          <button
            type="button"
            onClick={editMode ? onFinishEdit : onOpenCustomize}
            title="Customize Controller"
            className={`flex items-center gap-1 px-2 py-1 rounded-lg border text-[10px] font-semibold transition-colors ${
              editMode
                ? 'bg-emerald-500 text-black border-emerald-400'
                : 'bg-zinc-900/80 border-zinc-700/80 text-zinc-400 hover:text-zinc-200'
            }`}
          >
            {editMode ? <Sliders className="w-3 h-3" /> : <Settings className="w-3 h-3" />}
            {editMode ? 'Done' : 'Layout'}
          </button>
          <button
            type="button"
            onClick={onToggleFullscreen}
            title="Toggle Fullscreen"
            className="p-1 rounded-lg bg-zinc-900/80 border border-zinc-700/80 text-zinc-400 hover:text-zinc-200"
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Center Xbox Guide + Back/Start Cluster */}
      <div className="flex items-center gap-4 my-auto">
        <button
          type="button"
          aria-label="Back View Button"
          onPointerDown={(e) => {
            if (editMode) return;
            e.preventDefault();
            e.currentTarget.setPointerCapture(e.pointerId);
            setBackPressed(true);
            triggerHaptic(hapticsEnabled, 10);
            onBackChange(true);
          }}
          onPointerUp={() => {
            setBackPressed(false);
            onBackChange(false);
          }}
          onPointerCancel={() => {
            setBackPressed(false);
            onBackChange(false);
          }}
          className={`w-10 h-10 rounded-full border flex items-center justify-center transition-all touch-none ${
            backPressed
              ? 'bg-emerald-500 text-black border-emerald-300 scale-92'
              : 'bg-zinc-900/95 text-zinc-400 border-zinc-700 hover:text-zinc-200'
          }`}
        >
          <View className="w-4 h-4" />
        </button>

        {/* Xbox-style Guide Button */}
        <button
          type="button"
          aria-label="Xbox Guide Button"
          onPointerDown={(e) => {
            if (editMode) return;
            e.preventDefault();
            e.currentTarget.setPointerCapture(e.pointerId);
            setGuidePressed(true);
            triggerHaptic(hapticsEnabled, 16);
            onGuideChange(true);
          }}
          onPointerUp={() => {
            setGuidePressed(false);
            onGuideChange(false);
          }}
          onPointerCancel={() => {
            setGuidePressed(false);
            onGuideChange(false);
          }}
          className={`w-14 h-14 rounded-full border-2 flex items-center justify-center transition-all touch-none ${
            guidePressed
              ? 'bg-emerald-500 text-black border-emerald-200 scale-92'
              : 'bg-zinc-900 text-emerald-400 border-emerald-500/70 xbox-guide-glow'
          }`}
        >
          <Power className="w-6 h-6" />
        </button>

        <button
          type="button"
          aria-label="Start Menu Button"
          onPointerDown={(e) => {
            if (editMode) return;
            e.preventDefault();
            e.currentTarget.setPointerCapture(e.pointerId);
            setStartPressed(true);
            triggerHaptic(hapticsEnabled, 10);
            onStartChange(true);
          }}
          onPointerUp={() => {
            setStartPressed(false);
            onStartChange(false);
          }}
          onPointerCancel={() => {
            setStartPressed(false);
            onStartChange(false);
          }}
          className={`w-10 h-10 rounded-full border flex items-center justify-center transition-all touch-none ${
            startPressed
              ? 'bg-emerald-500 text-black border-emerald-300 scale-92'
              : 'bg-zinc-900/95 text-zinc-400 border-zinc-700 hover:text-zinc-200'
          }`}
        >
          <Menu className="w-4 h-4" />
        </button>
      </div>

      {/* Subtle brand footer */}
      <div className="text-[10px] font-semibold tracking-widest uppercase text-zinc-600">
        GamePad Wireless
      </div>
    </div>
  );
};
