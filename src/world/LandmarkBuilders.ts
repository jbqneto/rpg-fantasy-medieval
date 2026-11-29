import * as THREE from 'three';
import { CollisionSystem } from '../core/CollisionSystem';
import { MaterialLibrary } from '../rendering/MaterialLibrary';
import { getTerrainHeight } from './Terrain';
import { addMesh, createStoneArchGroup } from './ArchitecturePrimitives';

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

    // Segmented parapet colliders matching the arch profile so free air above masonry ends is never blocked (P0-05 #5)
    const segMinY = Math.min(y0, y1) - 0.55;
    const segMaxY = Math.max(y0, y1) + 1.18;
    collisions.addBox(
      `bridge_parapet_north_${i}`,
      wxMid,
      bz - deckWidth * 0.5 + 0.2,
      segLen + 0.14,
      0.6,
      0,
      segMinY,
      segMaxY,
    );
    collisions.addBox(
      `bridge_parapet_south_${i}`,
      wxMid,
      bz + deckWidth * 0.5 - 0.2,
      segLen + 0.14,
      0.6,
      0,
      segMinY,
      segMaxY,
    );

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

  // Register walkable flagstone sanctuary deck (P0-05 / P3-01: aligns player foot height with slab top Y = baseY + 0.40)
  collisions.addWalkableDeck({
    id: 'mossgate_sanctuary_slab',
    surface: 'stone',
    contains: (wx, wz) => Math.abs(wx - rx) <= 7.0 && Math.abs(wz - rz) <= 5.5,
    getHeight: () => baseY + 0.4,
  });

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

