import * as THREE from 'three';
import { AssetManager } from '../assets/AssetManager';
import { fitModelToBounds, repairInvisibleMaskMaterials } from '../assets/ModelPlacement';
import type { CombatPresentationState } from '../combat/CombatSystem';

/**
 * Owns only the visual representation of an encounter. Game rules never
 * depend on meshes, materials, animation frames, or scene lifecycle.
 */
export class CombatVisuals {
  private readonly enemyGroup = new THREE.Group();
  private readonly enemyModel = new THREE.Group();
  private readonly proceduralModel = new THREE.Group();
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly skullMaterial: THREE.MeshStandardMaterial;
  private readonly swordSlash: THREE.Mesh;
  /** Ground ring shown during windup; works for the GLB too (unlike skull emissive). */
  private readonly telegraphRing: THREE.Mesh;
  private readonly telegraphMaterial: THREE.MeshBasicMaterial;
  private telegraphTime = 0;
  private slashTime = 0;
  private mixer: THREE.AnimationMixer | null = null;
  private readonly actions = new Map<string, THREE.AnimationAction>();
  private activeAnimation = '';
  private previousEnemyX = 0;
  private previousEnemyZ = 0;

  constructor(scene: THREE.Scene, initialState: CombatPresentationState) {
    this.enemyGroup.name = 'HollowdeepRestlessGuard';
    this.previousEnemyX = initialState.x;
    this.previousEnemyZ = initialState.z;
    this.enemyGroup.add(this.enemyModel);
    this.enemyModel.add(this.proceduralModel);

    const bone = new THREE.MeshStandardMaterial({ color: 0xd0c9ad, roughness: 0.88 });
    const iron = new THREE.MeshStandardMaterial({ color: 0x626b72, metalness: 0.55, roughness: 0.5 });
    this.materials.push(bone, iron);
    this.skullMaterial = bone;

    const addPart = (
      geometry: THREE.BufferGeometry,
      material: THREE.Material,
      x: number, y: number, z: number,
    ): void => {
      this.geometries.push(geometry);
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(x, y, z);
      mesh.castShadow = true;
      this.proceduralModel.add(mesh);
    };

    addPart(new THREE.SphereGeometry(0.29, 10, 8), bone, 0, 1.57, 0);
    addPart(new THREE.BoxGeometry(0.55, 0.65, 0.25), iron, 0, 1.05, 0);
    addPart(new THREE.CylinderGeometry(0.1, 0.13, 0.69, 6), bone, -0.19, 0.44, 0);
    addPart(new THREE.CylinderGeometry(0.1, 0.13, 0.69, 6), bone, 0.19, 0.44, 0);
    addPart(new THREE.CylinderGeometry(0.075, 0.1, 0.65, 6), bone, -0.39, 1.09, 0);
    addPart(new THREE.CylinderGeometry(0.075, 0.1, 0.65, 6), bone, 0.39, 1.09, 0);
    addPart(new THREE.BoxGeometry(0.1, 0.7, 0.13), iron, 0.48, 0.98, 0.13);

    const slashMaterial = new THREE.MeshBasicMaterial({
      color: 0xffd18c,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    });
    this.materials.push(slashMaterial);
    const slashGeometry = new THREE.TorusGeometry(1.4, 0.055, 6, 28, Math.PI * 0.9);
    this.geometries.push(slashGeometry);
    this.swordSlash = new THREE.Mesh(slashGeometry, slashMaterial);
    this.swordSlash.visible = false;
    this.telegraphMaterial = new THREE.MeshBasicMaterial({
      color: 0xff7a1a,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.materials.push(this.telegraphMaterial);
    const ringGeometry = new THREE.RingGeometry(0.7, 0.95, 40);
    ringGeometry.rotateX(-Math.PI / 2);
    this.geometries.push(ringGeometry);
    this.telegraphRing = new THREE.Mesh(ringGeometry, this.telegraphMaterial);
    this.telegraphRing.name = 'EnemyTelegraphRing';
    this.telegraphRing.position.y = 0.05;
    this.telegraphRing.renderOrder = 2;
    this.telegraphRing.visible = false;
    this.enemyGroup.add(this.telegraphRing);

    scene.add(this.swordSlash, this.enemyGroup);
    this.sync(initialState);
  }

  installEnemyModel(assets: AssetManager): boolean {
    if (!assets.isInstalled('skeleton_warrior_future')) return false;
    const model = assets.instantiateModel('skeleton_warrior_future');
    if (!model) return false;
    repairInvisibleMaskMaterials(model.root);
    if (!fitModelToBounds(model.root, { targetHeight: 1.8 })) return false;
    this.enemyModel.add(model.root);
    this.proceduralModel.visible = false;

    if (model.animations.length > 0) {
      this.mixer = new THREE.AnimationMixer(model.root);
      for (const clip of model.animations) {
        this.actions.set(clip.name, this.mixer.clipAction(clip));
      }
      this.playAnimation(/idle|stand/i);
    }
    return true;
  }

  showSwordSlash(player: THREE.Vector3, facingYaw: number): void {
    this.slashTime = 0.17;
    this.swordSlash.visible = true;
    this.swordSlash.position.set(player.x, player.y + 1.05, player.z);
    this.swordSlash.rotation.set(0, -facingYaw, 0);
  }

  sync(state: CombatPresentationState): void {
    this.enemyGroup.position.set(state.x, state.y, state.z);
    this.enemyGroup.rotation.y = state.yaw;
    this.enemyGroup.visible = state.alive;
    this.skullMaterial.emissive.setHex(
      state.hurt ? 0x8c1515 : state.telegraphing ? 0x884800 : 0x000000,
    );
  }

  private playAnimation(pattern: RegExp): void {
    if (!this.mixer) return;
    const found = [...this.actions.entries()].find(([name]) => pattern.test(name));
    if (!found || found[0] === this.activeAnimation) return;
    const previous = this.actions.get(this.activeAnimation);
    const next = found[1];
    next.reset().fadeIn(0.15).play();
    previous?.fadeOut(0.15);
    this.activeAnimation = found[0];
  }

  update(dt: number, state: CombatPresentationState): void {
    const distanceMoved = Math.hypot(
      state.x - this.previousEnemyX,
      state.z - this.previousEnemyZ,
    );
    const moving = state.engaged && distanceMoved > dt * 0.35;
    if (state.dead) {
      this.playAnimation(/death|die/i);
    } else if (state.telegraphing) {
      this.playAnimation(/attack|melee|swing/i);
    } else if (moving) {
      this.playAnimation(/walk|run/i);
    } else {
      this.playAnimation(/idle|stand/i);
    }
    this.previousEnemyX = state.x;
    this.previousEnemyZ = state.z;
    this.sync(state);
    this.telegraphTime = state.telegraphing ? this.telegraphTime + dt : 0;
    this.telegraphRing.visible = state.telegraphing;
    if (state.telegraphing) {
      // Fast pulse that tightens toward the strike.
      this.telegraphMaterial.opacity = 0.55 + 0.35 * Math.sin(this.telegraphTime * 22);
      this.telegraphRing.scale.setScalar(Math.max(0.75, 1.25 - this.telegraphTime * 0.9));
    }
    this.mixer?.update(dt);
    this.slashTime = Math.max(0, this.slashTime - dt);
    if (this.slashTime === 0) this.swordSlash.visible = false;
  }

  dispose(): void {
    this.mixer?.stopAllAction();
    this.actions.clear();
    this.mixer = null;
    this.enemyGroup.removeFromParent();
    this.swordSlash.removeFromParent();
    for (const geometry of this.geometries) geometry.dispose();
    for (const material of this.materials) material.dispose();
  }
}
