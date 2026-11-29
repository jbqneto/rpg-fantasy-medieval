import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import type { AssetManager } from '../assets/AssetManager';
import { WorldDressing, type WorldPropPlacement } from '../world/WorldDressing';
import { getTerrainHeight } from '../world/Terrain';

const TEST_PLACEMENTS: WorldPropPlacement[] = [
  { id: 'test-forest-rock', assetId: 'quaternius_rock', x: 44, z: 15, rotationY: 1, targetHeight: 1.5 },
  { id: 'test-village-wagon', assetId: 'quaternius_wagon', x: -41, z: 30, rotationY: 0.2, targetHeight: 2.2 },
];

function mockAssets(available: readonly string[]) {
  return {
    isInstalled: (id: string) => available.includes(id),
    instantiateModel: (id: string) => {
      if (!available.includes(id)) return null;
      const root = new THREE.Group();
      root.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1)));
      return { root, animations: [] };
    },
  } satisfies Pick<AssetManager, 'isInstalled' | 'instantiateModel'>;
}

describe('WorldDressing', () => {
  it('keeps procedural scenery unchanged when no GLBs are installed', () => {
    const parent = new THREE.Group();
    const dressing = new WorldDressing(parent, TEST_PLACEMENTS);
    expect(dressing.install(mockAssets([]))).toBe(0);
    expect(dressing.group.children).toHaveLength(0);
    dressing.dispose();
    expect(parent.children).toHaveLength(0);
  });

  it('only instantiates installed scenery at ground height without duplicate installs', () => {
    const parent = new THREE.Group();
    const dressing = new WorldDressing(parent, TEST_PLACEMENTS);
    expect(dressing.install(mockAssets(['quaternius_rock']))).toBe(1);
    expect(dressing.install(mockAssets(['quaternius_rock']))).toBe(0);
    expect(dressing.group.children).toHaveLength(1);
    expect(dressing.group.children[0].name).toBe('test-forest-rock');
    expect(dressing.group.children[0].position.y).toBeCloseTo(getTerrainHeight(44, 15));
    dressing.dispose();
    expect(parent.children).toHaveLength(0);
  });
});
