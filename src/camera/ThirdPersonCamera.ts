import * as THREE from 'three';
import { CAMERA_CONFIG, WORLD_CONFIG } from '../config/constants';
import { CollisionSystem } from '../core/CollisionSystem';
import { InputManager } from '../core/InputManager';

export type CameraMode = 'third_person' | 'first_person';

export interface CameraControllerContract {
  readonly camera: THREE.PerspectiveCamera;
  yaw: number;
  pitch: number;
  getMode(): CameraMode;
  resize(aspect: number): void;
  update(
    dt: number,
    playerPos: THREE.Vector3,
    isSprinting: boolean,
    input: InputManager,
    collisions: CollisionSystem,
  ): void;
}

export class ThirdPersonCamera implements CameraControllerContract {
  readonly camera: THREE.PerspectiveCamera;
  yaw: number = WORLD_CONFIG.INITIAL_CAMERA_YAW;
  pitch: number = WORLD_CONFIG.INITIAL_CAMERA_PITCH;

  private desiredDistance: number = CAMERA_CONFIG.DEFAULT_DISTANCE;
  private currentDistance: number = CAMERA_CONFIG.DEFAULT_DISTANCE;
  private currentTarget = new THREE.Vector3();
  private desiredTarget = new THREE.Vector3();
  private orbitDir = new THREE.Vector3();
  private desiredPos = new THREE.Vector3();
  private initialized = false;

  getMode(): CameraMode {
    return 'third_person';
  }

  constructor(aspect: number) {
    this.camera = new THREE.PerspectiveCamera(
      CAMERA_CONFIG.BASE_FOV,
      aspect,
      CAMERA_CONFIG.NEAR,
      CAMERA_CONFIG.FAR,
    );
  }

  resize(aspect: number): void {
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  update(
    dt: number,
    playerPos: THREE.Vector3,
    isSprinting: boolean,
    input: InputManager,
    collisions: CollisionSystem,
  ): void {
    const look = input.consumeLookDelta();
    this.yaw -= look.x;
    this.pitch = THREE.MathUtils.clamp(
      this.pitch + look.y,
      CAMERA_CONFIG.MIN_PITCH,
      CAMERA_CONFIG.MAX_PITCH,
    );

    const wheel = input.consumeWheelDelta();
    if (wheel !== 0) {
      this.desiredDistance = THREE.MathUtils.clamp(
        this.desiredDistance + wheel,
        CAMERA_CONFIG.MIN_DISTANCE,
        CAMERA_CONFIG.MAX_DISTANCE,
      );
    }

    // Shoulder-offset look target so the ranger sits naturally framed with clear forward sightline
    const rightX = Math.cos(this.yaw);
    const rightZ = -Math.sin(this.yaw);
    this.desiredTarget.set(
      playerPos.x + rightX * CAMERA_CONFIG.SHOULDER_OFFSET_X,
      playerPos.y + CAMERA_CONFIG.SHOULDER_HEIGHT,
      playerPos.z + rightZ * CAMERA_CONFIG.SHOULDER_OFFSET_X,
    );

    if (!this.initialized) {
      this.currentTarget.copy(this.desiredTarget);
      this.initialized = true;
    } else {
      const tAlpha = 1 - Math.exp(-dt * CAMERA_CONFIG.TARGET_DAMP);
      this.currentTarget.lerp(this.desiredTarget, tAlpha);
    }

    // Orbit offset direction behind player
    const cosP = Math.cos(this.pitch);
    const sinP = Math.sin(this.pitch);
    this.orbitDir.set(Math.sin(this.yaw) * cosP, sinP, Math.cos(this.yaw) * cosP).normalize();

    // Obstacle & terrain collision pull-in
    const safeDist = collisions.computeSafeCameraDistance(
      this.currentTarget,
      this.orbitDir,
      this.desiredDistance,
      CAMERA_CONFIG.MIN_DISTANCE * 0.65,
      CAMERA_CONFIG.COLLISION_BUFFER,
    );

    // Pull in briskly when occluded; ease smoothly outward when clear
    const distRate = safeDist < this.currentDistance ? 24.0 : CAMERA_CONFIG.DISTANCE_DAMP * 0.65;
    this.currentDistance = THREE.MathUtils.lerp(
      this.currentDistance,
      safeDist,
      1 - Math.exp(-dt * distRate),
    );

    this.desiredPos.copy(this.currentTarget).addScaledVector(this.orbitDir, this.currentDistance);

    // Final terrain safety floor clamp
    const camGround = collisions.getGroundInfo(this.desiredPos.x, this.desiredPos.z).height;
    if (this.desiredPos.y < camGround + CAMERA_CONFIG.COLLISION_BUFFER) {
      this.desiredPos.y = camGround + CAMERA_CONFIG.COLLISION_BUFFER;
    }

    const posAlpha = 1 - Math.exp(-dt * CAMERA_CONFIG.POSITION_DAMP);
    if (this.camera.position.lengthSq() < 0.001) {
      this.camera.position.copy(this.desiredPos);
    } else {
      this.camera.position.lerp(this.desiredPos, posAlpha);
    }

    this.camera.lookAt(this.currentTarget);

    // Subtle sprint FOV widening
    const targetFov = isSprinting ? CAMERA_CONFIG.SPRINT_FOV : CAMERA_CONFIG.BASE_FOV;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.lerp(
        this.camera.fov,
        targetFov,
        1 - Math.exp(-dt * CAMERA_CONFIG.FOV_DAMP),
      );
      this.camera.updateProjectionMatrix();
    }
  }
}
