import * as THREE from 'three';
import { INTERACTION_CONFIG } from '../config/constants';
import {
  INTERACTABLES,
  InteractableDefinition,
  REGIONS,
  RegionDefinition,
} from '../config/worldData';
import { WorldEventBus } from '../core/EventBus';
import { getTerrainHeight } from '../world/Terrain';

export class InteractionSystem {
  focused: InteractableDefinition | null = null;
  currentRegion: RegionDefinition | null = null;

  private items: InteractableDefinition[] = [...INTERACTABLES];

  private highlightGroup = new THREE.Group();
  private ringMesh: THREE.Mesh;
  private beaconMesh: THREE.Mesh;
  private ringMat: THREE.MeshBasicMaterial;
  private beaconMat: THREE.MeshBasicMaterial;
  private ringScale = 0;
  private worldRef: { setFocusedDoorId?: (id: string | null) => void } | null = null;

  constructor(scene: THREE.Scene) {
    const worldGroup = scene.children.find((c) => c.name === 'ValeOfEldermereWorld');
    if (worldGroup && worldGroup.userData.worldBuilder) {
      this.worldRef = worldGroup.userData.worldBuilder as { setFocusedDoorId?: (id: string | null) => void };
    }
    // Subtle golden selection ring & floating diamond marker over active interactable
    const ringGeo = new THREE.RingGeometry(0.85, 1.05, 28);
    ringGeo.rotateX(-Math.PI / 2);
    this.ringMat = new THREE.MeshBasicMaterial({
      color: 0xe6b85c,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.ringMesh = new THREE.Mesh(ringGeo, this.ringMat);

    const beaconGeo = new THREE.OctahedronGeometry(0.18, 0);
    this.beaconMat = new THREE.MeshBasicMaterial({
      color: 0xffdf99,
      transparent: true,
      opacity: 0.85,
    });
    this.beaconMesh = new THREE.Mesh(beaconGeo, this.beaconMat);
    this.beaconMesh.position.y = 2.65;

    this.highlightGroup.add(this.ringMesh, this.beaconMesh);
    this.highlightGroup.visible = false;
    scene.add(this.highlightGroup);
  }

  /** Register runtime interactables (e.g. NPCs) alongside the static world list. */
  addInteractables(items: readonly InteractableDefinition[]): void {
    this.items.push(...items);
  }

  update(
    dt: number,
    elapsed: number,
    playerPos: THREE.Vector3,
    events: WorldEventBus,
  ): void {
    // 1. Proximity search for closest interactable
    let best: InteractableDefinition | null = null;
    let bestDistSq = Infinity;

    for (let i = 0; i < this.items.length; i++) {
      const item = this.items[i];
      const rad = item.radius ?? INTERACTION_CONFIG.DEFAULT_RADIUS;
      const dx = playerPos.x - item.x;
      const dz = playerPos.z - item.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < rad * rad && dSq < bestDistSq) {
        bestDistSq = dSq;
        best = item;
      }
    }

    if (best !== this.focused) {
      this.focused = best;
      this.worldRef?.setFocusedDoorId?.(best?.action === 'toggle_door' ? best.id : null);
      events.emit('interactableFocused', { interactable: best });
    }

    // Animate 3D visual indicator on focused interactable
    const targetScale = best ? 1.0 : 0.0;
    this.ringScale = THREE.MathUtils.lerp(this.ringScale, targetScale, 1 - Math.exp(-dt * 12));
    if (best && this.ringScale > 0.02) {
      const groundY = getTerrainHeight(best.x, best.z);
      this.highlightGroup.visible = true;
      this.highlightGroup.position.set(best.x, groundY + 0.14, best.z);
      const pulse = 1 + Math.sin(elapsed * INTERACTION_CONFIG.HIGHLIGHT_RING_SPEED) * 0.07;
      this.ringMesh.scale.setScalar(this.ringScale * pulse);
      this.ringMesh.rotation.z = elapsed * 0.55;
      this.beaconMesh.position.y = 2.55 + Math.sin(elapsed * 2.4) * 0.16;
      this.beaconMesh.rotation.y = elapsed * 1.4;
      this.beaconMesh.scale.setScalar(this.ringScale);
    } else {
      this.highlightGroup.visible = false;
    }

    // 2. Determine active region by priority & radius
    let matchedRegion: RegionDefinition | null = null;
    let bestPriority = -1;
    let bestRegDistSq = Infinity;

    for (let i = 0; i < REGIONS.length; i++) {
      const reg = REGIONS[i];
      const dx = playerPos.x - reg.x;
      const dz = playerPos.z - reg.z;
      const dSq = dx * dx + dz * dz;
      if (dSq <= reg.radius * reg.radius) {
        if (
          reg.priority > bestPriority ||
          (reg.priority === bestPriority && dSq < bestRegDistSq)
        ) {
          bestPriority = reg.priority;
          bestRegDistSq = dSq;
          matchedRegion = reg;
        }
      }
    }

    if (matchedRegion && matchedRegion.id !== this.currentRegion?.id) {
      const prevId = this.currentRegion?.id ?? null;
      this.currentRegion = matchedRegion;
      events.emit('regionEntered', { region: matchedRegion, previousId: prevId });
    } else if (!matchedRegion && this.currentRegion !== null) {
      this.currentRegion = null;
    }
  }

  dispose(): void {
    this.ringMesh.geometry.dispose();
    this.ringMat.dispose();
    this.beaconMesh.geometry.dispose();
    this.beaconMat.dispose();
  }
}
