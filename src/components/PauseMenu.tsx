import React from 'react';
import { Play, RotateCcw, Flag, Sliders, Home } from 'lucide-react';

interface PauseMenuProps {
  onResume: () => void;
  onRespawn: () => void;
  onRestart: () => void;
  onSettings: () => void;
  onLobby: () => void;
}

export const PauseMenu: React.FC<PauseMenuProps> = ({
  onResume,
  onRespawn,
  onRestart,
  onSettings,
  onLobby,
}) => {
  return (
    <div className="pointer-events-auto absolute inset-0 flex items-center justify-center bg-slate-900/45 p-4">
      <div className="animate-pop-in w-full max-w-xs rounded-3xl border border-slate-900/12 bg-white p-6 shadow-2xl">
        <h2 className="text-center font-display text-3xl font-bold text-slate-900">
          Paused
        </h2>
        <div className="mt-5 flex flex-col gap-2.5">
          <button
            onClick={onResume}
            className="game-btn flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#FF6B35] py-3 font-display text-lg font-bold text-white shadow-[0_3px_0_#C2410C]"
          >
            <Play className="h-5 w-5 fill-current" />
            Resume
          </button>
          <button
            onClick={onRespawn}
            className="game-btn flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 py-2.5 text-sm font-bold text-slate-800 hover:bg-slate-100"
          >
            <Flag className="h-4 w-4 text-emerald-600" />
            Respawn at Checkpoint
          </button>
          <button
            onClick={onRestart}
            className="game-btn flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 py-2.5 text-sm font-bold text-slate-800 hover:bg-slate-100"
          >
            <RotateCcw className="h-4 w-4 text-sky-600" />
            Restart Course
          </button>
          <button
            onClick={onSettings}
            className="game-btn flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 py-2.5 text-sm font-bold text-slate-800 hover:bg-slate-100"
          >
            <Sliders className="h-4 w-4 text-slate-600" />
            Settings
          </button>
          <button
            onClick={onLobby}
            className="game-btn flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white py-2.5 text-sm font-bold text-slate-600 hover:bg-slate-50"
          >
            <Home className="h-4 w-4" />
            Exit to Lobby
          </button>
        </div>
      </div>
    </div>
  );
};
