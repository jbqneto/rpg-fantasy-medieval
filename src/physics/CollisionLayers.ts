/**
 * Bitmask collision layers for Rapier 3D collision groups.
 * High 16 bits = membership, Low 16 bits = filter.
 */
export const CollisionLayer = {
  TERRAIN: 0x0001,
  ENVIRONMENT: 0x0002,
  PLAYER: 0x0004,
  INTERACTABLE: 0x0008,
  CAMERA_BLOCKER: 0x0010,
  COMBAT_HITBOX: 0x0020,
} as const;

export function makeCollisionGroups(membership: number, filter: number): number {
  return ((membership & 0xffff) << 16) | (filter & 0xffff);
}

export const COLLISION_GROUPS = {
  TERRAIN: makeCollisionGroups(
    CollisionLayer.TERRAIN | CollisionLayer.CAMERA_BLOCKER,
    CollisionLayer.PLAYER | CollisionLayer.ENVIRONMENT,
  ),
  SOLID_STRUCTURE: makeCollisionGroups(
    CollisionLayer.ENVIRONMENT | CollisionLayer.CAMERA_BLOCKER,
    CollisionLayer.PLAYER | CollisionLayer.COMBAT_HITBOX,
  ),
  SOLID_PROP_NO_CAM: makeCollisionGroups(
    CollisionLayer.ENVIRONMENT,
    CollisionLayer.PLAYER | CollisionLayer.COMBAT_HITBOX,
  ),
  PLAYER: makeCollisionGroups(
    CollisionLayer.PLAYER,
    CollisionLayer.TERRAIN | CollisionLayer.ENVIRONMENT | CollisionLayer.INTERACTABLE,
  ),
} as const;
