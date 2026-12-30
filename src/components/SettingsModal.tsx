import React from 'react';
import { X, RotateCcw } from 'lucide-react';
import { GameSettings, GraphicsQuality, TouchControlsMode } from '../game/types';
import { WEATHER_OPTIONS } from '../game/constants';
import { PWAInstallButton } from './PWAInstallButton';

interface SettingsModalProps {
  settings: GameSettings;
  onChange: (next: GameSettings) => void;
  onResetProgress: () => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  onChange,
  onResetProgress,
  onClose,
}) => {
  const [confirmReset, setConfirmReset] = React.useState(false);

  const update = (patch: Partial<GameSettings>) => {
    onChange({ ...settings, ...patch });
  };

  return (
    <div className="pointer-events-auto absolute inset-0 flex items-center justify-center bg-slate-900/45 p-4">
      <div className="animate-pop-in flex max-h-[86vh] w-full max-w-lg flex-col overflow-hidden rounded-3xl border border-slate-900/12 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <h2 className="font-display text-2xl font-bold text-slate-900">Settings</h2>
          <button
            onClick={onClose}
            aria-label="Close settings"
            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl bg-slate-100 text-slate-700 hover:bg-slate-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="clean-scroll flex-1 space-y-5 overflow-y-auto px-5 py-5">
          {/* Graphics Quality */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-bold text-slate-600">Graphics Quality</span>
              <span className="text-[10px] font-semibold text-slate-400">
                Offline Local Play · WebGL
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'low', label: 'Low', hint: 'Battery saver · No shadows' },
                  { id: 'medium', label: 'Medium', hint: 'Balanced · Soft shadows' },
                  { id: 'high', label: 'High', hint: 'Full rays · Live reflections' },
                ] as { id: GraphicsQuality; label: string; hint: string }[]
              ).map((preset) => (
                <button
                  key={preset.id}
                  onClick={() => update({ graphics: preset.id })}
                  className={`cursor-pointer rounded-xl border-2 px-2 py-2.5 text-center transition-colors ${
                    settings.graphics === preset.id
                      ? 'border-[#FF6B35] bg-orange-50 text-slate-900'
                      : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                  }`}
                >
                  <div className="text-sm font-bold">{preset.label}</div>
                  <div className="mt-0.5 text-[10px] leading-tight text-slate-500">
                    {preset.hint}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Sky / Weather */}
          <div>
            <div className="mb-2 text-xs font-bold text-slate-600">Island Weather & Lighting</div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {WEATHER_OPTIONS.map((w) => (
                <button
                  key={w.id}
                  onClick={() => update({ weather: w.id })}
                  className={`cursor-pointer rounded-xl border-2 px-2 py-2 text-xs font-bold transition-colors ${
                    settings.weather === w.id
                      ? 'border-[#2B9CF2] bg-sky-50 text-slate-900'
                      : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                  }`}
                >
                  {w.label}
                </button>
              ))}
            </div>
          </div>

          {/* Audio Volumes */}
          <div className="space-y-3.5 border-t border-slate-100 pt-4">
            <div className="text-xs font-bold text-slate-600">Audio Volumes</div>
            {(
              [
                ['masterVolume', 'Master Volume'],
                ['musicVolume', 'Background Music'],
                ['sfxVolume', 'Sound Effects'],
              ] as [keyof GameSettings, string][]
            ).map(([key, label]) => {
              const val = Math.round((settings[key] as number) * 100);
              return (
                <div key={key}>
                  <div className="mb-1.5 flex items-center justify-between text-xs font-semibold text-slate-700">
                    <span>{label}</span>
                    <span className="font-mono-num font-bold">{val}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={val}
                    onChange={(e) => update({ [key]: Number(e.target.value) / 100 })}
                    className="chaos-slider w-full"
                  />
                </div>
              );
            })}
          </div>

          {/* Camera Sensitivity */}
          <div className="border-t border-slate-100 pt-4">
            <div className="mb-1.5 flex items-center justify-between text-xs font-semibold text-slate-700">
              <span>Camera Sensitivity</span>
              <span className="font-mono-num font-bold">
                {settings.cameraSensitivity.toFixed(1)}×
              </span>
            </div>
            <input
              type="range"
              min={5}
              max={20}
              value={Math.round(settings.cameraSensitivity * 10)}
              onChange={(e) => update({ cameraSensitivity: Number(e.target.value) / 10 })}
              className="chaos-slider w-full"
            />
          </div>

          {/* Mobile Touch Controls */}
          <div className="border-t border-slate-100 pt-4">
            <div className="mb-2 text-xs font-bold text-slate-600">On-Screen Touch Controls</div>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  ['auto', 'Auto Detect'],
                  ['always', 'Always Show'],
                  ['hidden', 'Hide'],
                ] as [TouchControlsMode, string][]
              ).map(([mode, label]) => (
                <button
                  key={mode}
                  onClick={() => update({ touchControls: mode })}
                  className={`cursor-pointer rounded-xl border-2 py-2 text-xs font-bold transition-colors ${
                    settings.touchControls === mode
                      ? 'border-[#FF6B35] bg-orange-50 text-slate-900'
                      : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Offline App Install */}
          <div className="flex items-center justify-between gap-3 border-t border-slate-100 pt-4">
            <div>
              <div className="text-xs font-bold text-slate-700">Offline Play</div>
              <div className="text-[11px] text-slate-500">
                App assets and progress are cached locally on this device.
              </div>
            </div>
            <PWAInstallButton compact />
          </div>

          {/* Reset Local Progress */}
          <div className="border-t border-slate-100 pt-4">
            {!confirmReset ? (
              <button
                onClick={() => setConfirmReset(true)}
                className="flex cursor-pointer items-center gap-2 text-xs font-bold text-rose-600 hover:text-rose-700"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset Saved Local Progress
              </button>
            ) : (
              <div className="flex items-center justify-between gap-3 rounded-xl bg-rose-50 px-3.5 py-2.5">
                <span className="text-xs font-bold text-rose-800">
                  Clear XP, best time, and achievements?
                </span>
                <div className="flex gap-2">
                  <button
                    onClick={() => setConfirmReset(false)}
                    className="cursor-pointer rounded-lg bg-white px-2.5 py-1 text-xs font-bold text-slate-700"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={() => {
                      onResetProgress();
                      setConfirmReset(false);
                    }}
                    className="cursor-pointer rounded-lg bg-rose-600 px-2.5 py-1 text-xs font-bold text-white"
                  >
                    Reset
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="border-t border-slate-200 px-5 py-3.5">
          <button
            onClick={onClose}
            className="game-btn w-full cursor-pointer rounded-xl bg-slate-900 py-3 font-display text-lg font-bold text-white"
          >
            Save & Close
          </button>
        </div>
      </div>
    </div>
  );
};
