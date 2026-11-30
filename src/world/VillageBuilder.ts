import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { BuildingPlacement } from '../config/worldData';
import { CollisionSystem } from '../core/CollisionSystem';
import { MaterialLibrary } from '../rendering/MaterialLibrary';
import { getTerrainHeight } from './Terrain';
import { addMesh, createGableRoofGeo } from './ArchitecturePrimitives';

/**
 * Merges static child meshes sharing the same material inside a building or prop group
 * while skipping dynamic pivots (e.g., hinged doors) so draw calls and shadow passes drop sharply.
 */
function batchStaticGroupMeshes(
  group: THREE.Group,
  geometries: THREE.BufferGeometry[],
  skipRoots: ReadonlySet<THREE.Object3D> = new Set(),
): void {
  group.updateMatrixWorld(true);
  const invGroupMatrix = group.matrixWorld.clone().invert();
  const buckets = new Map<
    string,
    {
      material: THREE.Material;
      castShadow: boolean;
      receiveShadow: boolean;
      parts: THREE.BufferGeometry[];
      meshes: THREE.Mesh[];
    }
  >();

  function visit(obj: THREE.Object3D): void {
    if (skipRoots.has(obj)) return;
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh && !Array.isArray(mesh.material) && mesh.geometry) {
      const mat = mesh.material;
      const key = `${mat.uuid}_${mesh.castShadow ? 1 : 0}_${mesh.receiveShadow ? 1 : 0}`;
      let bucket = buckets.get(key);
      if (!bucket) {
        bucket = {
          material: mat,
          castShadow: mesh.castShadow,
          receiveShadow: mesh.receiveShadow,
          parts: [],
          meshes: [],
        };
        buckets.set(key, bucket);
      }
      const clonedGeo = mesh.geometry.clone();
      const relMatrix = invGroupMatrix.clone().multiply(mesh.matrixWorld);
      clonedGeo.applyMatrix4(relMatrix);
      bucket.parts.push(clonedGeo);
      bucket.meshes.push(mesh);
    }
    for (const child of obj.children) {
      visit(child);
    }
  }

  visit(group);

  for (const bucket of buckets.values()) {
    if (bucket.parts.length <= 1) {
      for (const p of bucket.parts) p.dispose();
      continue;
    }
    const merged = mergeGeometries(bucket.parts, false);
    for (const p of bucket.parts) p.dispose();
    if (!merged) continue;
    geometries.push(merged);
    for (const m of bucket.meshes) {
      m.removeFromParent();
    }
    const batchedMesh = new THREE.Mesh(merged, bucket.material);
    batchedMesh.castShadow = bucket.castShadow;
    batchedMesh.receiveShadow = bucket.receiveShadow;
    group.add(batchedMesh);
  }
}

export interface InteractiveDoorHandle {
  interactableId: string;
  colliderId: string;
  pivot: THREE.Group;
  isOpen: boolean;
  currentAngle: number;
  targetAngle: number;
}

/**
 * 2. OAKHAVEN VILLAGE — Multi-part medieval timber-and-stone Tavern, Blacksmith, Cottages & Stalls.
 */
export function buildVillageBuilding(
  def: BuildingPlacement,
  materials: MaterialLibrary,
  collisions: CollisionSystem,
  geometries: THREE.BufferGeometry[],
  onDoorCreated?: (door: InteractiveDoorHandle) => void,
): THREE.Group {
  const g = new THREE.Group();
  g.name = def.id;
  const groundY = getTerrainHeight(def.x, def.z);
  g.position.set(def.x, groundY, def.z);
  g.rotation.y = def.rotationY;

  const skipRoots = new Set<THREE.Object3D>();
  const wrappedOnDoor = (door: InteractiveDoorHandle) => {
    skipRoots.add(door.pivot);
    onDoorCreated?.(door);
  };

  if (def.kind === 'tavern') {
    // The Hearth & Stag Tavern: Explorable furnished taproom interior + hinged interactive front door!
    const w = 11.2;
    const d = 8.4;
    const wallH = 3.4;
    const wallT = 0.55;
    const doorW = 2.15;
    const sideWallW = (w - doorW) * 0.5;

    const basePlinth = new THREE.BoxGeometry(w + 0.5, 1.4, d + 0.5);
    const floorDeckGeo = new THREE.BoxGeometry(w - 0.3, 0.2, d - 0.3);
    const backWallGeo = new THREE.BoxGeometry(w, wallH, wallT);
    const sideWallGeo = new THREE.BoxGeometry(wallT, wallH, d);
    const frontWingGeo = new THREE.BoxGeometry(sideWallW, wallH, wallT);
    const doorHeaderGeo = new THREE.BoxGeometry(doorW + 0.2, 0.72, wallT + 0.08);
    const upperStory = new THREE.BoxGeometry(w + 0.75, 3.3, d + 0.75);
    const roofGeo = createGableRoofGeo(d + 2.2, 4.2, w + 2.0);
    roofGeo.rotateY(Math.PI * 0.5);
    const frontGableWall = new THREE.BoxGeometry(4.8, 3.1, 2.6);
    const frontGableRoof = createGableRoofGeo(5.8, 2.9, 3.6);
    const chimneyGeo = new THREE.BoxGeometry(1.45, 7.6, 1.45);
    const doorLeafGeo = new THREE.BoxGeometry(doorW - 0.14, 2.62, 0.16);
    const winGeo = new THREE.PlaneGeometry(1.85, 1.55);
    const upperWinGeo = new THREE.PlaneGeometry(1.3, 1.35);
    const signBoardGeo = new THREE.BoxGeometry(2.6, 0.9, 0.16);
    const lanternGeo = new THREE.BoxGeometry(0.36, 0.55, 0.36);

    geometries.push(
      basePlinth,
      floorDeckGeo,
      backWallGeo,
      sideWallGeo,
      frontWingGeo,
      doorHeaderGeo,
      upperStory,
      roofGeo,
      frontGableWall,
      frontGableRoof,
      chimneyGeo,
      doorLeafGeo,
      winGeo,
      upperWinGeo,
      signBoardGeo,
      lanternGeo,
    );

    // Foundation plinth below floor + warm walkable oak floor
    addMesh(g, basePlinth, materials.darkStone, 0, -0.7, 0);
    addMesh(g, floorDeckGeo, materials.weatheredWood, 0, 0.05, 0, false, true);

    // Ground-floor stone walls forming an actual explorable interior room
    addMesh(g, backWallGeo, materials.castleStone, 0, wallH * 0.5, -d * 0.5 + wallT * 0.5);
    addMesh(g, sideWallGeo, materials.castleStone, -w * 0.5 + wallT * 0.5, wallH * 0.5, 0);
    addMesh(g, sideWallGeo, materials.castleStone, w * 0.5 - wallT * 0.5, wallH * 0.5, 0);
    addMesh(
      g,
      frontWingGeo,
      materials.castleStone,
      -(doorW * 0.5 + sideWallW * 0.5),
      wallH * 0.5,
      d * 0.5 - wallT * 0.5,
    );
    addMesh(
      g,
      frontWingGeo,
      materials.castleStone,
      doorW * 0.5 + sideWallW * 0.5,
      wallH * 0.5,
      d * 0.5 - wallT * 0.5,
    );
    addMesh(g, doorHeaderGeo, materials.darkTimber, 0, wallH - 0.36, d * 0.5 - wallT * 0.5);

    // Hinged interactive oak tavern door (swings inward cleanly when opened with E)
    const doorPivot = new THREE.Group();
    doorPivot.position.set(-doorW * 0.5 + 0.08, 0.1, d * 0.5 - wallT * 0.5);
    const doorMesh = addMesh(doorPivot, doorLeafGeo, materials.darkTimber, (doorW - 0.14) * 0.5, 1.31, 0);
    const handleGeo = new THREE.SphereGeometry(0.08, 6, 6);
    geometries.push(handleGeo);
    addMesh(doorMesh, handleGeo, materials.bronzeTrim, 0.72, -0.05, 0.11, false, false);
    addMesh(doorMesh, handleGeo, materials.bronzeTrim, 0.72, -0.05, -0.11, false, false);
    g.add(doorPivot);

    // Furnished Taproom Interior (Bar counter, glowing stone hearth, tables & stools)
    const barGeo = new THREE.BoxGeometry(4.4, 1.12, 1.0);
    const hearthGeo = new THREE.BoxGeometry(2.4, 2.2, 1.3);
    const hearthFireGeo = new THREE.BoxGeometry(1.1, 0.5, 0.65);
    const tableTopGeo = new THREE.BoxGeometry(1.7, 0.14, 1.05);
    const tableLegGeo = new THREE.BoxGeometry(0.14, 0.75, 0.85);
    const barrelGeo = new THREE.CylinderGeometry(0.42, 0.46, 1.05, 10);
    geometries.push(barGeo, hearthGeo, hearthFireGeo, tableTopGeo, tableLegGeo, barrelGeo);

    addMesh(g, barGeo, materials.darkTimber, 2.2, 0.66, -2.1);
    addMesh(g, barrelGeo, materials.weatheredWood, 4.1, 0.62, -3.1);
    addMesh(g, barrelGeo, materials.weatheredWood, 3.2, 0.62, -3.2);
    addMesh(g, hearthGeo, materials.darkStone, -3.4, 1.2, -3.1);
    addMesh(g, hearthFireGeo, materials.emberGlow, -3.4, 0.48, -2.55, false, false);
    // Warm interior taproom lantern hanging from ceiling
    addMesh(g, lanternGeo, materials.lanternGlass, 0, 2.95, -0.4, false, false);
    // Interior dining table
    addMesh(g, tableTopGeo, materials.weatheredWood, -2.8, 0.88, 0.4);
    addMesh(g, tableLegGeo, materials.darkTimber, -3.4, 0.48, 0.4);
    addMesh(g, tableLegGeo, materials.darkTimber, -2.2, 0.48, 0.4);

    // Upper half-timbered story, gables, roof & chimney
    addMesh(g, upperStory, materials.plasterTimber, 0, 5.05, 0);
    addMesh(g, roofGeo, materials.slateRoof, 0, 6.7, 0);
    addMesh(g, frontGableWall, materials.plasterTimber, 0, 5.1, d * 0.5 + 0.7);
    addMesh(g, frontGableRoof, materials.slateRoof, 0, 6.6, d * 0.5 + 0.9);
    addMesh(g, chimneyGeo, materials.castleStone, -3.4, 6.9, -2.6);

    // Exterior warm glowing windows, signboard & porch lanterns
    addMesh(g, winGeo, materials.glowingWindow, -3.4, 1.85, d * 0.5 + 0.04, false, false);
    addMesh(g, winGeo, materials.glowingWindow, 3.4, 1.85, d * 0.5 + 0.04, false, false);
    addMesh(g, upperWinGeo, materials.glowingWindow, 0, 5.2, d * 0.5 + 2.05, false, false);
    addMesh(g, upperWinGeo, materials.glowingWindow, -3.6, 5.1, d * 0.5 + 0.42, false, false);
    addMesh(g, upperWinGeo, materials.glowingWindow, 3.6, 5.1, d * 0.5 + 0.42, false, false);
    addMesh(g, signBoardGeo, materials.darkTimber, 0, 3.65, d * 0.5 + 1.55);
    addMesh(g, lanternGeo, materials.lanternGlass, -1.45, 2.45, d * 0.5 + 0.5, false, false);
    addMesh(g, lanternGeo, materials.lanternGlass, 1.45, 2.45, d * 0.5 + 0.5, false, false);

    // Outdoor tavern barrels & tables
    addMesh(g, barrelGeo, materials.weatheredWood, 2.4, 0.52, d * 0.5 + 0.85);
    addMesh(g, barrelGeo, materials.weatheredWood, 3.25, 0.52, d * 0.5 + 1.05);
    addMesh(g, tableTopGeo, materials.darkTimber, -3.4, 0.78, d * 0.5 + 1.35);
    addMesh(g, tableLegGeo, materials.darkTimber, -4.0, 0.38, d * 0.5 + 1.35);
    addMesh(g, tableLegGeo, materials.darkTimber, -2.8, 0.38, d * 0.5 + 1.35);

    // Helper to convert local tavern offsets into world XZ for exact perimeter wall colliders
    const cosR = Math.cos(def.rotationY);
    const sinR = Math.sin(def.rotationY);
    const toWorld = (lx: number, lz: number) => ({
      x: def.x + lx * cosR + lz * sinR,
      z: def.z - lx * sinR + lz * cosR,
    });

    // Walkable oak interior deck
    collisions.addWalkableDeck({
      id: 'tavern_interior_floor',
      surface: 'wood',
      contains: (wx, wz) => {
        const dx = wx - def.x;
        const dz = wz - def.z;
        const lx = dx * cosR - dz * sinR;
        const lz = dx * sinR + dz * cosR;
        return Math.abs(lx) < w * 0.5 - 0.3 && Math.abs(lz) < d * 0.5 + 0.4;
      },
      getHeight: () => groundY + 0.16,
    });

    // Perimeter wall colliders leaving the front doorway open when the door is unlocked/open
    const backP = toWorld(0, -d * 0.5 + wallT * 0.5);
    collisions.addBox('tavern_wall_back', backP.x, backP.z, w, wallT + 0.25, def.rotationY, groundY - 1, groundY + 10);
    const leftP = toWorld(-w * 0.5 + wallT * 0.5, 0);
    collisions.addBox('tavern_wall_left', leftP.x, leftP.z, wallT + 0.25, d, def.rotationY, groundY - 1, groundY + 10);
    const rightP = toWorld(w * 0.5 - wallT * 0.5, 0);
    collisions.addBox('tavern_wall_right', rightP.x, rightP.z, wallT + 0.25, d, def.rotationY, groundY - 1, groundY + 10);
    const frontLP = toWorld(-(doorW * 0.5 + sideWallW * 0.5), d * 0.5 - wallT * 0.5);
    collisions.addBox('tavern_wall_fl', frontLP.x, frontLP.z, sideWallW, wallT + 0.25, def.rotationY, groundY - 1, groundY + 10);
    const frontRP = toWorld(doorW * 0.5 + sideWallW * 0.5, d * 0.5 - wallT * 0.5);
    collisions.addBox('tavern_wall_fr', frontRP.x, frontRP.z, sideWallW, wallT + 0.25, def.rotationY, groundY - 1, groundY + 10);
    const barP = toWorld(2.2, -2.1);
    collisions.addBox('tavern_bar_counter', barP.x, barP.z, 4.4, 1.1, def.rotationY, groundY - 0.5, groundY + 1.4, false);

    // Dynamic toggleable door collider (disabled when door swings open!)
    const doorColP = toWorld(0, d * 0.5 - wallT * 0.5);
    const doorColliderId = 'tavern_door_collider';
    collisions.addBox(doorColliderId, doorColP.x, doorColP.z, doorW, 0.55, def.rotationY, groundY - 0.5, groundY + 3.0);

    wrappedOnDoor({
      interactableId: 'tavern_door',
      colliderId: doorColliderId,
      pivot: doorPivot,
      isOpen: false,
      currentAngle: 0,
      targetAngle: 0,
    });
  } else if (def.kind === 'guardhouse') {
    // 2nd Accessible Interior (P2-07): Oakhaven Warden Barracks & Apothecary Post
    const w = 8.4;
    const d = 6.6;
    const wallH = 3.35;
    const wallT = 0.5;
    const doorW = 2.05;
    const sideWallW = (w - doorW) * 0.5;

    const basePlinth = new THREE.BoxGeometry(w + 0.45, 1.35, d + 0.45);
    const floorDeckGeo = new THREE.BoxGeometry(w - 0.25, 0.18, d - 0.25);
    const backWallGeo = new THREE.BoxGeometry(w, wallH, wallT);
    const sideWallGeo = new THREE.BoxGeometry(wallT, wallH, d);
    const frontWingGeo = new THREE.BoxGeometry(sideWallW, wallH, wallT);
    const doorHeaderGeo = new THREE.BoxGeometry(doorW + 0.18, 0.68, wallT + 0.06);
    const roofGeo = createGableRoofGeo(d + 1.7, 3.0, w + 1.6);
    roofGeo.rotateY(Math.PI * 0.5);
    const doorLeafGeo = new THREE.BoxGeometry(doorW - 0.12, 2.55, 0.15);
    const winGeo = new THREE.PlaneGeometry(1.4, 1.3);
    const lanternGeo = new THREE.BoxGeometry(0.32, 0.48, 0.32);

    geometries.push(
      basePlinth,
      floorDeckGeo,
      backWallGeo,
      sideWallGeo,
      frontWingGeo,
      doorHeaderGeo,
      roofGeo,
      doorLeafGeo,
      winGeo,
      lanternGeo,
    );

    addMesh(g, basePlinth, materials.darkStone, 0, -0.65, 0);
    addMesh(g, floorDeckGeo, materials.weatheredWood, 0, 0.05, 0, false, true);

    // Perimeter stone-and-plaster walls forming the explorable interior room
    addMesh(g, backWallGeo, materials.plasterTimber, 0, wallH * 0.5, -d * 0.5 + wallT * 0.5);
    addMesh(g, sideWallGeo, materials.castleStone, -w * 0.5 + wallT * 0.5, wallH * 0.5, 0);
    addMesh(g, sideWallGeo, materials.castleStone, w * 0.5 - wallT * 0.5, wallH * 0.5, 0);
    addMesh(
      g,
      frontWingGeo,
      materials.plasterTimber,
      -(doorW * 0.5 + sideWallW * 0.5),
      wallH * 0.5,
      d * 0.5 - wallT * 0.5,
    );
    addMesh(
      g,
      frontWingGeo,
      materials.plasterTimber,
      doorW * 0.5 + sideWallW * 0.5,
      wallH * 0.5,
      d * 0.5 - wallT * 0.5,
    );
    addMesh(g, doorHeaderGeo, materials.darkTimber, 0, wallH - 0.34, d * 0.5 - wallT * 0.5);
    addMesh(g, roofGeo, materials.slateRoof, 0, wallH - 0.05, 0);

    // Hinged interactive barracks door
    const doorPivot = new THREE.Group();
    doorPivot.position.set(-doorW * 0.5 + 0.07, 0.1, d * 0.5 - wallT * 0.5);
    const doorMesh = addMesh(doorPivot, doorLeafGeo, materials.darkTimber, (doorW - 0.12) * 0.5, 1.28, 0);
    const handleGeo = new THREE.SphereGeometry(0.07, 6, 6);
    geometries.push(handleGeo);
    addMesh(doorMesh, handleGeo, materials.bronzeTrim, 0.68, -0.04, 0.1, false, false);
    addMesh(doorMesh, handleGeo, materials.bronzeTrim, 0.68, -0.04, -0.1, false, false);
    g.add(doorPivot);

    // Interior furnishings: Warden war-map table, apothecary shelves, supply chest & warm lantern
    const mapTableGeo = new THREE.BoxGeometry(2.1, 0.85, 1.15);
    const mapSheetGeo = new THREE.BoxGeometry(1.35, 0.04, 0.82);
    const rackGeo = new THREE.BoxGeometry(2.2, 1.85, 0.48);
    const chestGeo = new THREE.BoxGeometry(1.25, 0.68, 0.72);
    const potionGeo = new THREE.CylinderGeometry(0.11, 0.13, 0.32, 8);
    geometries.push(mapTableGeo, mapSheetGeo, rackGeo, chestGeo, potionGeo);

    addMesh(g, mapTableGeo, materials.darkTimber, -1.9, 0.52, -1.35);
    addMesh(g, mapSheetGeo, materials.plasterTimber, -1.9, 0.96, -1.35, false, true);
    addMesh(g, potionGeo, materials.runeGlow, -1.35, 1.12, -1.15, false, false);
    addMesh(g, rackGeo, materials.weatheredWood, 2.2, 1.02, -2.35);
    addMesh(g, chestGeo, materials.darkTimber, 2.4, 0.44, 0.65);
    addMesh(g, lanternGeo, materials.lanternGlass, 0, 2.85, -0.25, false, false);

    // Exterior windows & porch lanterns
    addMesh(g, winGeo, materials.glowingWindow, -2.4, 1.75, d * 0.5 + 0.04, false, false);
    addMesh(g, winGeo, materials.glowingWindow, 2.4, 1.75, d * 0.5 + 0.04, false, false);
    addMesh(g, lanternGeo, materials.lanternGlass, -1.3, 2.35, d * 0.5 + 0.38, false, false);
    addMesh(g, lanternGeo, materials.lanternGlass, 1.3, 2.35, d * 0.5 + 0.38, false, false);

    const cosR = Math.cos(def.rotationY);
    const sinR = Math.sin(def.rotationY);
    const toWorld = (lx: number, lz: number) => ({
      x: def.x + lx * cosR + lz * sinR,
      z: def.z - lx * sinR + lz * cosR,
    });

    // Walkable interior oak floor deck
    collisions.addWalkableDeck({
      id: 'warden_barracks_interior_floor',
      surface: 'wood',
      contains: (wx, wz) => {
        const dx = wx - def.x;
        const dz = wz - def.z;
        const lx = dx * cosR - dz * sinR;
        const lz = dx * sinR + dz * cosR;
        return Math.abs(lx) < w * 0.5 - 0.25 && Math.abs(lz) < d * 0.5 + 0.35;
      },
      getHeight: () => groundY + 0.14,
    });

    // Perimeter wall colliders leaving front doorway open when door is unlocked/open
    const backP = toWorld(0, -d * 0.5 + wallT * 0.5);
    collisions.addBox('guardhouse_wall_back', backP.x, backP.z, w, wallT + 0.22, def.rotationY, groundY - 1, groundY + 8);
    const leftP = toWorld(-w * 0.5 + wallT * 0.5, 0);
    collisions.addBox('guardhouse_wall_left', leftP.x, leftP.z, wallT + 0.22, d, def.rotationY, groundY - 1, groundY + 8);
    const rightP = toWorld(w * 0.5 - wallT * 0.5, 0);
    collisions.addBox('guardhouse_wall_right', rightP.x, rightP.z, wallT + 0.22, d, def.rotationY, groundY - 1, groundY + 8);
    const frontLP = toWorld(-(doorW * 0.5 + sideWallW * 0.5), d * 0.5 - wallT * 0.5);
    collisions.addBox('guardhouse_wall_fl', frontLP.x, frontLP.z, sideWallW, wallT + 0.22, def.rotationY, groundY - 1, groundY + 8);
    const frontRP = toWorld(doorW * 0.5 + sideWallW * 0.5, d * 0.5 - wallT * 0.5);
    collisions.addBox('guardhouse_wall_fr', frontRP.x, frontRP.z, sideWallW, wallT + 0.22, def.rotationY, groundY - 1, groundY + 8);
    const tableP = toWorld(-1.9, -1.35);
    collisions.addBox('guardhouse_map_table', tableP.x, tableP.z, 2.1, 1.15, def.rotationY, groundY - 0.5, groundY + 1.2, false);

    const doorColP = toWorld(0, d * 0.5 - wallT * 0.5);
    const doorColliderId = 'warden_barracks_door_collider';
    collisions.addBox(doorColliderId, doorColP.x, doorColP.z, doorW, 0.52, def.rotationY, groundY - 0.5, groundY + 2.9);

    wrappedOnDoor({
      interactableId: 'warden_barracks_door',
      colliderId: doorColliderId,
      pivot: doorPivot,
      isOpen: false,
      currentAngle: 0,
      targetAngle: 0,
    });
  } else if (def.kind === 'blacksmith') {
    // Ironoak Blacksmith Workshop: stone forge hearth, chimney, open timber shed, glowing coals, anvil & quenching trough
    const baseGeo = new THREE.BoxGeometry(8.2, 1.4, 6.4);
    const stoneBackGeo = new THREE.BoxGeometry(7.6, 3.2, 2.2);
    const postGeo = new THREE.BoxGeometry(0.32, 3.4, 0.32);
    const roofGeo = createGableRoofGeo(7.6, 2.6, 9.0);
    roofGeo.rotateY(Math.PI * 0.5);
    const hearthGeo = new THREE.BoxGeometry(2.6, 2.0, 2.1);
    const chimneyGeo = new THREE.BoxGeometry(1.5, 6.0, 1.5);
    const emberBedGeo = new THREE.BoxGeometry(1.4, 0.32, 1.1);
    const stumpGeo = new THREE.CylinderGeometry(0.42, 0.48, 0.75, 10);
    const anvilBaseGeo = new THREE.BoxGeometry(0.55, 0.28, 0.36);
    const anvilTopGeo = new THREE.BoxGeometry(0.95, 0.24, 0.38);
    const troughGeo = new THREE.BoxGeometry(1.5, 0.65, 0.72);

    geometries.push(
      baseGeo,
      stoneBackGeo,
      postGeo,
      roofGeo,
      hearthGeo,
      chimneyGeo,
      emberBedGeo,
      stumpGeo,
      anvilBaseGeo,
      anvilTopGeo,
      troughGeo,
    );

    addMesh(g, baseGeo, materials.darkStone, 0, -0.45, 0);
    addMesh(g, stoneBackGeo, materials.castleStone, 0, 1.7, -1.8);
    addMesh(g, postGeo, materials.darkTimber, -3.5, 1.8, 2.4);
    addMesh(g, postGeo, materials.darkTimber, 3.5, 1.8, 2.4);
    addMesh(g, postGeo, materials.darkTimber, 0, 1.8, 2.4);
    addMesh(g, roofGeo, materials.slateRoof, 0, 3.45, 0.2);

    // Forge hearth & glowing coal bed
    addMesh(g, hearthGeo, materials.darkStone, -1.6, 1.15, -0.4);
    addMesh(g, chimneyGeo, materials.castleStone, -1.6, 4.4, -0.8);
    addMesh(g, emberBedGeo, materials.emberGlow, -1.6, 1.68, 0.15, false, false);

    // Anvil on oak stump, quenching trough, tool rack & weapon crates (P2-04 micro-storytelling)
    const rackGeo = new THREE.BoxGeometry(1.8, 1.35, 0.35);
    const ingotGeo = new THREE.BoxGeometry(0.38, 0.14, 0.18);
    const barrelGeo = new THREE.CylinderGeometry(0.38, 0.42, 0.92, 8);
    geometries.push(rackGeo, ingotGeo, barrelGeo);

    addMesh(g, stumpGeo, materials.bark, 1.1, 0.45, 1.1, false, true);
    addMesh(g, anvilBaseGeo, materials.ironMetal, 1.1, 0.94, 1.1, false, true);
    addMesh(g, anvilTopGeo, materials.ironMetal, 1.1, 1.16, 1.1, false, true);
    addMesh(g, troughGeo, materials.weatheredWood, 2.6, 0.45, -0.1, false, true);
    addMesh(g, rackGeo, materials.darkTimber, 1.85, 1.15, -0.65, false, true);
    addMesh(g, ingotGeo, materials.ironMetal, 1.55, 1.88, -0.62, false, false);
    addMesh(g, ingotGeo, materials.bronzeTrim, 2.05, 1.88, -0.62, false, false);
    addMesh(g, barrelGeo, materials.weatheredWood, -3.15, 0.52, 1.45, false, true);

    collisions.addBox(def.id, def.x, def.z, 8.2, 6.2, def.rotationY, groundY - 2, groundY + 7);
  } else if (def.kind === 'market_stall') {
    // Medieval Market Stall with striped fabric awning, timber counter, crates & barrels
    const awningMat = materials.createAwningMaterial(def.awningColor ?? 0x9c3d2d);
    const postGeo = new THREE.BoxGeometry(0.18, 2.8, 0.18);
    const counterGeo = new THREE.BoxGeometry(3.4, 0.95, 1.25);
    const awningGeo = new THREE.BoxGeometry(3.8, 0.12, 2.25);
    const crateGeo = new THREE.BoxGeometry(0.62, 0.62, 0.62);
    const barrelGeo = new THREE.CylinderGeometry(0.35, 0.38, 0.86, 8);
    geometries.push(postGeo, counterGeo, awningGeo, crateGeo, barrelGeo);

    addMesh(g, postGeo, materials.darkTimber, -1.65, 1.4, -0.8, false, true);
    addMesh(g, postGeo, materials.darkTimber, 1.65, 1.4, -0.8, false, true);
    addMesh(g, postGeo, materials.darkTimber, -1.65, 1.25, 0.8, false, true);
    addMesh(g, postGeo, materials.darkTimber, 1.65, 1.25, 0.8, false, true);
    addMesh(g, counterGeo, materials.weatheredWood, 0, 0.48, 0.25, true, true);

    const awning = addMesh(g, awningGeo, awningMat, 0, 2.68, 0, true, true);
    awning.rotation.x = 0.22;

    addMesh(g, crateGeo, materials.weatheredWood, -0.85, 1.25, 0.25, false, true);
    addMesh(g, crateGeo, materials.darkTimber, 0.75, 1.25, 0.15, false, true);
    addMesh(g, barrelGeo, materials.weatheredWood, 2.15, 0.43, 0.3, false, true);

    // Market stall lantern & goods sack (P2-04 micro-storytelling)
    const stallLanternGeo = new THREE.BoxGeometry(0.24, 0.36, 0.24);
    const sackGeo = new THREE.DodecahedronGeometry(0.32, 0);
    geometries.push(stallLanternGeo, sackGeo);
    addMesh(g, stallLanternGeo, materials.lanternGlass, -1.65, 2.38, 0.82, false, false);
    addMesh(g, sackGeo, materials.thatchRoof, -2.05, 0.3, 0.35, false, true);

    collisions.addBox(def.id, def.x, def.z, 4.0, 2.2, def.rotationY, groundY - 1, groundY + 3.2);
  } else {
    // Timber-and-stone Medieval Cottage (Slate or Golden Thatch Roof variant)
    const isSlate = def.kind === 'cottage_slate';
    const w = isSlate ? 7.4 : 6.6;
    const d = isSlate ? 5.8 : 5.4;
    const plinthGeo = new THREE.BoxGeometry(w + 0.4, 1.8, d + 0.4);
    const stoneBaseGeo = new THREE.BoxGeometry(w, 1.5, d);
    const timberWallGeo = new THREE.BoxGeometry(w + 0.28, 2.5, d + 0.28);
    const roofGeo = createGableRoofGeo(d + 1.6, isSlate ? 3.2 : 2.9, w + 1.5);
    roofGeo.rotateY(Math.PI * 0.5);
    const chimneyGeo = new THREE.BoxGeometry(1.05, 4.8, 1.05);
    const doorGeo = new THREE.BoxGeometry(1.25, 2.15, 0.28);
    const winGeo = new THREE.PlaneGeometry(1.15, 1.15);

    geometries.push(plinthGeo, stoneBaseGeo, timberWallGeo, roofGeo, chimneyGeo, doorGeo, winGeo);

    addMesh(g, plinthGeo, materials.darkStone, 0, -0.5, 0);
    addMesh(g, stoneBaseGeo, materials.castleStone, 0, 0.85, 0);
    addMesh(g, timberWallGeo, materials.plasterTimber, 0, 2.8, 0);
    addMesh(g, roofGeo, isSlate ? materials.slateRoof : materials.thatchRoof, 0, 3.95, 0);
    addMesh(g, chimneyGeo, materials.castleStone, w * 0.26, 4.6, -d * 0.22);
    addMesh(g, doorGeo, materials.darkTimber, 0, 1.12, d * 0.5 + 0.08);
    addMesh(g, winGeo, materials.glowingWindow, -w * 0.28, 2.4, d * 0.5 + 0.18, false, false);
    addMesh(g, winGeo, materials.glowingWindow, w * 0.28, 2.4, d * 0.5 + 0.18, false, false);

    collisions.addBox(def.id, def.x, def.z, w + 0.6, d + 0.6, def.rotationY, groundY - 2, groundY + 7);
  }

  batchStaticGroupMeshes(g, geometries, skipRoots);
  return g;
}


/**
 * 8. OAKHAVEN VILLAGE FARM — Tilled crop rows, golden wheat patches, hay bales, and paddock fence.
 */
export function buildVillageFarm(
  materials: MaterialLibrary,
  collisions: CollisionSystem,
  geometries: THREE.BufferGeometry[],
): THREE.Group {
  const fx = -35.5;
  const fz = 42.0;
  const baseY = getTerrainHeight(fx, fz);

  const g = new THREE.Group();
  g.name = 'OakhavenFarm';
  g.position.set(fx, baseY, fz);

  const soilRowGeo = new THREE.BoxGeometry(9.2, 0.24, 0.95);
  const wheatBundleGeo = new THREE.BoxGeometry(8.8, 0.78, 0.58);
  const hayBaleGeo = new THREE.CylinderGeometry(0.62, 0.62, 1.25, 10);
  hayBaleGeo.rotateZ(Math.PI * 0.5);
  const scarePostGeo = new THREE.CylinderGeometry(0.08, 0.1, 2.2, 6);
  const scareCrossGeo = new THREE.BoxGeometry(1.3, 0.12, 0.12);
  geometries.push(soilRowGeo, wheatBundleGeo, hayBaleGeo, scarePostGeo, scareCrossGeo);

  // 4 furrowed soil rows with golden wheat stalks
  for (let r = 0; r < 4; r++) {
    const rz = -2.4 + r * 1.6;
    addMesh(g, soilRowGeo, materials.darkTimber, 0, 0.08, rz, false, true);
    addMesh(g, wheatBundleGeo, materials.thatchRoof, 0, 0.52, rz, true, true);
  }

  // Stacked golden hay bales & rustic wooden scarecrow
  addMesh(g, hayBaleGeo, materials.thatchRoof, -5.8, 0.62, -1.6);
  addMesh(g, hayBaleGeo, materials.thatchRoof, -5.8, 0.62, -0.1);
  addMesh(g, hayBaleGeo, materials.thatchRoof, -5.8, 1.68, -0.85);
  addMesh(g, scarePostGeo, materials.weatheredWood, 0.4, 1.1, 0);
  addMesh(g, scareCrossGeo, materials.weatheredWood, 0.4, 1.75, 0);

  collisions.addBox('village_farm_hay', fx - 5.8, fz - 0.85, 1.6, 2.8, 0, baseY - 0.5, baseY + 2.4, false);

  // P2-04: Street lanterns, timber barrel clusters & planter beds along Oakhaven's 3 streets (in world space offset from farm origin)
  const postGeo = new THREE.CylinderGeometry(0.08, 0.1, 2.75, 6);
  const armGeo = new THREE.BoxGeometry(0.65, 0.09, 0.09);
  const lampGeo = new THREE.BoxGeometry(0.24, 0.34, 0.24);
  const barrelClusterGeo = new THREE.CylinderGeometry(0.36, 0.4, 0.88, 8);
  const planterBoxGeo = new THREE.BoxGeometry(2.1, 0.42, 0.82);
  const planterSoilGeo = new THREE.BoxGeometry(1.9, 0.12, 0.64);
  geometries.push(postGeo, armGeo, lampGeo, barrelClusterGeo, planterBoxGeo, planterSoilGeo);

  const streetLanterns: Array<[number, number, number]> = [
    [-26.5, 38.0, 0.6],   // Via 1 South entry near Warden Barracks
    [-38.0, 29.5, -0.4],  // Central Square South-West
    [-29.5, 18.5, 2.2],   // Central Square East toward Bridge Road
    [-15.5, 20.5, 1.5],   // Via 2 Bridge Road by Blacksmith & Cooper
    [-37.5, 8.0, 0.2],    // Via 3 North Lane entry
    [-49.5, 14.0, 1.2],   // West Artisan Quarter
  ];

  for (const [wx, wz, rotY] of streetLanterns) {
    const wy = getTerrainHeight(wx, wz);
    const lg = new THREE.Group();
    lg.position.set(wx - fx, wy - baseY, wz - fz);
    lg.rotation.y = rotY;
    addMesh(lg, postGeo, materials.darkTimber, 0, 1.38, 0, false, true);
    addMesh(lg, armGeo, materials.ironMetal, 0.28, 2.62, 0, false, false);
    addMesh(lg, lampGeo, materials.lanternGlass, 0.52, 2.38, 0, false, false);
    g.add(lg);
  }

  const plantersAndBarrels: Array<{ x: number; z: number; rotY: number; kind: 'planter' | 'barrels' }> = [
    { x: -45.5, z: 20.2, rotY: 1.51, kind: 'planter' },
    { x: -30.5, z: 8.8, rotY: -0.25, kind: 'planter' },
    { x: -13.8, z: 14.5, rotY: 0.4, kind: 'barrels' },
    { x: -51.5, z: 20.5, rotY: 0.9, kind: 'barrels' },
  ];

  for (const item of plantersAndBarrels) {
    const wy = getTerrainHeight(item.x, item.z);
    const pg = new THREE.Group();
    pg.position.set(item.x - fx, wy - baseY, item.z - fz);
    pg.rotation.y = item.rotY;
    if (item.kind === 'planter') {
      addMesh(pg, planterBoxGeo, materials.weatheredWood, 0, 0.21, 0, false, true);
      addMesh(pg, planterSoilGeo, materials.darkTimber, 0, 0.43, 0, false, true);
    } else {
      addMesh(pg, barrelClusterGeo, materials.weatheredWood, -0.28, 0.44, 0, false, true);
      addMesh(pg, barrelClusterGeo, materials.darkTimber, 0.32, 0.44, 0.18, false, true);
    }
    g.add(pg);
  }

  batchStaticGroupMeshes(g, geometries);
  return g;
}
