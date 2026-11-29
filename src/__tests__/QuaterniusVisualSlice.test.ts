import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { ASSET_MANIFEST, validateAssetManifest } from '../assets/AssetManifest';
import type { AssetManager } from '../assets/AssetManager';
import { CollisionSystem } from '../core/CollisionSystem';
import { createQuaterniusCottage } from '../world/CottagePrefab';
import { WORLD_PROP_PLACEMENTS, WorldDecorations } from '../world/WorldDecorations';

const newModel = () => ({
  root: new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2)),
  animations: [],
});

function mockedAssets(ids: string[]): AssetManager {
  const installed = new Set(ids);
  return {
    isInstalled: (id: string) => installed.has(id),
    instantiateModel: (id: string) => installed.has(id) ? newModel() : null,
  } as unknown as AssetManager;
}

describe('Quaternius visual integration', () => {
  it('registers distinct runtime paths and metadata for all starter assets', () => {
    expect(validateAssetManifest().valid).toBe(true);
    expect(ASSET_MANIFEST.modular_wall.url).toBe('/assets/buildings/wall_plaster.glb');
    expect(ASSET_MANIFEST.pine_tree_alt.category).toBe('vegetation');
  });

  it('does not replace procedural houses with an incomplete module set', () => {
    const assets = mockedAssets(['modular_wall', 'modular_door']);
    expect(createQuaterniusCottage(assets, {
      width: 7.4, depth: 5.8, height: 3.35, roof: 'modular_roof_large',
    })).toBeNull();
  });

  it('assembles four walls and a roof when source GLBs exist', () => {
    const assets = mockedAssets(['modular_wall', 'modular_window', 'modular_door', 'modular_roof_large']);
    const cottage = createQuaterniusCottage(assets, {
      width: 7.4, depth: 5.8, height: 3.35, roof: 'modular_roof_large',
    });
    expect(cottage?.children).toHaveLength(5);
    expect(cottage?.name).toBe('QuaterniusModularCottage');
    cottage?.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.isMesh) mesh.geometry.dispose();
    });
  });

  it('dresses scenery only with installed models and registers one wagon collider', () => {
    const collisions = new CollisionSystem();
    const decor = new WorldDecorations(collisions);
    const assets = mockedAssets(['prop_wagon', 'flower_group', 'prop_fence']);
    const count = decor.install(assets);
    const expected = WORLD_PROP_PLACEMENTS.filter((p) =>
      ['prop_wagon', 'flower_group', 'prop_fence'].includes(p.assetId)).length;
    expect(count).toBe(expected);
    expect(decor.group.children).toHaveLength(expected);
    expect(collisions.getColliderCount()).toBe(1);
    decor.group.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.isMesh) mesh.geometry.dispose();
    });
    decor.dispose();
    collisions.clear();
  });
});
