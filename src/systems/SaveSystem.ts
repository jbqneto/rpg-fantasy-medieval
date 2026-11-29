import {
  CAMERA_CONFIG,
  LIGHTING_PRESETS,
  type LightingPresetId,
  QUALITY_PRESETS,
  type QualityPresetId,
  WORLD_CONFIG,
} from '../config/constants';
import { clampSensitivity } from '../config/gamePreferences';
import { getTerrainHeight } from '../world/Terrain';

export const SAVE_STORAGE_KEY = 'eldermere_save_v1';
export const CURRENT_SAVE_VERSION = 1;

export type SavedQuestPhase =
  | 'not_started'
  | 'accepted'
  | 'in_forest'
  | 'ready_to_turn_in'
  | 'completed';

const VALID_QUEST_PHASES: ReadonlySet<SavedQuestPhase> = new Set([
  'not_started',
  'accepted',
  'in_forest',
  'ready_to_turn_in',
  'completed',
]);

export interface SavedPlayerState {
  x: number;
  y: number;
  z: number;
  yaw: number;
  health: number;
  stamina: number;
}

export interface SavedQuestState {
  id: string;
  state: SavedQuestPhase;
  enemiesDefeated: number;
  relicCollected: boolean;
  rewardGranted: boolean;
  collectedLootIds: string[];
}

export interface SavedPreferencesState {
  quality: QualityPresetId;
  lighting: LightingPresetId;
  sensitivity: number;
  muted: boolean;
}

export interface EldermereSaveV1 {
  version: 1;
  savedAt: string;
  player: SavedPlayerState;
  quest: SavedQuestState;
  preferences: SavedPreferencesState;
}

const DEFAULT_MAX_HEALTH = 272;
const DEFAULT_MAX_STAMINA = 232;

function getSafeSpawnPosition(): { x: number; y: number; z: number; yaw: number } {
  const sx = WORLD_CONFIG.SPAWN_POSITION.x;
  const sz = WORLD_CONFIG.SPAWN_POSITION.z;
  const sy = getTerrainHeight(sx, sz);
  return {
    x: sx,
    y: sy,
    z: sz,
    yaw: WORLD_CONFIG.SPAWN_FACING_YAW,
  };
}

/**
 * Validates and sanitizes a saved player position so a reload never places the
 * character in NaN space, outside the playable valley rim, or in deep water.
 */
export function sanitizePlayerPosition(
  rawX: unknown,
  rawY: unknown,
  rawZ: unknown,
  rawYaw: unknown,
): { x: number; y: number; z: number; yaw: number; usedFallback: boolean } {
  const x = typeof rawX === 'number' ? rawX : Number.NaN;
  const y = typeof rawY === 'number' ? rawY : Number.NaN;
  const z = typeof rawZ === 'number' ? rawZ : Number.NaN;
  const yaw = typeof rawYaw === 'number' && Number.isFinite(rawYaw)
    ? rawYaw
    : WORLD_CONFIG.SPAWN_FACING_YAW;

  if (!Number.isFinite(x) || !Number.isFinite(z)) {
    return { ...getSafeSpawnPosition(), usedFallback: true };
  }

  const radialDist = Math.hypot(x, z);
  if (radialDist > WORLD_CONFIG.PLAYABLE_RADIUS) {
    return { ...getSafeSpawnPosition(), usedFallback: true };
  }

  const terrainY = getTerrainHeight(x, z);
  if (!Number.isFinite(terrainY) || terrainY < WORLD_CONFIG.MIN_WADE_DEPTH) {
    return { ...getSafeSpawnPosition(), usedFallback: true };
  }

  // Clamp Y so player never spawns buried below terrain or floating high in the sky
  const safeY =
    Number.isFinite(y) && y >= terrainY - 0.1 && y <= terrainY + 12.0
      ? Math.max(terrainY, y)
      : terrainY;

  return { x, y: safeY, z, yaw, usedFallback: false };
}

function sanitizeNumber(val: unknown, fallback: number, min: number, max: number): number {
  const num = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, num));
}

function sanitizeQuestPhase(rawPhase: unknown): SavedQuestPhase {
  if (typeof rawPhase === 'string' && VALID_QUEST_PHASES.has(rawPhase as SavedQuestPhase)) {
    return rawPhase as SavedQuestPhase;
  }
  return 'not_started';
}

function sanitizeLootIds(rawIds: unknown): string[] {
  if (!Array.isArray(rawIds)) return [];
  const unique = new Set<string>();
  for (const item of rawIds) {
    if (typeof item === 'string' && item.trim().length > 0) {
      unique.add(item.trim());
    }
  }
  return Array.from(unique);
}

/**
 * Creates a clean default v1 save snapshot at the overlook spawn.
 */
export function createDefaultSave(): EldermereSaveV1 {
  const spawn = getSafeSpawnPosition();
  return {
    version: CURRENT_SAVE_VERSION,
    savedAt: new Date().toISOString(),
    player: {
      x: spawn.x,
      y: spawn.y,
      z: spawn.z,
      yaw: spawn.yaw,
      health: DEFAULT_MAX_HEALTH,
      stamina: DEFAULT_MAX_STAMINA,
    },
    quest: {
      id: 'q_mossgate_patrol',
      state: 'not_started',
      enemiesDefeated: 0,
      relicCollected: false,
      rewardGranted: false,
      collectedLootIds: [],
    },
    preferences: {
      quality: 'medium',
      lighting: 'golden',
      sensitivity: CAMERA_CONFIG.DEFAULT_SENSITIVITY,
      muted: false,
    },
  };
}

/**
 * Pure serializer that normalizes and validates all fields before producing JSON.
 */
export function serializeSave(input: Partial<EldermereSaveV1>): string {
  const defaults = createDefaultSave();
  const rawPlayer: Partial<SavedPlayerState> = input.player ?? {};
  const pos = sanitizePlayerPosition(rawPlayer.x, rawPlayer.y, rawPlayer.z, rawPlayer.yaw);

  // Never persist 0 HP (dead state); restore at least 1 HP or full HP if invalid
  const rawHealth = sanitizeNumber(rawPlayer.health, DEFAULT_MAX_HEALTH, 0, DEFAULT_MAX_HEALTH);
  const safeHealth = rawHealth <= 0 ? DEFAULT_MAX_HEALTH : rawHealth;
  const safeStamina = sanitizeNumber(rawPlayer.stamina, DEFAULT_MAX_STAMINA, 0, DEFAULT_MAX_STAMINA);

  const rawQuest: Partial<SavedQuestState> = input.quest ?? {};
  const rawPhase = sanitizeQuestPhase(rawQuest.state);
  const enemiesDefeated = Math.floor(sanitizeNumber(rawQuest.enemiesDefeated, 0, 0, 999));
  const relicCollected = Boolean(rawQuest.relicCollected);
  const rewardGranted = rawPhase === 'completed' ? Boolean(rawQuest.rewardGranted ?? true) : false;

  const rawPrefs: Partial<SavedPreferencesState> = input.preferences ?? {};
  const quality: QualityPresetId =
    typeof rawPrefs.quality === 'string' && rawPrefs.quality in QUALITY_PRESETS
      ? (rawPrefs.quality as QualityPresetId)
      : defaults.preferences.quality;
  const lighting: LightingPresetId =
    typeof rawPrefs.lighting === 'string' && rawPrefs.lighting in LIGHTING_PRESETS
      ? (rawPrefs.lighting as LightingPresetId)
      : defaults.preferences.lighting;
  const sensitivity = clampSensitivity(
    typeof rawPrefs.sensitivity === 'number'
      ? rawPrefs.sensitivity
      : defaults.preferences.sensitivity,
  );
  const muted = Boolean(rawPrefs.muted);

  const payload: EldermereSaveV1 = {
    version: CURRENT_SAVE_VERSION,
    savedAt:
      typeof input.savedAt === 'string' && input.savedAt.length > 0
        ? input.savedAt
        : defaults.savedAt,
    player: {
      x: Number(pos.x.toFixed(3)),
      y: Number(pos.y.toFixed(3)),
      z: Number(pos.z.toFixed(3)),
      yaw: Number(pos.yaw.toFixed(4)),
      health: Math.round(safeHealth),
      stamina: Math.round(safeStamina),
    },
    quest: {
      id:
        typeof rawQuest.id === 'string' && rawQuest.id.trim().length > 0
          ? rawQuest.id.trim()
          : 'q_mossgate_patrol',
      state: rawPhase,
      enemiesDefeated,
      relicCollected,
      rewardGranted,
      collectedLootIds: sanitizeLootIds(rawQuest.collectedLootIds),
    },
    preferences: {
      quality,
      lighting,
      sensitivity,
      muted,
    },
  };

  return JSON.stringify(payload);
}

/**
 * Pure parser and schema migrator.
 * - Accepts v1 payloads directly (with field-level sanitization).
 * - Migrates legacy v0 payloads (flat or unversioned early objects) into v1.
 * - Returns null on corrupted JSON, unsupported future versions (e.g. v99), or non-object payloads,
 *   never throwing an exception.
 */
export function parseAndMigrateSave(raw: string | null | undefined): EldermereSaveV1 | null {
  if (typeof raw !== 'string' || raw.trim().length === 0) return null;

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return null;
  }

  const record = parsed as Record<string, unknown>;
  const version = record.version === undefined ? 0 : record.version;

  // Reject unknown future versions or non-numeric versions safely
  if (version !== 0 && version !== 1) {
    return null;
  }

  // Legacy v0 migration support (flat fields or early nested draft)
  const rawPlayer =
    record.player && typeof record.player === 'object'
      ? (record.player as Record<string, unknown>)
      : {
          x: record.playerX ?? record.x,
          y: record.playerY ?? record.y,
          z: record.playerZ ?? record.z,
          yaw: record.playerYaw ?? record.yaw,
          health: record.health,
          stamina: record.stamina,
        };

  const rawQuest =
    record.quest && typeof record.quest === 'object'
      ? (record.quest as Record<string, unknown>)
      : {
          id: record.questId ?? 'q_mossgate_patrol',
          state: record.questState ?? record.phase ?? 'not_started',
          enemiesDefeated: record.enemiesDefeated ?? record.kills ?? 0,
          relicCollected: record.relicCollected ?? false,
          rewardGranted: record.rewardGranted ?? false,
          collectedLootIds: record.collectedLootIds ?? [],
        };

  const rawPrefs =
    record.preferences && typeof record.preferences === 'object'
      ? (record.preferences as Record<string, unknown>)
      : {
          quality: record.quality,
          lighting: record.lighting,
          sensitivity: record.sensitivity,
          muted: record.muted,
        };

  // Re-serialize and parse through serializeSave to guarantee strict v1 invariants
  try {
    const normalizedJson = serializeSave({
      version: 1,
      savedAt: typeof record.savedAt === 'string' ? record.savedAt : new Date().toISOString(),
      player: rawPlayer as unknown as SavedPlayerState,
      quest: rawQuest as unknown as SavedQuestState,
      preferences: rawPrefs as unknown as SavedPreferencesState,
    });
    return JSON.parse(normalizedJson) as EldermereSaveV1;
  } catch {
    return null;
  }
}

export function saveToStorage(
  state: Partial<EldermereSaveV1>,
  key: string = SAVE_STORAGE_KEY,
): boolean {
  try {
    const serialized = serializeSave(state);
    localStorage.setItem(key, serialized);
    return true;
  } catch {
    return false;
  }
}

export function loadFromStorage(key: string = SAVE_STORAGE_KEY): EldermereSaveV1 | null {
  try {
    const raw = localStorage.getItem(key);
    return parseAndMigrateSave(raw);
  } catch {
    return null;
  }
}

export function clearSave(key: string = SAVE_STORAGE_KEY): void {
  try {
    localStorage.removeItem(key);
  } catch {
    // Ignore storage errors in restricted environments
  }
}
