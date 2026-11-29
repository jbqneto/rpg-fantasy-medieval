import * as THREE from 'three';
import type { AssetManager } from '../assets/AssetManager';
import { fitModelToBounds } from '../assets/ModelPlacement';

export interface CottageSize {
  width: number;
  depth: number;
  height: number;
  roof: 'modular_roof_large' | 'modular_roof_small';
}

const REQUIRED = ['modular_wall', 'modular_window', 'modular_door'] as const;

/**
 * Build a coherent, static cottage using Quaternius modular pieces.
 * The gameplay collider is still the one registered by VillageBuilder.
 * Never replace interactive interiors or door meshes this way.
 */
export function createQuaterniusCottage(
  assets: AssetManager,
  size: CottageSize,
): THREE.Group | null {
  if (![...REQUIRED, size.roof].every((id) => assets.isInstalled(id))) return null;

  const wallHeight = size.height;
  const root = new THREE.Group();
  root.name = 'QuaterniusModularCottage';
  const panels: Array<{
    id: string; x: number; y: number; z: number; yaw: number;
    width: number; height: number;
  }> = [
    { id: 'modular_door', x: 0, y: 0, z: size.depth / 2,
      yaw: 0, width: size.width, height: wallHeight },
    { id: 'modular_wall', x: 0, y: 0, z: -size.depth / 2,
      yaw: Math.PI, width: size.width, height: wallHeight },
    { id: 'modular_window', x: -size.width / 2, y: 0, z: 0,
      yaw: -Math.PI / 2, width: size.depth, height: wallHeight },
    { id: 'modular_window', x: size.width / 2, y: 0, z: 0,
      yaw: Math.PI / 2, width: size.depth, height: wallHeight },
  ];

  for (const panel of panels) {
    const instance = assets.instantiateModel(panel.id);
    if (!instance || !fitModelToBounds(instance.root, {})) return null;

    const bounds = new THREE.Box3().setFromObject(instance.root);
    const extent = bounds.getSize(new THREE.Vector3());
    if (extent.x < 0.001 || extent.y < 0.001) return null;

    // Uniform coordinates were normalized in ModelPlacement. Scale X/Y to
    // fill the existing cottage footprint; leave wall thickness unchanged.
    instance.root.scale.x *= panel.width / extent.x;
    instance.root.scale.y *= panel.height / extent.y;

    const holder = new THREE.Group();
    holder.position.set(panel.x, panel.y, panel.z);
    holder.rotation.y = panel.yaw;
    holder.add(instance.root);
    root.add(holder);
  }

  const roof = assets.instantiateModel(size.roof);
  if (!roof || !fitModelToBounds(roof.root, { maxHeight: 2.7 })) return null;
  const roofSize = new THREE.Box3().setFromObject(roof.root).getSize(new THREE.Vector3());
  if (roofSize.x < 0.001 || roofSize.z < 0.001) return null;
  // A small overhang helps avoid gaps between modular roof and wall pieces.
  roof.root.scale.x *= (size.width + 0.5) / roofSize.x;
  roof.root.scale.z *= (size.depth + 0.6) / roofSize.z;
  roof.root.position.y = wallHeight;
  root.add(roof.root);
  return root;
}
