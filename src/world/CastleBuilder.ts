import * as THREE from 'three';
import { CollisionSystem } from '../core/CollisionSystem';
import { MaterialLibrary } from '../rendering/MaterialLibrary';
import { getTerrainHeight } from './Terrain';
import { addMesh, createGableRoofGeo, createStoneArchGroup } from './ArchitecturePrimitives';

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

