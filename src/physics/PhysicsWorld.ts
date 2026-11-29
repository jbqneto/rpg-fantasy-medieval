import RAPIER from '@dimforge/rapier3d-compat';
import { PLAYER_CONFIG } from '../config/constants';
import { COLLISION_GROUPS } from './CollisionLayers';

export interface RapierMoveResult {
  dx: number;
  dy: number;
  dz: number;
  grounded: boolean;
  hitWall: boolean;
  hitNormalX: number;
  hitNormalZ: number;
}

/**
 * Rapier 3D Physics Engine wrapper providing static solid colliders and a
 * KinematicCharacterController for smooth, wall-sliding third-person movement.
 */
export class PhysicsWorld {
  private world: RAPIER.World | null = null;
  private controller: RAPIER.KinematicCharacterController | null = null;
  private playerBody: RAPIER.RigidBody | null = null;
  private playerCollider: RAPIER.Collider | null = null;
  private namedColliders = new Map<string, RAPIER.Collider>();
  private initialized = false;

  async init(): Promise<boolean> {
    if (this.initialized) return true;
    try {
      await RAPIER.init();
      this.world = new RAPIER.World({ x: 0, y: -PLAYER_CONFIG.GRAVITY, z: 0 });

      // Configure Rapier KinematicCharacterController for action-RPG traversal
      const ctrl = this.world.createCharacterController(0.06);
      ctrl.setUp({ x: 0, y: 1, z: 0 });
      ctrl.setMaxSlopeClimbAngle((PLAYER_CONFIG.MAX_SLOPE_DEGREES * Math.PI) / 180);
      ctrl.setMinSlopeSlideAngle(((PLAYER_CONFIG.MAX_SLOPE_DEGREES + 6) * Math.PI) / 180);
      ctrl.enableAutostep(PLAYER_CONFIG.STEP_HEIGHT, 0.28, true);
      ctrl.enableSnapToGround(0.42);
      ctrl.setSlideEnabled(true);
      this.controller = ctrl;

      this.initialized = true;
      return true;
    } catch (err) {
      console.warn('[PhysicsWorld] Rapier WASM unavailable, continuing with analytical fallback:', err);
      this.initialized = false;
      return false;
    }
  }

  isReady(): boolean {
    return this.initialized && this.world !== null;
  }

  createPlayerCapsule(x: number, y: number, z: number): void {
    if (!this.world) return;
    const halfHeight = Math.max(0.25, (PLAYER_CONFIG.HEIGHT - PLAYER_CONFIG.RADIUS * 2) * 0.5);
    const centerY = y + PLAYER_CONFIG.HEIGHT * 0.5;
    const bodyDesc = RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(x, centerY, z);
    this.playerBody = this.world.createRigidBody(bodyDesc);
    const colDesc = RAPIER.ColliderDesc.capsule(halfHeight, PLAYER_CONFIG.RADIUS)
      .setCollisionGroups(COLLISION_GROUPS.PLAYER);
    this.playerCollider = this.world.createCollider(colDesc, this.playerBody);
  }

  addStaticBox(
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
    if (!this.world) return;
    const height = Math.max(0.4, maxY - minY);
    const centerY = (minY + maxY) * 0.5;
    const halfAngle = rotationY * 0.5;

    const desc = RAPIER.ColliderDesc.cuboid(width * 0.5, height * 0.5, depth * 0.5)
      .setTranslation(x, centerY, z)
      .setRotation({ x: 0, y: Math.sin(halfAngle), z: 0, w: Math.cos(halfAngle) })
      .setCollisionGroups(
        blocksCamera ? COLLISION_GROUPS.SOLID_STRUCTURE : COLLISION_GROUPS.SOLID_PROP_NO_CAM,
      );

    const col = this.world.createCollider(desc);
    this.namedColliders.set(id, col);
  }

  addStaticCylinder(
    id: string,
    x: number,
    z: number,
    radius: number,
    minY: number,
    maxY: number,
    blocksCamera = true,
  ): void {
    if (!this.world) return;
    const height = Math.max(0.4, maxY - minY);
    const centerY = (minY + maxY) * 0.5;

    const desc = RAPIER.ColliderDesc.cylinder(height * 0.5, radius)
      .setTranslation(x, centerY, z)
      .setCollisionGroups(
        blocksCamera ? COLLISION_GROUPS.SOLID_STRUCTURE : COLLISION_GROUPS.SOLID_PROP_NO_CAM,
      );

    const col = this.world.createCollider(desc);
    this.namedColliders.set(id, col);
  }

  setColliderEnabled(id: string, enabled: boolean): void {
    const col = this.namedColliders.get(id);
    if (col) {
      col.setEnabled(enabled);
    }
  }

  /**
   * Computes Rapier KinematicCharacterController swept displacement against all static world obstacles.
   */
  computeCharacterMove(
    currentX: number,
    currentY: number,
    currentZ: number,
    desiredDx: number,
    desiredDy: number,
    desiredDz: number,
    out: RapierMoveResult,
  ): RapierMoveResult {
    if (!this.world || !this.controller || !this.playerBody || !this.playerCollider) {
      out.dx = desiredDx;
      out.dy = desiredDy;
      out.dz = desiredDz;
      out.grounded = false;
      out.hitWall = false;
      out.hitNormalX = 0;
      out.hitNormalZ = 0;
      return out;
    }

    const centerY = currentY + PLAYER_CONFIG.HEIGHT * 0.5;
    // Sync the query collider before computing displacement. Physics stepping is
    // owned by GameEngine, exactly once per fixed update (including when idle).
    this.playerBody.setTranslation({ x: currentX, y: centerY, z: currentZ }, true);

    this.controller.computeColliderMovement(
      this.playerCollider,
      { x: desiredDx, y: desiredDy, z: desiredDz },
      undefined,
      COLLISION_GROUPS.PLAYER,
    );

    const corrected = this.controller.computedMovement();
    out.dx = corrected.x;
    out.dy = corrected.y;
    out.dz = corrected.z;
    out.grounded = this.controller.computedGrounded();
    out.hitWall = false;
    out.hitNormalX = 0;
    out.hitNormalZ = 0;

    const numCols = this.controller.numComputedCollisions();
    for (let i = 0; i < numCols; i++) {
      const col = this.controller.computedCollision(i);
      if (col && col.normal1) {
        const ny = col.normal1.y;
        if (Math.abs(ny) < 0.55) {
          out.hitWall = true;
          out.hitNormalX = col.normal1.x;
          out.hitNormalZ = col.normal1.z;
          break;
        }
      }
    }

    // PlayerController applies additional terrain/deck constraints after this query.
    // Only its final resolved position may be submitted for the next physics step.
    return out;
  }

  syncPlayerPosition(x: number, feetY: number, z: number): void {
    this.playerBody?.setNextKinematicTranslation({
      x,
      y: feetY + PLAYER_CONFIG.HEIGHT * 0.5,
      z,
    });
  }

  step(): void {
    if (this.world) {
      this.world.step();
    }
  }

  dispose(): void {
    if (this.world) {
      if (this.controller) {
        this.world.removeCharacterController(this.controller);
        this.controller = null;
      }
      this.world.free();
      this.world = null;
    }
    this.namedColliders.clear();
    this.playerBody = null;
    this.playerCollider = null;
    this.initialized = false;
  }
}
