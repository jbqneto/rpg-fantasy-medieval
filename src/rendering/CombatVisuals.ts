import * as THREE from 'three';
import { AssetManager } from '../assets/AssetManager';
import { fitModelToBounds, repairInvisibleMaskMaterials } from '../assets/ModelPlacement';
import type { CombatPresentationState } from '../combat/CombatSystem';

const SPARK_COUNT = 24;
const ENEMY_WINDUP_SEC = 0.48; // CombatSystem windup length
// shortcut: assumes Skeleton_Attack's impact sits at ~55% of the clip; tune if the swing looks early/late.
const ENEMY_ATTACK_IMPACT_FRACTION = 0.55;

/** Tints every emissive-capable material under a root for a short hit flash. */
class EmissiveFlash {
  private readonly entries: { material: THREE.MeshStandardMaterial; base: THREE.Color }[] = [];
  private readonly color = new THREE.Color();
  private remaining = 0;
  private duration = 1;

  constructor(root: THREE.Object3D) {
    const seen = new Set<THREE.Material>();
    root.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
        const material = m as THREE.MeshStandardMaterial;
        if (seen.has(material) || !material.emissive) continue;
        seen.add(material);
        this.entries.push({ material, base: material.emissive.clone() });
      }
    });
  }

  trigger(hex: number, seconds: number): void {
    this.color.setHex(hex);
    this.remaining = this.duration = seconds;
  }

  update(dt: number): void {
    if (this.remaining <= 0) return;
    this.remaining = Math.max(0, this.remaining - dt);
    const k = this.remaining / this.duration;
    for (const { material, base } of this.entries) material.emissive.copy(base).lerp(this.color, k);
  }
}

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
  private enemyFlash: EmissiveFlash;
  private heroFlash: EmissiveFlash | null = null;
  private readonly sparks: THREE.Points;
  private readonly sparkPositions = new Float32Array(SPARK_COUNT * 3);
  private readonly sparkVelocities = new Float32Array(SPARK_COUNT * 3);
  private readonly sparkMaterial: THREE.PointsMaterial;
  private sparkLife = 0;
  private attackRemaining = 0;
  private deathHold = 0;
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

    // One draw call: a small pooled burst reused for every impact.
    const sparkGeometry = new THREE.BufferGeometry();
    sparkGeometry.setAttribute('position', new THREE.BufferAttribute(this.sparkPositions, 3));
    this.geometries.push(sparkGeometry);
    this.sparkMaterial = new THREE.PointsMaterial({
      size: 0.09, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    this.materials.push(this.sparkMaterial);
    this.sparks = new THREE.Points(sparkGeometry, this.sparkMaterial);
    this.sparks.frustumCulled = false;
    this.sparks.visible = false;
    this.enemyFlash = new EmissiveFlash(this.proceduralModel);

    scene.add(this.swordSlash, this.enemyGroup, this.sparks);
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
    this.enemyFlash = new EmissiveFlash(model.root);

    if (model.animations.length > 0) {
      this.mixer = new THREE.AnimationMixer(model.root);
      for (const clip of model.animations) {
        const action = this.mixer.clipAction(clip);
        if (/attack|melee|swing|death|die/i.test(clip.name)) {
          action.loop = THREE.LoopOnce;
          action.clampWhenFinished = true;
        }
        this.actions.set(clip.name, action);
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

  /** Rebind the hero flash after the hero's meshes change (GLB swap, weapon attach). */
  setHeroRoot(root: THREE.Object3D): void {
    this.heroFlash = new EmissiveFlash(root);
  }

  /** Player blade connected: flash the enemy and burst sparks at its chest. */
  enemyHit(state: CombatPresentationState): void {
    this.enemyFlash.trigger(0xb01818, 0.22);
    this.burstSparks(state.x, state.y + 1.1, state.z, 0xffc070);
  }

  /** Enemy strike landed on the hero; blocked hits spark without the red flash. */
  heroHit(position: THREE.Vector3, blocked: boolean): void {
    if (!blocked) this.heroFlash?.trigger(0xa01010, 0.25);
    this.burstSparks(position.x, position.y + 1.15, position.z, blocked ? 0xfff0b0 : 0xff5030);
  }

  private burstSparks(x: number, y: number, z: number, hex: number): void {
    for (let i = 0; i < SPARK_COUNT; i++) {
      this.sparkPositions.set([x, y, z], i * 3);
      const angle = Math.random() * Math.PI * 2;
      const speed = 1.5 + Math.random() * 2.5;
      this.sparkVelocities.set([Math.cos(angle) * speed, 1 + Math.random() * 2.5, Math.sin(angle) * speed], i * 3);
    }
    this.sparkMaterial.color.setHex(hex);
    this.sparkLife = 0.35;
    this.sparks.visible = true;
  }

  private updateSparks(dt: number): void {
    if (this.sparkLife <= 0) return;
    this.sparkLife = Math.max(0, this.sparkLife - dt);
    for (let i = 0; i < SPARK_COUNT * 3; i += 3) {
      this.sparkVelocities[i + 1] -= 9.8 * dt;
      this.sparkPositions[i] += this.sparkVelocities[i] * dt;
      this.sparkPositions[i + 1] += this.sparkVelocities[i + 1] * dt;
      this.sparkPositions[i + 2] += this.sparkVelocities[i + 2] * dt;
    }
    (this.sparks.geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    this.sparkMaterial.opacity = this.sparkLife / 0.35;
    this.sparks.visible = this.sparkLife > 0;
  }

  sync(state: CombatPresentationState): void {
    this.enemyGroup.position.set(state.x, state.y, state.z);
    this.enemyGroup.rotation.y = state.yaw;
    // Let the clamped death clip finish even if gameplay hides the enemy sooner.
    this.enemyGroup.visible = state.alive || this.deathHold > 0;
  }

  private playAnimation(pattern: RegExp, timeScale = 1): THREE.AnimationAction | null {
    if (!this.mixer) return null;
    const found = [...this.actions.entries()].find(([name]) => pattern.test(name));
    if (!found || found[0] === this.activeAnimation) return null;
    const previous = this.actions.get(this.activeAnimation);
    const next = found[1];
    next.timeScale = timeScale;
    next.reset().fadeIn(0.15).play();
    previous?.fadeOut(0.15);
    this.activeAnimation = found[0];
    return next;
  }

  update(dt: number, state: CombatPresentationState): void {
    const distanceMoved = Math.hypot(
      state.x - this.previousEnemyX,
      state.z - this.previousEnemyZ,
    );
    const moving = state.engaged && distanceMoved > dt * 0.35;
    this.attackRemaining = Math.max(0, this.attackRemaining - dt);
    this.deathHold = Math.max(0, this.deathHold - dt);
    if (state.dead) {
      const death = this.playAnimation(/death|die/i);
      if (death) this.deathHold = death.getClip().duration + 0.6;
    } else if (state.telegraphing && this.attackRemaining === 0) {
      const clip = [...this.actions.values()].find((a) => /attack|melee|swing/i.test(a.getClip().name))?.getClip();
      const scale = clip ? clip.duration * ENEMY_ATTACK_IMPACT_FRACTION / ENEMY_WINDUP_SEC : 1;
      const attack = this.playAnimation(/attack|melee|swing/i, scale);
      if (attack) this.attackRemaining = attack.getClip().duration / scale;
    } else if (this.attackRemaining > 0) {
      // Finish the follow-through instead of snapping to idle at the strike.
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
    this.enemyFlash.update(dt);
    this.heroFlash?.update(dt);
    this.updateSparks(dt);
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
