import {
  BackStyle,
  BodyStyle,
  CharacterConfig,
  GameSettings,
  HatStyle,
  VictoryEmote,
  WeatherMode,
} from './types';

export const PHYSICS = {
  GRAVITY: -29,
  MOVE_SPEED: 10.2,
  GROUND_ACCEL: 54,
  GROUND_FRICTION: 42,
  AIR_ACCEL: 24,
  AIR_FRICTION: 5,
  ICE_ACCEL: 13.5,
  ICE_FRICTION: 2.2,
  JUMP_VELOCITY: 12.2,
  BOUNCE_VELOCITY: 19.8,
  DASH_SPEED: 17.5,
  DASH_UP_IMPULSE: 3.8,
  DASH_DURATION: 0.24,
  DASH_COOLDOWN: 1.5,
  COYOTE_TIME: 0.14,
  JUMP_BUFFER_TIME: 0.15,
  PLAYER_RADIUS: 0.56,
  PLAYER_HEIGHT: 1.65,
  FALL_RESPAWN_Y: -13,
  FIXED_DT: 1 / 60,
  MAX_DT: 0.05,
};

export const COURSE_TOTAL_LENGTH = 178; // Approx Z distance from start (0) to finish (-178)

export const MEDAL_THRESHOLDS_MS = {
  gold: 38000,
  silver: 52000,
  bronze: 72000,
};

export const DEFAULT_CHARACTER: CharacterConfig = {
  name: 'Chaos Hero',
  bodyStyle: 'round',
  primaryColor: '#181A20',
  accentColor: '#FFD400',
  visorColor: '#1677FF',
  hat: 'none',
  backpack: 'none',
  emote: 'bounce',
};

export const DEFAULT_SETTINGS: GameSettings = {
  graphics: 'high',
  masterVolume: 0.75,
  musicVolume: 0.35,
  sfxVolume: 0.85,
  cameraSensitivity: 1.0,
  weather: 'sunny',
  touchControls: 'auto',
};

export const COLOR_SWATCHES = [
  { name: 'Hero Black', hex: '#181A20' },
  { name: 'Coral Flare', hex: '#FF6B35' },
  { name: 'Sky Pop', hex: '#2B9CF2' },
  { name: 'Mint Splash', hex: '#10B981' },
  { name: 'Berry Punch', hex: '#EC4899' },
  { name: 'Sunburst Gold', hex: '#F59E0B' },
  { name: 'Grape Fizz', hex: '#8B5CF6' },
  { name: 'Cloud Cream', hex: '#F8FAFC' },
];

export const ACCENT_SWATCHES = [
  { name: 'Chaos Gold', hex: '#FFD400' },
  { name: 'Turquoise', hex: '#2DD4BF' },
  { name: 'Crisp White', hex: '#FFFFFF' },
  { name: 'Tangerine', hex: '#FB923C' },
  { name: 'Sakura', hex: '#F472B6' },
  { name: 'Lime', hex: '#A3E635' },
];

export const VISOR_SWATCHES = [
  { name: 'Electric Blue', hex: '#1677FF' },
  { name: 'Cyber Cyan', hex: '#06B6D4' },
  { name: 'Lava Red', hex: '#EF4444' },
  { name: 'Mint Neon', hex: '#10B981' },
  { name: 'Berry Pop', hex: '#EC4899' },
  { name: 'Graphite', hex: '#334155' },
];

export const BODY_STYLES: { id: BodyStyle; label: string; note: string }[] = [
  { id: 'round', label: 'Round', note: 'Classic explorer' },
  { id: 'chunky', label: 'Chunky', note: 'Wide & bouncy' },
  { id: 'slim', label: 'Sprinter', note: 'Tall & sleek' },
];

export const HAT_OPTIONS: { id: HatStyle; label: string }[] = [
  { id: 'none', label: 'None' },
  { id: 'propeller', label: 'Propeller' },
  { id: 'crown', label: 'Star Crown' },
  { id: 'explorer', label: 'Sun Hat' },
  { id: 'halo', label: 'Cloud Halo' },
  { id: 'horns', label: 'Play Horns' },
];

export const BACKPACK_OPTIONS: { id: BackStyle; label: string }[] = [
  { id: 'none', label: 'None' },
  { id: 'rocket', label: 'Jet Pack' },
  { id: 'shell', label: 'Shell' },
  { id: 'kite', label: 'Glider' },
  { id: 'banner', label: 'Flag' },
];

export const EMOTE_OPTIONS: { id: VictoryEmote; label: string }[] = [
  { id: 'bounce', label: 'Hop Cheer' },
  { id: 'spin', label: 'Tornado Spin' },
  { id: 'wave', label: 'Sky Wave' },
];

export const WEATHER_OPTIONS: {
  id: WeatherMode;
  label: string;
  skyTop: string;
  skyHorizon: string;
  fog: string;
  fogNear: number;
  fogFar: number;
  sunColor: string;
  sunIntensity: number;
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  exposure: number;
  emissiveBoost: number;
  rain: boolean;
}[] = [
  {
    id: 'sunny',
    label: 'Sunburst',
    skyTop: '#3BAEF5',
    skyHorizon: '#DDF5FF',
    fog: '#CBEFFF',
    fogNear: 52,
    fogFar: 185,
    sunColor: '#FFF3D6',
    sunIntensity: 2.35,
    hemiSky: '#B8ECFF',
    hemiGround: '#C59A6B',
    hemiIntensity: 1.05,
    exposure: 1.08,
    emissiveBoost: 0.25,
    rain: false,
  },
  {
    id: 'sunset',
    label: 'Golden Hour',
    skyTop: '#5E60CE',
    skyHorizon: '#FFB58A',
    fog: '#FBC7A4',
    fogNear: 46,
    fogFar: 175,
    sunColor: '#FFC487',
    sunIntensity: 2.55,
    hemiSky: '#FFD2B8',
    hemiGround: '#6B4E71',
    hemiIntensity: 0.9,
    exposure: 1.06,
    emissiveBoost: 0.5,
    rain: false,
  },
  {
    id: 'rain',
    label: 'Cloudburst',
    skyTop: '#3F6A8A',
    skyHorizon: '#A8CAD9',
    fog: '#9BC0D1',
    fogNear: 34,
    fogFar: 135,
    sunColor: '#D6ECFF',
    sunIntensity: 1.45,
    hemiSky: '#98C4DA',
    hemiGround: '#5A736A',
    hemiIntensity: 1.15,
    exposure: 1.02,
    emissiveBoost: 0.45,
    rain: true,
  },
  {
    id: 'twilight',
    label: 'Twilight',
    skyTop: '#1D2951',
    skyHorizon: '#5D5C99',
    fog: '#3B4275',
    fogNear: 44,
    fogFar: 160,
    sunColor: '#B8CCFF',
    sunIntensity: 1.4,
    hemiSky: '#7A89D4',
    hemiGround: '#32294D',
    hemiIntensity: 0.85,
    exposure: 1.1,
    emissiveBoost: 1.25,
    rain: false,
  },
];

export const ACHIEVEMENTS_CATALOG: { id: string; title: string; desc: string }[] = [
  { id: 'first_finish', title: 'First Splash', desc: 'Complete Sunburst Sprint once.' },
  { id: 'star_collector', title: 'Star Seeker', desc: 'Collect all 5 stars in a single run.' },
  { id: 'clean_run', title: 'Sky Walker', desc: 'Finish the course with 0 falls.' },
  { id: 'gold_medal', title: 'Turbo Explorer', desc: 'Finish under 38.00 seconds.' },
  { id: 'five_runs', title: 'Island Regular', desc: 'Complete 5 runs in Local Practice.' },
];

export const GAME_MODES_ROADMAP = [
  {
    id: 'crazy_race',
    title: 'Mode A · Crazy Race',
    status: 'Playable Prototype',
    playable: true,
    summary:
      'Sunburst Sprint floating-island obstacle course with bounce drums, spinning sweepers, moving sky bridges, slippery ice, swinging pendulums, collectibles, checkpoints, and a finish-line celebration.',
  },
  {
    id: 'build_together',
    title: 'Mode B · Build Together',
    status: 'Phase 3 Planned',
    playable: false,
    summary:
      'Cooperative team construction challenges where squads gather materials to assemble bridges and floating towers together.',
  },
  {
    id: 'physics_party',
    title: 'Mode C · Physics Party',
    status: 'Phase 3 Planned',
    playable: false,
    summary:
      'Rapid-fire balance arenas, tipping platforms, bouncy bumper knockouts, and rotating mini-game variations.',
  },
  {
    id: 'explore_island',
    title: 'Mode D · Explore Island',
    status: 'Phase 3 Planned',
    playable: false,
    summary:
      'Open hub archipelago packed with secret paths, cosmetic collectibles, jump puzzles, and scenic discovery zones.',
  },
  {
    id: 'creator_arena',
    title: 'Mode E · Creator Arena',
    status: 'Future Expansion',
    playable: false,
    summary:
      'Visual drag-and-place obstacle editor with instant test play, saveable layouts, community sharing, and moderation.',
  },
];

export function xpRequiredForLevel(level: number): number {
  return 180 + (level - 1) * 90;
}
