import * as THREE from 'three';
import { AssetManager } from '../assets/AssetManager';
import { fitModelToBounds, repairInvisibleMaskMaterials } from '../assets/ModelPlacement';
import type { EnemyPresentation, LootPresentation } from '../combat/CombatSystem';

const SPARK_COUNT = 24;
const RECOIL_SEC = 0.16;
const DUST_SEC = 0.6;
const ENEMY_WINDUP_SEC = 0.48; // Skeleton archetype windup length
// shortcut: assumes Skeleton_Attack's impact sits at ~55% of the clip; tune if the swing looks early/late.
const ENEMY_ATTACK_IMPACT_FRACTION = 0.55;
const LOOT_COLORS: Record<string, number> = {
  healing_draught: 0xd83a3a,
  relic_iron: 0x9aa3ad,
  mossgate_shard: 0x48c9b0,
  briar_pelt: 0x8a5a32,
};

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

interface StalkerRig {
  rig: THREE.Group;
  legs: THREE.Group[];
  tail: THREE.Mesh;
}

interface EnemyView {
  id: string;
  visual: EnemyPresentation['visual'];
  group: THREE.Group;
  procedural: THREE.Group;
  ring: THREE.Mesh;
  ringMaterial: THREE.MeshBasicMaterial;
  flash: EmissiveFlash;
  stalker: StalkerRig | null;
  mixer: THREE.AnimationMixer | null;
  actions: Map<string, THREE.AnimationAction>;
  activeAnimation: string;
  attackRemaining: number;
  deathHold: number;
  telegraphTime: number;
  gait: number;
  prevX: number;
  prevZ: number;
  /** Seconds left of the knock-back recoil after a player hit. */
  recoil: number;
  wasDead: boolean;
}

/**
 * Owns only the visual representation of encounters and loot. Game rules never
 * depend on meshes, materials, animation frames, or scene lifecycle.
 */
export class CombatVisuals {
  private readonly views = new Map<string, EnemyView>();
  private readonly lootViews = new Map<string, THREE.Mesh>();
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly shared: Record<string, THREE.BufferGeometry> = {};
  private readonly swordSlash: THREE.Mesh;
  private heroFlash: EmissiveFlash | null = null;
  private readonly sparks: THREE.Points;
  private readonly sparkPositions = new Float32Array(SPARK_COUNT * 3);
  private readonly sparkVelocities = new Float32Array(SPARK_COUNT * 3);
  private readonly sparkMaterial: THREE.PointsMaterial;
  private sparkLife = 0;
  private readonly dustRing: THREE.Mesh;
  private readonly dustMaterial: THREE.MeshBasicMaterial;
  private dustLife = 0;
  private slashTime = 0;
  private elapsed = 0;

  constructor(private readonly scene: THREE.Scene, enemies: EnemyPresentation[]) {
    const geo = <T extends THREE.BufferGeometry>(key: string, g: T): T => {
      this.geometries.push(g);
      this.shared[key] = g;
      return g;
    };
    geo('skull', new THREE.SphereGeometry(0.29, 10, 8));
    geo('ribcage', new THREE.BoxGeometry(0.55, 0.65, 0.25));
    geo('leg', new THREE.CylinderGeometry(0.1, 0.13, 0.69, 6));
    geo('arm', new THREE.CylinderGeometry(0.075, 0.1, 0.65, 6));
    geo('blade', new THREE.BoxGeometry(0.1, 0.7, 0.13));
    geo('stalkerBody', new THREE.BoxGeometry(0.5, 0.42, 1.2));
    geo('stalkerHead', new THREE.BoxGeometry(0.34, 0.3, 0.45));
    geo('stalkerSnout', new THREE.ConeGeometry(0.12, 0.3, 6).rotateX(Math.PI / 2));
    geo('stalkerLeg', new THREE.CylinderGeometry(0.05, 0.07, 0.62, 5).translate(0, -0.31, 0));
    geo('stalkerTail', new THREE.ConeGeometry(0.09, 0.7, 5).rotateX(-Math.PI / 2));
    geo('thorn', new THREE.ConeGeometry(0.05, 0.22, 4));
    geo('eye', new THREE.SphereGeometry(0.04, 6, 4));
    const ring = geo('ring', new THREE.RingGeometry(0.7, 0.95, 40));
    ring.rotateX(-Math.PI / 2);
    geo('potion', new THREE.SphereGeometry(0.16, 10, 8));
    geo('relic', new THREE.OctahedronGeometry(0.18, 0));

    for (const enemy of enemies) this.views.set(enemy.id, this.createView(enemy));

    const slashMaterial = new THREE.MeshBasicMaterial({
      color: 0xffd18c, transparent: true, opacity: 0.72, depthWrite: false,
    });
    this.materials.push(slashMaterial);
    const slashGeometry = new THREE.TorusGeometry(1.4, 0.055, 6, 28, Math.PI * 0.9);
    this.geometries.push(slashGeometry);
    this.swordSlash = new THREE.Mesh(slashGeometry, slashMaterial);
    this.swordSlash.visible = false;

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

    // Single pooled ground ring for death dust; deaths rarely overlap.
    this.dustMaterial = new THREE.MeshBasicMaterial({
      color: 0x9c8a6a, transparent: true, opacity: 0, depthWrite: false,
    });
    this.materials.push(this.dustMaterial);
    this.dustRing = new THREE.Mesh(this.shared.ring, this.dustMaterial);
    this.dustRing.visible = false;

    scene.add(this.swordSlash, this.sparks, this.dustRing);
    for (const enemy of enemies) this.sync(this.views.get(enemy.id)!, enemy);
  }

  /** Per-instance materials so one enemy's hit flash never lights up its packmates. */
  private material(params: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial {
    const material = new THREE.MeshStandardMaterial(params);
    this.materials.push(material);
    return material;
  }

  private createView(enemy: EnemyPresentation): EnemyView {
    const group = new THREE.Group();
    group.name = `Enemy_${enemy.id}`;
    const procedural = new THREE.Group();
    group.add(procedural);
    const add = (parent: THREE.Object3D, key: string, material: THREE.Material, x: number, y: number, z: number) => {
      const mesh = new THREE.Mesh(this.shared[key], material);
      mesh.position.set(x, y, z);
      mesh.castShadow = true;
      parent.add(mesh);
      return mesh;
    };

    let stalker: StalkerRig | null = null;
    if (enemy.visual === 'briar_stalker') {
      // Low thorned quadruped: distinct silhouette from the upright skeletons.
      const bark = this.material({ color: 0x2e3a24, roughness: 0.92 });
      const thorn = this.material({ color: 0x6b4a2a, roughness: 0.8 });
      const eyes = new THREE.MeshBasicMaterial({ color: 0xffb030 });
      this.materials.push(eyes);
      const rig = new THREE.Group();
      procedural.add(rig);
      add(rig, 'stalkerBody', bark, 0, 0.75, 0);
      const head = new THREE.Group();
      head.position.set(0, 0.88, 0.62);
      rig.add(head);
      add(head, 'stalkerHead', bark, 0, 0, 0.18);
      add(head, 'stalkerSnout', thorn, 0, -0.04, 0.52);
      add(head, 'eye', eyes, -0.1, 0.07, 0.38);
      add(head, 'eye', eyes, 0.1, 0.07, 0.38);
      for (let i = 0; i < 5; i++) add(rig, 'thorn', thorn, 0, 1.05, -0.45 + i * 0.22).rotation.x = -0.35;
      const tail = add(rig, 'stalkerTail', thorn, 0, 0.82, -0.9);
      const legs = [[-0.2, 0.42], [0.2, 0.42], [-0.2, -0.42], [0.2, -0.42]].map(([x, z]) => {
        const pivot = new THREE.Group();
        pivot.position.set(x, 0.62, z);
        rig.add(pivot);
        add(pivot, 'stalkerLeg', bark, 0, 0, 0);
        return pivot;
      });
      stalker = { rig, legs, tail };
    } else {
      const bone = this.material({ color: 0xd0c9ad, roughness: 0.88 });
      const iron = this.material({ color: 0x626b72, metalness: 0.55, roughness: 0.5 });
      add(procedural, 'skull', bone, 0, 1.57, 0);
      add(procedural, 'ribcage', iron, 0, 1.05, 0);
      add(procedural, 'leg', bone, -0.19, 0.44, 0);
      add(procedural, 'leg', bone, 0.19, 0.44, 0);
      add(procedural, 'arm', bone, -0.39, 1.09, 0);
      add(procedural, 'arm', bone, 0.39, 1.09, 0);
      add(procedural, 'blade', iron, 0.48, 0.98, 0.13);
    }

    const ringMaterial = new THREE.MeshBasicMaterial({
      color: 0xff7a1a, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide,
    });
    this.materials.push(ringMaterial);
    const ring = new THREE.Mesh(this.shared.ring, ringMaterial);
    ring.position.y = 0.05;
    ring.renderOrder = 2;
    ring.visible = false;
    group.add(ring);
    this.scene.add(group);

    return {
      id: enemy.id, visual: enemy.visual, group, procedural, ring, ringMaterial,
      flash: new EmissiveFlash(procedural), stalker, mixer: null, actions: new Map(),
      activeAnimation: '', attackRemaining: 0, deathHold: 0, telegraphTime: 0, gait: 0,
      prevX: enemy.x, prevZ: enemy.z, recoil: 0, wasDead: enemy.dead,
    };
  }

  /** Swap every skeleton's procedural stand-in for its own GLB clone. */
  installEnemyModel(assets: AssetManager): boolean {
    if (!assets.isInstalled('skeleton_warrior_future')) return false;
    let installed = false;
    for (const view of this.views.values()) {
      if (view.visual !== 'skeleton') continue;
      const model = assets.instantiateModel('skeleton_warrior_future');
      if (!model) return installed;
      repairInvisibleMaskMaterials(model.root);
      // SkeletonUtils.clone shares template materials; clone them so flashes stay per instance.
      model.root.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (!mesh.isMesh) return;
        const own = (m: THREE.Material) => {
          const copy = m.clone();
          this.materials.push(copy);
          return copy;
        };
        mesh.material = Array.isArray(mesh.material) ? mesh.material.map(own) : own(mesh.material);
      });
      if (!fitModelToBounds(model.root, { targetHeight: 1.8 })) return installed;
      view.group.add(model.root);
      view.procedural.visible = false;
      view.flash = new EmissiveFlash(model.root);
      if (model.animations.length > 0) {
        view.mixer = new THREE.AnimationMixer(model.root);
        for (const clip of model.animations) {
          const action = view.mixer.clipAction(clip);
          if (/attack|melee|swing|death|die/i.test(clip.name)) {
            action.loop = THREE.LoopOnce;
            action.clampWhenFinished = true;
          }
          view.actions.set(clip.name, action);
        }
        this.playAnimation(view, /idle|stand/i);
      }
      installed = true;
    }
    return installed;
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

  /** Player blade connected: flash that enemy and burst sparks at its chest. */
  enemyHit(enemyId: string, x: number, y: number, z: number): void {
    const view = this.views.get(enemyId);
    view?.flash.trigger(0xb01818, 0.22);
    if (view) view.recoil = RECOIL_SEC;
    this.burstSparks(x, y + (view?.visual === 'briar_stalker' ? 0.8 : 1.1), z, 0xffc070);
  }

  /** Enemy strike landed on the hero; blocked hits spark without the red flash. */
  heroHit(position: THREE.Vector3, blocked: boolean): void {
    if (!blocked) this.heroFlash?.trigger(0xa01010, 0.25);
    // Blocks read as a bright steel clash: bigger, faster sparks.
    this.burstSparks(position.x, position.y + 1.15, position.z, blocked ? 0xfff0b0 : 0xff5030, blocked ? 1.5 : 1);
  }

  private burstSparks(x: number, y: number, z: number, hex: number, intensity = 1): void {
    this.sparkMaterial.size = 0.09 * intensity;
    for (let i = 0; i < SPARK_COUNT; i++) {
      this.sparkPositions.set([x, y, z], i * 3);
      const angle = Math.random() * Math.PI * 2;
      const speed = (1.5 + Math.random() * 2.5) * intensity;
      this.sparkVelocities.set([Math.cos(angle) * speed, 1 + Math.random() * 2.5, Math.sin(angle) * speed], i * 3);
    }
    this.sparkMaterial.color.setHex(hex);
    this.sparkLife = 0.35;
    this.sparks.visible = true;
  }

  private deathBurst(state: EnemyPresentation): void {
    this.burstSparks(state.x, state.y + 0.5, state.z, 0xb8a27a, 0.8);
    this.dustRing.position.set(state.x, state.y + 0.05, state.z);
    this.dustLife = DUST_SEC;
    this.dustRing.visible = true;
  }

  private updateDust(dt: number): void {
    if (this.dustLife <= 0) return;
    this.dustLife = Math.max(0, this.dustLife - dt);
    const t = 1 - this.dustLife / DUST_SEC;
    this.dustRing.scale.setScalar(0.5 + t * 1.8);
    this.dustMaterial.opacity = 0.45 * (1 - t);
    this.dustRing.visible = this.dustLife > 0;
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

  private sync(view: EnemyView, state: EnemyPresentation): void {
    view.group.position.set(state.x, state.y, state.z);
    view.group.rotation.y = state.yaw;
    // Let the clamped death clip finish even if gameplay hides the enemy sooner.
    view.group.visible = state.alive || view.deathHold > 0;
  }

  private playAnimation(view: EnemyView, pattern: RegExp, timeScale = 1): THREE.AnimationAction | null {
    if (!view.mixer) return null;
    const found = [...view.actions.entries()].find(([name]) => pattern.test(name));
    if (!found || found[0] === view.activeAnimation) return null;
    const previous = view.actions.get(view.activeAnimation);
    const next = found[1];
    next.timeScale = timeScale;
    next.reset().fadeIn(0.15).play();
    previous?.fadeOut(0.15);
    view.activeAnimation = found[0];
    return next;
  }

  private animateSkeleton(view: EnemyView, dt: number, state: EnemyPresentation, moving: boolean): void {
    view.attackRemaining = Math.max(0, view.attackRemaining - dt);
    if (state.dead) {
      const death = this.playAnimation(view, /death|die/i);
      if (death) view.deathHold = death.getClip().duration + 0.6;
    } else if (state.telegraphing && view.attackRemaining === 0) {
      const clip = [...view.actions.values()].find((a) => /attack|melee|swing/i.test(a.getClip().name))?.getClip();
      const scale = clip ? clip.duration * ENEMY_ATTACK_IMPACT_FRACTION / ENEMY_WINDUP_SEC : 1;
      const attack = this.playAnimation(view, /attack|melee|swing/i, scale);
      if (attack) view.attackRemaining = attack.getClip().duration / scale;
    } else if (view.attackRemaining > 0) {
      // Finish the follow-through instead of snapping to idle at the strike.
    } else if (moving) {
      this.playAnimation(view, /walk|run/i);
    } else {
      this.playAnimation(view, /idle|stand/i);
    }
    view.mixer?.update(dt);
  }

  /** Procedural gait, crouch on windup, stretch on lunge, topple on death. */
  private animateStalker(rig: StalkerRig, view: EnemyView, dt: number, state: EnemyPresentation, speed: number): void {
    const ease = 1 - Math.exp(-dt * 14);
    view.gait += dt * (4 + speed * 2.2);
    const stride = Math.min(1, speed / 3) * 0.75;
    rig.legs.forEach((leg, i) => {
      const phase = i === 0 || i === 3 ? 0 : Math.PI;
      leg.rotation.x = state.dead ? 0.9 : state.lunging ? (i < 2 ? -0.9 : 0.8) : Math.sin(view.gait + phase) * stride;
    });
    rig.tail.rotation.y = Math.sin(this.elapsed * 3) * 0.25;
    const crouch = state.telegraphing ? -0.14 : 0;
    const pitch = state.telegraphing ? 0.18 : state.lunging ? -0.22 : 0;
    rig.rig.position.y += ((state.dead ? -0.45 : crouch) - rig.rig.position.y) * ease;
    rig.rig.rotation.x += (pitch - rig.rig.rotation.x) * ease;
    rig.rig.rotation.z += ((state.dead ? Math.PI / 2 : 0) - rig.rig.rotation.z) * (1 - Math.exp(-dt * 6));
  }

  update(dt: number, enemies: EnemyPresentation[], loot: LootPresentation[]): void {
    this.elapsed += dt;
    for (const state of enemies) {
      const view = this.views.get(state.id);
      if (!view) continue;
      const distanceMoved = Math.hypot(state.x - view.prevX, state.z - view.prevZ);
      const speed = dt > 0 ? distanceMoved / dt : 0;
      view.deathHold = Math.max(0, view.deathHold - dt);
      if (view.stalker) this.animateStalker(view.stalker, view, dt, state, speed);
      else this.animateSkeleton(view, dt, state, state.engaged && distanceMoved > dt * 0.35);
      view.prevX = state.x;
      view.prevZ = state.z;
      this.sync(view, state);
      if (view.recoil > 0) {
        // Brief shove away from the facing direction plus a squash: sells the hit without physics.
        view.recoil = Math.max(0, view.recoil - dt);
        const k = Math.sin((view.recoil / RECOIL_SEC) * Math.PI);
        view.group.position.x -= Math.sin(state.yaw) * 0.16 * k;
        view.group.position.z -= Math.cos(state.yaw) * 0.16 * k;
        view.group.scale.set(1 + 0.05 * k, 1 - 0.07 * k, 1 + 0.05 * k);
      }
      if (state.dead && !view.wasDead) this.deathBurst(state);
      view.wasDead = state.dead;
      view.telegraphTime = state.telegraphing ? view.telegraphTime + dt : 0;
      view.ring.visible = state.telegraphing;
      if (state.telegraphing) {
        // Fast pulse that tightens toward the strike.
        view.ringMaterial.opacity = 0.55 + 0.35 * Math.sin(view.telegraphTime * 22);
        view.ring.scale.setScalar(Math.max(0.75, 1.25 - view.telegraphTime * 0.9));
      }
      view.flash.update(dt);
    }
    this.syncLoot(loot);
    this.heroFlash?.update(dt);
    this.updateSparks(dt);
    this.updateDust(dt);
    this.slashTime = Math.max(0, this.slashTime - dt);
    if (this.slashTime === 0) this.swordSlash.visible = false;
  }

  /** Floating, spinning pickups; created on drop, removed once collected. */
  private syncLoot(loot: LootPresentation[]): void {
    const live = new Set<string>();
    for (const drop of loot) {
      live.add(drop.id);
      let mesh = this.lootViews.get(drop.id);
      if (!mesh) {
        const color = LOOT_COLORS[drop.itemId] ?? 0xe6b85c;
        const material = new THREE.MeshStandardMaterial({
          color, emissive: color, emissiveIntensity: 0.55, roughness: 0.4, metalness: drop.kind === 'quest' ? 0.5 : 0.1,
        });
        this.materials.push(material);
        mesh = new THREE.Mesh(drop.kind === 'potion' ? this.shared.potion : this.shared.relic, material);
        mesh.name = `Loot_${drop.id}`;
        mesh.castShadow = true;
        this.lootViews.set(drop.id, mesh);
        this.scene.add(mesh);
      }
      mesh.position.set(drop.x, drop.y + 0.55 + Math.sin(this.elapsed * 2.6) * 0.08, drop.z);
      mesh.rotation.y = this.elapsed * 1.8;
    }
    for (const [id, mesh] of this.lootViews) {
      if (live.has(id)) continue;
      mesh.removeFromParent();
      this.lootViews.delete(id);
    }
  }

  dispose(): void {
    for (const view of this.views.values()) {
      view.mixer?.stopAllAction();
      view.group.removeFromParent();
    }
    this.views.clear();
    for (const mesh of this.lootViews.values()) mesh.removeFromParent();
    this.lootViews.clear();
    this.swordSlash.removeFromParent();
    this.sparks.removeFromParent();
    this.dustRing.removeFromParent();
    for (const geometry of this.geometries) geometry.dispose();
    for (const material of this.materials) material.dispose();
  }
}
