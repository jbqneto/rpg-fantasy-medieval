import * as THREE from 'three';
import { QualityPreset } from '../config/constants';
import { VILLAGE_BUILDINGS } from '../config/worldData';
import { CollisionSystem } from '../core/CollisionSystem';
import { MaterialLibrary } from '../rendering/MaterialLibrary';
import {
  buildHighspireKeep,
  buildHollowdeepCavern,
  buildMossgateRuins,
  buildOldArchBridge,
  buildOverlookArchway,
  buildSunkenWatch,
  buildVillageBuilding,
  buildVillageFarm,
  InteractiveDoorHandle,
} from './ArchitectureBuilders';
import { EnvironmentProps } from './EnvironmentProps';
import { createTerrainMesh } from './Terrain';
import { WaterSystem } from './WaterSystem';

export class WorldBuilder {
  readonly root = new THREE.Group();
  readonly water: WaterSystem;
  readonly props: EnvironmentProps;

  private terrainMesh: THREE.Mesh;
  private collisions: CollisionSystem;
  private archGeometries: THREE.BufferGeometry[] = [];
  private tavernDoor: InteractiveDoorHandle | null = null;

  constructor(
    scene: THREE.Scene,
    materials: MaterialLibrary,
    collisions: CollisionSystem,
  ) {
    this.root.name = 'ValeOfEldermereWorld';
    this.collisions = collisions;

    // 1. Sculpted alpine valley terrain
    this.terrainMesh = createTerrainMesh(materials.terrain);
    this.root.add(this.terrainMesh);

    // 2. Mirror Tarn lake, Silverbrook river & Highspire Falls waterfall
    this.water = new WaterSystem(materials);
    this.root.add(this.water.group);

    // 3. Major Architectural Landmarks
    this.root.add(buildHighspireKeep(materials, collisions, this.archGeometries));
    this.root.add(buildOverlookArchway(materials, collisions, this.archGeometries));
    this.root.add(buildOldArchBridge(materials, collisions, this.archGeometries));
    this.root.add(buildMossgateRuins(materials, collisions, this.archGeometries));
    this.root.add(buildSunkenWatch(materials, collisions, this.archGeometries));
    this.root.add(buildHollowdeepCavern(materials, collisions, this.archGeometries));

    // 4. Oakhaven Village Buildings (Tavern with explorable interior, Blacksmith, Cottages, Stalls & Farm)
    const villageGroup = new THREE.Group();
    villageGroup.name = 'OakhavenVillage';
    for (const def of VILLAGE_BUILDINGS) {
      villageGroup.add(
        buildVillageBuilding(def, materials, collisions, this.archGeometries, (door) => {
          this.tavernDoor = door;
        }),
      );
    }
    villageGroup.add(buildVillageFarm(materials, collisions, this.archGeometries));
    this.root.add(villageGroup);

    // 5. Instanced Vegetation & Environmental Storytelling Props
    this.props = new EnvironmentProps(materials, collisions);
    this.root.add(this.props.group);

    scene.add(this.root);
  }

  toggleTavernDoor(): boolean {
    if (!this.tavernDoor) return false;
    this.tavernDoor.isOpen = !this.tavernDoor.isOpen;
    this.tavernDoor.targetAngle = this.tavernDoor.isOpen ? -Math.PI * 0.56 : 0;
    this.collisions.setColliderEnabled(this.tavernDoor.colliderId, !this.tavernDoor.isOpen);
    return this.tavernDoor.isOpen;
  }

  isTavernDoorOpen(): boolean {
    return this.tavernDoor?.isOpen ?? false;
  }

  applyQuality(preset: QualityPreset): void {
    this.props.applyQuality(preset);
    this.water.setParticleRatio(preset.particleRatio);
  }

  update(dt: number, elapsed: number, lanternBoost: number, wispBoost: number): void {
    this.water.update(elapsed);
    this.props.update(elapsed, lanternBoost, wispBoost);

    if (this.tavernDoor) {
      this.tavernDoor.currentAngle = THREE.MathUtils.lerp(
        this.tavernDoor.currentAngle,
        this.tavernDoor.targetAngle,
        1 - Math.exp(-dt * 8.5),
      );
      this.tavernDoor.pivot.rotation.y = this.tavernDoor.currentAngle;
    }
  }

  dispose(): void {
    this.terrainMesh.geometry.dispose();
    for (const g of this.archGeometries) {
      g.dispose();
    }
    this.archGeometries.length = 0;
    this.water.dispose();
    this.props.dispose();
  }
}
