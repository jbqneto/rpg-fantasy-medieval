import * as THREE from 'three';
import type { AssetManager } from '../assets/AssetManager';
import { fitModelToBounds } from '../assets/ModelPlacement';
import type { CollisionSystem } from '../core/CollisionSystem';

/** Authored placement belongs to world data, never the asset manifest. */
export interface WorldPropPlacement {
  id: string;
  assetId: string;
  x: number;
  z: number;
  rotationY: number;
  height: number;
  collider?: { width: number; depth: number };
}

/** Small environmental storytelling pass around Oakhaven and Whisperwood. */
export const WORLD_PROP_PLACEMENTS: readonly WorldPropPlacement[] = [
  { id: 'merchant_wagon', assetId: 'prop_wagon', x: -18, z: 27, rotationY: -0.3,
    height: 2.4, collider: { width: 2.6, depth: 3.4 } },
  { id: 'pasture_fence_a', assetId: 'prop_fence', x: -58, z: 42, rotationY: 0.08, height: 1.3 },
  { id: 'pasture_fence_b', assetId: 'prop_fence', x: -54, z: 43, rotationY: 0.08, height: 1.3 },
  { id: 'pasture_fence_c', assetId: 'prop_fence', x: -50, z: 44, rotationY: 0.08, height: 1.3 },
  { id: 'cottage_vine_north', assetId: 'prop_vine', x: -40, z: 3, rotationY: 0.25, height: 2.4 },
  { id: 'cottage_vine_west', assetId: 'prop_vine', x: -57, z: 9, rotationY: 0.6, height: 2.4 },
  { id: 'overlook_rock_a', assetId: 'rock_medium_a', x: -63, z: 53, rotationY: 1.7, height: 1.6 },
  { id: 'overlook_rock_b', assetId: 'rock_medium_b', x: -11, z: 56, rotationY: 0.4, height: 1.35 },
  { id: 'forest_rock_a', assetId: 'rock_medium_b', x: 42, z: 14, rotationY: 0.7, height: 1.9 },
  { id: 'forest_rock_b', assetId: 'rock_medium_a', x: 57, z: 35, rotationY: 0.3, height: 1.45 },
  { id: 'flower_patch_a', assetId: 'flower_group', x: -29, z: 40, rotationY: 0.15, height: 0.65 },
  { id: 'flower_patch_b', assetId: 'flower_group', x: -34, z: 44, rotationY: 1.2, height: 0.55 },
  { id: 'flower_patch_c', assetId: 'flower_group', x: -40, z: 47, rotationY: 2.2, height: 0.7 },
];

/**
 * Places imported visual details without coupling AssetManager to the game
 * map or rebuilding procedural geometry. Original world props remain usable
 * when assets are absent. Only the wagon adds a simple footprint collider.
 */
export class WorldDecorations {
  readonly group = new THREE.Group();

  constructor(private readonly collisions: CollisionSystem) {
    this.group.name = 'QuaterniusWorldDressing';
  }

  install(assets: AssetManager): number {
    this.group.clear();
    let installed = 0;
    for (const placement of WORLD_PROP_PLACEMENTS) {
      if (!assets.isInstalled(placement.assetId)) continue;
      const instance = assets.instantiateModel(placement.assetId);
      if (!instance || !fitModelToBounds(instance.root, {
        targetHeight: placement.height,
      })) continue;

      const holder = new THREE.Group();
      holder.name = placement.id;
      holder.position.set(
        placement.x,
        this.collisions.getGroundInfo(placement.x, placement.z).height,
        placement.z,
      );
      holder.rotation.y = placement.rotationY;
      holder.add(instance.root);
      this.group.add(holder);

      if (placement.collider) {
        this.collisions.addBox(
          `visual_prop_${placement.id}`,
          placement.x, placement.z,
          placement.collider.width, placement.collider.depth,
          placement.rotationY,
          holder.position.y, holder.position.y + placement.height,
        );
      }
      installed++;
    }
    return installed;
  }

  dispose(): void {
    this.group.clear(); // Cached model resources are owned by AssetManager.
  }
}
