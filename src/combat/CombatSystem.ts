import * as THREE from 'three';
import type { CollisionResolution, CollisionSystem } from '../core/CollisionSystem';
import type { WorldEventBus } from '../core/EventBus';
import {
  computeDerivedStats,
  DerivedCombatStats,
  DODGE_DURATION_SEC,
  EncounterDefinition,
  EnemyArchetypeContract,
  getEnemyArchetype,
  LOOT_ITEMS,
  resolveDamage,
  SAFE_ZONE_MIN_X,
  STARTER_WEAPONS,
  WHISPERWOOD_ENCOUNTERS,
} from './CombatContracts';

const PLAYER_STATS = computeDerivedStats({
  strength: 10, agility: 14, endurance: 12, intellect: 8, willpower: 10, vitality: 12,
});
const PLAYER_ARMOR = 12;
const SWORD = STARTER_WEAPONS.iron_arming_sword;
const PLAYER_ATTACK_ARC = Math.PI * 0.7;
const DODGE_STAMINA_COST = 25;
const ENEMY_RADIUS = 0.3;
const ENEMY_SEPARATION = 1.1;
const LOOT_AUTO_RADIUS = 1.1;
const LOOT_INTERACT_RADIUS = 2.4;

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
  /** Display name of the focused (nearest living) enemy. */
  enemyName?: string;
  /** Label of uncollected loot within E range, for the pickup prompt. */
  nearbyLoot?: string | null;
  /** Last pickup message, shown briefly. */
  lootNotice?: string | null;
  /** Collected quest item counts by item id. */
  questItems?: Record<string, number>;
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

export interface EnemyPresentation extends CombatPresentationState {
  id: string;
  visual: EnemyArchetypeContract['visual'];
  lunging: boolean;
}

export interface LootPresentation {
  id: string;
  itemId: string;
  kind: 'potion' | 'quest';
  x: number;
  y: number;
  z: number;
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
type CombatEvents = Pick<WorldEventBus, 'emit'>;

interface Enemy {
  def: EncounterDefinition;
  archetype: EnemyArchetypeContract;
  stats: DerivedCombatStats;
  spawn: THREE.Vector3;
  position: THREE.Vector3;
  yaw: number;
  health: number;
  state: EnemyState;
  time: number;
  lungeTime: number;
  steerSide: number;
  engaged: boolean;
  distance: number;
}

interface LootDrop {
  id: string;
  itemId: string;
  position: THREE.Vector3;
  collected: boolean;
}

/**
 * Player combat rules plus every Whisperwood encounter. Owns no Three.js meshes,
 * materials, scene or GPU resources; rendering observes the presentation snapshots.
 */
export class CombatSystem {
  private readonly enemies: Enemy[];
  private readonly loot: LootDrop[] = [];
  /** Encounter ids whose drop already spawned; drops never repeat after a respawn. */
  private readonly looted = new Set<string>();
  private readonly questItems: Record<string, number> = {};
  private readonly targetResolution: CollisionResolution = {
    x: 0, z: 0, hitWall: false, hitNormalX: 0, hitNormalZ: 0, penetration: 0,
  };
  private health = PLAYER_STATS.maxHealth;
  private stamina = PLAYER_STATS.maxStamina;
  private action: PlayerAction = 'idle';
  private intent: 'attack' | 'dodge' | null = null;
  private actionTime = 0;
  private hitThisSwing = false;
  private attackYaw = 0;
  private facingYaw = 0;
  private regenDelay = 0;
  private defeatCountdown = 0;
  private respawnNoticeRemaining = 0;
  private lootNotice: string | null = null;
  private lootNoticeRemaining = 0;
  private readonly lastPlayer = new THREE.Vector3(Infinity, 0, Infinity);

  constructor(
    private readonly world: CombatWorld,
    private readonly events?: CombatEvents,
    encounters: readonly EncounterDefinition[] = WHISPERWOOD_ENCOUNTERS,
  ) {
    this.enemies = encounters.map((def) => {
      const archetype = getEnemyArchetype(def.archetypeId);
      const stats = computeDerivedStats(archetype.attributes);
      const spawn = new THREE.Vector3(def.x, world.getGroundInfo(def.x, def.z).height, def.z);
      return {
        def, archetype, stats, spawn, position: spawn.clone(), yaw: 0, health: stats.maxHealth,
        state: 'idle', time: 0, lungeTime: 0, steerSide: 0, engaged: false, distance: Infinity,
      };
    });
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
    this.lastPlayer.copy(player);
    this.respawnNoticeRemaining = Math.max(0, this.respawnNoticeRemaining - dt);
    this.lootNoticeRemaining = Math.max(0, this.lootNoticeRemaining - dt);
    for (const enemy of this.enemies) enemy.time = Math.max(0, enemy.time - dt);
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
    for (const enemy of this.enemies) this.updateEnemy(enemy, dt, player);
    this.collectLoot(player, LOOT_AUTO_RADIUS);
  }

  /** Pick up the nearest uncollected drop within `radius` (E key uses the larger radius). */
  collectLoot(player: THREE.Vector3, radius = LOOT_INTERACT_RADIUS): boolean {
    const drop = this.nearestLoot(player, radius);
    if (!drop || this.health <= 0) return false;
    drop.collected = true;
    const item = LOOT_ITEMS[drop.itemId];
    let healed = 0;
    if (item.kind === 'potion') {
      healed = Math.min(item.heal ?? 0, PLAYER_STATS.maxHealth - this.health);
      this.health += healed;
    }
    const count = item.kind === 'quest' ? (this.questItems[item.id] = (this.questItems[item.id] ?? 0) + 1) : 0;
    this.lootNotice = item.kind === 'potion' ? `${item.label} (+${Math.round(healed)} HP)` : `${item.label} ×${count}`;
    this.lootNoticeRemaining = 3;
    this.events?.emit('lootCollected', { lootId: drop.id, itemId: item.id, kind: item.kind, healed, count });
    return true;
  }

  private nearestLoot(player: THREE.Vector3, radius: number): LootDrop | null {
    let best: LootDrop | null = null;
    let bestSq = radius * radius;
    for (const drop of this.loot) {
      if (drop.collected || Math.abs(drop.position.y - player.y) > 2) continue;
      const dSq = (drop.position.x - player.x) ** 2 + (drop.position.z - player.z) ** 2;
      if (dSq <= bestSq) {
        bestSq = dSq;
        best = drop;
      }
    }
    return best;
  }

  /** One target per swing: the closest living enemy inside the sword arc. */
  private tryPlayerHit(player: THREE.Vector3): void {
    let target: Enemy | null = null;
    let bestSq = Infinity;
    for (const enemy of this.enemies) {
      const e = enemy.position;
      if (enemy.state === 'dead' || Math.abs(e.y - player.y) > SWORD.maxVerticalReach ||
          !isMeleeTargetInArc(player.x, player.z, this.attackYaw, e.x, e.z,
            SWORD.reachMeters + 0.55, PLAYER_ATTACK_ARC)) continue;
      const dSq = (e.x - player.x) ** 2 + (e.z - player.z) ** 2;
      if (dSq < bestSq) {
        bestSq = dSq;
        target = enemy;
      }
    }
    if (!target) return;
    this.hitThisSwing = true;
    const result = resolveDamage({
      sourceId: 'player', baseAmount: SWORD.baseDamage * PLAYER_STATS.meleePower,
      damageType: SWORD.damageType, isHeavyAttack: false, isCritical: false,
    }, target.archetype.armorRating, false);
    target.health = Math.max(0, target.health - result.finalDamage);
    target.state = target.health ? 'stagger' : 'dead';
    target.time = target.health ? 0.2 : 1.2;
    target.lungeTime = 0;
    const { x, y, z } = target.position;
    this.events?.emit('enemyDamaged', {
      enemyId: target.def.id, archetypeId: target.archetype.id, x, y, z, remainingHealth: target.health,
    });
    if (target.health) return;
    target.engaged = false;
    this.events?.emit('enemyKilled', {
      enemyId: target.def.id, archetypeId: target.archetype.id, encounterId: target.def.encounterId, x, z,
    });
    if (!this.looted.has(target.def.id)) {
      this.looted.add(target.def.id);
      this.loot.push({ id: `loot_${target.def.id}`, itemId: target.def.lootItemId, position: target.position.clone(), collected: false });
    }
  }

  private updateEnemy(enemy: Enemy, dt: number, player: THREE.Vector3): void {
    if (enemy.state === 'dead') return;
    const { archetype } = enemy;
    const pos = enemy.position;
    const dx = player.x - pos.x;
    const dz = player.z - pos.z;
    enemy.distance = Math.hypot(dx, dz);

    if (enemy.state === 'strike' && enemy.lungeTime > 0) {
      // Predator dash along the yaw locked at windup; the hit lands when it ends.
      enemy.lungeTime = Math.max(0, enemy.lungeTime - dt);
      const step = (archetype.lunge?.speed ?? 0) * dt;
      this.moveTo(enemy, pos.x + Math.sin(enemy.yaw) * step, pos.z + Math.cos(enemy.yaw) * step);
      if (enemy.lungeTime === 0) this.tryEnemyHit(enemy, player);
      return;
    }

    const insideLeash = Math.hypot(player.x - enemy.spawn.x, player.z - enemy.spawn.z) <= archetype.leashRadiusMeters;
    const range = enemy.engaged ? archetype.leashRadiusMeters : enemy.def.aggroRadiusMeters ?? archetype.aggroRadiusMeters;
    enemy.engaged = insideLeash && player.x >= SAFE_ZONE_MIN_X && enemy.distance < range;
    if (!enemy.engaged) {
      enemy.state = 'idle';
      this.moveToward(enemy, enemy.spawn, dt);
      return;
    }

    if (enemy.state === 'windup') {
      if (enemy.time === 0) {
        enemy.state = 'strike';
        if (archetype.lunge) enemy.lungeTime = archetype.lunge.durationSec;
        else this.tryEnemyHit(enemy, player);
      }
      return;
    }
    if (enemy.state === 'strike') {
      enemy.state = 'recovery';
      enemy.time = archetype.recoverySec;
      return;
    }
    if (enemy.time > 0) return;

    enemy.yaw = Math.atan2(dx, dz);
    if (enemy.distance <= archetype.attackRange) {
      enemy.state = 'windup';
      enemy.time = archetype.windupSec;
    } else {
      enemy.state = 'chase';
      this.moveToward(enemy, player, dt);
    }
  }

  private tryEnemyHit(enemy: Enemy, player: THREE.Vector3): void {
    const pos = enemy.position;
    const reach = enemy.archetype.attackRange + 0.6;
    if (this.action === 'dodging' || Math.abs(pos.y - player.y) > SWORD.maxVerticalReach ||
        !isMeleeTargetInArc(pos.x, pos.z, enemy.yaw, player.x, player.z, reach, PLAYER_ATTACK_ARC)) return;
    const blocking = this.action === 'blocking' && isMeleeTargetInArc(
      player.x, player.z, this.facingYaw, pos.x, pos.z, reach, Math.PI * 0.8);
    const packet = {
      sourceId: enemy.archetype.id, baseAmount: enemy.archetype.baseDamage * enemy.stats.meleePower,
      damageType: SWORD.damageType, isHeavyAttack: false, isCritical: false,
    };
    let result = resolveDamage(packet, PLAYER_ARMOR, blocking);
    if (blocking) {
      this.stamina = Math.max(0, this.stamina - result.staminaDrainOnBlock);
      this.regenDelay = 0.9;
    }
    if (!blocking || this.stamina === 0) {
      if (blocking) result = resolveDamage(packet, PLAYER_ARMOR, false);
      this.action = blocking ? 'guardBroken' : 'staggered';
      this.actionTime = 0;
    }
    this.health = Math.max(0, this.health - result.finalDamage);
    if (!this.health) this.defeatCountdown = 1.5;
  }

  private moveToward(enemy: Enemy, target: THREE.Vector3, dt: number): void {
    const pos = enemy.position;
    const dx = target.x - pos.x;
    const dz = target.z - pos.z;
    const distance = Math.hypot(dx, dz);
    if (distance < 0.01) return;
    const step = Math.min(distance, enemy.archetype.moveSpeed * dt);
    let moveX = dx / distance;
    let moveZ = dz / distance;
    // Separation: lean away from packmates so encounters don't stack into one body.
    for (const other of this.enemies) {
      if (other === enemy || other.state === 'dead') continue;
      const ox = pos.x - other.position.x;
      const oz = pos.z - other.position.z;
      const d = Math.hypot(ox, oz);
      if (d > 0.001 && d < ENEMY_SEPARATION) {
        const push = (ENEMY_SEPARATION - d) / ENEMY_SEPARATION;
        moveX += (ox / d) * push;
        moveZ += (oz / d) * push;
      }
    }
    const len = Math.hypot(moveX, moveZ) || 1;
    moveX /= len;
    moveZ /= len;
    const out = this.targetResolution;
    this.world.resolvePlayerXZ(pos.x + moveX * step, pos.z + moveZ * step, pos.y, 1.8, ENEMY_RADIUS, out);
    if (out.hitWall) {
      const tangentX = -out.hitNormalZ;
      const tangentZ = out.hitNormalX;
      // Keep the same side around the corner even if the target crosses the face normal.
      if (!enemy.steerSide) enemy.steerSide = moveX * tangentX + moveZ * tangentZ < 0 ? -1 : 1;
      this.moveTo(enemy, pos.x + enemy.steerSide * tangentX * step, pos.z + enemy.steerSide * tangentZ * step);
    } else {
      enemy.steerSide = 0;
      this.commitMove(enemy, out.x, out.z);
    }
  }

  /** Collision-resolved move (trees, ruins, valley rim, deep water) plus safe-zone clamp. */
  private moveTo(enemy: Enemy, x: number, z: number): void {
    const out = this.targetResolution;
    this.world.resolvePlayerXZ(x, z, enemy.position.y, 1.8, ENEMY_RADIUS, out);
    this.commitMove(enemy, out.x, out.z);
  }

  private commitMove(enemy: Enemy, x: number, z: number): void {
    const pos = enemy.position;
    const safeX = Math.max(SAFE_ZONE_MIN_X, x);
    pos.set(safeX, this.world.getGroundInfo(safeX, z, pos.y).height, z);
  }

  /** Focus enemy for HUD/feedback: nearest engaged, else nearest living. */
  private focusEnemy(): Enemy | null {
    let best: Enemy | null = null;
    for (const enemy of this.enemies) {
      if (enemy.state === 'dead') continue;
      if (!best || (enemy.engaged && !best.engaged) ||
          (enemy.engaged === best.engaged && enemy.distance < best.distance)) best = enemy;
    }
    return best;
  }

  needsRespawn(): boolean {
    return this.health <= 0 && this.defeatCountdown <= 0;
  }

  /** Player respawns; every enemy is restored at its spawn. Collected or dropped loot stays. */
  resetAfterDefeat(): void {
    this.health = PLAYER_STATS.maxHealth;
    this.stamina = PLAYER_STATS.maxStamina;
    for (const enemy of this.enemies) {
      enemy.health = enemy.stats.maxHealth;
      enemy.position.copy(enemy.spawn);
      enemy.state = 'idle';
      enemy.time = 1.5;
      enemy.lungeTime = 0;
      enemy.steerSide = 0;
      enemy.yaw = 0;
      enemy.engaged = false;
      enemy.distance = Infinity;
    }
    this.action = 'idle';
    this.intent = null;
    this.actionTime = 0;
    this.regenDelay = 0;
    this.facingYaw = 0;
    this.defeatCountdown = 0;
    this.respawnNoticeRemaining = 4;
  }

  /** Set player health and stamina directly (e.g. from SaveSystem or quest completion reward). */
  setVitals(health: number, stamina: number): void {
    this.health = Math.max(1, Math.min(PLAYER_STATS.maxHealth, Math.round(health)));
    this.stamina = Math.max(0, Math.min(PLAYER_STATS.maxStamina, Math.round(stamina)));
  }

  /** Restore full player health and stamina on quest turn-in reward or New Game reset. */
  restoreFullVitals(): void {
    this.health = PLAYER_STATS.maxHealth;
    this.stamina = PLAYER_STATS.maxStamina;
  }

  /** Mark previously collected loot IDs as already looted on save load so drops are not duplicated. */
  restoreCollectedLoot(collectedLootIds: readonly string[]): void {
    this.loot.length = 0;
    this.looted.clear();
    for (const key of Object.keys(this.questItems)) {
      delete this.questItems[key];
    }
    for (const rawId of collectedLootIds) {
      const id = rawId.trim();
      if (!id) continue;
      const encId = id.startsWith('loot_') ? id.slice(5) : id;
      this.looted.add(encId);
      const enc = this.enemies.find((e) => e.def.id === encId);
      if (enc) {
        const item = LOOT_ITEMS[enc.def.lootItemId];
        if (item?.kind === 'quest') {
          this.questItems[item.id] = (this.questItems[item.id] ?? 0) + 1;
        }
      } else if (id in LOOT_ITEMS && LOOT_ITEMS[id].kind === 'quest') {
        this.questItems[id] = (this.questItems[id] ?? 0) + 1;
      }
    }
  }

  getEnemyPresentations(): EnemyPresentation[] {
    return this.enemies.map((enemy) => ({
      id: enemy.def.id,
      visual: enemy.archetype.visual,
      x: enemy.position.x, y: enemy.position.y, z: enemy.position.z,
      yaw: enemy.yaw, alive: enemy.health > 0 || enemy.time > 0,
      dead: enemy.state === 'dead', hurt: enemy.state === 'stagger',
      telegraphing: enemy.state === 'windup', engaged: enemy.engaged,
      lunging: enemy.lungeTime > 0,
    }));
  }

  getLootPresentations(): LootPresentation[] {
    return this.loot.filter((drop) => !drop.collected).map((drop) => ({
      id: drop.id, itemId: drop.itemId, kind: LOOT_ITEMS[drop.itemId].kind,
      x: drop.position.x, y: drop.position.y, z: drop.position.z,
    }));
  }

  getSnapshot() {
    const focus = this.focusEnemy();
    const nearby = this.nearestLoot(this.lastPlayer, LOOT_INTERACT_RADIUS);
    return {
      health: Math.round(this.health), maxHealth: PLAYER_STATS.maxHealth,
      stamina: Math.round(this.stamina), maxStamina: PLAYER_STATS.maxStamina,
      enemyHealth: focus?.health ?? 0, enemyMaxHealth: focus?.stats.maxHealth ?? 0,
      enemyAlive: focus !== null, enemyDistance: focus?.distance ?? Infinity,
      enemyEngaged: focus?.engaged ?? false, blocking: this.action === 'blocking',
      respawnNotice: this.respawnNoticeRemaining > 0,
      playerAction: this.action, attackPhase: this.attackPhase, enemyState: focus?.state ?? 'dead',
      enemyName: focus?.archetype.displayName,
      nearbyLoot: nearby ? LOOT_ITEMS[nearby.itemId].label : null,
      lootNotice: this.lootNoticeRemaining > 0 ? this.lootNotice : null,
      questItems: { ...this.questItems },
    } satisfies CombatHudSnapshot;
  }
}
