import { useCallback, useEffect, useRef, useState } from 'react';
import { RotateCw } from 'lucide-react';
import { ActionButtons } from './components/ActionButtons';
import { AnalogStick } from './components/AnalogStick';
import { BrowserReceiverView } from './components/BrowserReceiverView';
import { CenterCluster } from './components/CenterCluster';
import { ConnectionModal } from './components/ConnectionModal';
import { CustomizeModal } from './components/CustomizeModal';
import { DPad } from './components/DPad';
import { DraggableWrapper } from './components/DraggableWrapper';
import { AnalogTrigger, BumperButton } from './components/ShoulderTriggers';
import { TestModeOverlay } from './components/TestModeOverlay';
import { GamepadWebSocketClient } from './network/gamepadClient';
import { WebRtcControllerClient } from './network/webrtcClient';
import {
  ButtonFlag,
  NEUTRAL_CONTROLLER_STATE,
  type ConnectionInfo,
  type ConnectionStatus,
  type ControllerSettings,
  type ControllerState,
  type ElementOffset,
} from './types/controller';
import {
  loadSavedConnection,
  loadSettings,
  saveConnection,
  saveSettings,
} from './utils/storage';

export function App() {
  const initialParams =
    typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : new URLSearchParams();
  const initialRoom = initialParams.get('room') || '';

  const [isReceiverMode, setIsReceiverMode] = useState(
    initialParams.get('mode') === 'receiver'
  );
  const [settings, setSettings] = useState<ControllerSettings>(() => loadSettings());
  const [connInfo, setConnInfo] = useState<ConnectionInfo>(() => loadSavedConnection());
  const [status, setStatus] = useState<ConnectionStatus>('disconnected');
  const [statusDetail, setStatusDetail] = useState<string | undefined>(undefined);
  const [latencyMs, setLatencyMs] = useState<number | null>(null);
  const [serverName, setServerName] = useState<string | undefined>(undefined);

  const [showConnectModal, setShowConnectModal] = useState(false);
  const [showCustomizeModal, setShowCustomizeModal] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [testMode, setTestMode] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isPortrait, setIsPortrait] = useState(
    typeof window !== 'undefined' ? window.innerHeight > window.innerWidth : false
  );

  const [displayState, setDisplayState] = useState<ControllerState>(NEUTRAL_CONTROLLER_STATE);
  const [lastPacket, setLastPacket] = useState<string | undefined>(undefined);

  const masksRef = useRef({
    abxy: 0,
    dpad: 0,
    lb: false,
    rb: false,
    l3: false,
    r3: false,
    back: false,
    start: false,
    guide: false,
  });
  const stateRef = useRef<ControllerState>({ ...NEUTRAL_CONTROLLER_STATE });
  const wsClientRef = useRef<GamepadWebSocketClient | null>(null);
  const rtcClientRef = useRef<WebRtcControllerClient | null>(null);
  const activeTransportRef = useRef<'ws' | 'rtc' | null>(null);

  const pushState = useCallback(() => {
    const m = masksRef.current;
    let b = m.abxy | m.dpad;
    if (m.lb) b |= ButtonFlag.LB;
    if (m.rb) b |= ButtonFlag.RB;
    if (m.l3) b |= ButtonFlag.L3;
    if (m.r3) b |= ButtonFlag.R3;
    if (m.back) b |= ButtonFlag.Back;
    if (m.start) b |= ButtonFlag.Start;
    if (m.guide) b |= ButtonFlag.Guide;

    const next: ControllerState = {
      ...stateRef.current,
      b,
    };
    stateRef.current = next;
    if (activeTransportRef.current === 'rtc') {
      rtcClientRef.current?.updateState(next);
    } else if (activeTransportRef.current === 'ws') {
      wsClientRef.current?.updateState(next);
    }
    setDisplayState(next);
  }, []);

  const resetAllInputs = useCallback(() => {
    masksRef.current = {
      abxy: 0,
      dpad: 0,
      lb: false,
      rb: false,
      l3: false,
      r3: false,
      back: false,
      start: false,
      guide: false,
    };
    stateRef.current = { ...NEUTRAL_CONTROLLER_STATE };
    if (activeTransportRef.current === 'rtc') {
      rtcClientRef.current?.updateState(NEUTRAL_CONTROLLER_STATE);
    } else if (activeTransportRef.current === 'ws') {
      wsClientRef.current?.updateState(NEUTRAL_CONTROLLER_STATE);
    }
    setDisplayState(NEUTRAL_CONTROLLER_STATE);
  }, []);

  useEffect(() => {
    const events = {
      onStatusChange: (nextStatus: ConnectionStatus, detail?: string) => {
        setStatus(nextStatus);
        setStatusDetail(detail);
        if (nextStatus === 'connected') {
          setShowConnectModal(false);
        }
      },
      onLatencyChange: setLatencyMs,
      onServerInfo: (info: { serverName: string; driver: string; gamepadReady: boolean }) =>
        setServerName(info.serverName),
      onPacketSent: (pkt: string) => setLastPacket(pkt),
    };

    const wsClient = new GamepadWebSocketClient(events);
    const rtcClient = new WebRtcControllerClient(events);
    wsClientRef.current = wsClient;
    rtcClientRef.current = rtcClient;

    // Auto-connect if ?room=XXXXXX or ?ip=...&pin=... is in URL
    const params = new URLSearchParams(window.location.search);
    const roomParam = params.get('room');
    const initial = loadSavedConnection();
    if (params.get('mode') !== 'receiver') {
      if (roomParam) {
        activeTransportRef.current = 'rtc';
        rtcClient.connect(roomParam);
      } else if (initial.ip && initial.pin && params.has('pin')) {
        activeTransportRef.current = 'ws';
        wsClient.connect(initial);
      }
    }

    return () => {
      wsClient.disconnect();
      rtcClient.disconnect();
    };
  }, []);

  useEffect(() => {
    const handleVisibility = () => {
      if (document.hidden) resetAllInputs();
    };
    const handleResize = () => {
      setIsPortrait(window.innerHeight > window.innerWidth);
    };
    const handleFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };

    window.addEventListener('blur', resetAllInputs);
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('resize', handleResize);
    document.addEventListener('fullscreenchange', handleFullscreenChange);

    return () => {
      window.removeEventListener('blur', resetAllInputs);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('resize', handleResize);
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
    };
  }, [resetAllInputs]);

  if (isReceiverMode) {
    return <BrowserReceiverView onSwitchToController={() => setIsReceiverMode(false)} />;
  }

  const handleSettingsChange = (next: ControllerSettings) => {
    setSettings(next);
    saveSettings(next);
  };

  const handleOffsetChange = (id: string, offset: ElementOffset) => {
    const next: ControllerSettings = {
      ...settings,
      preset: 'custom',
      offsets: {
        ...settings.offsets,
        [id]: offset,
      },
    };
    handleSettingsChange(next);
  };

  const handleConnectOnline = (roomCode: string) => {
    wsClientRef.current?.disconnect();
    activeTransportRef.current = 'rtc';
    rtcClientRef.current?.connect(roomCode);
  };

  const handleConnectLan = (info: ConnectionInfo) => {
    rtcClientRef.current?.disconnect();
    setConnInfo(info);
    saveConnection(info);
    activeTransportRef.current = 'ws';
    wsClientRef.current?.connect(info);
  };

  const handleDisconnect = () => {
    wsClientRef.current?.disconnect();
    rtcClientRef.current?.disconnect();
    activeTransportRef.current = null;
  };

  const handleToggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
        if (
          'orientation' in screen &&
          typeof (screen.orientation as { lock?: (o: string) => Promise<void> }).lock === 'function'
        ) {
          (screen.orientation as { lock: (o: string) => Promise<void> }).lock('landscape').catch(() => {});
        }
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore on browsers that restrict fullscreen
    }
  };

  const getOffset = (id: string): ElementOffset => settings.offsets[id] ?? { x: 0, y: 0 };

  return (
    <div className="relative w-full h-full bg-[radial-gradient(ellipse_at_top,_#161b26_0%,_#090b0f_70%)] flex flex-col justify-between p-2.5 sm:p-4 overflow-hidden select-none touch-none">
      {isPortrait && (
        <div className="fixed top-2 left-1/2 -translate-x-1/2 z-40 px-3 py-1.5 rounded-full bg-amber-500/20 border border-amber-400/50 text-amber-200 text-xs font-semibold flex items-center gap-1.5 backdrop-blur-md">
          <RotateCw className="w-3.5 h-3.5" />
          Rotate phone to Landscape for two-thumb gaming
        </div>
      )}

      {/* TOP SHOULDER ROW */}
      <div className="flex items-center justify-between px-2 sm:px-6 z-20">
        <div className="flex items-center gap-2.5">
          <AnalogTrigger
            label="LT"
            hapticsEnabled={settings.hapticsEnabled}
            disabled={editMode}
            onChange={(val) => {
              stateRef.current.lt = val;
              pushState();
            }}
          />
          <BumperButton
            label="LB"
            hapticsEnabled={settings.hapticsEnabled}
            disabled={editMode}
            onChange={(pressed) => {
              masksRef.current.lb = pressed;
              pushState();
            }}
          />
        </div>

        <div className="flex items-center gap-2.5">
          <BumperButton
            label="RB"
            hapticsEnabled={settings.hapticsEnabled}
            disabled={editMode}
            onChange={(pressed) => {
              masksRef.current.rb = pressed;
              pushState();
            }}
          />
          <AnalogTrigger
            label="RT"
            hapticsEnabled={settings.hapticsEnabled}
            disabled={editMode}
            onChange={(val) => {
              stateRef.current.rt = val;
              pushState();
            }}
          />
        </div>
      </div>

      {/* MAIN GAMEPAD BODY */}
      <div className="flex-1 flex items-center justify-between px-1 sm:px-6 gap-2 min-h-0">
        <div className="flex items-center gap-3 sm:gap-6">
          <DraggableWrapper
            id="leftStick"
            offset={getOffset('leftStick')}
            editMode={editMode}
            onOffsetChange={handleOffsetChange}
          >
            <AnalogStick
              label="Left"
              clickLabel="L3"
              deadZone={settings.leftDeadZone}
              sensitivity={settings.leftSensitivity}
              scale={settings.buttonScale}
              hapticsEnabled={settings.hapticsEnabled}
              disabled={editMode}
              onChange={(x, y) => {
                stateRef.current.lx = x;
                stateRef.current.ly = y;
                pushState();
              }}
              onStickClickChange={(pressed) => {
                masksRef.current.l3 = pressed;
                pushState();
              }}
            />
          </DraggableWrapper>

          <DraggableWrapper
            id="dpad"
            offset={getOffset('dpad')}
            editMode={editMode}
            onOffsetChange={handleOffsetChange}
            className="self-end pb-2"
          >
            <DPad
              scale={settings.buttonScale}
              hapticsEnabled={settings.hapticsEnabled}
              disabled={editMode}
              onChange={(mask) => {
                masksRef.current.dpad = mask;
                pushState();
              }}
            />
          </DraggableWrapper>
        </div>

        <CenterCluster
          status={status}
          statusDetail={statusDetail}
          latencyMs={latencyMs}
          serverName={serverName}
          hapticsEnabled={settings.hapticsEnabled}
          testMode={testMode}
          editMode={editMode}
          isFullscreen={isFullscreen}
          onToggleTestMode={() => setTestMode((v) => !v)}
          onToggleFullscreen={handleToggleFullscreen}
          onOpenConnect={() => setShowConnectModal(true)}
          onDisconnect={handleDisconnect}
          onOpenCustomize={() => setShowCustomizeModal(true)}
          onFinishEdit={() => setEditMode(false)}
          onBackChange={(pressed) => {
            masksRef.current.back = pressed;
            pushState();
          }}
          onStartChange={(pressed) => {
            masksRef.current.start = pressed;
            pushState();
          }}
          onGuideChange={(pressed) => {
            masksRef.current.guide = pressed;
            pushState();
          }}
        />

        <div className="flex items-center gap-3 sm:gap-6">
          <DraggableWrapper
            id="rightStick"
            offset={getOffset('rightStick')}
            editMode={editMode}
            onOffsetChange={handleOffsetChange}
            className="self-end pb-2"
          >
            <AnalogStick
              label="Right"
              clickLabel="R3"
              deadZone={settings.rightDeadZone}
              sensitivity={settings.rightSensitivity}
              scale={settings.buttonScale}
              hapticsEnabled={settings.hapticsEnabled}
              disabled={editMode}
              onChange={(x, y) => {
                stateRef.current.rx = x;
                stateRef.current.ry = y;
                pushState();
              }}
              onStickClickChange={(pressed) => {
                masksRef.current.r3 = pressed;
                pushState();
              }}
            />
          </DraggableWrapper>

          <DraggableWrapper
            id="abxy"
            offset={getOffset('abxy')}
            editMode={editMode}
            onOffsetChange={handleOffsetChange}
          >
            <ActionButtons
              scale={settings.buttonScale}
              hapticsEnabled={settings.hapticsEnabled}
              disabled={editMode}
              onChange={(mask) => {
                masksRef.current.abxy = mask;
                pushState();
              }}
            />
          </DraggableWrapper>
        </div>
      </div>

      {testMode && <TestModeOverlay state={displayState} lastPacket={lastPacket} />}

      {showConnectModal && (
        <ConnectionModal
          initialInfo={connInfo}
          initialRoomCode={initialRoom}
          status={status}
          statusDetail={statusDetail}
          onConnectOnline={handleConnectOnline}
          onConnectLan={handleConnectLan}
          onOpenReceiverMode={() => {
            setShowConnectModal(false);
            setIsReceiverMode(true);
          }}
          onClose={() => setShowConnectModal(false)}
        />
      )}

      {showCustomizeModal && (
        <CustomizeModal
          settings={settings}
          onChange={handleSettingsChange}
          onEnterEditPositions={() => setEditMode(true)}
          onClose={() => setShowCustomizeModal(false)}
        />
      )}
    </div>
  );
}

export default App;
