import * as THREE from 'three';
import type { CollisionResolution, CollisionSystem } from '../core/CollisionSystem';
import { computeDerivedStats, resolveDamage, STARTER_WEAPONS } from './CombatContracts';

const PLAYER_STATS = computeDerivedStats({
  strength: 10, agility: 14, endurance: 12, intellect: 8, willpower: 10, vitality: 12,
});
const ENEMY_MAX_HEALTH = 90;
const ENEMY_AGGRO_RADIUS = 14;
const ENEMY_ATTACK_RANGE = 2.25;
const ENEMY_CHASE_SPEED = 2.3;
const PLAYER_ATTACK_ARC = Math.PI * 0.7;
const DODGE_STAMINA_COST = 25;

export interface CombatHudSnapshot {
  health: number;
  maxHealth: number;
  stamina: number;
  maxStamina: number;
  enemyHealth: number;
  enemyMaxHealth: number;
  enemyAlive: boolean;
  enemyDistance: number;
  enemyEngaged: boolean;
  blocking: boolean;
  respawnNotice: boolean;
}

export interface CombatPresentationState {
  x: number;
  y: number;
  z: number;
  yaw: number;
  alive: boolean;
  hurt: boolean;
  telegraphing: boolean;
  engaged: boolean;
  dead: boolean;
}

/** Directional target selection, independent from rendering and UI. */
export function isMeleeTargetInArc(
  playerX: number,
  playerZ: number,
  facingYaw: number,
  targetX: number,
  targetZ: number,
  reach: number,
  arcRadians: number,
): boolean {
  const dx = targetX - playerX;
  const dz = targetZ - playerZ;
  const distanceSq = dx * dx + dz * dz;
  if (distanceSq > reach * reach) return false;
  if (distanceSq < 0.001) return true;
  const dot = (dx * Math.sin(facingYaw) + dz * Math.cos(facingYaw)) / Math.sqrt(distanceSq);
  return dot >= Math.cos(arcRadians * 0.5);
}

type CombatWorld = Pick<CollisionSystem, 'resolvePlayerXZ' | 'getGroundInfo'>;

/**
 * Controls one encounter's gameplay rules. Owns no Three.js meshes, materials,
 * scene or GPU resources; rendering observes the presentation snapshot.
 */
export class CombatSystem {
  private readonly spawn = new THREE.Vector3(86, 0, 12);
  private readonly enemyPosition = new THREE.Vector3();
  private readonly targetResolution: CollisionResolution = {
    x: 0, z: 0, hitWall: false, hitNormalX: 0, hitNormalZ: 0, penetration: 0,
  };
  private enemyYaw = 0;
  private enemyHealth = ENEMY_MAX_HEALTH;
  private health = PLAYER_STATS.maxHealth;
  private stamina = PLAYER_STATS.maxStamina;
  private attackCooldown = 0;
  private enemyCooldown = 0;
  private enemyWindup = 0;
  private dodgeIFrames = 0;
  private hurtFlash = 0;
  private engaged = false;
  private blocking = false;
  private distance = Infinity;
  private defeatCountdown = 0;
  private respawnNoticeRemaining = 0;
  private deathVisualRemaining = 0;

  constructor(private readonly world: CombatWorld) {
    this.spawn.y = world.getGroundInfo(this.spawn.x, this.spawn.z).height;
    this.enemyPosition.copy(this.spawn);
  }

  attack(player: THREE.Vector3, facingYaw: number): boolean {
    const weapon = STARTER_WEAPONS.iron_arming_sword;
    if (this.attackCooldown > 0 || this.stamina < weapon.staminaCostLight || this.health <= 0) {
      return false;
    }
    this.attackCooldown = weapon.swingDurationSec;
    this.stamina -= weapon.staminaCostLight;

    if (this.enemyHealth > 0 && isMeleeTargetInArc(
      player.x, player.z, facingYaw,
      this.enemyPosition.x, this.enemyPosition.z,
      weapon.reachMeters + 0.55, PLAYER_ATTACK_ARC,
    )) {
      const result = resolveDamage({
        sourceId: 'player',
        baseAmount: weapon.baseDamage * PLAYER_STATS.meleePower,
        damageType: weapon.damageType,
        isHeavyAttack: false,
        isCritical: false,
      }, 9, false);
      this.enemyHealth = Math.max(0, this.enemyHealth - result.finalDamage);
      this.hurtFlash = 0.2;
      if (this.enemyHealth === 0) {
        this.engaged = false;
        this.deathVisualRemaining = 1.2; // Keep the GLB visible for its death clip.
      }
    }
    return true;
  }

  dodge(): boolean {
    if (this.stamina < DODGE_STAMINA_COST || this.dodgeIFrames > 0 || this.health <= 0) {
      return false;
    }
    this.stamina -= DODGE_STAMINA_COST;
    this.dodgeIFrames = 0.35;
    return true;
  }

  fixedUpdate(dt: number, player: THREE.Vector3, blocking: boolean): void {
    this.attackCooldown = Math.max(0, this.attackCooldown - dt);
    this.dodgeIFrames = Math.max(0, this.dodgeIFrames - dt);
    this.hurtFlash = Math.max(0, this.hurtFlash - dt);
    this.stamina = Math.min(PLAYER_STATS.maxStamina, this.stamina + (blocking ? 4 : 18) * dt);
    this.blocking = blocking && this.stamina > 1;
    this.respawnNoticeRemaining = Math.max(0, this.respawnNoticeRemaining - dt);
    this.deathVisualRemaining = Math.max(0, this.deathVisualRemaining - dt);

    if (this.health <= 0) {
      this.defeatCountdown = Math.max(0, this.defeatCountdown - dt);
      return;
    }
    if (this.enemyHealth <= 0) return;

    const dx = player.x - this.enemyPosition.x;
    const dz = player.z - this.enemyPosition.z;
    this.distance = Math.hypot(dx, dz);
    this.engaged = this.distance < ENEMY_AGGRO_RADIUS || (this.engaged && this.distance < 23);
    this.enemyCooldown = Math.max(0, this.enemyCooldown - dt);

    if (this.enemyWindup > 0) {
      this.enemyWindup -= dt;
      if (this.enemyWindup <= 0 && this.distance <= ENEMY_ATTACK_RANGE + 0.6) {
        this.resolveEnemyStrike();
      }
    } else if (this.engaged && this.distance > ENEMY_ATTACK_RANGE) {
      this.chasePlayer(dx, dz, dt);
    } else if (this.engaged && this.enemyCooldown <= 0) {
      this.enemyWindup = 0.48;
      this.enemyCooldown = 1.8;
    }

    if (this.engaged) this.enemyYaw = Math.atan2(dx, dz);
  }

  private resolveEnemyStrike(): void {
    const canBlock = this.blocking && this.stamina >= 8;
    const result = resolveDamage({
      sourceId: 'hollowdeep_skeleton_guard',
      baseAmount: 22,
      damageType: 'slashing',
      isHeavyAttack: false,
      isCritical: false,
    }, 12, canBlock, this.dodgeIFrames > 0);
    this.health = Math.max(0, this.health - result.finalDamage);
    if (this.health === 0) this.defeatCountdown = 1.5;
    if (canBlock) this.stamina = Math.max(0, this.stamina - result.staminaDrainOnBlock);
    this.enemyCooldown = 1.3;
  }

  private chasePlayer(dx: number, dz: number, dt: number): void {
    const nx = this.enemyPosition.x + (dx / this.distance) * ENEMY_CHASE_SPEED * dt;
    const nz = this.enemyPosition.z + (dz / this.distance) * ENEMY_CHASE_SPEED * dt;
    this.world.resolvePlayerXZ(nx, nz, this.enemyPosition.y, 1.8, 0.3, this.targetResolution);
    this.enemyPosition.set(
      this.targetResolution.x,
      this.world.getGroundInfo(this.targetResolution.x, this.targetResolution.z).height,
      this.targetResolution.z,
    );
  }

  needsRespawn(): boolean {
    return this.health <= 0 && this.defeatCountdown <= 0;
  }

  resetAfterDefeat(): void {
    this.health = PLAYER_STATS.maxHealth;
    this.stamina = PLAYER_STATS.maxStamina;
    this.enemyHealth = ENEMY_MAX_HEALTH;
    this.enemyPosition.copy(this.spawn);
    this.enemyCooldown = 1.5;
    this.enemyWindup = 0;
    this.attackCooldown = 0;
    this.dodgeIFrames = 0;
    this.hurtFlash = 0;
    this.blocking = false;
    this.engaged = false;
    this.distance = Infinity;
    this.defeatCountdown = 0;
    this.respawnNoticeRemaining = 4;
    this.deathVisualRemaining = 0;
  }

  getPresentationState(): CombatPresentationState {
    return {
      x: this.enemyPosition.x,
      y: this.enemyPosition.y,
      z: this.enemyPosition.z,
      yaw: this.enemyYaw,
      alive: this.enemyHealth > 0 || this.deathVisualRemaining > 0,
      dead: this.enemyHealth <= 0,
      hurt: this.hurtFlash > 0,
      telegraphing: this.enemyWindup > 0,
      engaged: this.engaged,
    };
  }

  getSnapshot(): CombatHudSnapshot {
    return {
      health: Math.round(this.health), maxHealth: PLAYER_STATS.maxHealth,
      stamina: Math.round(this.stamina), maxStamina: PLAYER_STATS.maxStamina,
      enemyHealth: Math.round(this.enemyHealth), enemyMaxHealth: ENEMY_MAX_HEALTH,
      enemyAlive: this.enemyHealth > 0, enemyDistance: this.distance,
      enemyEngaged: this.engaged, blocking: this.blocking,
      respawnNotice: this.respawnNoticeRemaining > 0,
    };
  }
}
