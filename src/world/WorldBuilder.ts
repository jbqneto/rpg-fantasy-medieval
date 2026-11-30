import * as THREE from 'three';
import { AssetManager } from '../assets/AssetManager';
import { CottageTypology, createQuaterniusCottage } from './CottagePrefab';
import { WorldDecorations } from './WorldDecorations';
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
  readonly decorations: WorldDecorations;

  private terrainMesh: THREE.Mesh;
  private villageBuildingModels = new Map<string, THREE.Group>();
  private importedBuildingModels: THREE.Group[] = [];
  private collisions: CollisionSystem;
  private archGeometries: THREE.BufferGeometry[] = [];
  private tavernDoor: InteractiveDoorHandle | null = null;
  private interactiveDoors = new Map<string, InteractiveDoorHandle>();
  private lastFocusedDoorId: string | null = null;

  constructor(
    scene: THREE.Scene,
    materials: MaterialLibrary,
    collisions: CollisionSystem,
  ) {
    this.root.name = 'ValeOfEldermereWorld';
    this.root.userData.worldBuilder = this;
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

    // 4. Oakhaven Village Buildings (Tavern & Warden Barracks with explorable interiors, Blacksmith, Cottages, Stalls & Farm)
    const villageGroup = new THREE.Group();
    villageGroup.name = 'OakhavenVillage';
    for (const def of VILLAGE_BUILDINGS) {
      const building = buildVillageBuilding(def, materials, collisions, this.archGeometries, (door) => {
        this.interactiveDoors.set(door.interactableId, door);
        if (door.interactableId === 'tavern_door') {
          this.tavernDoor = door;
        }
      });
      this.villageBuildingModels.set(def.id, building);
      villageGroup.add(building);
    }
    villageGroup.add(buildVillageFarm(materials, collisions, this.archGeometries));
    this.root.add(villageGroup);

    // 5. Instanced Vegetation & Environmental Storytelling Props
    this.props = new EnvironmentProps(materials, collisions);
    this.root.add(this.props.group);
    this.decorations = new WorldDecorations(collisions);
    this.root.add(this.decorations.group);

    scene.add(this.root);
  }

  /**
   * Replace only closed, non-interactive cottages with licensed GLB prefabs.
   * Preserve the original registered footprint collider, and retain the
   * procedural building as a zero-download fallback.
   * The explorable tavern and its working door remain procedural for now.
   */
  installExternalBuildingAssets(assets: AssetManager): number {
    const typologies: readonly CottageTypology[] = [
      'transverse_hall',
      'gable_front',
      'artisan_chimney',
    ];
    let replaced = 0;
    let cottageIndex = 0;
    for (const def of VILLAGE_BUILDINGS) {
      if (def.kind !== 'cottage_slate' && def.kind !== 'cottage_thatch') continue;
      const original = this.villageBuildingModels.get(def.id);
      if (!original) continue;

      const width = def.kind === 'cottage_slate' ? 7.4 : 6.6;
      const depth = def.kind === 'cottage_slate' ? 5.8 : 5.4;
      const typology = def.typology ?? typologies[cottageIndex % typologies.length];
      cottageIndex++;

      const model = createQuaterniusCottage(assets, {
        width,
        depth,
        height: 3.35,
        roof: def.kind === 'cottage_slate' ? 'modular_roof_large' : 'modular_roof_small',
        typology,
      });
      if (!model) continue;

      const replacement = new THREE.Group();
      replacement.name = `GLB_${def.id}`;
      replacement.position.copy(original.position);
      replacement.rotation.copy(original.rotation);
      replacement.add(model);
      original.parent?.add(replacement);
      original.visible = false;
      this.importedBuildingModels.push(replacement);
      replaced++;
    }
    return replaced;
  }

  setFocusedDoorId(interactableId: string | null): void {
    this.lastFocusedDoorId = interactableId;
  }

  toggleDoorById(interactableId: string): boolean {
    const door = this.interactiveDoors.get(interactableId);
    if (!door) return false;
    door.isOpen = !door.isOpen;
    door.targetAngle = door.isOpen ? -Math.PI * 0.56 : 0;
    this.collisions.setColliderEnabled(door.colliderId, !door.isOpen);
    return door.isOpen;
  }

  isDoorOpen(interactableId: string): boolean {
    return this.interactiveDoors.get(interactableId)?.isOpen ?? false;
  }

  toggleTavernDoor(): boolean {
    const targetId =
      this.lastFocusedDoorId && this.interactiveDoors.has(this.lastFocusedDoorId)
        ? this.lastFocusedDoorId
        : 'tavern_door';
    return this.toggleDoorById(targetId);
  }

  isTavernDoorOpen(): boolean {
    if (this.lastFocusedDoorId && this.interactiveDoors.has(this.lastFocusedDoorId)) {
      return this.isDoorOpen(this.lastFocusedDoorId);
    }
    return this.tavernDoor?.isOpen ?? false;
  }

  applyQuality(preset: QualityPreset): void {
    this.props.applyQuality(preset);
    this.water.setParticleRatio(preset.particleRatio);
  }

  update(dt: number, elapsed: number, lanternBoost: number, wispBoost: number): void {
    this.water.update(elapsed);
    this.props.update(elapsed, lanternBoost, wispBoost);

    for (const door of this.interactiveDoors.values()) {
      door.currentAngle = THREE.MathUtils.lerp(
        door.currentAngle,
        door.targetAngle,
        1 - Math.exp(-dt * 8.5),
      );
      door.pivot.rotation.y = door.currentAngle;
    }
  }

  dispose(): void {
    for (const original of this.villageBuildingModels.values()) original.visible = true;
    for (const imported of this.importedBuildingModels) imported.removeFromParent();
    this.importedBuildingModels.length = 0;
    this.villageBuildingModels.clear();
    this.interactiveDoors.clear();
    this.lastFocusedDoorId = null;
    this.terrainMesh.geometry.dispose();
    for (const g of this.archGeometries) {
      g.dispose();
    }
    this.archGeometries.length = 0;
    this.water.dispose();
    this.props.dispose();
    this.decorations.dispose();
  }
}
