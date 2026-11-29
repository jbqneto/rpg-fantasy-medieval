import { PLAYER_CONFIG, PlayerAnimState } from '../config/constants';

export interface HorizontalVec2 {
  x: number;
  z: number;
}

/**
 * Pure camera-relative horizontal movement vector calculation (unit-testable).
 * Camera sits behind the player at (+sin(yaw), +cos(yaw)), so forward is (-sin(yaw), -cos(yaw)).
 */
export function computeCameraRelativeMove(
  cameraYaw: number,
  axisRight: number,
  axisForward: number,
): HorizontalVec2 {
  const fwdX = -Math.sin(cameraYaw);
  const fwdZ = -Math.cos(cameraYaw);
  const rightX = Math.cos(cameraYaw);
  const rightZ = -Math.sin(cameraYaw);

  const rx = fwdX * axisForward + rightX * axisRight;
  const rz = fwdZ * axisForward + rightZ * axisRight;
  const len = Math.hypot(rx, rz);
  if (len <= 0.0001) {
    return { x: 0, z: 0 };
  }
  return { x: rx / len, z: rz / len };
}

/**
 * Shortest signed angular delta in radians in [-PI, PI].
 */
export function shortestAngleDelta(currentYaw: number, targetYaw: number): number {
  let diff = targetYaw - currentYaw;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

/**
 * Pure 6-state locomotion animation resolver decoupled from rendering & physics engine.
 */
export function computeNextAnimState(params: {
  grounded: boolean;
  justLanded: boolean;
  verticalSpeed: number;
  horizontalSpeed: number;
  sprinting: boolean;
}): PlayerAnimState {
  if (!params.grounded) {
    return params.verticalSpeed > 1.2 ? 'jumpStart' : 'falling';
  }
  if (params.justLanded) {
    return 'landing';
  }
  if (params.horizontalSpeed > 0.65) {
    return params.sprinting && params.horizontalSpeed > PLAYER_CONFIG.WALK_SPEED * 1.15
      ? 'run'
      : 'walk';
  }
  return 'idle';
}
