import {
  DEFAULT_CHARACTER,
  DEFAULT_SETTINGS,
  MEDAL_THRESHOLDS_MS,
  xpRequiredForLevel,
} from './constants';
import { CharacterConfig, GameSettings, PlayerProgress, RunResult } from './types';

const STORAGE_KEY = 'chaos_planet_progress_v2';

function todayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

export function createInitialProgress(): PlayerProgress {
  return {
    xp: 0,
    level: 1,
    coins: 0,
    gems: 0,
    runsCompleted: 0,
    bestTimeMs: null,
    totalStarsCollected: 0,
    dailyStarsToday: 0,
    dailyRunsToday: 0,
    dailyNoFallDone: false,
    lastPlayedDate: todayKey(),
    achievements: [],
    character: { ...DEFAULT_CHARACTER },
    settings: { ...DEFAULT_SETTINGS },
  };
}

export function loadProgress(): PlayerProgress {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialProgress();
    const parsed = JSON.parse(raw) as Partial<PlayerProgress>;
    const today = todayKey();
    const sameDay = parsed.lastPlayedDate === today;

    return {
      xp: typeof parsed.xp === 'number' ? parsed.xp : 0,
      level: typeof parsed.level === 'number' ? Math.max(1, parsed.level) : 1,
      coins: typeof parsed.coins === 'number' ? parsed.coins : 0,
      gems: typeof parsed.gems === 'number' ? parsed.gems : 0,
      runsCompleted: typeof parsed.runsCompleted === 'number' ? parsed.runsCompleted : 0,
      bestTimeMs: typeof parsed.bestTimeMs === 'number' ? parsed.bestTimeMs : null,
      totalStarsCollected:
        typeof parsed.totalStarsCollected === 'number' ? parsed.totalStarsCollected : 0,
      dailyStarsToday: sameDay && typeof parsed.dailyStarsToday === 'number' ? parsed.dailyStarsToday : 0,
      dailyRunsToday: sameDay && typeof parsed.dailyRunsToday === 'number' ? parsed.dailyRunsToday : 0,
      dailyNoFallDone: sameDay ? Boolean(parsed.dailyNoFallDone) : false,
      lastPlayedDate: today,
      achievements: Array.isArray(parsed.achievements) ? parsed.achievements : [],
      character: { ...DEFAULT_CHARACTER, ...(parsed.character ?? {}) },
      settings: { ...DEFAULT_SETTINGS, ...(parsed.settings ?? {}) },
    };
  } catch {
    return createInitialProgress();
  }
}

export function saveProgress(progress: PlayerProgress): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage quota errors in restricted webviews
  }
}

export function updateCharacterProgress(
  current: PlayerProgress,
  character: CharacterConfig
): PlayerProgress {
  const next = { ...current, character: { ...character } };
  saveProgress(next);
  return next;
}

export function updateSettingsProgress(
  current: PlayerProgress,
  settings: GameSettings
): PlayerProgress {
  const next = { ...current, settings: { ...settings } };
  saveProgress(next);
  return next;
}

export function resetProgress(): PlayerProgress {
  const fresh = createInitialProgress();
  saveProgress(fresh);
  return fresh;
}

export function recordCompletedRun(
  current: PlayerProgress,
  params: {
    timeMs: number;
    starsCollected: number;
    totalStars: number;
    falls: number;
    knockbacks: number;
    checkpointsReached: number;
  }
): { nextProgress: PlayerProgress; result: RunResult } {
  const today = todayKey();
  const sameDay = current.lastPlayedDate === today;

  const previousBestMs = current.bestTimeMs;
  const isNewBest = previousBestMs === null || params.timeMs < previousBestMs;

  let medal: RunResult['medal'] = 'finish';
  if (params.timeMs <= MEDAL_THRESHOLDS_MS.gold) medal = 'gold';
  else if (params.timeMs <= MEDAL_THRESHOLDS_MS.silver) medal = 'silver';
  else if (params.timeMs <= MEDAL_THRESHOLDS_MS.bronze) medal = 'bronze';

  const xpBreakdown: { label: string; amount: number }[] = [
    { label: 'Course Finish', amount: 80 },
  ];
  if (params.starsCollected > 0) {
    xpBreakdown.push({
      label: `Stars (${params.starsCollected}/${params.totalStars})`,
      amount: params.starsCollected * 25,
    });
  }
  if (params.falls === 0) {
    xpBreakdown.push({ label: 'No-Fall Bonus', amount: 45 });
  }
  if (medal === 'gold') {
    xpBreakdown.push({ label: 'Gold Pace Bonus', amount: 55 });
  } else if (medal === 'silver') {
    xpBreakdown.push({ label: 'Silver Pace Bonus', amount: 30 });
  }
  if (isNewBest && previousBestMs !== null) {
    xpBreakdown.push({ label: 'New Personal Best', amount: 40 });
  }

  const xpEarned = xpBreakdown.reduce((acc, item) => acc + item.amount, 0);
  const coinsEarned = 150 + params.starsCollected * 45 + (params.falls === 0 ? 100 : 0) + (medal === 'gold' ? 120 : medal === 'silver' ? 60 : 0);

  let xp = current.xp + xpEarned;
  let level = current.level;
  let leveledUp = false;
  let levelsGained = 0;
  while (xp >= xpRequiredForLevel(level)) {
    xp -= xpRequiredForLevel(level);
    level += 1;
    levelsGained += 1;
    leveledUp = true;
  }

  const runsCompleted = current.runsCompleted + 1;
  const achievements = new Set(current.achievements);
  const beforeAch = achievements.size;
  achievements.add('first_finish');
  if (params.starsCollected >= params.totalStars) achievements.add('star_collector');
  if (params.falls === 0) achievements.add('clean_run');
  if (medal === 'gold') achievements.add('gold_medal');
  if (runsCompleted >= 5) achievements.add('five_runs');
  const newAchCount = achievements.size - beforeAch;

  const gemsEarned = 2 + levelsGained * 5 + newAchCount * 5;

  const nextProgress: PlayerProgress = {
    ...current,
    xp,
    level,
    coins: current.coins + coinsEarned,
    gems: current.gems + gemsEarned,
    runsCompleted,
    bestTimeMs: isNewBest ? params.timeMs : previousBestMs,
    totalStarsCollected: current.totalStarsCollected + params.starsCollected,
    dailyStarsToday: (sameDay ? current.dailyStarsToday : 0) + params.starsCollected,
    dailyRunsToday: (sameDay ? current.dailyRunsToday : 0) + 1,
    dailyNoFallDone: (sameDay ? current.dailyNoFallDone : false) || params.falls === 0,
    lastPlayedDate: today,
    achievements: Array.from(achievements),
  };

  saveProgress(nextProgress);

  return {
    nextProgress,
    result: {
      timeMs: params.timeMs,
      previousBestMs,
      isNewBest,
      starsCollected: params.starsCollected,
      totalStars: params.totalStars,
      falls: params.falls,
      knockbacks: params.knockbacks,
      checkpointsReached: params.checkpointsReached,
      xpEarned,
      coinsEarned,
      gemsEarned,
      xpBreakdown,
      leveledUp,
      newLevel: level,
      medal,
    },
  };
}

export function formatTimeMs(ms: number): string {
  const clamped = Math.max(0, Math.floor(ms));
  const mins = Math.floor(clamped / 60000);
  const secs = Math.floor((clamped % 60000) / 1000);
  const hundredths = Math.floor((clamped % 1000) / 10);
  return `${mins}:${secs.toString().padStart(2, '0')}.${hundredths.toString().padStart(2, '0')}`;
}
