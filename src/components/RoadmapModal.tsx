import React from 'react';
import { X, Play, Award, Flame, Hammer, Disc, Compass } from 'lucide-react';
import { ACHIEVEMENTS_CATALOG, GAME_MODES_ROADMAP } from '../game/constants';
import { PlayerProgress } from '../game/types';

interface RoadmapModalProps {
  progress: PlayerProgress;
  onPlayCrazyRace: () => void;
  onClose: () => void;
}

const MODE_VISUALS: Record<string, { bg: string; icon: React.ReactNode }> = {
  crazy_race: {
    bg: 'from-[#1677FF] to-[#FF6B35]',
    icon: <Flame className="h-7 w-7 text-[#FFD400]" />,
  },
  build_together: {
    bg: 'from-[#2563EB] to-[#38BDF8]',
    icon: <Hammer className="h-7 w-7 text-[#FFE066]" />,
  },
  physics_party: {
    bg: 'from-[#7C3AED] to-[#EC4899]',
    icon: <Disc className="h-7 w-7 text-white" />,
  },
  explore_island: {
    bg: 'from-[#0D9488] to-[#10B981]',
    icon: <Compass className="h-7 w-7 text-[#FFD400]" />,
  },
};

export const RoadmapModal: React.FC<RoadmapModalProps> = ({
  progress,
  onPlayCrazyRace,
  onClose,
}) => {
  const mainFour = GAME_MODES_ROADMAP.slice(0, 4);

  return (
    <div className="pointer-events-auto absolute inset-0 flex items-center justify-center bg-slate-900/55 p-4">
      <div className="animate-pop-in flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border-2 border-[#38BDF8]/60 bg-[#0F2459] text-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/15 px-6 py-4">
          <div>
            <h2 className="font-display text-2xl font-bold text-[#FFD400]">
              Select Game Mode
            </h2>
            <p className="text-xs font-semibold text-sky-200">
              Offline-ready local play · Online multiplayer planned for Phase 2
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close modes modal"
            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl bg-white/10 text-white hover:bg-white/20"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="clean-scroll flex-1 space-y-6 overflow-y-auto px-6 py-5">
          {/* 4-Card Visual Mode Grid matching bottom-left screenshot! */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {mainFour.map((mode) => {
              const vis = MODE_VISUALS[mode.id] ?? MODE_VISUALS.crazy_race;
              const shortTitle = mode.title.replace(/^Mode [A-E] · /, '');
              return (
                <div
                  key={mode.id}
                  className={`flex flex-col justify-between overflow-hidden rounded-2xl border-2 bg-gradient-to-b p-3.5 text-center shadow-lg ${vis.bg} ${
                    mode.playable ? 'border-[#FFD400]' : 'border-white/25 opacity-80'
                  }`}
                >
                  <div>
                    <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-900/35">
                      {vis.icon}
                    </div>
                    <div className="font-display text-base font-bold text-white leading-tight">
                      {shortTitle}
                    </div>
                    <div className="mt-1 text-[11px] font-semibold text-white/85">
                      {mode.playable ? 'Offline Ready' : mode.status}
                    </div>
                  </div>
                  {mode.playable ? (
                    <button
                      onClick={onPlayCrazyRace}
                      className="game-btn mt-3 flex w-full cursor-pointer items-center justify-center gap-1 rounded-xl bg-[#FFD400] py-2 text-xs font-bold text-[#0F2459] shadow-[0_3px_0_#C27803]"
                    >
                      <Play className="h-3.5 w-3.5 fill-current" />
                      Play
                    </button>
                  ) : (
                    <div className="mt-3 rounded-xl bg-slate-900/35 py-2 text-[11px] font-bold text-white/80">
                      Coming Soon
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Achievements */}
          <div className="border-t border-white/15 pt-5">
            <div className="mb-3 flex items-center gap-2 font-display text-lg font-bold text-white">
              <Award className="h-5 w-5 text-[#FFD400]" />
              Badges &amp; Achievements ({progress.achievements.length}/{ACHIEVEMENTS_CATALOG.length})
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {ACHIEVEMENTS_CATALOG.map((ach) => {
                const unlocked = progress.achievements.includes(ach.id);
                return (
                  <div
                    key={ach.id}
                    className={`rounded-xl border px-3.5 py-2.5 ${
                      unlocked
                        ? 'border-[#FFD400]/60 bg-[#18337A]'
                        : 'border-white/15 bg-white/5 opacity-70'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span className="text-white">{ach.title}</span>
                      <span className={unlocked ? 'text-[#FFD400]' : 'text-sky-300/60'}>
                        {unlocked ? 'Unlocked' : 'Locked'}
                      </span>
                    </div>
                    <div className="mt-0.5 text-[11px] text-sky-200/85">{ach.desc}</div>
                  </div>
                );
              })}
            </div>
          </div>

          <p className="border-t border-white/15 pt-4 text-xs leading-relaxed text-sky-200/80">
            <strong className="text-white">Offline Status:</strong> CHAOS PLANET works offline as a cached installable app saving your XP, coins, gems, best times, badges, and hero customization on this device. Real online multiplayer rooms (20–30 players) are planned for Phase 2 once live servers are connected.
          </p>
        </div>
      </div>
    </div>
  );
};
