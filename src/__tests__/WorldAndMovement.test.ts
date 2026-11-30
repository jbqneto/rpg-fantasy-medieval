import { describe, expect, it } from 'vitest';
import { ASSET_MANIFEST, validateAssetManifest } from '../assets/AssetManifest';
import { PLAYER_CONFIG, WORLD_CONFIG } from '../config/constants';
import {
  FUTURE_NPC_ANCHORS,
  INTERACTABLES,
  REGIONS,
  VILLAGE_BUILDINGS,
  WHISPERWOOD_CLEARINGS,
} from '../config/worldData';
import {
  computeCameraRelativeMove,
  computeNextAnimState,
  shortestAngleDelta,
} from '../player/MovementMath';
import { getTerrainHeight } from '../world/Terrain';

describe('World, Asset Manifest & Movement Invariants', () => {
  it('validates the centralized GLB asset manifest with zero schema errors', () => {
    const result = validateAssetManifest(ASSET_MANIFEST);
    expect(result.valid).toBe(true);
    expect(result.errors).toEqual([]);
  });

  it('produces deterministic finite terrain heights across all regions and spawn', () => {
    const spawnH = getTerrainHeight(WORLD_CONFIG.SPAWN_POSITION.x, WORLD_CONFIG.SPAWN_POSITION.z);
    expect(Number.isFinite(spawnH)).toBe(true);
    expect(spawnH).toBeGreaterThan(WORLD_CONFIG.WATER_LEVEL);

    for (const region of REGIONS) {
      const h1 = getTerrainHeight(region.x, region.z);
      const h2 = getTerrainHeight(region.x, region.z);
      expect(Number.isFinite(h1)).toBe(true);
      expect(h1).toBe(h2);
    }

    // Interactive tavern door & warden barracks door exist and are wired for door toggling
    const tavernDoor = INTERACTABLES.find((item) => item.id === 'tavern_door');
    expect(tavernDoor).toBeDefined();
    expect(tavernDoor?.action).toBe('toggle_door');

    const barracksDoor = INTERACTABLES.find((item) => item.id === 'warden_barracks_door');
    expect(barracksDoor).toBeDefined();
    expect(barracksDoor?.action).toBe('toggle_door');

    // Oakhaven expanded layout: 14 buildings + 4 market stalls = 18 placements, preserving Tavern, Blacksmith, 2nd Interior, and 3 city NPC anchors
    expect(VILLAGE_BUILDINGS).toHaveLength(18);
    expect(VILLAGE_BUILDINGS.filter((b) => b.kind === 'market_stall')).toHaveLength(4);
    expect(VILLAGE_BUILDINGS.some((b) => b.id === 'hearth_and_stag_tavern' && b.x === -46 && b.z === 25)).toBe(true);
    expect(VILLAGE_BUILDINGS.some((b) => b.id === 'ironoak_blacksmith' && b.x === -20 && b.z === 14)).toBe(true);
    expect(VILLAGE_BUILDINGS.some((b) => b.id === 'warden_barracks_interior' && b.kind === 'guardhouse' && b.x === -33.5 && b.z === 36)).toBe(true);
    expect(FUTURE_NPC_ANCHORS.filter((n) => n.regionId === 'oakhaven')).toHaveLength(3);

    // Whisperwood 3 combat clearings (P3-01) have deterministic elevated terrain above water level
    expect(WHISPERWOOD_CLEARINGS).toHaveLength(3);
    for (const glade of WHISPERWOOD_CLEARINGS) {
      expect(getTerrainHeight(glade.x, glade.z)).toBeGreaterThan(3.5);
    }
  });

  it('computes normalized camera-relative movement and shortest angle wraps', () => {
    // Facing north (yaw = 0): forward input -> -Z, right input -> +X
    const fwd = computeCameraRelativeMove(0, 0, 1);
    expect(fwd.x).toBeCloseTo(0, 5);
    expect(fwd.z).toBeCloseTo(-1, 5);

    // Diagonal input must be unit length (no diagonal speed boost)
    const diag = computeCameraRelativeMove(0.8, 1, 1);
    expect(Math.hypot(diag.x, diag.z)).toBeCloseTo(1, 5);

    // Angle wrapping across +/- PI boundary
    const delta = shortestAngleDelta(Math.PI - 0.1, -Math.PI + 0.1);
    expect(delta).toBeCloseTo(0.2, 4);
  });

  it('resolves all 6 locomotion animation states cleanly', () => {
    expect(
      computeNextAnimState({
        grounded: true,
        justLanded: false,
        verticalSpeed: 0,
        horizontalSpeed: 0,
        sprinting: false,
      }),
    ).toBe('idle');

    expect(
      computeNextAnimState({
        grounded: true,
        justLanded: false,
        verticalSpeed: 0,
        horizontalSpeed: PLAYER_CONFIG.WALK_SPEED,
        sprinting: false,
      }),
    ).toBe('walk');

    expect(
      computeNextAnimState({
        grounded: true,
        justLanded: false,
        verticalSpeed: 0,
        horizontalSpeed: PLAYER_CONFIG.SPRINT_SPEED,
        sprinting: true,
      }),
    ).toBe('run');

    expect(
      computeNextAnimState({
        grounded: false,
        justLanded: false,
        verticalSpeed: 6.5,
        horizontalSpeed: 2,
        sprinting: false,
      }),
    ).toBe('jumpStart');

    expect(
      computeNextAnimState({
        grounded: false,
        justLanded: false,
        verticalSpeed: -4.2,
        horizontalSpeed: 2,
        sprinting: false,
      }),
    ).toBe('falling');

    expect(
      computeNextAnimState({
        grounded: true,
        justLanded: true,
        verticalSpeed: 0,
        horizontalSpeed: 1,
        sprinting: false,
      }),
    ).toBe('landing');
  });
});
