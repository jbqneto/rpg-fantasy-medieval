import * as THREE from 'three';
import { DODGE_DURATION_SEC } from '../combat/CombatContracts';
import {
  PLAYER_CONFIG,
  PlayerAnimState,
  SurfaceType,
  WORLD_CONFIG,
} from '../config/constants';
import { CollisionResolution, CollisionSystem } from '../core/CollisionSystem';
import { WorldEventBus } from '../core/EventBus';
import { InputManager } from '../core/InputManager';
import { PhysicsWorld, RapierMoveResult } from '../physics/PhysicsWorld';
import { AudioSystem } from '../systems/AudioSystem';
import { getTerrainNormal } from '../world/Terrain';
import {
  computeCameraRelativeMove,
  computeNextAnimState,
  shortestAngleDelta,
} from './MovementMath';
import { RangerModel } from './RangerModel';

export class PlayerController {
  readonly position = new THREE.Vector3();
  readonly velocity = new THREE.Vector3();
  readonly model: RangerModel;

  facingYaw: number = WORLD_CONFIG.SPAWN_FACING_YAW;
  grounded = true;
  surfaceType: SurfaceType = 'cobble';
  animState: PlayerAnimState = 'idle';
  isSprinting = false;
  collisionPulse = 0;

  private dodgeRemaining = 0;
  private dodgeDirection = new THREE.Vector3();
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private footstepTimer = 0;
  private bumpCooldown = 0;
  private lastGroundHeight = 0;

  // Pre-allocated scratch buffers (zero per-frame GC)
  private moveDir = new THREE.Vector3();
  private desiredVelXZ = new THREE.Vector3();
  private terrainNormal = new THREE.Vector3();
  private colResult: CollisionResolution = {
    x: 0,
    z: 0,
    hitWall: false,
    hitNormalX: 0,
    hitNormalZ: 0,
    penetration: 0,
  };
  private rapierResult: RapierMoveResult = {
    dx: 0,
    dy: 0,
    dz: 0,
    grounded: false,
    hitWall: false,
    hitNormalX: 0,
    hitNormalZ: 0,
  };

  constructor(
    model: RangerModel,
    collisions: CollisionSystem,
  ) {
    this.model = model;
    const sx = WORLD_CONFIG.SPAWN_POSITION.x;
    const sz = WORLD_CONFIG.SPAWN_POSITION.z;
    const ground = collisions.getGroundInfo(sx, sz);
    this.position.set(sx, ground.height, sz);
    this.lastGroundHeight = ground.height;
    this.surfaceType = ground.surface;
    this.model.group.position.copy(this.position);
    this.model.group.rotation.y = this.facingYaw;
  }

  respawn(collisions: CollisionSystem): void {
    const spawn = WORLD_CONFIG.SPAWN_POSITION;
    const ground = collisions.getGroundInfo(spawn.x, spawn.z);
    this.position.set(spawn.x, ground.height, spawn.z);
    this.velocity.set(0, 0, 0);
    this.dodgeRemaining = 0;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.grounded = true;
    this.facingYaw = WORLD_CONFIG.SPAWN_FACING_YAW;
    this.lastGroundHeight = ground.height;
    this.surfaceType = ground.surface;
    this.animState = 'idle';
    this.model.group.position.copy(this.position);
    this.model.group.rotation.y = this.facingYaw;
  }

  /** Trigger a short physical dodge in the current movement direction. */
  beginDodge(cameraYaw: number, input: InputManager): void {
    const axes = input.getMoveAxes();
    const direction = computeCameraRelativeMove(cameraYaw, axes.x, axes.z);
    if (Math.hypot(direction.x, direction.z) > 0.01) {
      this.dodgeDirection.set(direction.x, 0, direction.z);
    } else {
      this.dodgeDirection.set(Math.sin(this.facingYaw), 0, Math.cos(this.facingYaw));
    }
    this.dodgeRemaining = DODGE_DURATION_SEC;
  }

  /**
   * Fixed-timestep physics & kinematic movement step (1/60s).
   * Uses Rapier 3D KinematicCharacterController when initialized, reconciled with
   * valley boundary, deep-water banks, and continuous heightfield/deck elevation.
   */
  fixedUpdate(
    dt: number,
    cameraYaw: number,
    input: InputManager,
    collisions: CollisionSystem,
    physics: PhysicsWorld,
    events: WorldEventBus,
    audio: AudioSystem,
  ): void {
    const moveAxes = input.getMoveAxes();
    const hasInput = moveAxes.x !== 0 || moveAxes.z !== 0;
    const sprinting = hasInput && input.isSprinting();
    this.isSprinting = sprinting;

    if (input.consumeJump()) {
      this.jumpBufferTimer = PLAYER_CONFIG.JUMP_BUFFER_TIME;
    } else if (this.jumpBufferTimer > 0) {
      this.jumpBufferTimer -= dt;
    }

    if (this.bumpCooldown > 0) this.bumpCooldown -= dt;
    this.collisionPulse = Math.max(0, this.collisionPulse - dt * 2.4);

    // 1. Compute desired horizontal movement relative to camera yaw
    const rel = computeCameraRelativeMove(cameraYaw, moveAxes.x, moveAxes.z);
    this.moveDir.set(rel.x, 0, rel.z);
    const dodging = this.dodgeRemaining > 0;
    if (dodging) {
      this.moveDir.copy(this.dodgeDirection);
      this.dodgeRemaining = Math.max(0, this.dodgeRemaining - dt);
    }

    const maxSpeed = dodging ? 15 : sprinting ? PLAYER_CONFIG.SPRINT_SPEED : PLAYER_CONFIG.WALK_SPEED;
    this.desiredVelXZ.set(this.moveDir.x * maxSpeed, 0, this.moveDir.z * maxSpeed);

    const controlFactor = this.grounded ? 1.0 : PLAYER_CONFIG.AIR_CONTROL;
    const rate = dodging ? 28 : hasInput
      ? PLAYER_CONFIG.ACCELERATION * controlFactor
      : PLAYER_CONFIG.DECELERATION * controlFactor;
    const velAlpha = 1 - Math.exp(-dt * rate);

    this.velocity.x = THREE.MathUtils.lerp(this.velocity.x, this.desiredVelXZ.x, velAlpha);
    this.velocity.z = THREE.MathUtils.lerp(this.velocity.z, this.desiredVelXZ.z, velAlpha);

    // 2. Horizontal movement + Steep cliff guard + Rapier 3D KinematicCharacterController
    const prevX = this.position.x;
    const prevZ = this.position.z;
    let desiredDx = this.velocity.x * dt;
    let desiredDz = this.velocity.z * dt;

    // Check terrain steepness before committing uphill move into sheer cliffs
    const currGround = collisions.getGroundInfo(prevX, prevZ, this.position.y);
    const probeGround = collisions.getGroundInfo(prevX + desiredDx, prevZ + desiredDz, this.position.y);
    const maxSlopeCos = Math.cos(THREE.MathUtils.degToRad(PLAYER_CONFIG.MAX_SLOPE_DEGREES));

    if (!probeGround.onDeck && probeGround.height > currGround.height + 0.04) {
      getTerrainNormal(prevX + desiredDx, prevZ + desiredDz, this.terrainNormal);
      if (this.terrainNormal.y < maxSlopeCos) {
        const nx = this.terrainNormal.x;
        const nz = this.terrainNormal.z;
        const horizLen = Math.hypot(nx, nz) || 1;
        const sNx = nx / horizLen;
        const sNz = nz / horizLen;
        const intoSlope = this.velocity.x * sNx + this.velocity.z * sNz;
        if (intoSlope < 0) {
          this.velocity.x -= sNx * intoSlope;
          this.velocity.z -= sNz * intoSlope;
          desiredDx = this.velocity.x * dt;
          desiredDz = this.velocity.z * dt;
          this.triggerBump(sNx, sNz, 0.4, events, audio);
        }
      }
    }

    let nextX = prevX + desiredDx;
    let nextZ = prevZ + desiredDz;
    let rapierHitWall = false;
    let rapierNormalX = 0;
    let rapierNormalZ = 0;

    if (physics.isReady() && (Math.abs(desiredDx) > 1e-6 || Math.abs(desiredDz) > 1e-6)) {
      physics.computeCharacterMove(
        prevX,
        this.position.y,
        prevZ,
        desiredDx,
        0,
        desiredDz,
        this.rapierResult,
      );
      nextX = prevX + this.rapierResult.dx;
      nextZ = prevZ + this.rapierResult.dz;
      rapierHitWall = this.rapierResult.hitWall;
      rapierNormalX = this.rapierResult.hitNormalX;
      rapierNormalZ = this.rapierResult.hitNormalZ;
    }

    // Reconcile against valley rim, deep-water banks & analytical collider safety net
    collisions.resolvePlayerXZ(
      nextX,
      nextZ,
      this.position.y,
      PLAYER_CONFIG.HEIGHT,
      PLAYER_CONFIG.RADIUS,
      this.colResult,
    );

    this.position.x = this.colResult.x;
    this.position.z = this.colResult.z;

    const hitWall = rapierHitWall || this.colResult.hitWall;
    const hitNormalX = this.colResult.hitWall ? this.colResult.hitNormalX : rapierNormalX;
    const hitNormalZ = this.colResult.hitWall ? this.colResult.hitNormalZ : rapierNormalZ;

    if (hitWall) {
      const dot = this.velocity.x * hitNormalX + this.velocity.z * hitNormalZ;
      if (dot < 0) {
        this.velocity.x -= hitNormalX * dot;
        this.velocity.z -= hitNormalZ * dot;
      }
      if ((this.colResult.penetration > 0.035 || rapierHitWall) && hasInput) {
        this.triggerBump(
          hitNormalX,
          hitNormalZ,
          Math.min(1, Math.max(0.35, this.colResult.penetration * 6)),
          events,
          audio,
        );
      }
    }

    // 3. Vertical Gravity, Jumping & Grounded Snapping
    if (this.grounded) {
      this.coyoteTimer = PLAYER_CONFIG.COYOTE_TIME;
    } else {
      this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
    }

    if (this.jumpBufferTimer > 0 && this.coyoteTimer > 0) {
      this.velocity.y = PLAYER_CONFIG.JUMP_VELOCITY;
      this.grounded = false;
      this.coyoteTimer = 0;
      this.jumpBufferTimer = 0;
      this.model.spawnDust(this.position, 4, 1.0);
      audio.playJump();
    }

    this.velocity.y -= PLAYER_CONFIG.GRAVITY * dt;
    this.position.y += this.velocity.y * dt;

    const finalGround = collisions.getGroundInfo(this.position.x, this.position.z, this.position.y);
    this.lastGroundHeight = finalGround.height;
    this.surfaceType = finalGround.surface;

    const wasGrounded = this.grounded;
    let justLanded = false;
    if (this.position.y <= finalGround.height + 0.06 && this.velocity.y <= 0) {
      const impactSpeed = -this.velocity.y;
      this.position.y = finalGround.height;
      this.velocity.y = 0;
      this.grounded = true;

      if (!wasGrounded && impactSpeed > 3.2) {
        justLanded = true;
        this.model.triggerLandingSquash(impactSpeed);
        this.model.spawnDust(this.position, 5, 1.25);
        audio.playLanding(this.surfaceType, impactSpeed);
        events.emit('playerLanded', { impactSpeed, surface: this.surfaceType });
      }
    } else if (wasGrounded && this.position.y > finalGround.height + PLAYER_CONFIG.STEP_HEIGHT) {
      this.grounded = false;
    } else if (wasGrounded && this.velocity.y <= 0) {
      // Smoothly hug downhill slopes and bridge arches
      this.position.y = finalGround.height;
      this.velocity.y = 0;
    }

    // 4. Smoothly rotate character to face movement direction
    const horizSpeed = Math.hypot(this.velocity.x, this.velocity.z);
    if ((hasInput || dodging) && horizSpeed > 0.35) {
      const targetYaw = Math.atan2(this.moveDir.x, this.moveDir.z);
      const diff = shortestAngleDelta(this.facingYaw, targetYaw);
      this.facingYaw += diff * (1 - Math.exp(-dt * PLAYER_CONFIG.TURN_SPEED));
    }

    // 5. Update 6-state Animation State & Footstep Rhythm
    this.animState = computeNextAnimState({
      grounded: this.grounded,
      justLanded,
      verticalSpeed: this.velocity.y,
      horizontalSpeed: horizSpeed,
      sprinting,
    });

    if (this.grounded && horizSpeed > 1.2) {
      this.footstepTimer -= dt;
      if (this.footstepTimer <= 0) {
        this.footstepTimer =
          this.animState === 'run'
            ? PLAYER_CONFIG.FOOTSTEP_RUN_INTERVAL
            : PLAYER_CONFIG.FOOTSTEP_WALK_INTERVAL;
        audio.playFootstep(this.surfaceType, this.animState === 'run');
        if (this.animState === 'run') {
          this.model.spawnDust(this.position, 2, 0.7);
        }
      }
    } else {
      this.footstepTimer = 0.08;
    }
  }

  /**
   * Variable-rate render-frame visual & AnimationMixer update decoupled from physics.
   */
  updateVisuals(dt: number): void {
    this.model.group.position.copy(this.position);
    this.model.group.rotation.y = this.facingYaw;
    const horizSpeed = Math.hypot(this.velocity.x, this.velocity.z);
    const speedNorm = Math.min(1.4, horizSpeed / PLAYER_CONFIG.WALK_SPEED);
    const groundDist = Math.max(0, this.position.y - this.lastGroundHeight);
    this.model.updateAnimation(dt, this.animState, speedNorm, groundDist);
  }

  private triggerBump(
    normalX: number,
    normalZ: number,
    intensity: number,
    events: WorldEventBus,
    audio: AudioSystem,
  ): void {
    if (this.bumpCooldown > 0) return;
    this.bumpCooldown = 0.32;
    this.collisionPulse = 1.0;
    this.model.triggerCollisionBump();
    audio.playBump();
    events.emit('playerCollision', { intensity, normalX, normalZ });
  }
}
