import * as THREE from 'three';
import { GLTFLoader, GLTF } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { ASSET_MANIFEST, AssetManifestEntry } from './AssetManifest';
import { repairInvisibleMaskMaterials } from './ModelPlacement';

export interface LoadedModelAsset {
  entry: AssetManifestEntry;
  scene: THREE.Group;
  animations: THREE.AnimationClip[];
}

export interface AssetLoadProgress {
  loaded: number;
  total: number;
  currentLabel: string;
}

/**
 * Centralized GLB/glTF AssetManager with template caching, SkeletonUtils-safe cloning,
 * progress reporting, and zero-404 installed-pack detection.
 */
export class AssetManager {
  private loader: GLTFLoader;
  private modelCache = new Map<string, LoadedModelAsset>();
  private installedIds = new Set<string>();
  private loadErrors: string[] = [];

  constructor() {
    this.loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  }

  /**
   * Reads /assets/installed-packs.json to discover which external GLB files the user
   * has installed locally, avoiding 404 console spam when running in procedural fallback mode.
   */
  async discoverInstalledPacks(): Promise<string[]> {
    try {
      const res = await fetch('/assets/installed-packs.json');
      if (!res.ok) return [];
      const data = (await res.json()) as { installed?: string[] };
      if (Array.isArray(data.installed)) {
        this.installedIds = new Set(data.installed.filter((id) => id in ASSET_MANIFEST));
      }
    } catch {
      this.installedIds.clear();
    }
    return Array.from(this.installedIds);
  }

  isInstalled(assetId: string): boolean {
    return this.installedIds.has(assetId);
  }

  getLoadErrors(): readonly string[] {
    return this.loadErrors;
  }

  async preloadInstalled(onProgress?: (progress: AssetLoadProgress) => void): Promise<void> {
    const ids = await this.discoverInstalledPacks();
    const total = ids.length;
    if (total === 0) {
      onProgress?.({ loaded: 1, total: 1, currentLabel: 'Procedural World Ready' });
      return;
    }

    let loaded = 0;
    for (const id of ids) {
      const entry = ASSET_MANIFEST[id];
      onProgress?.({ loaded, total, currentLabel: entry.label });
      await this.loadModel(id);
      loaded++;
      onProgress?.({ loaded, total, currentLabel: entry.label });
    }
  }

  async loadModel(assetId: string): Promise<LoadedModelAsset | null> {
    const cached = this.modelCache.get(assetId);
    if (cached) return cached;

    const entry = ASSET_MANIFEST[assetId];
    if (!entry) {
      this.loadErrors.push(`Unknown asset ID: ${assetId}`);
      return null;
    }

    try {
      const gltf = await new Promise<GLTF>((resolve, reject) => {
        this.loader.load(entry.url, resolve, undefined, reject);
      });

      const root = gltf.scene;
      repairInvisibleMaskMaterials(root);
      // Normalize scale, ground bottom-center pivot, and configure shadows
      root.scale.setScalar(entry.normalizeScale);
      if (entry.rotationOffsetY) {
        root.rotation.y = entry.rotationOffsetY;
      }
      root.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(root);
      if (!box.isEmpty()) {
        root.position.y -= box.min.y;
      }

      root.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          mesh.castShadow = entry.castShadow;
          mesh.receiveShadow = entry.receiveShadow;
        }
      });

      const asset: LoadedModelAsset = {
        entry,
        scene: root,
        animations: gltf.animations ?? [],
      };
      this.modelCache.set(assetId, asset);
      return asset;
    } catch (err) {
      const msg = `Failed to load GLB "${entry.url}" (${entry.label}): ${String(err)}`;
      this.loadErrors.push(msg);
      console.warn(`[AssetManager] ${msg}`);
      return null;
    }
  }

  /**
   * Safely clones a cached template, preserving skinned skeletons via SkeletonUtils.clone.
   */
  instantiateModel(assetId: string): { root: THREE.Object3D; animations: THREE.AnimationClip[] } | null {
    const cached = this.modelCache.get(assetId);
    if (!cached) return null;
    const clone = SkeletonUtils.clone(cached.scene);
    return {
      root: clone,
      animations: cached.animations,
    };
  }

  dispose(): void {
    this.modelCache.forEach((asset) => {
      asset.scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          mesh.geometry?.dispose();
          if (Array.isArray(mesh.material)) {
            mesh.material.forEach((m) => m.dispose());
          } else {
            mesh.material?.dispose();
          }
        }
      });
    });
    this.modelCache.clear();
  }
}
