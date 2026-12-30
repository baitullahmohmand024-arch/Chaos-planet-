import React, { useState } from 'react';
import { X, Check, RotateCcw } from 'lucide-react';
import { CharacterConfig } from '../game/types';
import {
  ACCENT_SWATCHES,
  BACKPACK_OPTIONS,
  BODY_STYLES,
  COLOR_SWATCHES,
  DEFAULT_CHARACTER,
  EMOTE_OPTIONS,
  HAT_OPTIONS,
  VISOR_SWATCHES,
} from '../game/constants';

interface CustomizeModalProps {
  character: CharacterConfig;
  onChange: (next: CharacterConfig) => void;
  onClose: () => void;
}

type Tab = 'style' | 'gear' | 'emote';

export const CustomizeModal: React.FC<CustomizeModalProps> = ({
  character,
  onChange,
  onClose,
}) => {
  const [tab, setTab] = useState<Tab>('style');

  const update = (patch: Partial<CharacterConfig>) => {
    onChange({ ...character, ...patch });
  };

  return (
    <div className="pointer-events-none absolute inset-0 flex items-end justify-center p-3 sm:items-center sm:justify-end sm:p-6">
      <div className="pointer-events-auto animate-pop-in flex max-h-[62vh] w-full max-w-md flex-col overflow-hidden rounded-3xl border border-slate-900/12 bg-white/96 shadow-2xl sm:max-h-[88vh]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div>
            <h2 className="font-display text-2xl font-bold text-slate-900">
              Customize Hero
            </h2>
            <p className="text-xs font-medium text-slate-500">
              Drag to spin · Tap hero to cheer
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close customize"
            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl bg-slate-100 text-slate-700 hover:bg-slate-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Segmented Tabs */}
        <div className="px-5 pt-3">
          <div className="flex gap-1 rounded-xl bg-slate-100 p-1">
            {(
              [
                ['style', 'Body & Colors'],
                ['gear', 'Hat & Pack'],
                ['emote', 'Name & Cheer'],
              ] as [Tab, string][]
            ).map(([id, label]) => (
              <button
                key={id}
                onClick={() => setTab(id)}
                className={`flex-1 cursor-pointer whitespace-nowrap rounded-lg px-2.5 py-2 text-xs font-bold transition-colors ${
                  tab === id
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="clean-scroll flex-1 overflow-y-auto px-5 py-4">
          {tab === 'style' && (
            <div className="space-y-5">
              <div>
                <div className="mb-2 text-xs font-bold text-slate-600">Body Shape</div>
                <div className="grid grid-cols-3 gap-2">
                  {BODY_STYLES.map((b) => {
                    const active = character.bodyStyle === b.id;
                    return (
                      <button
                        key={b.id}
                        onClick={() => update({ bodyStyle: b.id })}
                        className={`cursor-pointer rounded-xl border-2 px-2 py-2.5 text-center transition-colors ${
                          active
                            ? 'border-[#FF6B35] bg-orange-50 text-slate-900'
                            : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                        }`}
                      >
                        <div className="text-sm font-bold">{b.label}</div>
                        <div className="text-[11px] text-slate-500">{b.note}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="mb-2 text-xs font-bold text-slate-600">Primary Suit Color</div>
                <div className="grid grid-cols-4 gap-2">
                  {COLOR_SWATCHES.map((c) => {
                    const active = character.primaryColor.toLowerCase() === c.hex.toLowerCase();
                    return (
                      <button
                        key={c.hex}
                        onClick={() => update({ primaryColor: c.hex })}
                        title={c.name}
                        className={`flex h-11 cursor-pointer items-center justify-center rounded-xl border-2 transition-transform active:scale-95 ${
                          active ? 'border-slate-900 scale-105' : 'border-slate-200'
                        }`}
                        style={{ backgroundColor: c.hex }}
                      >
                        {active && (
                          <Check
                            className={`h-5 w-5 stroke-[3] ${
                              c.hex === '#F8FAFC' ? 'text-slate-900' : 'text-white'
                            }`}
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="mb-2 text-xs font-bold text-slate-600">Hood, Cuffs &amp; Crown Trim</div>
                <div className="grid grid-cols-6 gap-2">
                  {ACCENT_SWATCHES.map((c) => {
                    const active = character.accentColor.toLowerCase() === c.hex.toLowerCase();
                    return (
                      <button
                        key={c.hex}
                        onClick={() => update({ accentColor: c.hex })}
                        title={c.name}
                        className={`flex h-10 cursor-pointer items-center justify-center rounded-xl border-2 ${
                          active ? 'border-slate-900 scale-105' : 'border-slate-200'
                        }`}
                        style={{ backgroundColor: c.hex }}
                      >
                        {active && <Check className="h-4 w-4 stroke-[3] text-slate-900" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="mb-2 text-xs font-bold text-slate-600">Goggle Frame &amp; Sole Pods</div>
                <div className="grid grid-cols-6 gap-2">
                  {VISOR_SWATCHES.map((c) => {
                    const active = character.visorColor.toLowerCase() === c.hex.toLowerCase();
                    return (
                      <button
                        key={c.hex}
                        onClick={() => update({ visorColor: c.hex })}
                        title={c.name}
                        className={`flex h-10 cursor-pointer items-center justify-center rounded-xl border-2 ${
                          active ? 'border-slate-900 scale-105' : 'border-slate-200'
                        }`}
                        style={{ backgroundColor: c.hex }}
                      >
                        {active && <Check className="h-4 w-4 stroke-[3] text-white" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {tab === 'gear' && (
            <div className="space-y-5">
              <div>
                <div className="mb-2 text-xs font-bold text-slate-600">Headgear</div>
                <div className="grid grid-cols-2 gap-2">
                  {HAT_OPTIONS.map((h) => {
                    const active = character.hat === h.id;
                    return (
                      <button
                        key={h.id}
                        onClick={() => update({ hat: h.id })}
                        className={`cursor-pointer rounded-xl border-2 px-3 py-2.5 text-left text-sm font-bold transition-colors ${
                          active
                            ? 'border-[#FF6B35] bg-orange-50 text-slate-900'
                            : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                        }`}
                      >
                        {h.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="mb-2 text-xs font-bold text-slate-600">Backpack</div>
                <div className="grid grid-cols-2 gap-2">
                  {BACKPACK_OPTIONS.map((bp) => {
                    const active = character.backpack === bp.id;
                    return (
                      <button
                        key={bp.id}
                        onClick={() => update({ backpack: bp.id })}
                        className={`cursor-pointer rounded-xl border-2 px-3 py-2.5 text-left text-sm font-bold transition-colors ${
                          active
                            ? 'border-[#FF6B35] bg-orange-50 text-slate-900'
                            : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                        }`}
                      >
                        {bp.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {tab === 'emote' && (
            <div className="space-y-5">
              <div>
                <label className="mb-2 block text-xs font-bold text-slate-600">
                  Explorer Display Name
                </label>
                <input
                  type="text"
                  maxLength={16}
                  value={character.name}
                  onChange={(e) => update({ name: e.target.value })}
                  className="w-full rounded-xl border-2 border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-bold text-slate-900 outline-none focus:border-[#FF6B35]"
                  placeholder="Enter name"
                />
              </div>

              <div>
                <div className="mb-2 text-xs font-bold text-slate-600">Victory Celebration</div>
                <div className="space-y-2">
                  {EMOTE_OPTIONS.map((em) => {
                    const active = character.emote === em.id;
                    return (
                      <button
                        key={em.id}
                        onClick={() => update({ emote: em.id })}
                        className={`w-full cursor-pointer rounded-xl border-2 px-3.5 py-3 text-left text-sm font-bold transition-colors ${
                          active
                            ? 'border-[#FF6B35] bg-orange-50 text-slate-900'
                            : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                        }`}
                      >
                        {em.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <p className="text-xs leading-relaxed text-slate-500">
                All customization items are cosmetic only and never affect jump height, speed, or gameplay physics. Changes save automatically on this device.
              </p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex gap-2 border-t border-slate-200 px-5 py-3.5">
          <button
            onClick={() => onChange({ ...DEFAULT_CHARACTER })}
            className="game-btn flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-3 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Default Hero
          </button>
          <button
            onClick={onClose}
            className="game-btn flex-1 cursor-pointer rounded-xl bg-[#FF6B35] py-3 font-display text-lg font-bold text-white shadow-[0_3px_0_#C2410C]"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
