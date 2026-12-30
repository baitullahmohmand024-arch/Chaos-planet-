import React from 'react';
import { Trophy, Star, RotateCcw, Home, Coins, Gem, Crown } from 'lucide-react';
import { PlayerProgress, RunResult } from '../game/types';
import { formatTimeMs } from '../game/storage';
import { xpRequiredForLevel } from '../game/constants';

interface ResultsScreenProps {
  result: RunResult;
  progress: PlayerProgress;
  onPlayAgain: () => void;
  onLobby: () => void;
}

export const ResultsScreen: React.FC<ResultsScreenProps> = ({
  result,
  progress,
  onPlayAgain,
  onLobby,
}) => {
  const req = xpRequiredForLevel(progress.level);
  const xpPct = Math.min(100, Math.round((progress.xp / req) * 100));

  return (
    <div className="pointer-events-none absolute inset-0 flex items-center justify-end p-4 sm:p-8">
      <div className="pointer-events-auto animate-pop-in flex max-h-[90vh] w-full max-w-sm flex-col overflow-hidden rounded-3xl border-2 border-[#FFD400] bg-[#0F2459]/94 text-white shadow-2xl">
        {/* Golden VICTORY! Banner */}
        <div className="bg-gradient-to-r from-[#1677FF] to-[#0EA5E9] px-6 py-5 text-center">
          <div className="mx-auto mb-1 flex h-12 w-12 items-center justify-center rounded-2xl border-2 border-[#FFF3A1] bg-[#FFD400] shadow-md">
            <Crown className="h-7 w-7 fill-[#C27803] text-[#78350F]" />
          </div>
          <div
            className="font-display text-4xl font-bold tracking-tight text-[#FFD400]"
            style={{ textShadow: '0 3px 0 #92400E' }}
          >
            VICTORY!
          </div>
          <div className="mt-1 flex items-center justify-center gap-2 font-mono-num text-2xl font-bold text-white">
            {formatTimeMs(result.timeMs)}
            {result.isNewBest && (
              <span className="flex items-center gap-1 text-xs font-bold text-[#FFD400]">
                <Trophy className="h-3.5 w-3.5" /> Best!
              </span>
            )}
          </div>
        </div>

        <div className="clean-scroll flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {/* Rewards Box (mirrors bottom-right screenshot!) */}
          <div className="rounded-2xl border border-[#38BDF8]/40 bg-[#18337A]/80 p-3.5">
            <div className="mb-2 text-center text-xs font-bold uppercase tracking-wider text-sky-200">
              Rewards
            </div>
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl bg-[#0F2459]/80 py-2">
                <Coins className="mx-auto h-5 w-5 text-[#FFD400]" />
                <div className="mt-0.5 font-mono-num text-sm font-bold text-[#FFD400]">
                  +{result.coinsEarned}
                </div>
              </div>
              <div className="rounded-xl bg-[#0F2459]/80 py-2">
                <Star className="mx-auto h-5 w-5 fill-[#FFD400] text-[#FFD400]" />
                <div className="mt-0.5 font-mono-num text-sm font-bold text-white">
                  +{result.xpEarned} XP
                </div>
              </div>
              <div className="rounded-xl bg-[#0F2459]/80 py-2">
                <Gem className="mx-auto h-5 w-5 text-[#38F9FF]" />
                <div className="mt-0.5 font-mono-num text-sm font-bold text-[#38F9FF]">
                  +{result.gemsEarned}
                </div>
              </div>
            </div>
          </div>

          {/* Clean Stats */}
          <div className="flex items-center justify-around border-b border-white/15 pb-3 text-center text-xs">
            <div>
              <div className="text-sky-200">Stars</div>
              <div className="mt-0.5 font-mono-num text-base font-bold">
                {result.starsCollected}/{result.totalStars}
              </div>
            </div>
            <div>
              <div className="text-sky-200">Falls</div>
              <div className="mt-0.5 font-mono-num text-base font-bold">{result.falls}</div>
            </div>
            <div>
              <div className="text-sky-200">Level</div>
              <div className="mt-0.5 font-mono-num text-base font-bold text-[#FFD400]">
                {progress.level}{result.leveledUp ? ' ↑' : ''}
              </div>
            </div>
          </div>

          {/* Level XP Bar */}
          <div>
            <div className="mb-1 flex items-center justify-between text-[11px] font-semibold text-sky-200">
              <span>Level {progress.level} Progress</span>
              <span className="font-mono-num">{progress.xp}/{req} XP</span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/15">
              <div
                className="h-full rounded-full bg-[#FFD400] transition-all duration-500"
                style={{ width: `${xpPct}%` }}
              />
            </div>
          </div>
        </div>

        {/* Golden Continue / Play Again */}
        <div className="flex gap-2.5 border-t border-white/15 px-5 py-4">
          <button
            onClick={onLobby}
            className="game-btn flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-4 py-3 text-sm font-bold text-white hover:bg-white/20"
          >
            <Home className="h-4 w-4" />
            Lobby
          </button>
          <button
            onClick={onPlayAgain}
            className="game-btn flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-[#FFF3A1] bg-[#FFD400] px-5 py-3 font-display text-lg font-bold text-[#0F2459] shadow-[0_4px_0_#C27803]"
          >
            <RotateCcw className="h-5 w-5" />
            Play Again
          </button>
        </div>
      </div>
    </div>
  );
};
