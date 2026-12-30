export type GamePhase =
  | 'lobby'
  | 'countdown'
  | 'playing'
  | 'paused'
  | 'finished';

export type WeatherMode = 'sunny' | 'sunset' | 'rain' | 'twilight';

export type GraphicsQuality = 'low' | 'medium' | 'high';

export type TouchControlsMode = 'auto' | 'always' | 'hidden';

export type BodyStyle = 'round' | 'chunky' | 'slim';

export type HatStyle = 'none' | 'propeller' | 'crown' | 'explorer' | 'halo' | 'horns';

export type BackStyle = 'none' | 'rocket' | 'shell' | 'kite' | 'banner';

export type VictoryEmote = 'bounce' | 'spin' | 'wave';

export interface CharacterConfig {
  name: string;
  bodyStyle: BodyStyle;
  primaryColor: string;
  accentColor: string;
  visorColor: string;
  hat: HatStyle;
  backpack: BackStyle;
  emote: VictoryEmote;
}

export interface GameSettings {
  graphics: GraphicsQuality;
  masterVolume: number;
  musicVolume: number;
  sfxVolume: number;
  cameraSensitivity: number;
  weather: WeatherMode;
  touchControls: TouchControlsMode;
}

export interface PlayerProgress {
  xp: number;
  level: number;
  coins: number;
  gems: number;
  runsCompleted: number;
  bestTimeMs: number | null;
  totalStarsCollected: number;
  dailyStarsToday: number;
  dailyRunsToday: number;
  dailyNoFallDone: boolean;
  lastPlayedDate: string;
  achievements: string[];
  character: CharacterConfig;
  settings: GameSettings;
}

export interface RunResult {
  timeMs: number;
  previousBestMs: number | null;
  isNewBest: boolean;
  starsCollected: number;
  totalStars: number;
  falls: number;
  knockbacks: number;
  checkpointsReached: number;
  xpEarned: number;
  coinsEarned: number;
  gemsEarned: number;
  xpBreakdown: { label: string; amount: number }[];
  leveledUp: boolean;
  newLevel: number;
  medal: 'gold' | 'silver' | 'bronze' | 'finish';
}

export interface HUDState {
  phase: GamePhase;
  countdownValue: number; // 3, 2, 1, 0 (GO!)
  elapsedMs: number;
  checkpointIndex: number;
  totalCheckpoints: number;
  starsCollected: number;
  totalStars: number;
  falls: number;
  dashCooldownRatio: number; // 1 = ready, 0 = cooling
  speedNormalized: number; // 0..1+
  onIce: boolean;
  zoneLabel: string;
  bannerMessage: string | null;
  progressRatio: number; // 0..1 along course
  result: RunResult | null;
}

export interface VirtualInputState {
  moveX: number; // -1..1
  moveZ: number; // -1..1 (positive = forward)
  jumpPressed: boolean;
  dashPressed: boolean;
}

// Physics world primitives
export type SurfaceKind = 'normal' | 'ice' | 'bounce' | 'boost' | 'checkpoint' | 'finish';

export interface PlatformDef {
  id: string;
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  d: number;
  kind: SurfaceKind;
  bouncePower?: number;
  boostSpeed?: number;
  checkpointIndex?: number;
  // Moving platform kinematics
  moveAxis?: 'x' | 'y' | 'z';
  moveAmp?: number;
  moveSpeed?: number;
  movePhase?: number;
  // Runtime computed state
  cx?: number;
  cy?: number;
  cz?: number;
  vx?: number;
  vy?: number;
  vz?: number;
}

export interface SweeperDef {
  id: string;
  px: number;
  py: number;
  pz: number;
  radius: number;
  barHeight: number;
  thickness: number;
  speed: number; // rad/s
  phase: number;
  arms: number; // 1 or 2
  knockback: number;
  angle?: number;
}

export interface PendulumDef {
  id: string;
  px: number;
  py: number; // pivot height
  pz: number;
  length: number; // pivot to bob center
  bobRadius: number;
  bobHeight: number;
  maxAngle: number;
  speed: number;
  phase: number;
  knockback: number;
  // Runtime world bob center
  bx?: number;
  by?: number;
  bz?: number;
  bvx?: number;
}

export interface BumperDef {
  id: string;
  x: number;
  y: number;
  z: number;
  radius: number;
  height: number;
  knockback: number;
}

export interface StarDef {
  id: string;
  x: number;
  y: number;
  z: number;
  collected: boolean;
}

export interface CheckpointDef {
  index: number;
  x: number;
  y: number;
  z: number;
  label: string;
  activated: boolean;
}
