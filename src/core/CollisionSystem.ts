import * as THREE from 'three';
import { SurfaceType, WORLD_CONFIG } from '../config/constants';
import { PhysicsWorld } from '../physics/PhysicsWorld';
import { getTerrainHeight, getTerrainSurfaceType } from '../world/Terrain';

export interface CylinderCollider {
  type: 'cylinder';
  id: string;
  x: number;
  z: number;
  radius: number;
  minY: number;
  maxY: number;
  blocksCamera: boolean;
  enabled: boolean;
}

export interface BoxCollider {
  type: 'box';
  id: string;
  x: number;
  z: number;
  halfW: number;
  halfD: number;
  rotationY: number;
  cosR: number;
  sinR: number;
  minY: number;
  maxY: number;
  blocksCamera: boolean;
  enabled: boolean;
}

export type SolidCollider = CylinderCollider | BoxCollider;

export interface WalkableDeck {
  id: string;
  surface: SurfaceType;
  contains(x: number, z: number): boolean;
  getHeight(x: number, z: number): number;
}

export interface CollisionResolution {
  x: number;
  z: number;
  hitWall: boolean;
  hitNormalX: number;
  hitNormalZ: number;
  penetration: number;
}

const CELL_SIZE = 12;

export class CollisionSystem {
  private colliders: SolidCollider[] = [];
  private grid = new Map<string, SolidCollider[]>();
  private decks: WalkableDeck[] = [];
  private queryScratch: SolidCollider[] = [];
  private seenIds = new Set<number>();
  private colliderIds = new WeakMap<SolidCollider, number>();
  private byId = new Map<string, SolidCollider>();
  private physicsWorld: PhysicsWorld | null = null;
  private nextUid = 1;

  attachPhysicsWorld(physics: PhysicsWorld): void {
    this.physicsWorld = physics;
    if (!physics.isReady()) return;
    for (const c of this.colliders) {
      this.mirrorToRapier(c);
    }
  }

  private mirrorToRapier(c: SolidCollider): void {
    if (!this.physicsWorld || !this.physicsWorld.isReady()) return;
    if (c.type === 'cylinder') {
      this.physicsWorld.addStaticCylinder(c.id, c.x, c.z, c.radius, c.minY, c.maxY, c.blocksCamera);
    } else {
      this.physicsWorld.addStaticBox(
        c.id,
        c.x,
        c.z,
        c.halfW * 2,
        c.halfD * 2,
        c.rotationY,
        c.minY,
        c.maxY,
        c.blocksCamera,
      );
    }
    if (!c.enabled) {
      this.physicsWorld.setColliderEnabled(c.id, false);
    }
  }

  setColliderEnabled(id: string, enabled: boolean): void {
    const col = this.byId.get(id);
    if (col) col.enabled = enabled;
    this.physicsWorld?.setColliderEnabled(id, enabled);
  }

  private cellKey(cx: number, cz: number): string {
    return `${cx},${cz}`;
  }

  addCylinder(
    id: string,
    x: number,
    z: number,
    radius: number,
    minY: number,
    maxY: number,
    blocksCamera = true,
  ): void {
    const c: CylinderCollider = {
      type: 'cylinder',
      id,
      x,
      z,
      radius,
      minY,
      maxY,
      blocksCamera,
      enabled: true,
    };
    this.byId.set(id, c);
    this.registerCollider(c, x - radius, x + radius, z - radius, z + radius);
    this.mirrorToRapier(c);
  }

  addBox(
    id: string,
    x: number,
    z: number,
    width: number,
    depth: number,
    rotationY: number,
    minY: number,
    maxY: number,
    blocksCamera = true,
  ): void {
    const halfW = width * 0.5;
    const halfD = depth * 0.5;
    const cosR = Math.cos(rotationY);
    const sinR = Math.sin(rotationY);
    const c: BoxCollider = {
      type: 'box',
      id,
      x,
      z,
      halfW,
      halfD,
      rotationY,
      cosR,
      sinR,
      minY,
      maxY,
      blocksCamera,
      enabled: true,
    };
    const extX = Math.abs(halfW * cosR) + Math.abs(halfD * sinR);
    const extZ = Math.abs(halfW * sinR) + Math.abs(halfD * cosR);
    this.byId.set(id, c);
    this.registerCollider(c, x - extX, x + extX, z - extZ, z + extZ);
    this.mirrorToRapier(c);
  }

  addWalkableDeck(deck: WalkableDeck): void {
    this.decks.push(deck);
  }

  private registerCollider(
    c: SolidCollider,
    minX: number,
    maxX: number,
    minZ: number,
    maxZ: number,
  ): void {
    this.colliders.push(c);
    this.colliderIds.set(c, this.nextUid++);
    const cMinX = Math.floor(minX / CELL_SIZE);
    const cMaxX = Math.floor(maxX / CELL_SIZE);
    const cMinZ = Math.floor(minZ / CELL_SIZE);
    const cMaxZ = Math.floor(maxZ / CELL_SIZE);

    for (let cx = cMinX; cx <= cMaxX; cx++) {
      for (let cz = cMinZ; cz <= cMaxZ; cz++) {
        const key = this.cellKey(cx, cz);
        let bucket = this.grid.get(key);
        if (!bucket) {
          bucket = [];
          this.grid.set(key, bucket);
        }
        bucket.push(c);
      }
    }
  }

  private queryArea(minX: number, maxX: number, minZ: number, maxZ: number): SolidCollider[] {
    this.queryScratch.length = 0;
    this.seenIds.clear();

    const cMinX = Math.floor(minX / CELL_SIZE);
    const cMaxX = Math.floor(maxX / CELL_SIZE);
    const cMinZ = Math.floor(minZ / CELL_SIZE);
    const cMaxZ = Math.floor(maxZ / CELL_SIZE);

    for (let cx = cMinX; cx <= cMaxX; cx++) {
      for (let cz = cMinZ; cz <= cMaxZ; cz++) {
        const bucket = this.grid.get(this.cellKey(cx, cz));
        if (!bucket) continue;
        for (let i = 0; i < bucket.length; i++) {
          const col = bucket[i];
          const uid = this.colliderIds.get(col)!;
          if (!this.seenIds.has(uid)) {
            this.seenIds.add(uid);
            this.queryScratch.push(col);
          }
        }
      }
    }
    return this.queryScratch;
  }

  getGroundInfo(
    x: number,
    z: number,
    currentY?: number,
  ): { height: number; surface: SurfaceType; onDeck: boolean } {
    let height = getTerrainHeight(x, z);
    let surface = getTerrainSurfaceType(x, z);
    let onDeck = false;

    for (let i = 0; i < this.decks.length; i++) {
      const deck = this.decks[i];
      if (deck.contains(x, z)) {
        const dh = deck.getHeight(x, z);
        // Allow stepping onto bridge/stairs if above or within reasonable step-up tolerance
        if (currentY === undefined || currentY >= dh - 1.35) {
          if (dh >= height - 0.15) {
            height = dh;
            surface = deck.surface;
            onDeck = true;
          }
        }
      }
    }

    return { height, surface, onDeck };
  }

  resolvePlayerXZ(
    targetX: number,
    targetZ: number,
    playerY: number,
    playerHeight: number,
    radius: number,
    out: CollisionResolution,
  ): CollisionResolution {
    let x = targetX;
    let z = targetZ;
    let hitWall = false;
    let hitNormalX = 0;
    let hitNormalZ = 0;
    let maxPenetration = 0;

    // 1. Soft natural valley boundary clamp (keeps player inside mountain rim)
    const radial = Math.hypot(x, z);
    const maxR = WORLD_CONFIG.PLAYABLE_RADIUS;
    if (radial > maxR) {
      const nx = -x / radial;
      const nz = -z / radial;
      const pen = radial - maxR;
      x = (x / radial) * maxR;
      z = (z / radial) * maxR;
      hitWall = true;
      hitNormalX = nx;
      hitNormalZ = nz;
      maxPenetration = Math.max(maxPenetration, pen);
    }

    // 2. Deep water boundary (keeps player wading only in shallow banks, never drowning in deep Mirror Tarn)
    const ground = this.getGroundInfo(x, z, playerY);
    if (!ground.onDeck && ground.height < WORLD_CONFIG.MIN_WADE_DEPTH) {
      // Push gently away from lake center (0, -18)
      const lx = x;
      const lz = z + 18;
      const lLen = Math.hypot(lx, lz) || 1;
      const nx = lx / lLen;
      const nz = lz / lLen;
      x += nx * 0.35;
      z += nz * 0.35;
      hitWall = true;
      hitNormalX = nx;
      hitNormalZ = nz;
      maxPenetration = Math.max(maxPenetration, 0.25);
    }

    // 3. Solid colliders (2 iterations for clean corner sliding)
    const nearby = this.queryArea(x - radius - 2, x + radius + 2, z - radius - 2, z + radius + 2);
    const footY = playerY + 0.18;
    const headY = playerY + playerHeight;

    for (let iter = 0; iter < 2; iter++) {
      for (let i = 0; i < nearby.length; i++) {
        const col = nearby[i];
        if (!col.enabled) continue;
        if (headY < col.minY || footY > col.maxY) continue;

        if (col.type === 'cylinder') {
          const dx = x - col.x;
          const dz = z - col.z;
          const distSq = dx * dx + dz * dz;
          const minDist = radius + col.radius;
          if (distSq < minDist * minDist) {
            const dist = Math.sqrt(distSq) || 0.0001;
            const pen = minDist - dist;
            const nx = dx / dist;
            const nz = dz / dist;
            x += nx * pen;
            z += nz * pen;
            hitWall = true;
            if (pen > maxPenetration) {
              maxPenetration = pen;
              hitNormalX = nx;
              hitNormalZ = nz;
            }
          }
        } else {
          // Oriented Box in XZ
          const dx = x - col.x;
          const dz = z - col.z;
          // Transform player point into box local space
          const localX = dx * col.cosR - dz * col.sinR;
          const localZ = dx * col.sinR + dz * col.cosR;

          const clampedX = Math.max(-col.halfW, Math.min(col.halfW, localX));
          const clampedZ = Math.max(-col.halfD, Math.min(col.halfD, localZ));

          let diffX = localX - clampedX;
          let diffZ = localZ - clampedZ;
          const distSq = diffX * diffX + diffZ * diffZ;

          if (distSq < radius * radius) {
            let localNx = 0;
            let localNz = 0;
            let pen = 0;

            if (distSq > 1e-8) {
              const dist = Math.sqrt(distSq);
              localNx = diffX / dist;
              localNz = diffZ / dist;
              pen = radius - dist;
            } else {
              // Inside box center fallback: push out along nearest face
              const overlapX = col.halfW - Math.abs(localX);
              const overlapZ = col.halfD - Math.abs(localZ);
              if (overlapX < overlapZ) {
                localNx = localX >= 0 ? 1 : -1;
                pen = overlapX + radius;
              } else {
                localNz = localZ >= 0 ? 1 : -1;
                pen = overlapZ + radius;
              }
            }

            // Rotate normal back to world space
            const worldNx = localNx * col.cosR + localNz * col.sinR;
            const worldNz = -localNx * col.sinR + localNz * col.cosR;

            x += worldNx * pen;
            z += worldNz * pen;
            hitWall = true;
            if (pen > maxPenetration) {
              maxPenetration = pen;
              hitNormalX = worldNx;
              hitNormalZ = worldNz;
            }
          }
        }
      }
    }

    out.x = x;
    out.z = z;
    out.hitWall = hitWall;
    out.hitNormalX = hitNormalX;
    out.hitNormalZ = hitNormalZ;
    out.penetration = maxPenetration;
    return out;
  }

  /**
   * Computes a safe camera distance along the segment from lookTarget to desiredCamPos
   * so the third-person camera pulls forward instead of passing through terrain, buildings, or cliffs.
   */
  computeSafeCameraDistance(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    desiredDistance: number,
    minDistance: number,
    buffer: number,
  ): number {
    const endX = origin.x + dir.x * desiredDistance;
    const endZ = origin.z + dir.z * desiredDistance;
    const minX = Math.min(origin.x, endX) - 1.5;
    const maxX = Math.max(origin.x, endX) + 1.5;
    const minZ = Math.min(origin.z, endZ) - 1.5;
    const maxZ = Math.max(origin.z, endZ) + 1.5;

    const candidates = this.queryArea(minX, maxX, minZ, maxZ);
    const steps = 14;
    let safeDist = desiredDistance;

    for (let s = 1; s <= steps; s++) {
      const dist = (desiredDistance * s) / steps;
      const px = origin.x + dir.x * dist;
      const py = origin.y + dir.y * dist;
      const pz = origin.z + dir.z * dist;

      // Terrain clearance check
      const groundH = this.getGroundInfo(px, pz).height;
      if (py < groundH + buffer) {
        safeDist = Math.min(safeDist, Math.max(minDistance, dist - buffer));
        break;
      }

      // Solid collider check
      let blocked = false;
      for (let i = 0; i < candidates.length; i++) {
        const col = candidates[i];
        if (!col.enabled || !col.blocksCamera) continue;
        if (py < col.minY - 0.1 || py > col.maxY + 0.2) continue;

        if (col.type === 'cylinder') {
          const dx = px - col.x;
          const dz = pz - col.z;
          const r = col.radius + buffer * 0.7;
          if (dx * dx + dz * dz < r * r) {
            blocked = true;
            break;
          }
        } else {
          const dx = px - col.x;
          const dz = pz - col.z;
          const lx = dx * col.cosR - dz * col.sinR;
          const lz = dx * col.sinR + dz * col.cosR;
          if (
            Math.abs(lx) < col.halfW + buffer * 0.7 &&
            Math.abs(lz) < col.halfD + buffer * 0.7
          ) {
            blocked = true;
            break;
          }
        }
      }

      if (blocked) {
        safeDist = Math.min(safeDist, Math.max(minDistance, dist - buffer));
        break;
      }
    }

    return safeDist;
  }

  getColliderCount(): number {
    return this.colliders.length;
  }

  clear(): void {
    this.colliders.length = 0;
    this.byId.clear();
    this.grid.clear();
    this.decks.length = 0;
    this.physicsWorld = null;
  }
}
