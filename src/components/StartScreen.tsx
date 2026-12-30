import React from 'react';
import {
  Play,
  User,
  Gamepad2,
  Trophy,
  Sliders,
  Coins,
  Gem,
  Crown,
} from 'lucide-react';
import { PlayerProgress, WeatherMode } from '../game/types';
import { WEATHER_OPTIONS, xpRequiredForLevel } from '../game/constants';
import { formatTimeMs } from '../game/storage';
import { PWAInstallButton } from './PWAInstallButton';

interface StartScreenProps {
  progress: PlayerProgress;
  onPlay: () => void;
  onOpenCustomize: () => void;
  onOpenSettings: () => void;
  onOpenModes: () => void;
  onChangeWeather: (w: WeatherMode) => void;
}

export const StartScreen: React.FC<StartScreenProps> = ({
  progress,
  onPlay,
  onOpenCustomize,
  onOpenSettings,
  onOpenModes,
  onChangeWeather,
}) => {
  const req = xpRequiredForLevel(progress.level);
  const xpPct = Math.min(100, Math.round((progress.xp / req) * 100));

  return (
    <div className="pointer-events-none absolute inset-0 flex flex-col justify-between p-4 sm:p-6">
      {/* Top Row: Crown Brand Header (Left) + Coins / Gems / Weather (Right) */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        {/* Chaos Planet Emblem */}
        <div className="pointer-events-auto flex items-center gap-3 rounded-2xl border-2 border-[#38BDF8]/60 bg-[#0F2459]/90 px-4 py-2.5 text-white shadow-xl">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl border-2 border-[#FFD400] bg-[#1677FF]">
            <Crown className="h-6 w-6 fill-[#FFD400] text-[#FFD400]" />
          </div>
          <div>
            <div className="font-display text-2xl font-bold leading-none tracking-tight text-[#FFD400]">
              CHAOS <span className="text-white">PLANET</span>
            </div>
            <div className="mt-1 flex items-center gap-2 text-[11px] font-semibold text-sky-200">
              <span>{progress.character.name} · Lv.{progress.level}</span>
              <span aria-hidden="true">·</span>
              <span>Offline Play</span>
            </div>
            <div className="mt-1 h-1.5 w-36 overflow-hidden rounded-full bg-white/20">
              <div
                className="h-full rounded-full bg-[#FFD400] transition-all duration-300"
                style={{ width: `${xpPct}%` }}
              />
            </div>
          </div>
        </div>

        {/* Top-Right: Coins, Gems, Offline Install & Sky Weather */}
        <div className="pointer-events-auto flex flex-col items-end gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 rounded-xl border-2 border-[#FFD400]/70 bg-[#0F2459]/90 px-3 py-1.5 text-white shadow-lg">
              <Coins className="h-4 w-4 text-[#FFD400]" />
              <span className="font-mono-num text-sm font-bold">{progress.coins}</span>
            </div>
            <div className="flex items-center gap-1.5 rounded-xl border-2 border-[#38BDF8]/70 bg-[#0F2459]/90 px-3 py-1.5 text-white shadow-lg">
              <Gem className="h-4 w-4 text-[#38F9FF]" />
              <span className="font-mono-num text-sm font-bold">{progress.gems}</span>
            </div>
            <PWAInstallButton compact />
          </div>

          <div className="flex items-center gap-1 rounded-xl border border-white/25 bg-[#0F2459]/80 p-1 shadow-lg">
            {WEATHER_OPTIONS.map((w) => {
              const active = progress.settings.weather === w.id;
              return (
                <button
                  key={w.id}
                  onClick={() => onChangeWeather(w.id)}
                  className={`cursor-pointer whitespace-nowrap rounded-lg px-2.5 py-1 text-[11px] font-bold transition-colors ${
                    active
                      ? 'bg-[#FFD400] text-[#0F2459]'
                      : 'text-sky-100 hover:bg-white/10'
                  }`}
                >
                  {w.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Left-Hand Vertical Menu Stack — mirrors the exact Lobby panel of the attached key art! */}
      <div className="flex flex-col items-start justify-end gap-3 pb-2 sm:justify-center sm:pb-6">
        <div className="pointer-events-auto flex w-56 flex-col gap-2.5 sm:w-64">
          <button
            onClick={onPlay}
            className="game-btn flex cursor-pointer items-center justify-center gap-2.5 rounded-2xl border-2 border-[#FFF3A1] bg-[#FFD400] px-6 py-4 font-display text-2xl font-bold text-[#0F2459] shadow-[0_5px_0_#C27803,0_12px_24px_rgba(15,23,42,0.35)]"
          >
            <Play className="h-6 w-6 fill-current" />
            Play
          </button>

          <button
            onClick={onOpenCustomize}
            className="game-btn flex cursor-pointer items-center gap-3 rounded-xl border border-[#38BDF8]/40 bg-[#0F2459]/88 px-4 py-3 text-left font-display text-base font-bold text-white shadow-[0_3px_0_rgba(15,23,42,0.45)] hover:bg-[#18337A]"
          >
            <User className="h-5 w-5 text-[#38F9FF]" />
            Character
          </button>

          <button
            onClick={onOpenModes}
            className="game-btn flex cursor-pointer items-center gap-3 rounded-xl border border-[#38BDF8]/40 bg-[#0F2459]/88 px-4 py-3 text-left font-display text-base font-bold text-white shadow-[0_3px_0_rgba(15,23,42,0.45)] hover:bg-[#18337A]"
          >
            <Gamepad2 className="h-5 w-5 text-[#FFD400]" />
            Game Modes
          </button>

          <button
            onClick={onOpenModes}
            className="game-btn flex cursor-pointer items-center gap-3 rounded-xl border border-[#38BDF8]/40 bg-[#0F2459]/88 px-4 py-3 text-left font-display text-base font-bold text-white shadow-[0_3px_0_rgba(15,23,42,0.45)] hover:bg-[#18337A]"
          >
            <Trophy className="h-5 w-5 text-[#FBBF24]" />
            Badges ({progress.achievements.length}/5)
          </button>

          <button
            onClick={onOpenSettings}
            className="game-btn flex cursor-pointer items-center gap-3 rounded-xl border border-[#38BDF8]/40 bg-[#0F2459]/88 px-4 py-3 text-left font-display text-base font-bold text-white shadow-[0_3px_0_rgba(15,23,42,0.45)] hover:bg-[#18337A]"
          >
            <Sliders className="h-5 w-5 text-sky-300" />
            Settings
          </button>
        </div>
      </div>

      {/* Bottom Quiet Status Strip */}
      <div className="flex items-end justify-between text-xs font-bold text-white">
        <span style={{ textShadow: '0 2px 6px rgba(15,23,42,0.65)' }}>
          Every Round Is a New Disaster!
        </span>
        {progress.bestTimeMs !== null && (
          <span
            className="font-mono-num rounded-lg bg-[#0F2459]/80 px-3 py-1 text-[#FFD400]"
          >
            Best {formatTimeMs(progress.bestTimeMs)}
          </span>
        )}
      </div>
    </div>
  );
};
