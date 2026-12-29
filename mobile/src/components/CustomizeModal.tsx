import React from 'react';
import { Move, RotateCcw, Sliders, X } from 'lucide-react';
import type { ControllerSettings, LayoutPresetId } from '../types/controller';
import { DEFAULT_SETTINGS, PRESET_OFFSETS } from '../utils/storage';

interface CustomizeModalProps {
  settings: ControllerSettings;
  onChange: (next: ControllerSettings) => void;
  onEnterEditPositions: () => void;
  onClose: () => void;
}

const PRESETS: { id: LayoutPresetId; label: string }[] = [
  { id: 'standard', label: 'Standard Xbox' },
  { id: 'compact', label: 'Compact Thumb' },
  { id: 'fps', label: 'Shooter / FPS' },
];

export const CustomizeModal: React.FC<CustomizeModalProps> = ({
  settings,
  onChange,
  onEnterEditPositions,
  onClose,
}) => {
  const applyPreset = (preset: LayoutPresetId) => {
    onChange({
      ...settings,
      preset,
      offsets: { ...PRESET_OFFSETS[preset] },
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-2xl bg-[#11151d] border border-zinc-800 shadow-2xl p-5 max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Sliders className="w-5 h-5 text-emerald-400" />
            <h2 className="text-base font-bold text-white">Controller Customization</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-4 text-xs">
          {/* Presets */}
          <div>
            <label className="block text-zinc-400 font-semibold mb-1.5">Landscape Layout Preset</label>
            <div className="grid grid-cols-3 gap-2">
              {PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => applyPreset(p.id)}
                  className={`py-2 px-2 rounded-xl border font-semibold transition-colors ${
                    settings.preset === p.id
                      ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                      : 'bg-zinc-900 border-zinc-700 text-zinc-300 hover:border-zinc-500'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          {/* Dead-zones */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <div className="flex justify-between mb-1">
                <span className="text-zinc-400 font-semibold">Left Dead-Zone</span>
                <span className="font-mono text-emerald-400">{Math.round(settings.leftDeadZone * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={0.35}
                step={0.01}
                value={settings.leftDeadZone}
                onChange={(e) => onChange({ ...settings, leftDeadZone: Number(e.target.value) })}
                className="w-full accent-emerald-500"
              />
            </div>

            <div>
              <div className="flex justify-between mb-1">
                <span className="text-zinc-400 font-semibold">Right Dead-Zone</span>
                <span className="font-mono text-emerald-400">{Math.round(settings.rightDeadZone * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={0.35}
                step={0.01}
                value={settings.rightDeadZone}
                onChange={(e) => onChange({ ...settings, rightDeadZone: Number(e.target.value) })}
                className="w-full accent-emerald-500"
              />
            </div>
          </div>

          {/* Sensitivity */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <div className="flex justify-between mb-1">
                <span className="text-zinc-400 font-semibold">Left Sensitivity</span>
                <span className="font-mono text-emerald-400">{settings.leftSensitivity.toFixed(2)}x</span>
              </div>
              <input
                type="range"
                min={0.5}
                max={2.0}
                step={0.05}
                value={settings.leftSensitivity}
                onChange={(e) => onChange({ ...settings, leftSensitivity: Number(e.target.value) })}
                className="w-full accent-emerald-500"
              />
            </div>

            <div>
              <div className="flex justify-between mb-1">
                <span className="text-zinc-400 font-semibold">Right Sensitivity</span>
                <span className="font-mono text-emerald-400">{settings.rightSensitivity.toFixed(2)}x</span>
              </div>
              <input
                type="range"
                min={0.5}
                max={2.0}
                step={0.05}
                value={settings.rightSensitivity}
                onChange={(e) => onChange({ ...settings, rightSensitivity: Number(e.target.value) })}
                className="w-full accent-emerald-500"
              />
            </div>
          </div>

          {/* Button Size */}
          <div>
            <div className="flex justify-between mb-1">
              <span className="text-zinc-400 font-semibold">Control & Button Size</span>
              <span className="font-mono text-emerald-400">{Math.round(settings.buttonScale * 100)}%</span>
            </div>
            <input
              type="range"
              min={0.75}
              max={1.3}
              step={0.05}
              value={settings.buttonScale}
              onChange={(e) => onChange({ ...settings, buttonScale: Number(e.target.value) })}
              className="w-full accent-emerald-500"
            />
          </div>

          {/* Haptics */}
          <label className="flex items-center justify-between p-2.5 rounded-xl bg-zinc-900 border border-zinc-800 cursor-pointer">
            <span className="font-semibold text-zinc-200">Touchscreen Haptic Vibration</span>
            <input
              type="checkbox"
              checked={settings.hapticsEnabled}
              onChange={(e) => onChange({ ...settings, hapticsEnabled: e.target.checked })}
              className="w-4 h-4 accent-emerald-500"
            />
          </label>

          {/* Actions */}
          <div className="flex gap-2 pt-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                onEnterEditPositions();
              }}
              className="flex-1 py-2.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-300 font-bold flex items-center justify-center gap-1.5"
            >
              <Move className="w-4 h-4" />
              Reposition Controls
            </button>
            <button
              type="button"
              onClick={() => onChange(DEFAULT_SETTINGS)}
              className="px-3 py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 font-semibold flex items-center gap-1.5"
            >
              <RotateCcw className="w-4 h-4" />
              Reset
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
