export type QualityPresetId = 'low' | 'medium' | 'high';
export type LightingPresetId = 'golden' | 'mist' | 'dusk';
export type SurfaceType = 'grass' | 'dirt' | 'cobble' | 'stone' | 'wood' | 'water';
export type PlayerAnimState = 'idle' | 'walk' | 'run' | 'jumpStart' | 'falling' | 'landing';

export const WORLD_CONFIG = {
  NAME: 'Vale of Eldermere',
  SUBTITLE: 'High-Fantasy Exploration Vertical Slice',
  TERRAIN_SIZE: 660,
  TERRAIN_SEGMENTS: 220,
  PLAYABLE_RADIUS: 150,
  WATER_LEVEL: 0.0,
  MIN_WADE_DEPTH: -1.35,
  SPAWN_POSITION: { x: -24, z: 54 },
  SPAWN_FACING_YAW: -0.34, // Looking NNE through stone arch toward village, lake, waterfall & Highspire Keep
  INITIAL_CAMERA_YAW: -0.34,
  INITIAL_CAMERA_PITCH: 0.24,
} as const;

export const PLAYER_CONFIG = {
  RADIUS: 0.45,
  HEIGHT: 1.85,
  EYE_HEIGHT: 1.48,
  WALK_SPEED: 6.4,
  SPRINT_SPEED: 11.4,
  ACCELERATION: 14.0,
  DECELERATION: 12.0,
  AIR_CONTROL: 0.38,
  TURN_SPEED: 11.0,
  JUMP_VELOCITY: 8.6,
  GRAVITY: 22.5,
  COYOTE_TIME: 0.14,
  JUMP_BUFFER_TIME: 0.14,
  MAX_SLOPE_DEGREES: 44,
  STEP_HEIGHT: 0.52,
  FOOTSTEP_WALK_INTERVAL: 0.44,
  FOOTSTEP_RUN_INTERVAL: 0.28,
} as const;

export const CAMERA_CONFIG = {
  BASE_FOV: 58,
  SPRINT_FOV: 64,
  NEAR: 0.2,
  FAR: 720,
  DEFAULT_DISTANCE: 6.2,
  MIN_DISTANCE: 3.4,
  MAX_DISTANCE: 10.5,
  SHOULDER_HEIGHT: 1.68,
  SHOULDER_OFFSET_X: 0.32,
  MIN_PITCH: -0.22,
  MAX_PITCH: 1.08,
  POSITION_DAMP: 14.0,
  TARGET_DAMP: 16.0,
  DISTANCE_DAMP: 14.0,
  FOV_DAMP: 6.5,
  COLLISION_BUFFER: 0.45,
  DEFAULT_SENSITIVITY: 1.0,
  MIN_SENSITIVITY: 0.35,
  MAX_SENSITIVITY: 2.2,
  POINTER_SENSITIVITY_SCALE: 0.0024,
  DRAG_SENSITIVITY_SCALE: 0.0046,
  WHEEL_ZOOM_SPEED: 0.004,
} as const;

export const INTERACTION_CONFIG = {
  DEFAULT_RADIUS: 4.0,
  HIGHLIGHT_RING_SPEED: 1.8,
  REGION_BANNER_DURATION_MS: 3600,
  HUD_SYNC_INTERVAL: 0.065, // ~15 Hz throttled HUD state sync
} as const;

export interface QualityPreset {
  id: QualityPresetId;
  label: string;
  pixelRatioCap: number;
  shadowMapSize: number;
  shadowsEnabled: boolean;
  shadowDistance: number;
  foliageRatio: number;
  grassRatio: number;
  particleRatio: number;
  fogScale: number;
}

export const QUALITY_PRESETS: Record<QualityPresetId, QualityPreset> = {
  low: {
    id: 'low',
    label: 'Low',
    pixelRatioCap: 1.0,
    shadowMapSize: 512,
    shadowsEnabled: false,
    shadowDistance: 45,
    foliageRatio: 0.55,
    grassRatio: 0.35,
    particleRatio: 0.35,
    fogScale: 1.15,
  },
  medium: {
    id: 'medium',
    label: 'Medium',
    pixelRatioCap: 1.5,
    shadowMapSize: 1024,
    shadowsEnabled: true,
    shadowDistance: 68,
    foliageRatio: 0.82,
    grassRatio: 0.72,
    particleRatio: 0.72,
    fogScale: 1.0,
  },
  high: {
    id: 'high',
    label: 'High',
    pixelRatioCap: 2.0,
    shadowMapSize: 2048,
    shadowsEnabled: true,
    shadowDistance: 92,
    foliageRatio: 1.0,
    grassRatio: 1.0,
    particleRatio: 1.0,
    fogScale: 0.92,
  },
};

export interface LightingPreset {
  id: LightingPresetId;
  label: string;
  sunDirection: [number, number, number];
  sunColor: number;
  sunIntensity: number;
  hemiSkyColor: number;
  hemiGroundColor: number;
  hemiIntensity: number;
  rimColor: number;
  rimIntensity: number;
  skyTopColor: number;
  skyMidColor: number;
  skyHorizonColor: number;
  sunDiscColor: number;
  fogColor: number;
  fogDensity: number;
  exposure: number;
  lanternBoost: number;
  wispBoost: number;
}

export const LIGHTING_PRESETS: Record<LightingPresetId, LightingPreset> = {
  golden: {
    id: 'golden',
    label: 'Golden Hour',
    sunDirection: [-0.62, 0.42, -0.66],
    sunColor: 0xffd194,
    sunIntensity: 2.65,
    hemiSkyColor: 0x89b7e8,
    hemiGroundColor: 0x564c38,
    hemiIntensity: 0.92,
    rimColor: 0x99c6f0,
    rimIntensity: 0.42,
    skyTopColor: 0x3b6fa8,
    skyMidColor: 0x8fb7d8,
    skyHorizonColor: 0xf4cfa0,
    sunDiscColor: 0xfff0c8,
    fogColor: 0xdcc5a4,
    fogDensity: 0.0031,
    exposure: 1.08,
    lanternBoost: 1.0,
    wispBoost: 0.85,
  },
  mist: {
    id: 'mist',
    label: 'Morning Mist',
    sunDirection: [0.55, 0.56, -0.62],
    sunColor: 0xf5f2e6,
    sunIntensity: 2.05,
    hemiSkyColor: 0xb7d4e6,
    hemiGroundColor: 0x506154,
    hemiIntensity: 1.1,
    rimColor: 0xc2e2f2,
    rimIntensity: 0.48,
    skyTopColor: 0x628fb0,
    skyMidColor: 0xa9c7d6,
    skyHorizonColor: 0xdce7ea,
    sunDiscColor: 0xffffff,
    fogColor: 0xcbd9de,
    fogDensity: 0.0048,
    exposure: 1.04,
    lanternBoost: 0.65,
    wispBoost: 1.05,
  },
  dusk: {
    id: 'dusk',
    label: 'Twilight Dusk',
    sunDirection: [-0.76, 0.19, -0.62],
    sunColor: 0xff8c5a,
    sunIntensity: 1.65,
    hemiSkyColor: 0x4b5c8c,
    hemiGroundColor: 0x2a2430,
    hemiIntensity: 0.72,
    rimColor: 0x6d84bd,
    rimIntensity: 0.5,
    skyTopColor: 0x1b2342,
    skyMidColor: 0x4c486e,
    skyHorizonColor: 0xc77c64,
    sunDiscColor: 0xffb380,
    fogColor: 0x675b6d,
    fogDensity: 0.0038,
    exposure: 0.98,
    lanternBoost: 2.1,
    wispBoost: 1.75,
  },
};

export const AUDIO_CONFIG = {
  DEFAULT_VOLUME: 0.45,
  WATERFALL_POS: { x: 2, z: -42 },
  WATERFALL_RANGE: 75,
  RIVER_X: 6,
  FOREST_CENTER: { x: 68, z: 24 },
  FOREST_RADIUS: 54,
} as const;

export const STORAGE_KEYS = {
  SENSITIVITY: 'eldermere_sensitivity',
  QUALITY: 'eldermere_quality',
  LIGHTING: 'eldermere_lighting',
} as const;
