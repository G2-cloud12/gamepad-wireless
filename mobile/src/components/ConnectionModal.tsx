import React, { useState } from 'react';
import { AlertTriangle, ExternalLink, Globe, Laptop, Lock, Monitor, Wifi, X } from 'lucide-react';
import type { ConnectionInfo, ConnectionStatus } from '../types/controller';

interface ConnectionModalProps {
  initialInfo: ConnectionInfo;
  initialRoomCode?: string;
  status: ConnectionStatus;
  statusDetail?: string;
  onConnectOnline: (roomCode: string) => void;
  onConnectLan: (info: ConnectionInfo) => void;
  onOpenReceiverMode: () => void;
  onClose: () => void;
}

export const ConnectionModal: React.FC<ConnectionModalProps> = ({
  initialInfo,
  initialRoomCode = '',
  status,
  statusDetail,
  onConnectOnline,
  onConnectLan,
  onOpenReceiverMode,
  onClose,
}) => {
  const [mode, setMode] = useState<'online' | 'lan'>(
    initialInfo.ip && !initialRoomCode ? 'lan' : 'online'
  );
  const [roomCode, setRoomCode] = useState(initialRoomCode);
  const [ip, setIp] = useState(initialInfo.ip);
  const [port, setPort] = useState(String(initialInfo.port || 8765));
  const [pin, setPin] = useState(initialInfo.pin);

  const isHttpsOrigin =
    typeof window !== 'undefined' && window.location.protocol === 'https:';

  const localCompanionUrl =
    ip.trim() ? `http://${ip.trim()}:${Number(port) || 8765}/?pin=${encodeURIComponent(pin.trim())}` : '';

  const handleSubmitOnline = (e: React.FormEvent) => {
    e.preventDefault();
    onConnectOnline(roomCode.trim().toUpperCase());
  };

  const handleSubmitLan = (e: React.FormEvent) => {
    e.preventDefault();
    onConnectLan({
      ip: ip.trim(),
      port: Number(port) || 8765,
      pin: pin.trim(),
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl bg-[#11151d] border border-zinc-800 shadow-2xl p-5 max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-xl bg-emerald-500/15 text-emerald-400">
              {mode === 'online' ? <Globe className="w-5 h-5" /> : <Laptop className="w-5 h-5" />}
            </div>
            <div>
              <h2 className="text-base font-bold text-white">Connect Controller</h2>
              <p className="text-xs text-zinc-400">
                {mode === 'online'
                  ? 'Zero install · Browser-to-Browser online'
                  : 'Local Wi-Fi · Native Windows games'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Switch Tabs */}
        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-zinc-900 border border-zinc-800 mb-4">
          <button
            type="button"
            onClick={() => setMode('online')}
            className={`py-1.5 px-2 rounded-lg text-xs font-bold transition-colors ${
              mode === 'online' ? 'bg-emerald-500 text-black' : 'text-zinc-400 hover:text-white'
            }`}
          >
            Online (No Install)
          </button>
          <button
            type="button"
            onClick={() => setMode('lan')}
            className={`py-1.5 px-2 rounded-lg text-xs font-bold transition-colors ${
              mode === 'lan' ? 'bg-emerald-500 text-black' : 'text-zinc-400 hover:text-white'
            }`}
          >
            Windows App (Wi-Fi)
          </button>
        </div>

        {status === 'error' && statusDetail && (
          <div className="mb-4 p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-xs">
            {statusDetail}
          </div>
        )}

        {mode === 'online' ? (
          <form onSubmit={handleSubmitOnline} className="space-y-3">
            <div>
              <label className="block text-[11px] font-semibold text-zinc-400 mb-1">
                6-Character Room Code (from PC Browser Receiver)
              </label>
              <input
                type="text"
                maxLength={8}
                placeholder="7X4K9M"
                value={roomCode}
                onChange={(e) => setRoomCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                required
                className="w-full px-3 py-2.5 rounded-xl bg-zinc-900 border border-zinc-700 text-lg tracking-[0.3em] text-center text-emerald-400 font-mono font-bold uppercase focus:outline-none focus:border-emerald-500"
              />
            </div>

            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-bold text-sm flex items-center justify-center gap-2 transition-colors"
            >
              <Globe className="w-4 h-4" />
              Connect Online
            </button>

            <div className="pt-2 border-t border-zinc-800/80">
              <button
                type="button"
                onClick={onOpenReceiverMode}
                className="w-full py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 text-xs font-semibold flex items-center justify-center gap-1.5"
              >
                <Monitor className="w-3.5 h-3.5 text-emerald-400" />
                On a PC/Laptop? Open Browser Receiver Here
              </button>
            </div>
          </form>
        ) : (
          <>
            {isHttpsOrigin && (
              <div className="mb-4 p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs space-y-2">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
                  <span>
                    Over HTTPS, Android Chrome blocks local <code>ws://</code>. Enter your laptop IP below and tap{' '}
                    <strong>Open Local Companion URL</strong>, or use <strong>Online (No Install)</strong> tab.
                  </span>
                </div>
                {localCompanionUrl && (
                  <a
                    href={localCompanionUrl}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 text-black font-bold text-xs"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    Open Local Companion URL
                  </a>
                )}
              </div>
            )}

            <form onSubmit={handleSubmitLan} className="space-y-3">
              <div className="grid grid-cols-3 gap-2.5">
                <div className="col-span-2">
                  <label className="block text-[11px] font-semibold text-zinc-400 mb-1">
                    Laptop Wi-Fi IP Address
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    placeholder="192.168.1.50"
                    value={ip}
                    onChange={(e) => setIp(e.target.value)}
                    required
                    className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-700 text-sm text-white focus:outline-none focus:border-emerald-500 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-zinc-400 mb-1">Port</label>
                  <input
                    type="number"
                    value={port}
                    onChange={(e) => setPort(e.target.value)}
                    required
                    className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-700 text-sm text-white focus:outline-none focus:border-emerald-500 font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-zinc-400 mb-1 flex items-center gap-1">
                  <Lock className="w-3 h-3 text-emerald-400" />
                  6-Digit Pairing PIN
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  placeholder="123456"
                  value={pin}
                  onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  required
                  className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-700 text-base tracking-[0.35em] text-center text-emerald-400 font-mono font-bold focus:outline-none focus:border-emerald-500"
                />
              </div>

              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-bold text-sm flex items-center justify-center gap-2 transition-colors"
              >
                <Wifi className="w-4 h-4" />
                Pair &amp; Connect
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
};
