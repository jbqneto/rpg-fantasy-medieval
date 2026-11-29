import * as THREE from 'three';
import type { CollisionResolution, CollisionSystem } from '../core/CollisionSystem';
import { computeDerivedStats, DODGE_DURATION_SEC, FUTURE_ENEMY_ARCHETYPES, resolveDamage, STARTER_WEAPONS } from './CombatContracts';

const PLAYER_STATS = computeDerivedStats({
  strength: 10, agility: 14, endurance: 12, intellect: 8, willpower: 10, vitality: 12,
});
const GUARD = FUTURE_ENEMY_ARCHETYPES[0];
const GUARD_STATS = computeDerivedStats(GUARD.attributes);
const SWORD = STARTER_WEAPONS.iron_arming_sword;
const ENEMY_ATTACK_RANGE = SWORD.reachMeters + 0.15;
const ENEMY_CHASE_SPEED = 2.3;
const PLAYER_ATTACK_ARC = Math.PI * 0.7;
const DODGE_STAMINA_COST = 25;

type PlayerAction = 'idle' | 'attacking' | 'dodging' | 'blocking' | 'guardBroken' | 'staggered';
type AttackPhase = 'idle' | 'windup' | 'active' | 'recovery';
type EnemyState = 'idle' | 'chase' | 'windup' | 'strike' | 'recovery' | 'stagger' | 'dead';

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
  playerAction?: PlayerAction;
  attackPhase?: AttackPhase;
  enemyState?: EnemyState;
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
  private enemyHealth = GUARD_STATS.maxHealth;
  private health = PLAYER_STATS.maxHealth;
  private stamina = PLAYER_STATS.maxStamina;
  private action: PlayerAction = 'idle';
  private intent: 'attack' | 'dodge' | null = null;
  private actionTime = 0;
  private hitThisSwing = false;
  private attackYaw = 0;
  private facingYaw = 0;
  private regenDelay = 0;
  private enemyState: EnemyState = 'idle';
  private enemyTime = 0;
  private steerSide = 0;
  private engaged = false;
  private distance = Infinity;
  private defeatCountdown = 0;
  private respawnNoticeRemaining = 0;

  constructor(private readonly world: CombatWorld) {
    this.spawn.y = world.getGroundInfo(this.spawn.x, this.spawn.z).height;
    this.enemyPosition.copy(this.spawn);
  }

  private queue(intent: 'attack' | 'dodge', cost: number): boolean {
    if (this.intent || this.action !== 'idle' || this.stamina < cost || this.health <= 0) return false;
    this.intent = intent;
    return true;
  }

  attack(_player: THREE.Vector3, facingYaw: number): boolean {
    if (!this.queue('attack', SWORD.staminaCostLight)) return false;
    this.attackYaw = facingYaw;
    this.facingYaw = facingYaw;
    return true;
  }

  dodge(): boolean {
    return this.queue('dodge', DODGE_STAMINA_COST);
  }

  private get attackPhase(): AttackPhase {
    if (this.action !== 'attacking') return 'idle';
    if (this.actionTime < SWORD.windupSec) return 'windup';
    if (this.actionTime < SWORD.windupSec + SWORD.activeSec) return 'active';
    return 'recovery';
  }

  fixedUpdate(dt: number, player: THREE.Vector3, blocking: boolean, facingYaw = this.facingYaw): void {
    this.facingYaw = facingYaw;
    this.respawnNoticeRemaining = Math.max(0, this.respawnNoticeRemaining - dt);
    this.enemyTime = Math.max(0, this.enemyTime - dt);
    if (this.health <= 0) {
      this.defeatCountdown -= dt;
      return;
    }

    if (this.intent) {
      const attack = this.intent === 'attack';
      this.action = attack ? 'attacking' : 'dodging';
      this.actionTime = 0;
      this.hitThisSwing = false;
      this.stamina -= attack ? SWORD.staminaCostLight : DODGE_STAMINA_COST;
      this.regenDelay = 0.65;
      this.intent = null;
    }
    if (this.action === 'blocking' && !blocking) this.action = 'idle';
    if (this.action === 'idle' && blocking && this.stamina > 0) this.action = 'blocking';

    const previousTime = this.actionTime;
    this.actionTime += dt;
    if (this.action === 'attacking') {
      if (!this.hitThisSwing && previousTime < SWORD.windupSec + SWORD.activeSec &&
          this.actionTime >= SWORD.windupSec) this.tryPlayerHit(player);
      if (this.actionTime >= SWORD.swingDurationSec) this.action = 'idle';
    } else if ((this.action === 'dodging' && this.actionTime >= DODGE_DURATION_SEC) ||
               (this.action === 'guardBroken' && this.actionTime >= 0.85) ||
               (this.action === 'staggered' && this.actionTime >= 0.22)) {
      this.action = 'idle';
    }

    this.regenDelay = Math.max(0, this.regenDelay - dt);
    if (this.action === 'idle' && !blocking && this.regenDelay === 0) {
      this.stamina = Math.min(PLAYER_STATS.maxStamina, this.stamina + PLAYER_STATS.staminaRegenPerSec * dt);
    }
    this.updateEnemy(dt, player);
  }

  private tryPlayerHit(player: THREE.Vector3): void {
    const enemy = this.enemyPosition;
    if (this.enemyState === 'dead' || Math.abs(enemy.y - player.y) > SWORD.maxVerticalReach ||
        !isMeleeTargetInArc(player.x, player.z, this.attackYaw, enemy.x, enemy.z,
          SWORD.reachMeters + 0.55, PLAYER_ATTACK_ARC)) return;
    this.hitThisSwing = true;
    const result = resolveDamage({
      sourceId: 'player', baseAmount: SWORD.baseDamage * PLAYER_STATS.meleePower,
      damageType: SWORD.damageType, isHeavyAttack: false, isCritical: false,
    }, GUARD.armorRating, false);
    this.enemyHealth = Math.max(0, this.enemyHealth - result.finalDamage);
    this.enemyState = this.enemyHealth ? 'stagger' : 'dead';
    this.enemyTime = this.enemyHealth ? 0.2 : 1.2;
    if (!this.enemyHealth) this.engaged = false;
  }

  private updateEnemy(dt: number, player: THREE.Vector3): void {
    if (this.enemyState === 'dead') return;
    const enemy = this.enemyPosition;
    const dx = player.x - enemy.x;
    const dz = player.z - enemy.z;
    this.distance = Math.hypot(dx, dz);
    const insideLeash = Math.hypot(player.x - this.spawn.x, player.z - this.spawn.z) <= GUARD.leashRadiusMeters;
    this.engaged = insideLeash && this.distance < (this.engaged ? GUARD.leashRadiusMeters : GUARD.aggroRadiusMeters);
    if (!this.engaged) {
      this.enemyState = 'idle';
      this.moveToward(this.spawn, dt);
      return;
    }

    if (this.enemyState === 'windup') {
      if (this.enemyTime === 0) {
        this.enemyState = 'strike';
        this.tryEnemyHit(player);
      }
      return;
    }
    if (this.enemyState === 'strike') {
      this.enemyState = 'recovery';
      this.enemyTime = 1.3;
      return;
    }
    if (this.enemyTime > 0) return;

    this.enemyYaw = Math.atan2(dx, dz);
    if (this.distance <= ENEMY_ATTACK_RANGE) {
      this.enemyState = 'windup';
      this.enemyTime = 0.48;
    } else {
      this.enemyState = 'chase';
      this.moveToward(player, dt);
    }
  }

  private tryEnemyHit(player: THREE.Vector3): void {
    const enemy = this.enemyPosition;
    if (this.action === 'dodging' || Math.abs(enemy.y - player.y) > SWORD.maxVerticalReach ||
        !isMeleeTargetInArc(enemy.x, enemy.z, this.enemyYaw, player.x, player.z,
          ENEMY_ATTACK_RANGE + 0.6, PLAYER_ATTACK_ARC)) return;
    const blocking = this.action === 'blocking' && isMeleeTargetInArc(
      player.x, player.z, this.facingYaw, enemy.x, enemy.z, ENEMY_ATTACK_RANGE + 0.6, Math.PI * 0.8);
    const packet = {
      sourceId: GUARD.id, baseAmount: SWORD.baseDamage * GUARD_STATS.meleePower,
      damageType: SWORD.damageType, isHeavyAttack: false, isCritical: false,
    };
    let result = resolveDamage(packet, 12, blocking);
    if (blocking) {
      this.stamina = Math.max(0, this.stamina - result.staminaDrainOnBlock);
      this.regenDelay = 0.9;
    }
    if (!blocking || this.stamina === 0) {
      if (blocking) result = resolveDamage(packet, 12, false);
      this.action = blocking ? 'guardBroken' : 'staggered';
      this.actionTime = 0;
    }
    this.health = Math.max(0, this.health - result.finalDamage);
    if (!this.health) this.defeatCountdown = 1.5;
  }

  private moveToward(target: THREE.Vector3, dt: number): void {
    const pos = this.enemyPosition;
    const dx = target.x - pos.x;
    const dz = target.z - pos.z;
    const distance = Math.hypot(dx, dz);
    if (distance < 0.01) return;
    const step = Math.min(distance, ENEMY_CHASE_SPEED * dt);
    const moveX = dx / distance;
    const moveZ = dz / distance;
    const out = this.targetResolution;
    this.world.resolvePlayerXZ(pos.x + moveX * step, pos.z + moveZ * step, pos.y, 1.8, 0.3, out);
    if (out.hitWall) {
      const tangentX = -out.hitNormalZ;
      const tangentZ = out.hitNormalX;
      // Keep the same side around the corner even if the target crosses the face normal.
      if (!this.steerSide) this.steerSide = moveX * tangentX + moveZ * tangentZ < 0 ? -1 : 1;
      this.world.resolvePlayerXZ(pos.x + this.steerSide * tangentX * step,
        pos.z + this.steerSide * tangentZ * step, pos.y, 1.8, 0.3, out);
    } else {
      this.steerSide = 0;
    }
    pos.set(out.x, this.world.getGroundInfo(out.x, out.z, pos.y).height, out.z);
  }

  needsRespawn(): boolean {
    return this.health <= 0 && this.defeatCountdown <= 0;
  }

  resetAfterDefeat(): void {
    this.health = PLAYER_STATS.maxHealth;
    this.stamina = PLAYER_STATS.maxStamina;
    this.enemyHealth = GUARD_STATS.maxHealth;
    this.enemyPosition.copy(this.spawn);
    this.enemyState = 'idle';
    this.enemyTime = 1.5;
    this.action = 'idle';
    this.intent = null;
    this.actionTime = 0;
    this.regenDelay = 0;
    this.steerSide = 0;
    this.facingYaw = 0;
    this.enemyYaw = 0;
    this.engaged = false;
    this.distance = Infinity;
    this.defeatCountdown = 0;
    this.respawnNoticeRemaining = 4;
  }

  getPresentationState(): CombatPresentationState {
    return {
      x: this.enemyPosition.x, y: this.enemyPosition.y, z: this.enemyPosition.z,
      yaw: this.enemyYaw, alive: this.enemyHealth > 0 || this.enemyTime > 0,
      dead: this.enemyState === 'dead', hurt: this.enemyState === 'stagger',
      telegraphing: this.enemyState === 'windup', engaged: this.engaged,
    };
  }

  getSnapshot() {
    return {
      health: Math.round(this.health), maxHealth: PLAYER_STATS.maxHealth,
      stamina: Math.round(this.stamina), maxStamina: PLAYER_STATS.maxStamina,
      enemyHealth: this.enemyHealth, enemyMaxHealth: GUARD_STATS.maxHealth,
      enemyAlive: this.enemyHealth > 0, enemyDistance: this.distance,
      enemyEngaged: this.engaged, blocking: this.action === 'blocking',
      respawnNotice: this.respawnNoticeRemaining > 0,
      playerAction: this.action, attackPhase: this.attackPhase, enemyState: this.enemyState,
    } satisfies CombatHudSnapshot;
  }
}
