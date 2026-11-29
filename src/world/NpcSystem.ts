import * as THREE from 'three';
import { AssetManager } from '../assets/AssetManager';
import { fitModelToBounds, repairInvisibleMaskMaterials } from '../assets/ModelPlacement';
import { FUTURE_NPC_ANCHORS, FutureNpcAnchor, InteractableDefinition } from '../config/worldData';
import type { CollisionSystem } from '../core/CollisionSystem';

const LOOK_RANGE = 6;
const MAX_LOOK_TURN = Math.PI * 0.45;
const TURN_RATE = 4;
const COLLIDER_RADIUS = 0.35;
const TALK_RADIUS = 2.4;

interface NpcProfile {
  name: string;
  title: string;
  armorTint: number;
  height: number;
  description: string;
}

/** Oakhaven residents keyed by FUTURE_NPC_ANCHORS id. P2-06 adds quest choices. */
const OAKHAVEN_PROFILES: Record<string, NpcProfile> = {
  npc_innkeeper: {
    name: 'Bryn Ashworth',
    title: 'Bryn Ashworth, Keeper of the Hearth & Stag',
    armorTint: 0x7a4a2a,
    height: 1.74,
    description:
      '"Mind the mud on your boots, traveler. Stew is hot and the ale is honest. If you hear rattling bones from the Mossgate road at night, it is not the wind — ask the warden."',
  },
  npc_smith: {
    name: 'Garrick Ironoak',
    title: 'Garrick Ironoak, Village Smith',
    armorTint: 0x3b3f45,
    height: 1.86,
    description:
      '"That blade of yours has seen use. Bring me iron from the ruins and I will put a proper edge on it. The skeleton guards out there wear old Eldermere steel — good metal, poor owners."',
  },
  npc_warden: {
    name: 'Warden Elise Marrow',
    title: 'Warden Elise Marrow, Oakhaven Watch',
    armorTint: 0x2f4a3a,
    height: 1.78,
    description:
      '"The Hollowdeep dead walk past the Mossgate stones again. Watch their shoulders: they always draw back before the strike. Block, or step aside — never trade blows with a corpse."',
  },
};

/**
 * Yaw an NPC should face: turn toward a nearby player, clamped to ±maxTurn around
 * its authored facing so it never spins its back to the room; base facing otherwise.
 */
export function computeNpcLookYaw(
  baseYaw: number,
  npcX: number,
  npcZ: number,
  playerX: number,
  playerZ: number,
  range = LOOK_RANGE,
  maxTurn = MAX_LOOK_TURN,
): number {
  const dx = playerX - npcX;
  const dz = playerZ - npcZ;
  if (dx * dx + dz * dz > range * range) return baseYaw;
  const toPlayer = Math.atan2(dx, dz);
  const delta = Math.atan2(Math.sin(toPlayer - baseYaw), Math.cos(toPlayer - baseYaw));
  return baseYaw + THREE.MathUtils.clamp(delta, -maxTurn, maxTurn);
}

interface NpcInstance {
  anchor: FutureNpcAnchor;
  profile: NpcProfile;
  group: THREE.Group;
  fallback: THREE.Group;
  mixer: THREE.AnimationMixer | null;
}

/** Ambient townsfolk: visuals, compact colliders, look-at, and lore interactables. */
export class NpcSystem {
  readonly interactables: InteractableDefinition[] = [];
  private readonly npcs: NpcInstance[] = [];
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];

  constructor(private readonly scene: THREE.Scene, collisions: CollisionSystem) {
    for (const anchor of FUTURE_NPC_ANCHORS) {
      const profile = OAKHAVEN_PROFILES[anchor.id];
      if (!profile) continue; // e.g. npc_scholar belongs to a later milestone.
      const ground = collisions.getGroundInfo(anchor.x, anchor.z).height;
      const group = new THREE.Group();
      group.name = `Npc_${anchor.id}`;
      group.position.set(anchor.x, ground, anchor.z);
      group.rotation.y = anchor.facingY;
      const fallback = this.buildFallback(profile);
      group.add(fallback);
      scene.add(group);
      // Compact so players squeeze past; blocks the camera so it never clips through.
      collisions.addCylinder(`npc_${anchor.id}`, anchor.x, anchor.z, COLLIDER_RADIUS, ground, ground + profile.height, true);
      this.npcs.push({ anchor, profile, group, fallback, mixer: null });
      this.interactables.push({
        id: anchor.id,
        label: profile.name,
        title: profile.title,
        regionName: 'Oakhaven Village',
        category: 'Settlement',
        description: profile.description,
        x: anchor.x,
        z: anchor.z,
        radius: TALK_RADIUS,
        kind: 'plaque',
        action: 'lore',
      });
    }
  }

  /** Swap fallbacks for tinted clones of the installed knight GLB. */
  installModels(assets: AssetManager): void {
    for (const npc of this.npcs) {
      const model = assets.instantiateModel('adventurer_hero');
      if (!model) return;
      repairInvisibleMaskMaterials(model.root);
      if (!fitModelToBounds(model.root, { targetHeight: npc.profile.height })) return;
      this.tintArmor(model.root, npc.profile.armorTint);
      npc.group.add(model.root);
      npc.fallback.visible = false;

      const idle = model.animations.find((clip) => clip.name.split('|').pop() === 'Idle')
        ?? model.animations.find((clip) => /idle/i.test(clip.name));
      if (idle) {
        npc.mixer = new THREE.AnimationMixer(model.root);
        const action = npc.mixer.clipAction(idle);
        action.play();
        action.time = Math.random() * idle.duration; // De-sync the three idles.
      }
    }
  }

  update(dt: number, playerPos: THREE.Vector3): void {
    for (const npc of this.npcs) {
      const { anchor, group } = npc;
      const target = computeNpcLookYaw(anchor.facingY, anchor.x, anchor.z, playerPos.x, playerPos.z);
      const delta = Math.atan2(Math.sin(target - group.rotation.y), Math.cos(target - group.rotation.y));
      group.rotation.y += delta * (1 - Math.exp(-dt * TURN_RATE));
      npc.mixer?.update(dt);
    }
  }

  dispose(): void {
    for (const npc of this.npcs) {
      npc.mixer?.stopAllAction();
      this.scene.remove(npc.group);
    }
    for (const geometry of this.geometries) geometry.dispose();
    for (const material of this.materials) material.dispose();
  }

  /**
   * Clone every material: the template's are shared with the hero, whose hit flash
   * would otherwise light up the NPCs too. Only the armor gets the tint.
   */
  private tintArmor(root: THREE.Object3D, hex: number): void {
    root.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      const swap = (m: THREE.Material): THREE.Material => {
        const tinted = (m as THREE.MeshStandardMaterial).clone();
        if (m.name === 'Armor') tinted.color.setHex(hex);
        this.materials.push(tinted);
        return tinted;
      };
      mesh.material = Array.isArray(mesh.material) ? mesh.material.map(swap) : swap(mesh.material);
    });
  }

  private buildFallback(profile: NpcProfile): THREE.Group {
    const group = new THREE.Group();
    const body = new THREE.MeshStandardMaterial({ color: profile.armorTint, roughness: 0.85 });
    const skin = new THREE.MeshStandardMaterial({ color: 0xd9b48f, roughness: 0.7 });
    const torso = new THREE.CapsuleGeometry(0.26, profile.height - 0.85, 4, 10);
    const head = new THREE.SphereGeometry(0.2, 12, 10);
    this.geometries.push(torso, head);
    this.materials.push(body, skin);
    const torsoMesh = new THREE.Mesh(torso, body);
    torsoMesh.position.y = (profile.height - 0.4) / 2;
    const headMesh = new THREE.Mesh(head, skin);
    headMesh.position.y = profile.height - 0.2;
    torsoMesh.castShadow = headMesh.castShadow = true;
    group.add(torsoMesh, headMesh);
    return group;
  }
}
