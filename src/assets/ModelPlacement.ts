import * as THREE from 'three';

/** Limits the displayed asset's dimensions without changing the world collider. */
export interface ModelFitOptions {
  maxWidth?: number;
  maxDepth?: number;
  maxHeight?: number;
  targetHeight?: number;
}

/**
 * Fit a cloned GLB into a known world-space envelope and ground it at local y=0.
 * Returns false for empty or malformed assets, letting callers retain the fallback.
 * Call before attaching the model to a transformed parent.
 */
export function fitModelToBounds(model: THREE.Object3D, options: ModelFitOptions): boolean {
  model.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(model);
  if (bounds.isEmpty()) return false;
  const size = bounds.getSize(new THREE.Vector3());

  if (![size.x, size.y, size.z].every((value) => Number.isFinite(value) && value > 1e-3)) {
    return false;
  }

  const ratios: number[] = [];
  if (options.targetHeight !== undefined) ratios.push(options.targetHeight / size.y);
  if (options.maxWidth !== undefined) ratios.push(options.maxWidth / size.x);
  if (options.maxDepth !== undefined) ratios.push(options.maxDepth / size.z);
  if (options.maxHeight !== undefined) ratios.push(options.maxHeight / size.y);

  const factor = ratios.length > 0 ? Math.min(...ratios) : 1;
  if (!Number.isFinite(factor) || factor <= 0) return false;

  model.scale.multiplyScalar(factor);
  model.updateMatrixWorld(true);
  const fitted = new THREE.Box3().setFromObject(model);
  // Model origins vary across packs; normalize grounding and horizontal pivot.
  const center = fitted.getCenter(new THREE.Vector3());
  model.position.x -= center.x;
  model.position.y -= fitted.min.y;
  model.position.z -= center.z;
  return true;
}
