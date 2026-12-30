import React, { useEffect, useRef, useState } from 'react';
import {
  Pause,
  RotateCcw,
  Star,
  Flag,
  Camera,
  Volume2,
  VolumeX,
  ArrowUp,
  Zap,
} from 'lucide-react';
import { HUDState, TouchControlsMode, VirtualInputState } from '../game/types';
import { formatTimeMs } from '../game/storage';

interface GameHUDProps {
  hud: HUDState;
  muted: boolean;
  touchMode: TouchControlsMode;
  onToggleMute: () => void;
  onPause: () => void;
  onRestart: () => void;
  onRecenterCamera: () => void;
  onVirtualInput: (next: Partial<VirtualInputState>) => void;
}

export const GameHUD: React.FC<GameHUDProps> = ({
  hud,
  muted,
  touchMode,
  onToggleMute,
  onPause,
  onRestart,
  onRecenterCamera,
  onVirtualInput,
}) => {
  const [isTouchDevice, setIsTouchDevice] = useState(false);
  const joystickRef = useRef<HTMLDivElement | null>(null);
  const activePointerId = useRef<number | null>(null);
  const [knobPos, setKnobPos] = useState({ x: 0, y: 0 });

  useEffect(() => {
    const coarse =
      typeof window !== 'undefined' &&
      (window.matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window);
    setIsTouchDevice(coarse);
  }, []);

  const showTouch =
    touchMode === 'always' || (touchMode === 'auto' && isTouchDevice);

  const updateJoystick = (clientX: number, clientY: number) => {
    const el = joystickRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.36;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setKnobPos({ x: dx, y: dy });
    onVirtualInput({
      moveX: dx / maxR,
      moveZ: -dy / maxR, // up on screen = forward (+Z in local input)
    });
  };

  const handleStickDown = (e: React.PointerEvent) => {
    e.stopPropagation();
    if (activePointerId.current !== null) return;
    activePointerId.current = e.pointerId;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    updateJoystick(e.clientX, e.clientY);
  };

  const handleStickMove = (e: React.PointerEvent) => {
    e.stopPropagation();
    if (activePointerId.current !== e.pointerId) return;
    updateJoystick(e.clientX, e.clientY);
  };

  const handleStickUp = (e: React.PointerEvent) => {
    e.stopPropagation();
    if (activePointerId.current !== e.pointerId) return;
    activePointerId.current = null;
    setKnobPos({ x: 0, y: 0 });
    onVirtualInput({ moveX: 0, moveZ: 0 });
  };

  const progressPct = Math.round(hud.progressRatio * 100);

  return (
    <div className="pointer-events-none absolute inset-0 flex flex-col justify-between p-3 sm:p-5">
      {/* Top Bar HUD */}
      <div className="flex items-start justify-between gap-2">
        {/* Left: Timer + Zone + Progress */}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center gap-3 rounded-2xl border-2 border-[#38BDF8] bg-[#0F2459]/90 px-3.5 py-2 text-white shadow-lg">
            <span className="font-mono-num text-xl font-bold text-[#FFD400] sm:text-2xl">
              {formatTimeMs(hud.elapsedMs)}
            </span>
            <span className="h-5 w-px bg-white/25" aria-hidden="true" />
            <span className="flex items-center gap-1 text-sm font-bold text-white">
              <Star className="h-4 w-4 fill-[#FFD400] text-[#FFD400]" />
              <span className="font-mono-num">
                {hud.starsCollected}/{hud.totalStars}
              </span>
            </span>
            <span className="hidden h-5 w-px bg-white/25 sm:inline-block" aria-hidden="true" />
            <span className="hidden items-center gap-1 text-xs font-bold text-sky-200 sm:flex">
              <Flag className="h-3.5 w-3.5 text-[#38F9FF]" />
              CP {hud.checkpointIndex}/{hud.totalCheckpoints}
            </span>
          </div>

          <div className="flex items-center gap-2 px-1">
            <div className="h-2 w-36 overflow-hidden rounded-full border border-white/60 bg-slate-900/25 sm:w-48">
              <div
                className="h-full rounded-full bg-[#FFE066] transition-all duration-100"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <span
              className="text-xs font-bold text-white"
              style={{ textShadow: '0 1px 4px rgba(15,23,42,0.75)' }}
            >
              {hud.zoneLabel}
              {hud.onIce ? ' · Slippery!' : ''}
            </span>
          </div>
        </div>

        {/* Right: Quick Action Controls */}
        <div className="pointer-events-auto flex items-center gap-1.5">
          <button
            onClick={onRecenterCamera}
            aria-label="Recenter camera"
            className="game-btn flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-slate-900/15 bg-white/92 text-slate-800 shadow-md"
          >
            <Camera className="h-4 w-4" />
          </button>
          <button
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="game-btn flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-slate-900/15 bg-white/92 text-slate-800 shadow-md"
          >
            {muted ? <VolumeX className="h-4 w-4 text-rose-600" /> : <Volume2 className="h-4 w-4" />}
          </button>
          <button
            onClick={onRestart}
            aria-label="Restart race"
            className="game-btn flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-slate-900/15 bg-white/92 text-slate-800 shadow-md"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
          <button
            onClick={onPause}
            aria-label="Pause game"
            className="game-btn flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-slate-900/15 bg-white/92 text-slate-800 shadow-md"
          >
            <Pause className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Center Event Countdown or Checkpoint/Star Banner */}
      <div className="flex flex-col items-center justify-center">
        {hud.phase === 'countdown' && hud.countdownValue > 0 && (
          <div
            key={hud.countdownValue}
            className="animate-countdown font-display text-8xl font-bold text-[#FFE066]"
            style={{
              textShadow: '0 6px 0 #C2410C, 0 14px 28px rgba(15,23,42,0.45)',
            }}
          >
            {hud.countdownValue}
          </div>
        )}
        {hud.bannerMessage && (
          <div
            key={hud.bannerMessage}
            className="animate-pop-in rounded-2xl border-2 border-white/80 bg-slate-900/85 px-5 py-2 font-display text-xl font-bold text-[#FFE066] shadow-xl sm:text-2xl"
          >
            {hud.bannerMessage}
          </div>
        )}
      </div>

      {/* Bottom Controls: Virtual Touch Controls (mobile/always) OR clean Desktop Key Legend */}
      {showTouch ? (
        <div className="flex items-end justify-between pb-1">
          {/* Left Virtual Joystick */}
          <div
            ref={joystickRef}
            onPointerDown={handleStickDown}
            onPointerMove={handleStickMove}
            onPointerUp={handleStickUp}
            onPointerCancel={handleStickUp}
            className="pointer-events-auto relative flex h-32 w-32 touch-none items-center justify-center rounded-full border-2 border-white/60 bg-slate-900/35 shadow-inner sm:h-36 sm:w-36"
            aria-label="Movement joystick"
          >
            <div
              className="pointer-events-none h-14 w-14 rounded-full border-2 border-white bg-white/90 shadow-lg"
              style={{
                transform: `translate(${knobPos.x}px, ${knobPos.y}px)`,
              }}
            />
          </div>

          {/* Right Action Buttons: Dash + Jump */}
          <div className="pointer-events-auto flex items-end gap-3">
            <button
              onPointerDown={(e) => {
                e.stopPropagation();
                onVirtualInput({ dashPressed: true });
              }}
              aria-label="Dash"
              className={`relative flex h-16 w-16 touch-none flex-col items-center justify-center rounded-full border-2 border-white font-display text-xs font-bold text-white shadow-lg transition-transform active:scale-95 ${
                hud.dashCooldownRatio >= 0.99 ? 'bg-[#2B9CF2]' : 'bg-slate-600/80'
              }`}
            >
              <Zap className="h-5 w-5" />
              Dash
            </button>
            <button
              onPointerDown={(e) => {
                e.stopPropagation();
                onVirtualInput({ jumpPressed: true });
              }}
              aria-label="Jump"
              className="flex h-20 w-20 touch-none flex-col items-center justify-center rounded-full border-2 border-white bg-[#FF6B35] font-display text-sm font-bold text-white shadow-[0_4px_0_#C2410C] transition-transform active:scale-95"
            >
              <ArrowUp className="h-7 w-7 stroke-[2.8]" />
              Jump
            </button>
          </div>
        </div>
      ) : (
        <div className="flex items-end justify-between">
          <div className="rounded-xl bg-slate-900/65 px-3.5 py-2 text-xs font-semibold text-white">
            Move: <span className="font-bold text-[#FFE066]">WASD / Arrows</span>
            <span className="mx-2 opacity-50">·</span>
            Jump: <span className="font-bold text-[#FFE066]">Space</span>
            <span className="mx-2 opacity-50">·</span>
            Dash: <span className="font-bold text-[#FFE066]">Shift / E</span>
            <span className="mx-2 opacity-50">·</span>
            Look: <span className="font-bold text-[#FFE066]">Drag</span>
          </div>

          {/* Dash readiness indicator */}
          <div className="flex items-center gap-2 rounded-xl bg-slate-900/65 px-3 py-2 text-xs font-bold text-white">
            <Zap className={`h-3.5 w-3.5 ${hud.dashCooldownRatio >= 0.99 ? 'text-[#2DD4BF]' : 'text-slate-400'}`} />
            <span>Dash</span>
            <div className="h-2 w-16 overflow-hidden rounded-full bg-white/25">
              <div
                className="h-full rounded-full bg-[#2DD4BF]"
                style={{ width: `${Math.round(hud.dashCooldownRatio * 100)}%` }}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
