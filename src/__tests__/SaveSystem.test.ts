import { afterEach, describe, expect, it, vi } from 'vitest';
import { WORLD_CONFIG } from '../config/constants';
import {
  clearSave,
  createDefaultSave,
  type EldermereSaveV1,
  loadFromStorage,
  parseAndMigrateSave,
  sanitizePlayerPosition,
  SAVE_STORAGE_KEY,
  saveToStorage,
  serializeSave,
} from '../systems/SaveSystem';

describe('SaveSystem (P4-04 versioned persistence & migration)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('performs a lossless v1 round-trip via serializeSave and parseAndMigrateSave', () => {
    const sample: EldermereSaveV1 = {
      version: 1,
      savedAt: '2026-11-29T21:50:00.000Z',
      player: {
        x: -36.5,
        y: 3.65,
        z: 22.0,
        yaw: 1.45,
        health: 210,
        stamina: 185,
      },
      quest: {
        id: 'q_mossgate_patrol',
        state: 'ready_to_turn_in',
        enemiesDefeated: 2,
        relicCollected: true,
        rewardGranted: false,
        collectedLootIds: ['loot_mossgate_relic', 'loot_elder_iron_1'],
      },
      preferences: {
        quality: 'high',
        lighting: 'dusk',
        sensitivity: 1.25,
        muted: true,
      },
    };

    const json = serializeSave(sample);
    const restored = parseAndMigrateSave(json);

    expect(restored).not.toBeNull();
    expect(restored?.version).toBe(1);
    expect(restored?.savedAt).toBe(sample.savedAt);
    expect(restored?.player.x).toBeCloseTo(-36.5, 2);
    expect(restored?.player.z).toBeCloseTo(22.0, 2);
    expect(restored?.player.health).toBe(210);
    expect(restored?.player.stamina).toBe(185);
    expect(restored?.quest).toEqual(sample.quest);
    expect(restored?.preferences).toEqual(sample.preferences);
  });

  it('returns null without throwing on corrupted JSON, empty strings, arrays, or unsupported future versions', () => {
    expect(parseAndMigrateSave(null)).toBeNull();
    expect(parseAndMigrateSave(undefined)).toBeNull();
    expect(parseAndMigrateSave('')).toBeNull();
    expect(parseAndMigrateSave('{corrupted_json')).toBeNull();
    expect(parseAndMigrateSave('[]')).toBeNull();
    expect(parseAndMigrateSave(JSON.stringify({ version: 99, player: {} }))).toBeNull();
    expect(parseAndMigrateSave(JSON.stringify({ version: 'legacy', player: {} }))).toBeNull();
  });

  it('migrates legacy v0 flat or unversioned save payloads into strict v1 schema', () => {
    const legacyV0 = JSON.stringify({
      version: 0,
      playerX: -34,
      playerZ: 18,
      playerYaw: 0.5,
      health: 150,
      stamina: 120,
      questState: 'in_forest',
      kills: 1,
      relicCollected: true,
      collectedLootIds: ['relic_a', 'relic_a', ''],
      quality: 'low',
      lighting: 'mist',
      sensitivity: 0.8,
    });

    const migrated = parseAndMigrateSave(legacyV0);
    expect(migrated).not.toBeNull();
    expect(migrated?.version).toBe(1);
    expect(migrated?.player.x).toBe(-34);
    expect(migrated?.player.z).toBe(18);
    expect(migrated?.player.health).toBe(150);
    expect(migrated?.quest.state).toBe('in_forest');
    expect(migrated?.quest.enemiesDefeated).toBe(1);
    expect(migrated?.quest.relicCollected).toBe(true);
    expect(migrated?.quest.rewardGranted).toBe(false);
    expect(migrated?.quest.collectedLootIds).toEqual(['relic_a']);
    expect(migrated?.preferences.quality).toBe('low');
    expect(migrated?.preferences.lighting).toBe('mist');
  });

  it('sanitizes invalid coordinates (NaN, out-of-bounds, or deep water in Mirror Tarn) back to safe spawn', () => {
    // 1. NaN coordinates
    const nanPos = sanitizePlayerPosition(Number.NaN, 5, 22, 0);
    expect(nanPos.usedFallback).toBe(true);
    expect(nanPos.x).toBe(WORLD_CONFIG.SPAWN_POSITION.x);
    expect(nanPos.z).toBe(WORLD_CONFIG.SPAWN_POSITION.z);

    // 2. Outside playable valley radius (> 150m)
    const farPos = sanitizePlayerPosition(240, 10, -200, 0);
    expect(farPos.usedFallback).toBe(true);
    expect(farPos.x).toBe(WORLD_CONFIG.SPAWN_POSITION.x);
    expect(farPos.z).toBe(WORLD_CONFIG.SPAWN_POSITION.z);

    // 3. Deep water center of Mirror Tarn (0, -18) where lakeBed is ~ -4.2m (< MIN_WADE_DEPTH -1.35m)
    const lakePos = sanitizePlayerPosition(0, -4, -18, 0);
    expect(lakePos.usedFallback).toBe(true);
    expect(lakePos.x).toBe(WORLD_CONFIG.SPAWN_POSITION.x);
    expect(lakePos.z).toBe(WORLD_CONFIG.SPAWN_POSITION.z);
  });

  it('fills missing fields, revives 0 HP saves, and prevents rewardGranted when quest is not completed', () => {
    const partial = parseAndMigrateSave(
      JSON.stringify({
        version: 1,
        player: { x: -36, z: 22, health: -10, stamina: 9999 },
        quest: { state: 'accepted', rewardGranted: true, enemiesDefeated: -5 },
        preferences: { quality: 'ultra_invalid', sensitivity: 99 },
      }),
    );

    expect(partial).not.toBeNull();
    expect(partial?.player.health).toBe(272); // Revived from <= 0
    expect(partial?.player.stamina).toBe(232); // Clamped to max
    expect(partial?.quest.state).toBe('accepted');
    expect(partial?.quest.rewardGranted).toBe(false); // Cannot be true before 'completed'
    expect(partial?.quest.enemiesDefeated).toBe(0);
    expect(partial?.preferences.quality).toBe('medium');
    expect(partial?.preferences.sensitivity).toBe(2.2);
  });

  it('persists, loads, and clears via localStorage safely even when storage throws', () => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, val: string) => {
        store.set(key, val);
      },
      removeItem: (key: string) => {
        store.delete(key);
      },
    });

    const base = createDefaultSave();
    base.quest.state = 'completed';
    base.quest.rewardGranted = true;

    expect(saveToStorage(base)).toBe(true);
    expect(store.has(SAVE_STORAGE_KEY)).toBe(true);

    const loaded = loadFromStorage();
    expect(loaded?.quest.state).toBe('completed');
    expect(loaded?.quest.rewardGranted).toBe(true);

    clearSave();
    expect(loadFromStorage()).toBeNull();

    // Blocked storage must not throw
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('QuotaExceeded');
      },
      setItem: () => {
        throw new Error('QuotaExceeded');
      },
      removeItem: () => {
        throw new Error('QuotaExceeded');
      },
    });
    expect(saveToStorage(base)).toBe(false);
    expect(loadFromStorage()).toBeNull();
    expect(() => clearSave()).not.toThrow();
  });
});
