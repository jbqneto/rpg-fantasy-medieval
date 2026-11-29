import * as THREE from 'three';
import type { AssetManager } from '../assets/AssetManager';
import { fitModelToBounds } from '../assets/ModelPlacement';
import { getTerrainHeight } from './Terrain';

/** This intentionally describes visuals only; collisions remain gameplay-owned. */
export interface WorldPropPlacement {
  id: string;
  assetId: string;
  x: number;
  z: number;
  rotationY: number;
  targetHeight: number;
  maxWidth?: number;
  maxDepth?: number;
}

type AssetLibrary = Pick<AssetManager, 'isInstalled' | 'instantiateModel'>;

// Small, authored details around Oakhaven and the first Whisperwood encounter.
// Visual-only placements cannot introduce invisible movement/camera barriers.
export const QUATERNIUS_DRESSING: readonly WorldPropPlacement[] = [
  { id: 'wagon-north-gate', assetId: 'quaternius_wagon', x: -59, z: 32, rotationY: 0.22, targetHeight: 2.1, maxWidth: 3.9, maxDepth: 3.3 },
  { id: 'wagon-market', assetId: 'quaternius_wagon', x: -22, z: 40, rotationY: -0.6, targetHeight: 2.0, maxWidth: 3.6, maxDepth: 3.2 },
  { id: 'vine-cottage-nw', assetId: 'quaternius_vine', x: -54, z: 12.7, rotationY: 0.95, targetHeight: 2.6, maxWidth: 1.8 },
  { id: 'vine-cottage-south', assetId: 'quaternius_vine', x: -51.4, z: 40.2, rotationY: 1.8, targetHeight: 2.6, maxWidth: 1.8 },
  { id: 'rock-forest-path-1', assetId: 'quaternius_rock', x: 36, z: 24, rotationY: 1.3, targetHeight: 1.0, maxWidth: 2.3 },
  { id: 'rock-forest-path-2', assetId: 'quaternius_rock', x: 52, z: 11, rotationY: 0.2, targetHeight: 1.25, maxWidth: 2.8 },
  { id: 'rock-forest-ruins', assetId: 'quaternius_rock', x: 79, z: 31, rotationY: 2.1, targetHeight: 1.5, maxWidth: 3.1 },
  { id: 'rock-forest-guard', assetId: 'quaternius_rock', x: 92, z: 18, rotationY: 0.7, targetHeight: 0.95, maxWidth: 2.1 },
  { id: 'bush-forest-1', assetId: 'quaternius_bush', x: 40, z: 29, rotationY: 0.8, targetHeight: 1.25 },
  { id: 'bush-forest-2', assetId: 'quaternius_bush', x: 58, z: 7, rotationY: 1.9, targetHeight: 1.1 },
  { id: 'bush-forest-3', assetId: 'quaternius_bush', x: 74, z: 33, rotationY: 2.6, targetHeight: 1.5 },
  { id: 'bush-forest-4', assetId: 'quaternius_bush', x: 92, z: 28, rotationY: 1.2, targetHeight: 1.15 },
  { id: 'fern-forest-1', assetId: 'quaternius_fern', x: 44, z: 21, rotationY: 0.3, targetHeight: 0.8 },
  { id: 'fern-forest-2', assetId: 'quaternius_fern', x: 53, z: 15, rotationY: 1.4, targetHeight: 0.7 },
  { id: 'fern-forest-3', assetId: 'quaternius_fern', x: 64, z: 29, rotationY: 2.4, targetHeight: 0.9 },
  { id: 'fern-forest-4', assetId: 'quaternius_fern', x: 83, z: 19, rotationY: 1.0, targetHeight: 0.8 },
  { id: 'fern-forest-5', assetId: 'quaternius_fern', x: 95, z: 13, rotationY: 2.6, targetHeight: 0.8 },
];

/**
 * Loads authored, optional scenery from the existing AssetManager.
 * No scene creation, gameplay collision or async IO is performed here.
 */
export class WorldDressing {
  readonly group = new THREE.Group();
  private installed = false;

  constructor(
    parent: THREE.Object3D,
    private readonly placements: readonly WorldPropPlacement[] = QUATERNIUS_DRESSING,
  ) {
    this.group.name = 'QuaterniusVisualDressing';
    parent.add(this.group);
  }

  install(assets: AssetLibrary): number {
    if (this.installed) return 0;
    let count = 0;

    for (const placement of this.placements) {
      if (!assets.isInstalled(placement.assetId)) continue;
      const instance = assets.instantiateModel(placement.assetId);
      if (!instance) continue;

      const model = instance.root;
      if (!fitModelToBounds(model, {
        targetHeight: placement.targetHeight,
        maxWidth: placement.maxWidth,
        maxDepth: placement.maxDepth,
      })) continue;

      const prop = new THREE.Group();
      prop.name = placement.id;
      prop.position.set(placement.x, getTerrainHeight(placement.x, placement.z), placement.z);
      prop.rotation.y = placement.rotationY;
      prop.add(model);
      this.group.add(prop);
      count++;
    }

    this.installed = true;
    return count;
  }

  dispose(): void {
    this.group.clear();
    this.group.removeFromParent();
  }
}
