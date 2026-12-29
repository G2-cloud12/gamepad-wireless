import React, { useEffect, useRef, useState } from 'react';
import { Check, Copy, Gamepad2, Monitor, Unplug, Wifi, WifiOff } from 'lucide-react';
import QRCode from 'qrcode';
import { WebRtcReceiverHost } from '../network/webrtcClient';
import {
  ButtonFlag,
  NEUTRAL_CONTROLLER_STATE,
  type ControllerState,
} from '../types/controller';
import { MiniArcadeGame } from './MiniArcadeGame';

interface BrowserReceiverViewProps {
  onSwitchToController: () => void;
}

const BUTTON_LABELS: [number, string, string][] = [
  [ButtonFlag.A, 'A', 'bg-emerald-500 text-black'],
  [ButtonFlag.B, 'B', 'bg-red-500 text-white'],
  [ButtonFlag.X, 'X', 'bg-blue-500 text-white'],
  [ButtonFlag.Y, 'Y', 'bg-amber-500 text-black'],
  [ButtonFlag.LB, 'LB', 'bg-zinc-200 text-black'],
  [ButtonFlag.RB, 'RB', 'bg-zinc-200 text-black'],
  [ButtonFlag.Back, 'BACK', 'bg-zinc-200 text-black'],
  [ButtonFlag.Start, 'START', 'bg-zinc-200 text-black'],
  [ButtonFlag.Guide, 'XBOX', 'bg-emerald-400 text-black'],
  [ButtonFlag.L3, 'L3', 'bg-emerald-400 text-black'],
  [ButtonFlag.R3, 'R3', 'bg-emerald-400 text-black'],
  [ButtonFlag.DPadUp, 'UP', 'bg-emerald-400 text-black'],
  [ButtonFlag.DPadDown, 'DOWN', 'bg-emerald-400 text-black'],
  [ButtonFlag.DPadLeft, 'LEFT', 'bg-emerald-400 text-black'],
  [ButtonFlag.DPadRight, 'RIGHT', 'bg-emerald-400 text-black'],
];

export const BrowserReceiverView: React.FC<BrowserReceiverViewProps> = ({
  onSwitchToController,
}) => {
  const [roomCode, setRoomCode] = useState<string>('------');
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [connectedDevice, setConnectedDevice] = useState<string | null>(null);
  const [latencyMs, setLatencyMs] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [activeTab, setActiveTab] = useState<'tester' | 'game'>('tester');

  const [state, setState] = useState<ControllerState>(NEUTRAL_CONTROLLER_STATE);
  const stateRef = useRef<ControllerState>(NEUTRAL_CONTROLLER_STATE);
  const hostRef = useRef<WebRtcReceiverHost | null>(null);

  const shareUrl =
    roomCode !== '------'
      ? `${window.location.origin}${window.location.pathname}?room=${roomCode}`
      : '';

  useEffect(() => {
    const host = new WebRtcReceiverHost({
      onRoomReady: (code) => {
        setRoomCode(code);
        const url = `${window.location.origin}${window.location.pathname}?room=${code}`;
        QRCode.toDataURL(url, { width: 200, margin: 1 }).then(setQrDataUrl).catch(() => {});
      },
      onClientConnected: (device) => {
        setConnectedDevice(device);
        setErrorMsg(null);
      },
      onClientDisconnected: () => {
        setConnectedDevice(null);
        setLatencyMs(null);
      },
      onStateChange: (next) => {
        stateRef.current = next;
        setState(next);
      },
      onLatencyChange: setLatencyMs,
      onError: setErrorMsg,
    });

    hostRef.current = host;
    host.start();

    return () => {
      host.destroy();
    };
  }, []);

  const handleCopy = () => {
    if (!shareUrl) return;
    navigator.clipboard.writeText(shareUrl).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    });
  };

  return (
    <div className="min-h-full w-full bg-[#090b0f] text-zinc-100 p-4 sm:p-6 overflow-y-auto select-text touch-auto">
      <div className="max-w-5xl mx-auto space-y-4">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-emerald-500/15 text-emerald-400">
              <Monitor className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-white">
                GamePad Wireless — Online Browser Receiver
              </h1>
              <p className="text-xs text-zinc-400">
                100% online · Zero downloads · Works in any mobile &amp; PC browser
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onSwitchToController}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-xs font-semibold text-zinc-200"
          >
            <Gamepad2 className="w-4 h-4 text-emerald-400" />
            Switch to Phone Controller Mode
          </button>
        </div>

        {errorMsg && (
          <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-xs">
            {errorMsg}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Left Card: QR Code & Room Code */}
          <div className="rounded-2xl bg-[#11151d] border border-zinc-800 p-5 flex flex-col items-center text-center space-y-3">
            <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
              Scan on Phone (No Install)
            </span>

            <div className="bg-white p-2.5 rounded-xl">
              {qrDataUrl ? (
                <img src={qrDataUrl} alt="Room QR Code" className="w-44 h-44" />
              ) : (
                <div className="w-44 h-44 flex items-center justify-center text-zinc-500 text-xs">
                  Generating QR...
                </div>
              )}
            </div>

            <div className="w-full rounded-xl bg-[#090b0f] border border-zinc-800 p-3">
              <div className="text-[10px] font-bold uppercase text-zinc-500">Online Room Code</div>
              <div className="text-2xl font-mono font-black tracking-[0.25em] text-emerald-400 mt-0.5">
                {roomCode}
              </div>
            </div>

            {shareUrl && (
              <button
                type="button"
                onClick={handleCopy}
                className="w-full py-2 px-3 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-xs font-semibold flex items-center justify-center gap-1.5"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Copied Phone Link!' : 'Copy Phone Link'}
              </button>
            )}
          </div>

          {/* Right 2 Columns: Status + Live Tester / Playable Mini-Game */}
          <div className="md:col-span-2 space-y-4">
            {/* Connection Status Bar */}
            <div className="rounded-2xl bg-[#11151d] border border-zinc-800 p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                {connectedDevice ? (
                  <Wifi className="w-5 h-5 text-emerald-400" />
                ) : (
                  <WifiOff className="w-5 h-5 text-zinc-500" />
                )}
                <div>
                  <div className="text-sm font-bold text-white">
                    {connectedDevice ? `Connected: ${connectedDevice}` : 'Waiting for phone to join room...'}
                  </div>
                  <div className="text-xs text-zinc-400 font-mono">
                    {latencyMs !== null ? `Latency: ${latencyMs} ms` : 'WebRTC Peer-to-Peer DataChannel'}
                  </div>
                </div>
              </div>

              {connectedDevice && (
                <button
                  type="button"
                  onClick={() => hostRef.current?.disconnectClient()}
                  className="px-3 py-1.5 rounded-xl bg-red-500/15 hover:bg-red-500/25 border border-red-500/40 text-red-300 text-xs font-bold flex items-center gap-1.5"
                >
                  <Unplug className="w-3.5 h-3.5" />
                  Disconnect
                </button>
              )}
            </div>

            {/* Tabs: Live Controller Visualizer | Playable Mini-Game */}
            <div className="rounded-2xl bg-[#11151d] border border-zinc-800 p-4 space-y-4">
              <div className="flex items-center gap-2 border-b border-zinc-800 pb-3">
                <button
                  type="button"
                  onClick={() => setActiveTab('tester')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                    activeTab === 'tester'
                      ? 'bg-emerald-500 text-black'
                      : 'bg-zinc-900 text-zinc-400 hover:text-white'
                  }`}
                >
                  Live Controller Visualizer
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('game')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                    activeTab === 'game'
                      ? 'bg-emerald-500 text-black'
                      : 'bg-zinc-900 text-zinc-400 hover:text-white'
                  }`}
                >
                  Play Mini-Game (Neon Arena)
                </button>
              </div>

              {activeTab === 'tester' ? (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {/* Left Stick Dot */}
                    <div className="rounded-xl bg-[#090b0f] border border-zinc-800 p-3 flex flex-col items-center">
                      <span className="text-[10px] font-bold text-zinc-400 mb-2">LEFT STICK</span>
                      <div className="relative w-20 h-20 rounded-full border border-zinc-700 bg-zinc-900/70">
                        <div
                          style={{
                            transform: `translate(${state.lx * 30}px, ${-state.ly * 30}px)`,
                          }}
                          className="absolute left-1/2 top-1/2 -ml-2.5 -mt-2.5 w-5 h-5 rounded-full bg-emerald-400 shadow"
                        />
                      </div>
                      <span className="text-[10px] font-mono text-zinc-400 mt-1.5">
                        {state.lx.toFixed(2)}, {state.ly.toFixed(2)}
                      </span>
                    </div>

                    {/* Right Stick Dot */}
                    <div className="rounded-xl bg-[#090b0f] border border-zinc-800 p-3 flex flex-col items-center">
                      <span className="text-[10px] font-bold text-zinc-400 mb-2">RIGHT STICK</span>
                      <div className="relative w-20 h-20 rounded-full border border-zinc-700 bg-zinc-900/70">
                        <div
                          style={{
                            transform: `translate(${state.rx * 30}px, ${-state.ry * 30}px)`,
                          }}
                          className="absolute left-1/2 top-1/2 -ml-2.5 -mt-2.5 w-5 h-5 rounded-full bg-emerald-400 shadow"
                        />
                      </div>
                      <span className="text-[10px] font-mono text-zinc-400 mt-1.5">
                        {state.rx.toFixed(2)}, {state.ry.toFixed(2)}
                      </span>
                    </div>

                    {/* Triggers */}
                    <div className="col-span-2 rounded-xl bg-[#090b0f] border border-zinc-800 p-3 flex flex-col justify-center space-y-3">
                      <div>
                        <div className="flex justify-between text-[11px] font-mono mb-1">
                          <span className="text-zinc-400 font-bold">LT PRESSURE</span>
                          <span className="text-emerald-400">{Math.round(state.lt * 100)}%</span>
                        </div>
                        <div className="h-3 rounded-full bg-zinc-900 overflow-hidden">
                          <div
                            style={{ width: `${state.lt * 100}%` }}
                            className="h-full bg-emerald-500 transition-[width] duration-75"
                          />
                        </div>
                      </div>
                      <div>
                        <div className="flex justify-between text-[11px] font-mono mb-1">
                          <span className="text-zinc-400 font-bold">RT PRESSURE</span>
                          <span className="text-emerald-400">{Math.round(state.rt * 100)}%</span>
                        </div>
                        <div className="h-3 rounded-full bg-zinc-900 overflow-hidden">
                          <div
                            style={{ width: `${state.rt * 100}%` }}
                            className="h-full bg-emerald-500 transition-[width] duration-75"
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* All 15 Digital Buttons */}
                  <div className="flex flex-wrap gap-2">
                    {BUTTON_LABELS.map(([flag, label, activeCls]) => {
                      const active = (state.b & flag) !== 0;
                      return (
                        <span
                          key={label}
                          className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition-all ${
                            active
                              ? `${activeCls} border-transparent scale-105`
                              : 'bg-zinc-900 text-zinc-500 border-zinc-800'
                          }`}
                        >
                          {label}
                        </span>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <MiniArcadeGame controllerStateRef={stateRef} />
              )}
            </div>

            <div className="text-[11px] text-zinc-500 px-1">
              Note: Browser Receiver runs 100% online with zero installation for web testing &amp; browser games.
              To control native Windows/Steam games (XInput), use the optional Windows Companion <code>.exe</code>.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
