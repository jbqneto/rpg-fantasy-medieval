import * as THREE from 'three';
import { BuildingPlacement } from '../config/worldData';
import { CollisionSystem } from '../core/CollisionSystem';
import { MaterialLibrary } from '../rendering/MaterialLibrary';
import { getTerrainHeight } from './Terrain';

export interface InteractiveDoorHandle {
  colliderId: string;
  pivot: THREE.Group;
  isOpen: boolean;
  currentAngle: number;
  targetAngle: number;
}

function addMesh(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  x: number,
  y: number,
  z: number,
  castShadow = true,
  receiveShadow = true,
  geometries?: THREE.BufferGeometry[],
): THREE.Mesh {
  if (geometries) geometries.push(geo);
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = castShadow;
  m.receiveShadow = receiveShadow;
  parent.add(m);
  return m;
}

/**
 * Builds a pitched gable roof prism with overhanging eaves using ExtrudeGeometry.
 */
function createGableRoofGeo(width: number, height: number, length: number): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-width * 0.5, 0);
  shape.lineTo(0, height);
  shape.lineTo(width * 0.5, 0);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: length,
    bevelEnabled: false,
  });
  geo.translate(0, 0, -length * 0.5);
  return geo;
}

/**
 * Builds a segmented stone archway (Ref Image 2 / 3 / 4 inspired) with masonry voussoir blocks.
 */
function createStoneArchGroup(
  spanWidth: number,
  pillarHeight: number,
  thickness: number,
  stoneMat: THREE.Material,
  mossMat: THREE.Material,
  geometries: THREE.BufferGeometry[],
): THREE.Group {
  const g = new THREE.Group();
  const halfSpan = spanWidth * 0.5;
  const pillarW = Math.max(0.85, thickness * 0.9);

  // Left & Right pillars with chamfered plinth bases
  const plinthGeo = new THREE.BoxGeometry(pillarW * 1.28, 0.55, thickness * 1.24);
  const pillarGeo = new THREE.BoxGeometry(pillarW, pillarHeight, thickness);
  const capGeo = new THREE.BoxGeometry(pillarW * 1.2, 0.35, thickness * 1.18);
  geometries.push(plinthGeo, pillarGeo, capGeo);

  for (const side of [-1, 1]) {
    const px = side * (halfSpan + pillarW * 0.45);
    addMesh(g, plinthGeo, mossMat, px, 0.25, 0);
    addMesh(g, pillarGeo, stoneMat, px, pillarHeight * 0.5 + 0.3, 0);
    addMesh(g, capGeo, mossMat, px, pillarHeight + 0.38, 0);
  }

  // Semicircular voussoir arch blocks
  const archRadius = halfSpan + pillarW * 0.22;
  const segments = 9;
  const blockGeo = new THREE.BoxGeometry(
    (Math.PI * archRadius) / segments * 1.06,
    pillarW * 0.82,
    thickness * 1.02,
  );
  geometries.push(blockGeo);

  for (let i = 0; i < segments; i++) {
    const angle = ((i + 0.5) / segments) * Math.PI;
    const bx = Math.cos(angle) * archRadius;
    const by = pillarHeight + 0.4 + Math.sin(angle) * archRadius;
    const mat = i === 4 || i === 3 || i === 5 ? mossMat : stoneMat;
    const block = addMesh(g, blockGeo, mat, bx, by, 0);
    block.rotation.z = angle - Math.PI * 0.5;
  }

  return g;
}

/**
 * 1. HIGHSPIRE KEEP — Ancient stone hilltop castle overlooking Mirror Tarn & Highspire Falls.
 * Fully traversable outer gatehouse, courtyard, spire towers, battlements, and central keep.
 */
export function buildHighspireKeep(
  materials: MaterialLibrary,
  collisions: CollisionSystem,
  geometries: THREE.BufferGeometry[],
): THREE.Group {
  const castle = new THREE.Group();
  castle.name = 'HighspireKeep';
  const cx = 0;
  const cz = -90;
  const baseY = 22.0;
  castle.position.set(cx, baseY, cz);

  // Broad raised stone terrace foundation so walls never float on hill slopes
  const foundationGeo = new THREE.CylinderGeometry(23.5, 27.0, 7.5, 16);
  addMesh(castle, foundationGeo, materials.darkStone, 0, -3.75, 0, false, true, geometries);

  // Courtyard paving slab
  const courtGeo = new THREE.CylinderGeometry(22.2, 22.6, 0.32, 16);
  addMesh(castle, courtGeo, materials.castleStone, 0, 0.05, 0, false, true, geometries);

  // Register walkable courtyard terrace
  collisions.addWalkableDeck({
    id: 'highspire_courtyard',
    surface: 'stone',
    contains: (x, z) => Math.hypot(x - cx, z - cz) < 22.2,
    getHeight: () => baseY + 0.21,
  });

  // Helper to build a crenellated stone tower with conical slate spire
  const addSpireTower = (
    tx: number,
    tz: number,
    radius: number,
    height: number,
    spireH: number,
    addCol = true,
  ) => {
    const tg = new THREE.Group();
    tg.position.set(tx, 0, tz);

    const baseGeo = new THREE.CylinderGeometry(radius * 1.08, radius * 1.18, 2.2, 12);
    const shaftGeo = new THREE.CylinderGeometry(radius, radius * 1.05, height, 12);
    const collarGeo = new THREE.CylinderGeometry(radius * 1.18, radius * 1.06, 1.4, 12);
    const spireGeo = new THREE.ConeGeometry(radius * 1.24, spireH, 12);
    const finialGeo = new THREE.CylinderGeometry(0.06, 0.14, 1.8, 6);
    geometries.push(baseGeo, shaftGeo, collarGeo, spireGeo, finialGeo);

    addMesh(tg, baseGeo, materials.darkStone, 0, 1.1, 0);
    addMesh(tg, shaftGeo, materials.castleStone, 0, height * 0.5 + 1.0, 0);
    addMesh(tg, collarGeo, materials.castleStone, 0, height + 1.4, 0);
    addMesh(tg, spireGeo, materials.slateRoof, 0, height + 2.0 + spireH * 0.5, 0);
    addMesh(tg, finialGeo, materials.bronzeTrim, 0, height + 2.0 + spireH + 0.8, 0);

    // Glowing arched arrow-slit windows
    const slitGeo = new THREE.PlaneGeometry(0.55, 1.35);
    geometries.push(slitGeo);
    for (let a = 0; a < 4; a++) {
      const ang = (a * Math.PI) / 2 + 0.4;
      const wMesh = new THREE.Mesh(slitGeo, materials.glowingWindow);
      wMesh.position.set(
        Math.sin(ang) * (radius + 0.05),
        height * 0.72,
        Math.cos(ang) * (radius + 0.05),
      );
      wMesh.rotation.y = ang;
      tg.add(wMesh);
    }

    castle.add(tg);
    if (addCol) {
      collisions.addCylinder(`castle_tower_${tx}_${tz}`, cx + tx, cz + tz, radius + 0.35, baseY - 2, baseY + height + 4);
    }
  };

  // Four corner curtain-wall towers
  addSpireTower(-15.5, 14.5, 3.1, 12.5, 6.2);
  addSpireTower(15.5, 14.5, 3.1, 12.5, 6.2);
  addSpireTower(-16.5, -13.5, 3.3, 14.5, 7.0);
  addSpireTower(16.5, -13.5, 3.3, 14.5, 7.0);

  // Flanking Gatehouse Twin Towers (South Entrance at z = +16.5) with wide open passage between them!
  addSpireTower(-5.2, 16.5, 2.5, 11.2, 5.2);
  addSpireTower(5.2, 16.5, 2.5, 11.2, 5.2);

  // Gatehouse bridge lintel & portcullis arch high above walkable opening (walkable height 5.6m)
  const gateLintelGeo = new THREE.BoxGeometry(8.2, 3.8, 3.6);
  const gateMerlonGeo = new THREE.BoxGeometry(1.1, 1.1, 0.9);
  geometries.push(gateLintelGeo, gateMerlonGeo);
  addMesh(castle, gateLintelGeo, materials.castleStone, 0, 7.6, 16.5);
  for (let m = -3; m <= 3; m += 2) {
    addMesh(castle, gateMerlonGeo, materials.castleStone, m * 1.1, 10.0, 17.8);
  }
  // Warm glowing archway crest sconce
  const gateLanternGeo = new THREE.BoxGeometry(0.9, 1.1, 0.4);
  addMesh(castle, gateLanternGeo, materials.lanternGlass, 0, 6.4, 18.4, false, false, geometries);

  // Curtain Walls (West, East, North, and South-West / South-East flanks leaving gate open)
  const addCurtainWall = (
    wx: number,
    wz: number,
    length: number,
    rotY: number,
    height = 7.4,
    thick = 2.2,
  ) => {
    const wallG = new THREE.Group();
    wallG.position.set(wx, 0, wz);
    wallG.rotation.y = rotY;
    const bodyGeo = new THREE.BoxGeometry(length, height, thick);
    const parapetGeo = new THREE.BoxGeometry(length, 0.9, 0.65);
    geometries.push(bodyGeo, parapetGeo);
    addMesh(wallG, bodyGeo, materials.castleStone, 0, height * 0.5, 0);
    addMesh(wallG, parapetGeo, materials.darkStone, 0, height + 0.45, thick * 0.35);

    // Battlement merlons
    const count = Math.floor(length / 2.2);
    for (let i = 0; i < count; i++) {
      const mx = -length * 0.44 + (i / Math.max(1, count - 1)) * length * 0.88;
      addMesh(wallG, gateMerlonGeo, materials.castleStone, mx, height + 1.0, thick * 0.35);
    }
    castle.add(wallG);
    collisions.addBox(
      `castle_wall_${wx}_${wz}`,
      cx + wx,
      cz + wz,
      length,
      thick + 0.3,
      rotY,
      baseY - 2,
      baseY + height + 2,
    );
  };

  addCurtainWall(-10.5, 15.5, 7.6, -0.18);
  addCurtainWall(10.5, 15.5, 7.6, 0.18);
  addCurtainWall(-16.0, 0.5, 25.0, Math.PI * 0.5);
  addCurtainWall(16.0, 0.5, 25.0, Math.PI * 0.5);
  addCurtainWall(0, -13.8, 30.0, 0);

  // Grand Central Keep & Tallest Spire (North-Center of Courtyard, iconic skyline silhouette!)
  const keepG = new THREE.Group();
  keepG.position.set(0, 0, -5.8);

  const mainHallGeo = new THREE.BoxGeometry(14.5, 13.5, 11.5);
  const hallRoofGeo = createGableRoofGeo(15.6, 5.8, 12.4);
  const upperKeepGeo = new THREE.BoxGeometry(9.0, 12.0, 8.6);
  const grandSpireBaseGeo = new THREE.CylinderGeometry(3.4, 3.8, 14.0, 8);
  const grandSpireConeGeo = new THREE.ConeGeometry(4.2, 13.5, 8);
  const grandFinialGeo = new THREE.CylinderGeometry(0.08, 0.2, 3.2, 6);
  geometries.push(
    mainHallGeo,
    hallRoofGeo,
    upperKeepGeo,
    grandSpireBaseGeo,
    grandSpireConeGeo,
    grandFinialGeo,
  );

  addMesh(keepG, mainHallGeo, materials.castleStone, 0, 6.75, 0);
  addMesh(keepG, hallRoofGeo, materials.slateRoof, 0, 13.5, 0);
  addMesh(keepG, upperKeepGeo, materials.castleStone, 0, 16.5, -1.2);
  addMesh(keepG, grandSpireBaseGeo, materials.castleStone, 0, 26.5, -1.2);
  addMesh(keepG, grandSpireConeGeo, materials.slateRoof, 0, 39.8, -1.2);
  addMesh(keepG, grandFinialGeo, materials.bronzeTrim, 0, 47.6, -1.2);

  // Flanking keep turrets for rich gothic fantasy skyline (Ref Image 2 silhouette!)
  const miniTurretShaft = new THREE.CylinderGeometry(1.75, 1.9, 18.0, 10);
  const miniTurretSpire = new THREE.ConeGeometry(2.2, 8.2, 10);
  geometries.push(miniTurretShaft, miniTurretSpire);
  for (const [tx, tz] of [
    [-7.2, 5.2],
    [7.2, 5.2],
    [-6.6, -5.2],
    [6.6, -5.2],
  ]) {
    addMesh(keepG, miniTurretShaft, materials.castleStone, tx, 9.0, tz);
    addMesh(keepG, miniTurretSpire, materials.slateRoof, tx, 21.8, tz);
  }

  // Grand arched oak keep doors & glowing rose window
  const doorFrameGeo = new THREE.BoxGeometry(4.4, 5.2, 0.9);
  const doorWoodGeo = new THREE.BoxGeometry(3.2, 4.4, 0.95);
  const windowGeo = new THREE.PlaneGeometry(1.4, 2.6);
  geometries.push(doorFrameGeo, doorWoodGeo, windowGeo);
  addMesh(keepG, doorFrameGeo, materials.darkStone, 0, 2.6, 5.7);
  addMesh(keepG, doorWoodGeo, materials.darkTimber, 0, 2.2, 5.75);
  for (const wx of [-4.2, 0, 4.2]) {
    addMesh(keepG, windowGeo, materials.glowingWindow, wx, 9.2, 5.82, false, false);
  }

  castle.add(keepG);
  collisions.addBox('castle_main_keep', cx, cz - 5.8, 15.8, 12.6, 0, baseY - 2, baseY + 35);

  // Stone waterfall sluice arch built into the southern crag face below the castle
  const sluiceArch = createStoneArchGroup(4.2, 2.2, 2.2, materials.darkStone, materials.mossyStone, geometries);
  sluiceArch.position.set(2, -7.8, 35.0);
  castle.add(sluiceArch);

  return castle;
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

    onDoorCreated?.({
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

    // Anvil on oak stump & quenching trough
    addMesh(g, stumpGeo, materials.bark, 1.1, 0.45, 1.1);
    addMesh(g, anvilBaseGeo, materials.ironMetal, 1.1, 0.94, 1.1);
    addMesh(g, anvilTopGeo, materials.ironMetal, 1.1, 1.16, 1.1);
    addMesh(g, troughGeo, materials.weatheredWood, 2.6, 0.45, -0.1);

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

    addMesh(g, postGeo, materials.darkTimber, -1.65, 1.4, -0.8);
    addMesh(g, postGeo, materials.darkTimber, 1.65, 1.4, -0.8);
    addMesh(g, postGeo, materials.darkTimber, -1.65, 1.25, 0.8);
    addMesh(g, postGeo, materials.darkTimber, 1.65, 1.25, 0.8);
    addMesh(g, counterGeo, materials.weatheredWood, 0, 0.48, 0.25);

    const awning = addMesh(g, awningGeo, awningMat, 0, 2.68, 0);
    awning.rotation.x = 0.22;

    addMesh(g, crateGeo, materials.weatheredWood, -0.85, 1.25, 0.25);
    addMesh(g, crateGeo, materials.darkTimber, 0.75, 1.25, 0.15);
    addMesh(g, barrelGeo, materials.weatheredWood, 2.15, 0.43, 0.3);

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

  return g;
}

/**
 * 3. MOSSY OVERLOOK STONE ARCHWAY framing the spawn cobblestone path (Ref Image 2 tribute).
 */
export function buildOverlookArchway(
  materials: MaterialLibrary,
  collisions: CollisionSystem,
  geometries: THREE.BufferGeometry[],
): THREE.Group {
  const ax = -20.5;
  const az = 44.5;
  const rotY = -0.35;
  const baseY = getTerrainHeight(ax, az);

  const g = new THREE.Group();
  g.position.set(ax, baseY - 0.3, az);
  g.rotation.y = rotY;

  const arch = createStoneArchGroup(3.8, 2.5, 1.35, materials.ruinStone, materials.mossyStone, geometries);
  g.add(arch);

  // Flanking low tumbled dry-stone wall wings
  const wingGeo = new THREE.BoxGeometry(2.6, 1.35, 1.1);
  geometries.push(wingGeo);
  addMesh(g, wingGeo, materials.mossyStone, -3.7, 0.65, 0.1);
  addMesh(g, wingGeo, materials.mossyStone, 3.7, 0.65, -0.1);

  // Colliders for the left & right pillars ONLY so player walks right through the arch!
  const cosR = Math.cos(rotY);
  const sinR = Math.sin(rotY);
  for (const side of [-1, 1]) {
    const localX = side * 3.2;
    const wx = ax + localX * cosR;
    const wz = az - localX * sinR;
    collisions.addBox(`overlook_arch_pillar_${side}`, wx, wz, 2.4, 1.4, rotY, baseY - 2, baseY + 5);
  }

  return g;
}

/**
 * 4. OLD ARCH BRIDGE spanning Silverbrook River between Oakhaven Village and Whisperwood/Castle road.
 */
export function buildOldArchBridge(
  materials: MaterialLibrary,
  collisions: CollisionSystem,
  geometries: THREE.BufferGeometry[],
): THREE.Group {
  const bx = 7.0;
  const bz = 26.0;
  const spanLength = 21.0; // X from -3.5 to +17.5
  const deckWidth = 5.0; // Z from 23.5 to 28.5
  const westBankY = getTerrainHeight(bx - spanLength * 0.5, bz);
  const eastBankY = getTerrainHeight(bx + spanLength * 0.5, bz);
  const endY = Math.max(westBankY, eastBankY) - 0.15;
  const archRise = 2.05;

  const bridgeHeightAtX = (worldX: number): number => {
    const t = Math.max(-1, Math.min(1, (worldX - bx) / (spanLength * 0.5)));
    return endY + Math.cos(t * Math.PI * 0.5) * archRise;
  };

  const g = new THREE.Group();
  g.name = 'OldArchBridge';

  // Segmented arched stone deck & masonry parapets
  const segments = 14;
  const segLen = spanLength / segments;
  const deckGeo = new THREE.BoxGeometry(segLen + 0.14, 0.55, deckWidth);
  const parapetGeo = new THREE.BoxGeometry(segLen + 0.12, 1.05, 0.48);
  const capstoneGeo = new THREE.BoxGeometry(segLen + 0.16, 0.18, 0.62);
  geometries.push(deckGeo, parapetGeo, capstoneGeo);

  for (let i = 0; i < segments; i++) {
    const u0 = -0.5 + i / segments;
    const u1 = -0.5 + (i + 1) / segments;
    const uMid = (u0 + u1) * 0.5;
    const wx0 = bx + u0 * spanLength;
    const wx1 = bx + u1 * spanLength;
    const wxMid = bx + uMid * spanLength;
    const y0 = bridgeHeightAtX(wx0);
    const y1 = bridgeHeightAtX(wx1);
    const yMid = (y0 + y1) * 0.5;
    const slopeAngle = Math.atan2(y1 - y0, wx1 - wx0);

    const segG = new THREE.Group();
    segG.position.set(wxMid, yMid, bz);
    segG.rotation.z = slopeAngle;

    addMesh(segG, deckGeo, materials.castleStone, 0, -0.26, 0);
    addMesh(segG, parapetGeo, materials.mossyStone, 0, 0.52, -deckWidth * 0.5 + 0.24);
    addMesh(segG, parapetGeo, materials.mossyStone, 0, 0.52, deckWidth * 0.5 - 0.24);
    addMesh(segG, capstoneGeo, materials.darkStone, 0, 1.08, -deckWidth * 0.5 + 0.24);
    addMesh(segG, capstoneGeo, materials.darkStone, 0, 1.08, deckWidth * 0.5 - 0.24);

    g.add(segG);
  }

  // Heavy river piers & masonry abutment spandrels
  const pierGeo = new THREE.BoxGeometry(2.2, 5.2, deckWidth + 0.9);
  const postGeo = new THREE.BoxGeometry(0.75, 1.55, 0.75);
  geometries.push(pierGeo, postGeo);

  for (const px of [bx - 6.8, bx + 6.8]) {
    addMesh(g, pierGeo, materials.darkStone, px, endY - 1.7, bz);
  }
  for (const px of [bx - spanLength * 0.5, bx + spanLength * 0.5]) {
    for (const pz of [bz - deckWidth * 0.5 + 0.24, bz + deckWidth * 0.5 - 0.24]) {
      addMesh(g, postGeo, materials.castleStone, px, endY + 0.75, pz);
    }
  }

  // Register exact analytical walkable arch deck
  collisions.addWalkableDeck({
    id: 'old_arch_bridge_deck',
    surface: 'stone',
    contains: (x, z) =>
      x >= bx - spanLength * 0.5 - 0.6 &&
      x <= bx + spanLength * 0.5 + 0.6 &&
      z >= bz - deckWidth * 0.5 + 0.2 &&
      z <= bz + deckWidth * 0.5 - 0.2,
    getHeight: (x) => bridgeHeightAtX(x),
  });

  // Parapet wall colliders along North & South bridge edges
  collisions.addBox(
    'bridge_parapet_north',
    bx,
    bz - deckWidth * 0.5 + 0.2,
    spanLength,
    0.6,
    0,
    endY - 1,
    endY + archRise + 1.8,
  );
  collisions.addBox(
    'bridge_parapet_south',
    bx,
    bz + deckWidth * 0.5 - 0.2,
    spanLength,
    0.6,
    0,
    endY - 1,
    endY + archRise + 1.8,
  );

  return g;
}

/**
 * 5. MOSSGATE RUINS — Ancient two-tier moss-draped arched sanctuary in Whisperwood (Ref Image 3 inspired).
 */
export function buildMossgateRuins(
  materials: MaterialLibrary,
  collisions: CollisionSystem,
  geometries: THREE.BufferGeometry[],
): THREE.Group {
  const rx = 72.0;
  const rz = 16.0;
  const baseY = getTerrainHeight(rx, rz);

  const g = new THREE.Group();
  g.name = 'MossgateRuins';
  g.position.set(rx, baseY, rz);

  // Flagstone sanctuary floor & worn steps
  const floorGeo = new THREE.BoxGeometry(14.0, 0.5, 11.0);
  addMesh(g, floorGeo, materials.mossyStone, 0, 0.15, 0, false, true, geometries);

  // Grand Lower Sanctuary Archway (facing West toward approaching path)
  const mainArch = createStoneArchGroup(4.2, 4.0, 1.55, materials.ruinStone, materials.mossyStone, geometries);
  mainArch.position.set(0, 0.3, -2.5);
  g.add(mainArch);

  // Second-tier ruined upper arch & mossy cornice (Ref Image 3 iconic two-story ruin!)
  const corniceGeo = new THREE.BoxGeometry(8.2, 0.72, 2.2);
  geometries.push(corniceGeo);
  addMesh(g, corniceGeo, materials.mossyStone, 0, 6.75, -2.5);

  const upperArch = createStoneArchGroup(3.2, 2.6, 1.35, materials.ruinStone, materials.mossyStone, geometries);
  upperArch.position.set(0, 7.05, -2.5);
  g.add(upperArch);

  // Flanking perpendicular side archway
  const sideArch = createStoneArchGroup(3.4, 3.2, 1.35, materials.ruinStone, materials.mossyStone, geometries);
  sideArch.position.set(-5.6, 0.3, 1.6);
  sideArch.rotation.y = Math.PI * 0.42;
  g.add(sideArch);

  // Broken fluted columns & fallen masonry blocks around the clearing
  const colGeo = new THREE.CylinderGeometry(0.58, 0.66, 4.4, 8);
  const brokenColGeo = new THREE.CylinderGeometry(0.56, 0.64, 2.3, 8);
  const blockGeo = new THREE.BoxGeometry(1.5, 0.9, 1.1);
  geometries.push(colGeo, brokenColGeo, blockGeo);

  addMesh(g, colGeo, materials.ruinStone, 5.4, 2.2, 2.2);
  addMesh(g, brokenColGeo, materials.mossyStone, 5.4, 1.15, -2.6);
  const fallen = addMesh(g, colGeo, materials.mossyStone, 3.6, 0.6, 4.8);
  fallen.rotation.z = Math.PI * 0.48;
  fallen.rotation.y = 0.5;
  addMesh(g, blockGeo, materials.ruinStone, -4.2, 0.45, 5.4);

  // Inscribed Mossgate Waystone Monolith at center
  const monoBaseGeo = new THREE.BoxGeometry(1.8, 0.5, 1.8);
  const monoPillarGeo = new THREE.BoxGeometry(0.95, 2.7, 0.65);
  const runeStripGeo = new THREE.PlaneGeometry(0.32, 1.45);
  geometries.push(monoBaseGeo, monoPillarGeo, runeStripGeo);
  addMesh(g, monoBaseGeo, materials.darkStone, 0, 0.55, 0.8);
  addMesh(g, monoPillarGeo, materials.mossyStone, 0, 1.85, 0.8);
  addMesh(g, runeStripGeo, materials.runeGlow, 0, 2.0, 1.15, false, false);

  // Colliders for major pillars & monolith (leaving archways cleanly walkable!)
  collisions.addBox('mossgate_main_left', rx - 2.9, rz - 2.5, 1.8, 1.8, 0, baseY - 1, baseY + 11);
  collisions.addBox('mossgate_main_right', rx + 2.9, rz - 2.5, 1.8, 1.8, 0, baseY - 1, baseY + 11);
  collisions.addCylinder('mossgate_col_se', rx + 5.4, rz + 2.2, 0.85, baseY - 1, baseY + 5);
  collisions.addCylinder('mossgate_col_ne', rx + 5.4, rz - 2.6, 0.85, baseY - 1, baseY + 4);
  collisions.addBox('mossgate_monolith', rx, rz + 0.8, 1.3, 1.1, 0, baseY - 1, baseY + 4);
  collisions.addBox('mossgate_side_l', rx - 6.0, rz - 0.8, 1.6, 1.6, 0, baseY - 1, baseY + 6);
  collisions.addBox('mossgate_side_r', rx - 5.2, rz + 4.0, 1.6, 1.6, 0, baseY - 1, baseY + 6);

  return g;
}

/**
 * 6. SUNKEN WATCH — Crumbling stone watchtower & half-submerged lakeside arches (Ref Image 4 inspired).
 */
export function buildSunkenWatch(
  materials: MaterialLibrary,
  collisions: CollisionSystem,
  geometries: THREE.BufferGeometry[],
): THREE.Group {
  const sx = -36.5;
  const sz = -26.5;
  const baseY = getTerrainHeight(sx, sz);

  const g = new THREE.Group();
  g.name = 'SunkenWatch';

  // Ruined Watchtower cylinder with jagged broken wall segments
  const towerG = new THREE.Group();
  towerG.position.set(sx, baseY - 0.6, sz);

  const wallSegGeo = new THREE.BoxGeometry(2.6, 6.2, 0.95);
  const shortWallGeo = new THREE.BoxGeometry(2.6, 3.1, 0.95);
  const rubbleGeo = new THREE.DodecahedronGeometry(0.85, 0);
  geometries.push(wallSegGeo, shortWallGeo, rubbleGeo);

  const towerRadius = 3.4;
  for (let i = 0; i < 6; i++) {
    if (i === 1) continue; // Open entrance gap facing the path
    const ang = (i / 6) * Math.PI * 2;
    const isTall = i === 0 || i === 4 || i === 5;
    const wMesh = addMesh(
      towerG,
      isTall ? wallSegGeo : shortWallGeo,
      i % 2 === 0 ? materials.ruinStone : materials.mossyStone,
      Math.cos(ang) * towerRadius,
      isTall ? 3.1 : 1.55,
      Math.sin(ang) * towerRadius,
    );
    wMesh.rotation.y = -ang + Math.PI * 0.5;
  }
  addMesh(towerG, rubbleGeo, materials.mossyStone, 2.2, 0.6, 2.4);
  addMesh(towerG, rubbleGeo, materials.ruinStone, -3.0, 0.5, 2.1);
  g.add(towerG);

  collisions.addCylinder('sunken_watch_tower_n', sx - 2.4, sz - 2.0, 1.5, baseY - 2, baseY + 7);
  collisions.addCylinder('sunken_watch_tower_w', sx - 3.3, sz + 0.5, 1.5, baseY - 2, baseY + 7);
  collisions.addCylinder('sunken_watch_tower_s', sx - 0.8, sz + 3.2, 1.5, baseY - 2, baseY + 5);

  // Two atmospheric half-submerged stone arches wading into Mirror Tarn (directly evoking Ref Image 4!)
  const waterArch1 = createStoneArchGroup(3.2, 2.8, 1.15, materials.ruinStone, materials.mossyStone, geometries);
  waterArch1.position.set(-25.5, -0.9, -24.0);
  waterArch1.rotation.y = 0.65;
  g.add(waterArch1);

  const waterArch2 = createStoneArchGroup(2.9, 2.1, 1.05, materials.mossyStone, materials.ruinStone, geometries);
  waterArch2.position.set(-18.0, -1.4, -28.0);
  waterArch2.rotation.y = -0.35;
  g.add(waterArch2);

  // Shore-edge broken wall & relic monolith
  const shoreWallGeo = new THREE.BoxGeometry(5.5, 2.3, 1.1);
  geometries.push(shoreWallGeo);
  const shoreWall = addMesh(g, shoreWallGeo, materials.ruinStone, -31.0, baseY + 0.6, -21.5);
  shoreWall.rotation.y = 0.45;
  collisions.addBox('sunken_shore_wall', -31.0, -21.5, 5.5, 1.2, 0.45, baseY - 1, baseY + 3.5);

  return g;
}

/**
 * 7. HOLLOWDEEP CAVERN — Mysterious carved cliffside cave entrance with ancient glowing runes.
 */
export function buildHollowdeepCavern(
  materials: MaterialLibrary,
  collisions: CollisionSystem,
  geometries: THREE.BufferGeometry[],
): THREE.Group {
  const cx = 102.5;
  const cz = -18.0;
  const baseY = getTerrainHeight(cx - 4.5, cz);

  const g = new THREE.Group();
  g.name = 'HollowdeepCavern';
  g.position.set(cx, baseY - 0.5, cz);
  g.rotation.y = -Math.PI * 0.5; // Facing West toward the Whisperwood trail

  // Dramatic rocky crag surround embedded cleanly into the eastern cliff
  const rockGeo = new THREE.DodecahedronGeometry(4.6, 1);
  const lintelGeo = new THREE.BoxGeometry(7.8, 1.45, 2.8);
  const jambGeo = new THREE.BoxGeometry(1.85, 5.2, 2.6);
  const darkTunnelGeo = new THREE.BoxGeometry(4.8, 5.0, 5.5);
  const runeStoneGeo = new THREE.BoxGeometry(0.45, 2.4, 0.22);
  geometries.push(rockGeo, lintelGeo, jambGeo, darkTunnelGeo, runeStoneGeo);

  // Flanking crag boulders
  const r1 = addMesh(g, rockGeo, materials.darkStone, -5.6, 2.6, -1.2);
  r1.scale.set(1.2, 1.45, 1.1);
  const r2 = addMesh(g, rockGeo, materials.darkStone, 5.6, 2.8, -1.0);
  r2.scale.set(1.25, 1.5, 1.1);
  const rTop = addMesh(g, rockGeo, materials.mossyStone, 0, 7.6, -2.0);
  rTop.scale.set(2.1, 1.15, 1.4);

  // Carved stone portal lintel & jambs
  addMesh(g, jambGeo, materials.ruinStone, -2.9, 2.6, 0.5);
  addMesh(g, jambGeo, materials.ruinStone, 2.9, 2.6, 0.5);
  addMesh(g, lintelGeo, materials.mossyStone, 0, 5.65, 0.5);

  // Faintly luminous ancient rune inlays
  addMesh(g, runeStoneGeo, materials.runeGlow, -2.9, 2.8, 1.85, false, false);
  addMesh(g, runeStoneGeo, materials.runeGlow, 2.9, 2.8, 1.85, false, false);
  const topRune = addMesh(g, runeStoneGeo, materials.runeGlow, 0, 5.65, 1.95, false, false);
  topRune.rotation.z = Math.PI * 0.5;

  // Walkable recessed Hollowdeep Cavern interior chamber (10m deep stone gallery, ready for future dungeon transition)
  const chamberFloorGeo = new THREE.BoxGeometry(6.8, 0.5, 12.5);
  const chamberWallGeo = new THREE.BoxGeometry(1.4, 5.8, 12.5);
  const chamberRoofGeo = new THREE.BoxGeometry(8.8, 1.6, 13.0);
  const chamberBackGeo = new THREE.BoxGeometry(7.2, 5.8, 1.4);
  const altarGeo = new THREE.BoxGeometry(1.8, 1.15, 1.1);
  const stalagmiteGeo = new THREE.ConeGeometry(0.48, 2.2, 6);
  geometries.push(chamberFloorGeo, chamberWallGeo, chamberRoofGeo, chamberBackGeo, altarGeo, stalagmiteGeo);

  addMesh(g, chamberFloorGeo, materials.darkStone, 0, 0.1, -5.2, false, true);
  addMesh(g, chamberWallGeo, materials.darkStone, -3.6, 2.8, -5.2, false, true);
  addMesh(g, chamberWallGeo, materials.darkStone, 3.6, 2.8, -5.2, false, true);
  addMesh(g, chamberRoofGeo, materials.darkStone, 0, 5.9, -5.4, false, true);
  addMesh(g, chamberBackGeo, materials.cavernVoid, 0, 2.8, -11.2, false, false);

  // Ancient rune altar & stalagmites inside the cavern chamber
  addMesh(g, altarGeo, materials.mossyStone, 0, 0.85, -8.8);
  const altarRune = addMesh(g, runeStoneGeo, materials.runeGlow, 0, 1.65, -8.8, false, false);
  altarRune.scale.set(0.8, 0.55, 1);
  addMesh(g, stalagmiteGeo, materials.darkStone, -2.3, 1.2, -6.5);
  addMesh(g, stalagmiteGeo, materials.darkStone, 2.2, 1.0, -7.8);

  // Walkable stone cavern floor deck (overrides steep cliff heightfield inside the gallery!)
  collisions.addWalkableDeck({
    id: 'hollowdeep_interior_floor',
    surface: 'stone',
    contains: (wx, wz) => wx >= cx - 2.0 && wx <= cx + 10.6 && Math.abs(wz - cz) <= 3.0,
    getHeight: () => baseY - 0.15,
  });

  // Solid colliders along cavern portal jambs, side gallery walls, and rear seal
  collisions.addBox('cavern_jamb_n', cx - 0.5, cz - 3.6, 3.2, 2.6, 0, baseY - 2, baseY + 9);
  collisions.addBox('cavern_jamb_s', cx - 0.5, cz + 3.6, 3.2, 2.6, 0, baseY - 2, baseY + 9);
  collisions.addBox('cavern_wall_n', cx + 5.2, cz - 3.7, 12.2, 1.6, 0, baseY - 2, baseY + 9);
  collisions.addBox('cavern_wall_s', cx + 5.2, cz + 3.7, 12.2, 1.6, 0, baseY - 2, baseY + 9);
  collisions.addBox('cavern_deep_seal', cx + 10.6, cz, 1.8, 7.6, 0, baseY - 2, baseY + 9);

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

  return g;
}
