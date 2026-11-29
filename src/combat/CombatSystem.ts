import * as THREE from 'three';
import { AssetManager } from '../assets/AssetManager';
import { CollisionResolution, CollisionSystem } from '../core/CollisionSystem';
import { getTerrainHeight } from '../world/Terrain';
import { computeDerivedStats, resolveDamage, STARTER_WEAPONS } from './CombatContracts';

const PLAYER_STATS = computeDerivedStats({
  strength: 10, agility: 14, endurance: 12, intellect: 8, willpower: 10, vitality: 12,
});
const ENEMY_MAX_HEALTH = 90;
const ENEMY_AGGRO_RADIUS = 14;
const ENEMY_ATTACK_RANGE = 2.25;
const PLAYER_ATTACK_ARC = Math.PI * 0.7;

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

/** Pure target acquisition function; distance and facing are measured in XZ. */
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

/**
 * Milestone 2 combat slice: one hostile, one-handed strikes, block, dodge i-frames,
 * windup telegraph, chase/leash, health and death. Pure damage rules are reused
 * from CombatContracts; rendering and asset loading stay outside those rules.
 */
export class CombatSystem {
  private readonly group = new THREE.Group();
  private readonly visualRoot = new THREE.Group();
  private readonly primitiveModel = new THREE.Group();
  private readonly ownedGeometries: THREE.BufferGeometry[] = [];
  private readonly ownedMaterials: THREE.Material[] = [];
  private readonly targetResolution: CollisionResolution = {
    x: 0, z: 0, hitWall: false, hitNormalX: 0, hitNormalZ: 0, penetration: 0,
  };
  private readonly spawn = new THREE.Vector3(86, 0, 12);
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
  private readonly skullMaterial: THREE.MeshStandardMaterial;
  private readonly swordSlash: THREE.Mesh;
  private slashTime = 0;

  constructor(private readonly scene: THREE.Scene, private readonly collisions: CollisionSystem) {
    this.spawn.y = getTerrainHeight(this.spawn.x, this.spawn.z);
    this.group.name = 'HollowdeepRestlessGuard';
    this.group.position.copy(this.spawn);
    this.group.add(this.visualRoot);
    this.visualRoot.add(this.primitiveModel);

    const bone = new THREE.MeshStandardMaterial({ color: 0xd0c9ad, roughness: 0.88 });
    const iron = new THREE.MeshStandardMaterial({ color: 0x626b72, metalness: 0.55, roughness: 0.5 });
    this.ownedMaterials.push(bone, iron);
    this.skullMaterial = bone;

    const addPart = (geometry: THREE.BufferGeometry, material: THREE.Material,
      x: number, y: number, z: number): void => {
      this.ownedGeometries.push(geometry);
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(x, y, z);
      mesh.castShadow = true;
      this.primitiveModel.add(mesh);
    };
    addPart(new THREE.SphereGeometry(0.29, 10, 8), bone, 0, 1.57, 0);
    addPart(new THREE.BoxGeometry(0.55, 0.65, 0.25), iron, 0, 1.05, 0);
    addPart(new THREE.CylinderGeometry(0.1, 0.13, 0.69, 6), bone, -0.19, 0.44, 0);
    addPart(new THREE.CylinderGeometry(0.1, 0.13, 0.69, 6), bone, 0.19, 0.44, 0);
    addPart(new THREE.CylinderGeometry(0.075, 0.1, 0.65, 6), bone, -0.39, 1.09, 0);
    addPart(new THREE.CylinderGeometry(0.075, 0.1, 0.65, 6), bone, 0.39, 1.09, 0);
    addPart(new THREE.BoxGeometry(0.1, 0.7, 0.13), iron, 0.48, 0.98, 0.13);

    const slashMaterial = new THREE.MeshBasicMaterial({
      color: 0xffd18c, transparent: true, opacity: 0.72, depthWrite: false,
    });
    this.ownedMaterials.push(slashMaterial);
    const slashGeo = new THREE.TorusGeometry(1.4, 0.055, 6, 28, Math.PI * 0.9);
    this.ownedGeometries.push(slashGeo);
    this.swordSlash = new THREE.Mesh(slashGeo, slashMaterial);
    this.swordSlash.visible = false;
    this.scene.add(this.swordSlash);
    this.scene.add(this.group);
  }

  installEnemyModel(assets: AssetManager): boolean {
    if (!assets.isInstalled('skeleton_warrior_future')) return false;
    const instance = assets.instantiateModel('skeleton_warrior_future');
    if (!instance) return false;
    const root = instance.root;
    const dimensions = new THREE.Box3().setFromObject(root).getSize(new THREE.Vector3());
    if (dimensions.y < 0.01 || !Number.isFinite(dimensions.y)) return false;
    const factor = 1.8 / dimensions.y;
    root.scale.multiplyScalar(factor);
    const bounds = new THREE.Box3().setFromObject(root);
    root.position.y -= bounds.min.y;
    this.visualRoot.add(root);
    this.primitiveModel.visible = false;
    return true;
  }

  attack(player: THREE.Vector3, facingYaw: number): boolean {
    const weapon = STARTER_WEAPONS.iron_arming_sword;
    if (this.attackCooldown > 0 || this.stamina < weapon.staminaCostLight || this.health <= 0) return false;
    this.attackCooldown = weapon.swingDurationSec;
    this.stamina -= weapon.staminaCostLight;
    this.slashTime = 0.17;
    this.swordSlash.visible = true;
    this.swordSlash.position.set(player.x, player.y + 1.05, player.z);
    this.swordSlash.rotation.set(0, -facingYaw, 0);

    if (this.enemyHealth > 0 && isMeleeTargetInArc(
      player.x, player.z, facingYaw, this.group.position.x, this.group.position.z,
      weapon.reachMeters + 0.55, PLAYER_ATTACK_ARC,
    )) {
      const result = resolveDamage({
        sourceId: 'player', baseAmount: weapon.baseDamage * PLAYER_STATS.meleePower,
        damageType: weapon.damageType, isHeavyAttack: false, isCritical: false,
      }, 9, false);
      this.enemyHealth = Math.max(0, this.enemyHealth - result.finalDamage);
      this.hurtFlash = 0.2;
      if (this.enemyHealth === 0) {
        this.engaged = false;
        this.group.visible = false;
      }
    }
    return true;
  }

  dodge(): boolean {
    if (this.stamina < 25 || this.dodgeIFrames > 0 || this.health <= 0) return false;
    this.stamina -= 25;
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

    if (this.health <= 0) {
      this.defeatCountdown = Math.max(0, this.defeatCountdown - dt);
      return;
    }
    if (this.enemyHealth <= 0) return;
    const dx = player.x - this.group.position.x;
    const dz = player.z - this.group.position.z;
    this.distance = Math.hypot(dx, dz);
    this.engaged = this.distance < ENEMY_AGGRO_RADIUS || (this.engaged && this.distance < 23);

    this.enemyCooldown = Math.max(0, this.enemyCooldown - dt);
    if (this.enemyWindup > 0) {
      this.enemyWindup -= dt;
      if (this.enemyWindup <= 0 && this.distance <= ENEMY_ATTACK_RANGE + 0.6) {
        const canBlock = this.blocking && this.stamina >= 8;
        const result = resolveDamage({
          sourceId: 'hollowdeep_skeleton_guard', baseAmount: 22, damageType: 'slashing',
          isHeavyAttack: false, isCritical: false,
        }, 12, canBlock, this.dodgeIFrames > 0);
        this.health = Math.max(0, this.health - result.finalDamage);
        if (this.health === 0) this.defeatCountdown = 1.5;
        if (canBlock) this.stamina = Math.max(0, this.stamina - result.staminaDrainOnBlock);
        this.enemyCooldown = 1.3;
      }
    } else if (this.engaged && this.distance > ENEMY_ATTACK_RANGE) {
      const speed = 2.3;
      const nx = this.group.position.x + (dx / this.distance) * speed * dt;
      const nz = this.group.position.z + (dz / this.distance) * speed * dt;
      this.collisions.resolvePlayerXZ(nx, nz, this.group.position.y, 1.8, 0.3, this.targetResolution);
      this.group.position.x = this.targetResolution.x;
      this.group.position.z = this.targetResolution.z;
      this.group.position.y = this.collisions.getGroundInfo(this.group.position.x, this.group.position.z).height;
    } else if (this.engaged && this.enemyCooldown <= 0) {
      this.enemyWindup = 0.48;
      this.enemyCooldown = 1.8;
    }
    if (this.engaged) this.group.rotation.y = Math.atan2(dx, dz);
  }

  needsRespawn(): boolean {
    return this.health <= 0 && this.defeatCountdown <= 0;
  }

  resetAfterDefeat(): void {
    this.health = PLAYER_STATS.maxHealth;
    this.stamina = PLAYER_STATS.maxStamina;
    this.enemyHealth = ENEMY_MAX_HEALTH;
    this.group.visible = true;
    this.group.position.copy(this.spawn);
    this.enemyCooldown = 1.5;
    this.enemyWindup = 0;
    this.attackCooldown = 0;
    this.dodgeIFrames = 0;
    this.engaged = false;
    this.distance = Infinity;
    this.defeatCountdown = 0;
    this.respawnNoticeRemaining = 4;
  }

  renderUpdate(dt: number): void {
    if (this.slashTime > 0) {
      this.slashTime -= dt;
      if (this.slashTime <= 0) this.swordSlash.visible = false;
    }
    this.skullMaterial.emissive.setHex(this.hurtFlash > 0 ? 0x8c1515 : this.enemyWindup > 0 ? 0x884800 : 0x000000);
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

  dispose(): void {
    this.group.removeFromParent();
    this.swordSlash.removeFromParent();
    this.ownedGeometries.forEach((g) => g.dispose());
    this.ownedMaterials.forEach((m) => m.dispose());
  }
}
