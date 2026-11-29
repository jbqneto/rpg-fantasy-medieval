import * as THREE from 'three';
import { PlayerAnimState } from '../config/constants';
import { MaterialLibrary } from '../rendering/MaterialLibrary';
import { repairInvisibleMaskMaterials } from '../assets/ModelPlacement';
import { CharacterAnimator, CharacterOverride } from './CharacterAnimator';

interface DustPuff {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
}

export class RangerModel {
  readonly group = new THREE.Group();
  readonly bodyRig = new THREE.Group();
  readonly shadowPlane: THREE.Mesh;

  private externalMount = new THREE.Group();
  /** Hand socket for the GLB hero; blade along socket +Y, rotated into a fist grip. */
  readonly weaponSocket = new THREE.Object3D();
  private usingExternalModel = false;
  private animator: CharacterAnimator;

  private torsoPivot = new THREE.Group();
  private headPivot = new THREE.Group();
  private capePivot = new THREE.Group();
  private leftLegPivot = new THREE.Group();
  private rightLegPivot = new THREE.Group();
  private leftArmPivot = new THREE.Group();
  private rightArmPivot = new THREE.Group();

  private geometries: THREE.BufferGeometry[] = [];
  private localMaterials: THREE.Material[] = [];

  private landSquash = 0;
  private bumpFeedback = 0;

  // Reusable dust puff pool (zero per-frame allocations)
  private dustPool: DustPuff[] = [];
  private dustGroup = new THREE.Group();

  constructor(materials: MaterialLibrary) {
    this.group.name = 'HoodedRanger';
    this.bodyRig.name = 'BodyRig';
    this.torsoPivot.name = 'TorsoPivot';
    this.headPivot.name = 'HeadPivot';
    this.capePivot.name = 'CapePivot';
    this.leftLegPivot.name = 'LeftLegPivot';
    this.rightLegPivot.name = 'RightLegPivot';
    this.leftArmPivot.name = 'LeftArmPivot';
    this.rightArmPivot.name = 'RightArmPivot';
    this.externalMount.name = 'ExternalHeroMount';
    this.weaponSocket.name = 'WeaponSocket';
    // Mid-palm (MiddleHand.R sits at bone-local y≈0.26); +90° Z turns the blade from
    // "along the fingers" to "out of the fist": forward at rest, upright in sword idles.
    this.weaponSocket.position.set(0, 0.13, 0);
    this.weaponSocket.rotation.set(0, 0, Math.PI / 2);

    this.group.add(this.bodyRig);
    this.group.add(this.externalMount);

    // Calibrated Ranger Materials (varied roughness & metalness across leather, wool cloak, metal pauldron, yew wood)
    const cloakMat = this.regMat(
      new THREE.MeshStandardMaterial({ color: 0x26332c, roughness: 0.92, metalness: 0.02, side: THREE.DoubleSide }),
    );
    const hoodMat = this.regMat(
      new THREE.MeshStandardMaterial({ color: 0x1f2a24, roughness: 0.9, metalness: 0.02 }),
    );
    const leatherMat = this.regMat(
      new THREE.MeshStandardMaterial({ color: 0x453123, roughness: 0.68, metalness: 0.08 }),
    );
    const darkLeatherMat = this.regMat(
      new THREE.MeshStandardMaterial({ color: 0x2b1e15, roughness: 0.6, metalness: 0.1 }),
    );
    const pauldronMat = this.regMat(
      new THREE.MeshStandardMaterial({ color: 0x7b634b, roughness: 0.28, metalness: 0.85 }),
    );
    const faceShadowMat = this.regMat(
      new THREE.MeshStandardMaterial({ color: 0x1a1715, roughness: 0.95, metalness: 0.0 }),
    );
    const yewWoodMat = this.regMat(
      new THREE.MeshStandardMaterial({ color: 0x784f2c, roughness: 0.58, metalness: 0.05 }),
    );
    const fletchMat = this.regMat(
      new THREE.MeshStandardMaterial({ color: 0xd9cbb2, roughness: 0.85, metalness: 0.0 }),
    );

    // 1. Grounded radial contact shadow
    const shadowGeo = this.regGeo(new THREE.PlaneGeometry(1.35, 1.35));
    shadowGeo.rotateX(-Math.PI / 2);
    this.shadowPlane = new THREE.Mesh(shadowGeo, materials.contactShadow);
    this.shadowPlane.position.y = 0.03;
    this.group.add(this.shadowPlane);

    // 2. Legs (Hip pivots at y = 0.88, boot soles touch y = 0.0)
    const thighGeo = this.regGeo(new THREE.CapsuleGeometry(0.115, 0.34, 4, 8));
    const bootGeo = this.regGeo(new THREE.CylinderGeometry(0.105, 0.115, 0.44, 8));
    const footGeo = this.regGeo(new THREE.BoxGeometry(0.16, 0.11, 0.28));

    const buildLeg = (pivot: THREE.Group, xOffset: number) => {
      pivot.position.set(xOffset, 0.88, 0);
      const thigh = new THREE.Mesh(thighGeo, darkLeatherMat);
      thigh.position.set(0, -0.22, 0);
      thigh.castShadow = true;
      const boot = new THREE.Mesh(bootGeo, leatherMat);
      boot.position.set(0, -0.6, 0);
      boot.castShadow = true;
      const foot = new THREE.Mesh(footGeo, darkLeatherMat);
      foot.position.set(0, -0.82, 0.06);
      foot.castShadow = true;
      pivot.add(thigh, boot, foot);
      this.bodyRig.add(pivot);
    };
    buildLeg(this.leftLegPivot, -0.14);
    buildLeg(this.rightLegPivot, 0.14);

    // 3. Torso, Belted Leather Cuirass, Satchel & Pauldrons
    this.torsoPivot.position.set(0, 0.88, 0);
    this.bodyRig.add(this.torsoPivot);

    const tunicGeo = this.regGeo(new THREE.CylinderGeometry(0.24, 0.21, 0.62, 10));
    const tunic = new THREE.Mesh(tunicGeo, leatherMat);
    tunic.position.set(0, 0.32, 0);
    tunic.scale.set(1.08, 1, 0.78);
    tunic.castShadow = true;
    this.torsoPivot.add(tunic);

    // Waist belt, brass buckle & side satchel
    const beltGeo = this.regGeo(new THREE.CylinderGeometry(0.225, 0.228, 0.1, 10));
    const belt = new THREE.Mesh(beltGeo, darkLeatherMat);
    belt.position.set(0, 0.08, 0);
    belt.scale.set(1.08, 1, 0.8);
    const buckleGeo = this.regGeo(new THREE.BoxGeometry(0.1, 0.11, 0.05));
    const buckle = new THREE.Mesh(buckleGeo, materials.bronzeTrim);
    buckle.position.set(0, 0.08, 0.18);
    const satchelGeo = this.regGeo(new THREE.BoxGeometry(0.13, 0.18, 0.16));
    const satchel = new THREE.Mesh(satchelGeo, leatherMat);
    satchel.position.set(0.24, 0.02, -0.02);
    this.torsoPivot.add(belt, buckle, satchel);

    // Draped shoulder mantle & burnished metal left pauldron
    const mantleGeo = this.regGeo(new THREE.CylinderGeometry(0.26, 0.34, 0.22, 10));
    const mantle = new THREE.Mesh(mantleGeo, cloakMat);
    mantle.position.set(0, 0.56, -0.01);
    mantle.scale.set(1.12, 1, 0.86);
    mantle.castShadow = true;
    this.torsoPivot.add(mantle);

    const pauldronGeo = this.regGeo(new THREE.SphereGeometry(0.165, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.65));
    const leftPauldron = new THREE.Mesh(pauldronGeo, pauldronMat);
    leftPauldron.position.set(-0.31, 0.57, 0);
    leftPauldron.rotation.z = 0.42;
    leftPauldron.castShadow = true;
    this.torsoPivot.add(leftPauldron);

    const rightGuard = new THREE.Mesh(pauldronGeo, darkLeatherMat);
    rightGuard.position.set(0.3, 0.56, 0);
    rightGuard.scale.set(0.88, 0.82, 0.88);
    rightGuard.rotation.z = -0.35;
    rightGuard.castShadow = true;
    this.torsoPivot.add(rightGuard);

    // 4. Sculpted Deep Hood & Head
    this.headPivot.position.set(0, 0.67, 0.01);
    this.torsoPivot.add(this.headPivot);

    const headGeo = this.regGeo(new THREE.SphereGeometry(0.145, 10, 10));
    const head = new THREE.Mesh(headGeo, faceShadowMat);
    head.position.set(0, 0.13, 0.02);
    const hoodOuterGeo = this.regGeo(new THREE.SphereGeometry(0.2, 12, 10));
    const hoodOuter = new THREE.Mesh(hoodOuterGeo, hoodMat);
    hoodOuter.position.set(0, 0.15, -0.02);
    hoodOuter.scale.set(1.0, 1.08, 1.15);
    hoodOuter.castShadow = true;
    const hoodTipGeo = this.regGeo(new THREE.ConeGeometry(0.13, 0.34, 8));
    const hoodTip = new THREE.Mesh(hoodTipGeo, hoodMat);
    hoodTip.position.set(0, 0.18, -0.22);
    hoodTip.rotation.x = -Math.PI * 0.42;
    hoodTip.castShadow = true;
    this.headPivot.add(head, hoodOuter, hoodTip);

    // 5. Flowing Ranger Cloak Cape
    this.capePivot.position.set(0, 0.6, -0.17);
    this.torsoPivot.add(this.capePivot);

    const capeShape = new THREE.Shape();
    capeShape.moveTo(-0.24, 0);
    capeShape.lineTo(0.24, 0);
    capeShape.lineTo(0.36, -0.96);
    capeShape.lineTo(0.0, -1.04);
    capeShape.lineTo(-0.36, -0.96);
    capeShape.closePath();
    const capeGeo = this.regGeo(new THREE.ShapeGeometry(capeShape, 4));
    const capeMesh = new THREE.Mesh(capeGeo, cloakMat);
    capeMesh.castShadow = true;
    capeMesh.receiveShadow = true;
    this.capePivot.add(capeMesh);

    // 6. Articulated Arms with Leather Bracers
    const upperArmGeo = this.regGeo(new THREE.CapsuleGeometry(0.075, 0.28, 4, 8));
    const bracerGeo = this.regGeo(new THREE.CylinderGeometry(0.068, 0.06, 0.28, 8));

    const buildArm = (pivot: THREE.Group, xOffset: number) => {
      pivot.position.set(xOffset, 0.56, 0);
      const upper = new THREE.Mesh(upperArmGeo, cloakMat);
      upper.position.set(0, -0.18, 0);
      upper.castShadow = true;
      const lower = new THREE.Mesh(bracerGeo, darkLeatherMat);
      lower.position.set(0, -0.44, 0.03);
      lower.rotation.x = -0.18;
      lower.castShadow = true;
      pivot.add(upper, lower);
      this.torsoPivot.add(pivot);
    };
    buildArm(this.leftArmPivot, -0.32);
    buildArm(this.rightArmPivot, 0.32);

    // 7. Recurve Bow & Fletched Quiver Slung Diagonally Across the Back
    const gearGroup = new THREE.Group();
    gearGroup.position.set(0, 0.36, -0.21);
    this.torsoPivot.add(gearGroup);

    const bowCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.34, 0.58, -0.05),
      new THREE.Vector3(-0.18, 0.34, -0.12),
      new THREE.Vector3(0.0, 0.0, -0.04),
      new THREE.Vector3(0.18, -0.34, -0.12),
      new THREE.Vector3(0.34, -0.58, -0.05),
    ]);
    const bowGeo = this.regGeo(new THREE.TubeGeometry(bowCurve, 18, 0.024, 6, false));
    const bowMesh = new THREE.Mesh(bowGeo, yewWoodMat);
    bowMesh.castShadow = true;
    gearGroup.add(bowMesh);

    // Bowstring
    const stringGeo = this.regGeo(new THREE.CylinderGeometry(0.005, 0.005, 1.32, 4));
    const stringMesh = new THREE.Mesh(stringGeo, fletchMat);
    stringMesh.position.set(0, 0, -0.04);
    stringMesh.rotation.z = Math.atan2(0.68, 1.16);
    gearGroup.add(stringMesh);

    // Leather Quiver + 3 Fletched Arrows
    const quiverGeo = this.regGeo(new THREE.CylinderGeometry(0.072, 0.058, 0.56, 8));
    const quiver = new THREE.Mesh(quiverGeo, leatherMat);
    quiver.position.set(0.12, 0.04, -0.02);
    quiver.rotation.z = -0.32;
    quiver.castShadow = true;
    gearGroup.add(quiver);

    const arrowGeo = this.regGeo(new THREE.CylinderGeometry(0.01, 0.01, 0.24, 5));
    for (let i = -1; i <= 1; i++) {
      const arrow = new THREE.Mesh(arrowGeo, fletchMat);
      arrow.position.set(0.2 + i * 0.028, 0.34, -0.02 + Math.abs(i) * 0.015);
      arrow.rotation.z = -0.32 + i * 0.06;
      gearGroup.add(arrow);
    }

    // 8. Footstep & Landing Dust Puff Pool
    const puffGeo = this.regGeo(new THREE.DodecahedronGeometry(0.14, 0));
    for (let i = 0; i < 12; i++) {
      const mat = this.regMat(
        new THREE.MeshBasicMaterial({
          color: 0xd8cbb4,
          transparent: true,
          opacity: 0,
          depthWrite: false,
        }),
      );
      const mesh = new THREE.Mesh(puffGeo, mat);
      mesh.visible = false;
      this.dustGroup.add(mesh);
      this.dustPool.push({
        mesh,
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 0.45,
      });
    }

    // 9. Initialize Three.js AnimationMixer state machine bound to the named pivots
    this.animator = new CharacterAnimator(this.group);
  }

  /**
   * Seamlessly upgrades the visual rig to an external GLB character (e.g. KayKit Adventurers)
   * while preserving the exact same AnimationMixer state machine contract.
   */
  /** Mirror CombatSystem's player action with a one-shot clip (null = locomotion). */
  setCombatAction(kind: CharacterOverride | null, durationSec?: number): void {
    this.animator.setOverride(kind, durationSec);
  }

  attachExternalModel(root: THREE.Object3D, externalClips: THREE.AnimationClip[]): void {
    repairInvisibleMaskMaterials(root);
    this.weaponSocket.removeFromParent();
    this.externalMount.clear();
    this.externalMount.add(root);
    this.bodyRig.visible = false;
    this.usingExternalModel = true;

    this.animator.dispose();
    this.animator = new CharacterAnimator(root, externalClips);
  }

  /**
   * Parent a weapon GLB to the hero's right hand. three.js strips dots from node
   * names, so Quaternius "Palm.R" is "PalmR". Returns false (no weapon shown) when
   * no GLB hero is attached or the rig has no known hand bone.
   */
  attachWeapon(weapon: THREE.Object3D): boolean {
    const hero = this.externalMount.children[0];
    const hand = hero && ['PalmR', 'MiddleHandR', 'RightHand']
      .map((name) => hero.getObjectByName(name))
      .find((bone) => bone !== undefined);
    if (!hand) {
      console.warn('[Assets] Hero rig has no right-hand bone; weapon not attached.');
      return false;
    }
    repairInvisibleMaskMaterials(weapon);
    // AssetManager grounds templates by their AABB; the grip sits at the GLB origin.
    weapon.position.set(0, 0, 0);
    this.weaponSocket.clear();
    this.weaponSocket.add(weapon);
    hand.add(this.weaponSocket);
    return true;
  }

  attachEffectsToScene(scene: THREE.Scene): void {
    scene.add(this.dustGroup);
  }

  spawnDust(worldPos: THREE.Vector3, count: number, spread = 1.0): void {
    let spawned = 0;
    for (let i = 0; i < this.dustPool.length && spawned < count; i++) {
      const p = this.dustPool[i];
      if (p.life <= 0) {
        p.life = p.maxLife;
        p.mesh.visible = true;
        p.mesh.position.set(
          worldPos.x + (Math.random() - 0.5) * 0.4 * spread,
          worldPos.y + 0.08,
          worldPos.z + (Math.random() - 0.5) * 0.4 * spread,
        );
        p.mesh.scale.setScalar(0.55 + Math.random() * 0.5);
        p.vel.set(
          (Math.random() - 0.5) * 1.4 * spread,
          0.65 + Math.random() * 0.85,
          (Math.random() - 0.5) * 1.4 * spread,
        );
        spawned++;
      }
    }
  }

  triggerLandingSquash(impactSpeed: number): void {
    this.landSquash = Math.min(0.24, impactSpeed * 0.025);
    this.animator.triggerLanding();
  }

  triggerCollisionBump(): void {
    this.bumpFeedback = 0.16;
  }

  updateAnimation(
    dt: number,
    state: PlayerAnimState,
    speedNorm: number,
    groundDistance: number,
  ): void {
    // Decay landing squash & collision bump feedback smoothly
    this.landSquash = THREE.MathUtils.lerp(this.landSquash, 0, 1 - Math.exp(-dt * 10));
    this.bumpFeedback = THREE.MathUtils.lerp(this.bumpFeedback, 0, 1 - Math.exp(-dt * 14));

    // Advance Three.js AnimationMixer state machine (6 blended states)
    this.animator.setState(state, speedNorm);
    this.animator.update(dt);

    // Secondary squash & bump feedback on active rig root
    const activeRoot = this.usingExternalModel ? this.externalMount : this.bodyRig;
    const squashY = 1 - this.landSquash;
    const stretchXZ = 1 + this.landSquash * 0.45;
    activeRoot.scale.set(stretchXZ, squashY, stretchXZ);
    activeRoot.rotation.x = -this.bumpFeedback * 0.45;

    // Grounded contact shadow tracks terrain directly below ranger during jumps
    this.shadowPlane.position.y = Math.max(-groundDistance + 0.03, -4.0);
    const shadowScale = Math.max(0.45, 1.0 - groundDistance * 0.14);
    this.shadowPlane.scale.setScalar(shadowScale);

    // Update dust puff pool
    for (let i = 0; i < this.dustPool.length; i++) {
      const p = this.dustPool[i];
      if (p.life > 0) {
        p.life -= dt;
        if (p.life <= 0) {
          p.mesh.visible = false;
        } else {
          p.mesh.position.addScaledVector(p.vel, dt);
          p.vel.multiplyScalar(0.94);
          const t = p.life / p.maxLife;
          p.mesh.scale.addScalar(dt * 0.85);
          (p.mesh.material as THREE.MeshBasicMaterial).opacity = t * 0.42;
        }
      }
    }
  }

  private regGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.geometries.push(g);
    return g;
  }

  private regMat<T extends THREE.Material>(m: T): T {
    this.localMaterials.push(m);
    return m;
  }

  dispose(): void {
    this.animator.dispose();
    for (const g of this.geometries) g.dispose();
    for (const m of this.localMaterials) m.dispose();
  }
}
