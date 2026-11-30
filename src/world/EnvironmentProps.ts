import * as THREE from 'three';
import { AssetManager } from '../assets/AssetManager';
import { fitModelToBounds } from '../assets/ModelPlacement';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { QualityPreset, WORLD_CONFIG } from '../config/constants';
import {
  BANNERS,
  CAMPFIRES,
  INTERACTABLES,
  InteractableDefinition,
  VILLAGE_BUILDINGS,
  VILLAGE_FENCES,
  WHISPERWOOD_CLEARINGS,
} from '../config/worldData';
import { CollisionSystem } from '../core/CollisionSystem';
import { MaterialLibrary } from '../rendering/MaterialLibrary';
import { getRiverDistance, getRoadInfluence, getTerrainHeight, getTerrainNormal } from './Terrain';

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

interface CampfireAnim {
  flameA: THREE.Mesh;
  flameB: THREE.Mesh;
  light?: THREE.PointLight;
  baseIntensity: number;
  phase: number;
}

interface BirdAnim {
  group: THREE.Group;
  wingL: THREE.Mesh;
  wingR: THREE.Mesh;
  centerX: number;
  centerZ: number;
  altitude: number;
  radius: number;
  speed: number;
  phase: number;
}

export class EnvironmentProps {
  readonly group = new THREE.Group();

  private geometries: THREE.BufferGeometry[] = [];
  private localMaterials: THREE.Material[] = [];

  private coniferTrunks!: THREE.InstancedMesh;
  private coniferCrowns!: THREE.InstancedMesh;
  private maxConifers = 0;

  private oakTrunks!: THREE.InstancedMesh;
  private oakCrowns!: THREE.InstancedMesh;
  private maxOaks = 0;
  private pineLocations: Array<{ x: number; y: number; z: number; scale: number; rotY: number }> = [];
  private oakLocations: Array<{ x: number; y: number; z: number; scale: number; rotY: number }> = [];
  private externalTreeRoots: THREE.Group[] = [];

  private grassInstanced!: THREE.InstancedMesh;
  private maxGrass = 0;

  private flowerInstanced!: THREE.InstancedMesh;
  private maxFlowers = 0;

  private mushroomStems!: THREE.InstancedMesh;
  private mushroomCaps!: THREE.InstancedMesh;
  private maxMushrooms = 0;

  private ruinFragments!: THREE.InstancedMesh;
  private maxRuinFragments = 0;

  private campfires: CampfireAnim[] = [];
  private birds: BirdAnim[] = [];

  private wispPoints!: THREE.Points;
  private wispGeo!: THREE.BufferGeometry;
  private wispMat!: THREE.PointsMaterial;
  private wispBase!: Float32Array;
  private maxWisps = 0;

  constructor(materials: MaterialLibrary, collisions: CollisionSystem) {
    this.group.name = 'EnvironmentProps';

    this.buildTrees(materials, collisions);
    this.buildRocksAndLogs(materials, collisions);
    this.buildGrassAndWildflowers(materials);
    this.buildFences(materials, collisions);
    this.buildCampfires(materials, collisions);
    this.buildBanners(materials);
    this.buildAbandonedCarts(materials, collisions);
    this.buildInteractableProps(materials, collisions);
    this.buildForestWisps(materials);
    this.buildAlpineBirds(materials);
  }

  private isClearForVegetation(x: number, z: number, minRoadDistWeight = 0.08): boolean {
    const y = getTerrainHeight(x, z);
    if (y < WORLD_CONFIG.WATER_LEVEL + 0.55) return false;
    if (y > 38) return false;

    // Keep roads clear
    if (getRoadInfluence(x, z).weight > minRoadDistWeight) return false;

    // Keep river corridor clear
    if (z > 0 && getRiverDistance(x, z) < 7.8) return false;

    // Keep Highspire Keep courtyard clear
    if (Math.hypot(x, z + 90) < 28) return false;

    // Keep waterfall face clear
    if (Math.hypot(x - 2, z + 48) < 12) return false;

    // Keep Oakhaven village buildings & square clear
    if (Math.hypot(x + 34, z - 22) < 15) return false;
    for (const b of VILLAGE_BUILDINGS) {
      if (Math.hypot(x - b.x, z - b.z) < 9.5) return false;
    }

    // Keep Mossgate Ruins plaza, Sunken Watch, Cavern mouth & Spawn Overlook clear
    if (Math.hypot(x - 72, z - 16) < 11.5) return false;
    if (Math.hypot(x + 36.5, z + 26.5) < 9.5) return false;
    if (Math.hypot(x - 99, z + 18) < 11.0) return false;
    if (Math.hypot(x + 22, z - 49) < 8.5) return false;

    // Keep the 3 Whisperwood combat clearings open and readable (P3-01)
    for (let i = 0; i < WHISPERWOOD_CLEARINGS.length; i++) {
      const glade = WHISPERWOOD_CLEARINGS[i];
      if (Math.hypot(x - glade.x, z - glade.z) < glade.radius - 1.2) return false;
    }

    // Preserve sightline corridor from Whisperwood entry (46, 21) -> Elder Oak Glade (64, 18) -> Mossgate Arch (72, 16)
    if (x >= 44 && x <= 73 && Math.abs(z - (21 - ((x - 44) / 29) * 5)) < 4.8) return false;

    // Keep Old Arch Bridge clear
    if (x > -8 && x < 22 && z > 19 && z < 33) return false;

    return true;
  }

  private buildTrees(materials: MaterialLibrary, collisions: CollisionSystem): void {
    const rand = seededRand(8841);

    // 1. Composite multi-tier Alpine Conifer geometries (merged 3-tier boughs + tapered trunk)
    const trunkGeo = new THREE.CylinderGeometry(0.18, 0.36, 3.6, 7);
    trunkGeo.translate(0, 1.8, 0);

    const tier1 = new THREE.ConeGeometry(2.35, 3.8, 7);
    tier1.translate(0, 3.8, 0);
    const tier2 = new THREE.ConeGeometry(1.85, 3.4, 7);
    tier2.translate(0, 5.7, 0);
    const tier3 = new THREE.ConeGeometry(1.22, 2.8, 7);
    tier3.translate(0, 7.5, 0);
    const crownGeo = mergeGeometries([tier1, tier2, tier3]);
    tier1.dispose();
    tier2.dispose();
    tier3.dispose();
    this.geometries.push(trunkGeo, crownGeo);

    // 2. Composite Broadleaf Ancient Oak geometries (gnarled trunk + 4 overlapping organic canopy lobes)
    const oakTrunkGeo = new THREE.CylinderGeometry(0.32, 0.56, 3.8, 7);
    oakTrunkGeo.translate(0, 1.9, 0);

    const lobe1 = new THREE.DodecahedronGeometry(2.45, 1);
    lobe1.translate(0, 5.2, 0);
    const lobe2 = new THREE.DodecahedronGeometry(1.85, 1);
    lobe2.translate(1.45, 4.7, 0.7);
    const lobe3 = new THREE.DodecahedronGeometry(1.75, 1);
    lobe3.translate(-1.35, 4.9, -0.6);
    const lobe4 = new THREE.DodecahedronGeometry(1.55, 1);
    lobe4.translate(0.1, 6.2, -0.8);
    const oakCrownGeo = mergeGeometries([lobe1, lobe2, lobe3, lobe4]);
    lobe1.dispose();
    lobe2.dispose();
    lobe3.dispose();
    lobe4.dispose();
    this.geometries.push(oakTrunkGeo, oakCrownGeo);

    interface TreeSpot {
      x: number;
      z: number;
      y: number;
      scale: number;
      rotY: number;
      tint: THREE.Color;
    }

    const coniferSpots: TreeSpot[] = [];
    const oakSpots: TreeSpot[] = [];
    const tmpNorm = new THREE.Vector3();

    // Generate dense Whisperwood + valley slopes + scenic castle hillsides
    for (let i = 0; i < 620; i++) {
      // Bias 42% of candidates into Whisperwood for lush enchanted forest density
      let x: number;
      let z: number;
      if (i < 240) {
        const ang = rand() * Math.PI * 2;
        const r = Math.sqrt(rand()) * 48;
        x = 68 + Math.cos(ang) * r;
        z = 22 + Math.sin(ang) * r;
      } else {
        const ang = rand() * Math.PI * 2;
        const r = 18 + Math.sqrt(rand()) * 145;
        x = Math.cos(ang) * r;
        z = Math.sin(ang) * r;
      }

      if (!this.isClearForVegetation(x, z)) continue;
      getTerrainNormal(x, z, tmpNorm);
      if (tmpNorm.y < 0.72) continue;

      const y = getTerrainHeight(x, z);
      const inForest = Math.hypot(x - 68, z - 22) < 48;
      const isOak = inForest ? rand() < 0.36 : rand() < 0.16;
      const scale = (inForest ? 0.92 : 0.78) + rand() * 0.62;
      const rotY = rand() * Math.PI * 2;

      const tint = new THREE.Color();
      if (isOak) {
        tint.setHSL(0.26 + (rand() - 0.5) * 0.055, 0.38 + rand() * 0.14, 0.25 + rand() * 0.1);
        oakSpots.push({ x, z, y, scale, rotY, tint });
      } else {
        tint.setHSL(0.35 + (rand() - 0.5) * 0.045, 0.34 + rand() * 0.14, 0.18 + rand() * 0.09);
        coniferSpots.push({ x, z, y, scale, rotY, tint });
      }
    }

    // Add iconic framing hero oaks: lakeside promontory tree (Ref Image 4) & spawn overlook framing trees (Ref Image 2)
    const heroOaks: [number, number, number][] = [
      [-14.5, -14.5, 1.35], // Scenic lakeside island/promontory willow-oak
      [-31.5, 53.0, 1.25],  // Left frame at Spawn Overlook
      [-12.0, 48.5, 1.15],  // Right frame near Spawn Overlook
      [-48.0, 29.0, 1.2],   // Village green elder oak
      [62.0, 10.5, 1.55],   // Giant Whisperwood ancient oak near Mossgate
      [81.5, 22.0, 1.5],    // Giant Whisperwood ancient oak
    ];
    for (const [hx, hz, hs] of heroOaks) {
      const hy = getTerrainHeight(hx, hz);
      if (hy > 0.2) {
        oakSpots.push({
          x: hx,
          z: hz,
          y: hy,
          scale: hs,
          rotY: rand() * Math.PI * 2,
          tint: new THREE.Color().setHSL(0.25, 0.42, 0.28),
        });
      }
    }

    const dummy = new THREE.Object3D();

    // Preserve the exact instanced tree locations for optional licensed GLB upgrades.
    this.pineLocations = coniferSpots.map(({ x, y, z, scale, rotY }) => ({ x, y, z, scale, rotY }));
    this.oakLocations = oakSpots.map(({ x, y, z, scale, rotY }) => ({ x, y, z, scale, rotY }));

    // Populate Conifers
    this.maxConifers = coniferSpots.length;
    this.coniferTrunks = new THREE.InstancedMesh(trunkGeo, materials.bark, this.maxConifers);
    this.coniferCrowns = new THREE.InstancedMesh(crownGeo, materials.coniferFoliage, this.maxConifers);
    this.coniferTrunks.castShadow = true;
    this.coniferTrunks.receiveShadow = true;
    this.coniferCrowns.castShadow = true;
    this.coniferCrowns.receiveShadow = true;

    for (let i = 0; i < coniferSpots.length; i++) {
      const t = coniferSpots[i];
      dummy.position.set(t.x, t.y - 0.25, t.z);
      dummy.rotation.set(0, t.rotY, 0);
      dummy.scale.set(t.scale, t.scale * (0.94 + (i % 5) * 0.04), t.scale);
      dummy.updateMatrix();
      this.coniferTrunks.setMatrixAt(i, dummy.matrix);
      this.coniferCrowns.setMatrixAt(i, dummy.matrix);
      this.coniferCrowns.setColorAt(i, t.tint);

      if (Math.hypot(t.x, t.z) < WORLD_CONFIG.PLAYABLE_RADIUS) {
        collisions.addCylinder(`pine_${i}`, t.x, t.z, 0.42 * t.scale, t.y - 1, t.y + 6 * t.scale);
      }
    }
    this.coniferTrunks.instanceMatrix.needsUpdate = true;
    this.coniferCrowns.instanceMatrix.needsUpdate = true;
    if (this.coniferCrowns.instanceColor) this.coniferCrowns.instanceColor.needsUpdate = true;
    this.coniferTrunks.computeBoundingSphere();
    this.coniferCrowns.computeBoundingSphere();
    this.group.add(this.coniferTrunks, this.coniferCrowns);

    // Populate Broadleaf Oaks
    this.maxOaks = oakSpots.length;
    this.oakTrunks = new THREE.InstancedMesh(oakTrunkGeo, materials.bark, this.maxOaks);
    this.oakCrowns = new THREE.InstancedMesh(oakCrownGeo, materials.oakFoliage, this.maxOaks);
    this.oakTrunks.castShadow = true;
    this.oakTrunks.receiveShadow = true;
    this.oakCrowns.castShadow = true;
    this.oakCrowns.receiveShadow = true;

    for (let i = 0; i < oakSpots.length; i++) {
      const t = oakSpots[i];
      dummy.position.set(t.x, t.y - 0.25, t.z);
      dummy.rotation.set(0, t.rotY, 0);
      dummy.scale.set(t.scale, t.scale, t.scale);
      dummy.updateMatrix();
      this.oakTrunks.setMatrixAt(i, dummy.matrix);
      this.oakCrowns.setMatrixAt(i, dummy.matrix);
      this.oakCrowns.setColorAt(i, t.tint);

      if (Math.hypot(t.x, t.z) < WORLD_CONFIG.PLAYABLE_RADIUS) {
        collisions.addCylinder(`oak_${i}`, t.x, t.z, 0.62 * t.scale, t.y - 1, t.y + 5 * t.scale);
      }
    }
    this.oakTrunks.instanceMatrix.needsUpdate = true;
    this.oakCrowns.instanceMatrix.needsUpdate = true;
    if (this.oakCrowns.instanceColor) this.oakCrowns.instanceColor.needsUpdate = true;
    this.oakTrunks.computeBoundingSphere();
    this.oakCrowns.computeBoundingSphere();
    this.group.add(this.oakTrunks, this.oakCrowns);
  }

  private buildRocksAndLogs(materials: MaterialLibrary, collisions: CollisionSystem): void {
    const rand = seededRand(4419);

    // Mossy Boulders (InstancedMesh)
    const rockGeo = new THREE.DodecahedronGeometry(1.15, 1);
    // Slightly flatten rock base for grounded natural look
    const rPos = rockGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < rPos.count; i++) {
      const y = rPos.getY(i);
      const jitter = 0.85 + (((i * 37) % 13) / 13) * 0.3;
      rPos.setXYZ(i, rPos.getX(i) * jitter, y < 0 ? y * 0.55 : y * 0.88, rPos.getZ(i) * jitter);
    }
    rockGeo.computeVertexNormals();
    this.geometries.push(rockGeo);

    const rockSpots: { x: number; y: number; z: number; sx: number; sy: number; sz: number; ry: number }[] = [];
    for (let i = 0; i < 165; i++) {
      const ang = rand() * Math.PI * 2;
      const r = 10 + Math.sqrt(rand()) * 138;
      const x = Math.cos(ang) * r;
      const z = Math.sin(ang) * r;
      if (getRoadInfluence(x, z).weight > 0.08) continue;
      if (Math.hypot(x + 34, z - 22) < 20) continue;
      if (Math.hypot(x, z + 90) < 25) continue;
      if (x > -6 && x < 20 && z > 20 && z < 32) continue;
      const y = getTerrainHeight(x, z);
      if (y < -0.2 || y > 32) continue;

      const s = 0.6 + rand() * 1.9;
      rockSpots.push({
        x,
        y,
        z,
        sx: s * (0.9 + rand() * 0.4),
        sy: s * (0.65 + rand() * 0.5),
        sz: s * (0.9 + rand() * 0.4),
        ry: rand() * Math.PI * 2,
      });
    }

    const rocks = new THREE.InstancedMesh(rockGeo, materials.mossyStone, rockSpots.length);
    rocks.castShadow = true;
    rocks.receiveShadow = true;
    const dummy = new THREE.Object3D();
    const c = new THREE.Color();

    for (let i = 0; i < rockSpots.length; i++) {
      const rk = rockSpots[i];
      dummy.position.set(rk.x, rk.y + rk.sy * 0.25, rk.z);
      dummy.rotation.set((rand() - 0.5) * 0.25, rk.ry, (rand() - 0.5) * 0.25);
      dummy.scale.set(rk.sx, rk.sy, rk.sz);
      dummy.updateMatrix();
      rocks.setMatrixAt(i, dummy.matrix);
      c.setHSL(0.24, 0.08 + rand() * 0.08, 0.48 + (rand() - 0.5) * 0.16);
      rocks.setColorAt(i, c);

      if (rk.sx > 1.1) {
        collisions.addCylinder(`boulder_${i}`, rk.x, rk.z, Math.max(rk.sx, rk.sz) * 0.85, rk.y - 1, rk.y + rk.sy * 1.4);
      }
    }
    rocks.instanceMatrix.needsUpdate = true;
    if (rocks.instanceColor) rocks.instanceColor.needsUpdate = true;
    rocks.computeBoundingSphere();
    this.group.add(rocks);

    // Fallen Mossy Logs in Whisperwood (framing clearing edges without obstructing the main trail)
    const logGeo = new THREE.CylinderGeometry(0.36, 0.45, 5.2, 8);
    logGeo.rotateZ(Math.PI * 0.5);
    this.geometries.push(logGeo);
    const logLocations: [number, number, number][] = [
      [54, 29.5, 0.55],
      [64, 34, -0.4],
      [77.5, 5.5, 1.1],
      [84, 25, 0.2],
      [60, 4, -0.9],
      [46, 36, 0.75],
      [49.5, 10.5, -0.35],
      [67.5, 27.5, 0.85],
      [91.5, 1.5, 0.48],
    ];
    for (let i = 0; i < logLocations.length; i++) {
      const [lx, lz, rotY] = logLocations[i];
      const ly = getTerrainHeight(lx, lz);
      const log = new THREE.Mesh(logGeo, materials.bark);
      log.position.set(lx, ly + 0.28, lz);
      log.rotation.y = rotY;
      log.castShadow = true;
      log.receiveShadow = true;
      this.group.add(log);
      collisions.addBox(`fallen_log_${i}`, lx, lz, 5.0, 0.85, rotY, ly - 0.5, ly + 1.0, false);
    }

    // Instanced Forest Mushrooms (P3-02: bioluminescent & earthy toadstool clusters around logs, glades & ancient oaks)
    const stemGeo = new THREE.CylinderGeometry(0.06, 0.09, 0.34, 6);
    stemGeo.translate(0, 0.17, 0);
    const capGeo = new THREE.ConeGeometry(0.24, 0.22, 7);
    capGeo.translate(0, 0.38, 0);
    this.geometries.push(stemGeo, capGeo);

    const stemMat = new THREE.MeshStandardMaterial({ color: 0xe6dec8, roughness: 0.88 });
    const capMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.65,
      metalness: 0.05,
    });
    this.localMaterials.push(stemMat, capMat);

    const mushroomSpots: Array<{ x: number; y: number; z: number; s: number; ry: number; color: number }> = [];
    const mushroomPalette = [0xc94a38, 0xd88c3a, 0x62b894, 0x9b6bcc, 0xe0b956];
    for (let i = 0; i < 160; i++) {
      let mx: number;
      let mz: number;
      if (i < 54) {
        // Cluster around fallen mossy logs
        const [lx, lz] = logLocations[i % logLocations.length];
        const ang = rand() * Math.PI * 2;
        const dist = 0.8 + rand() * 2.4;
        mx = lx + Math.cos(ang) * dist;
        mz = lz + Math.sin(ang) * dist;
      } else {
        // Scatter around Whisperwood clearing rims & Mossgate perimeter
        const glade = WHISPERWOOD_CLEARINGS[i % WHISPERWOOD_CLEARINGS.length];
        const ang = rand() * Math.PI * 2;
        const dist = glade.radius * (0.75 + rand() * 0.55);
        mx = glade.x + Math.cos(ang) * dist;
        mz = glade.z + Math.sin(ang) * dist;
      }
      if (getRoadInfluence(mx, mz).weight > 0.22) continue;
      const my = getTerrainHeight(mx, mz);
      if (my < 1.0) continue;
      mushroomSpots.push({
        x: mx,
        y: my,
        z: mz,
        s: 0.65 + rand() * 1.15,
        ry: rand() * Math.PI * 2,
        color: mushroomPalette[i % mushroomPalette.length],
      });
    }

    this.maxMushrooms = mushroomSpots.length;
    this.mushroomStems = new THREE.InstancedMesh(stemGeo, stemMat, this.maxMushrooms);
    this.mushroomCaps = new THREE.InstancedMesh(capGeo, capMat, this.maxMushrooms);
    this.mushroomStems.castShadow = false;
    this.mushroomStems.receiveShadow = false;
    this.mushroomCaps.castShadow = false;
    this.mushroomCaps.receiveShadow = true;

    for (let i = 0; i < mushroomSpots.length; i++) {
      const m = mushroomSpots[i];
      dummy.position.set(m.x, m.y - 0.03, m.z);
      dummy.rotation.set((rand() - 0.5) * 0.18, m.ry, (rand() - 0.5) * 0.18);
      dummy.scale.set(m.s, m.s, m.s);
      dummy.updateMatrix();
      this.mushroomStems.setMatrixAt(i, dummy.matrix);
      this.mushroomCaps.setMatrixAt(i, dummy.matrix);
      c.setHex(m.color);
      this.mushroomCaps.setColorAt(i, c);
    }
    this.mushroomStems.instanceMatrix.needsUpdate = true;
    this.mushroomCaps.instanceMatrix.needsUpdate = true;
    if (this.mushroomCaps.instanceColor) this.mushroomCaps.instanceColor.needsUpdate = true;
    this.mushroomStems.computeBoundingSphere();
    this.mushroomCaps.computeBoundingSphere();
    this.group.add(this.mushroomStems, this.mushroomCaps);

    // Instanced Weathered Ruin Waystones & Mossy Pillar Fragments along Whisperwood Clearings (P3-01 / P3-02)
    const fragBase = new THREE.BoxGeometry(0.95, 0.42, 0.95);
    fragBase.translate(0, 0.21, 0);
    const fragShaft = new THREE.BoxGeometry(0.62, 1.35, 0.62);
    fragShaft.translate(0, 0.88, 0);
    const ruinFragGeo = mergeGeometries([fragBase, fragShaft]);
    fragBase.dispose();
    fragShaft.dispose();
    this.geometries.push(ruinFragGeo);

    const ruinFragLocations: Array<[number, number, number, number]> = [
      [44.5, 23.8, 0.35, 1.1],   // North-west entry waystone marker into Glade 1
      [45.0, 17.5, -0.4, 0.95],  // South-west entry waystone marker into Glade 1
      [58.0, 24.5, 0.8, 1.15],   // North rim of Glade 1
      [57.5, 13.5, -0.6, 1.0],   // South rim of Glade 1
      [61.5, 23.2, 0.25, 1.25],  // North-west rim of Elder Oak Clearing (Glade 2)
      [66.5, 11.5, -1.1, 1.05],  // South-east rim of Glade 2 framing Mossgate
      [78.5, 19.5, 0.5, 1.3],    // East of Mossgate Sanctuary
      [80.0, 12.8, -0.25, 1.2],  // North-west edge of Sentinel Clearing (Glade 3)
      [89.5, 11.5, 1.05, 1.15],  // East rim of Sentinel Clearing
      [87.5, 0.5, -0.75, 1.1],   // South trail marker toward Hollowdeep Cavern
      [93.5, -6.5, 0.4, 1.25],   // Hollowdeep approach marker
      [94.0, -13.5, -0.9, 1.05], // Hollowdeep threshold marker
    ];

    this.maxRuinFragments = ruinFragLocations.length;
    this.ruinFragments = new THREE.InstancedMesh(ruinFragGeo, materials.mossyStone, this.maxRuinFragments);
    this.ruinFragments.castShadow = false;
    this.ruinFragments.receiveShadow = true;

    for (let i = 0; i < ruinFragLocations.length; i++) {
      const [rx, rz, rotY, sc] = ruinFragLocations[i];
      const ry = getTerrainHeight(rx, rz);
      dummy.position.set(rx, ry - 0.08, rz);
      dummy.rotation.set((i % 3 - 1) * 0.07, rotY, ((i + 1) % 3 - 1) * 0.06);
      dummy.scale.set(sc, sc * (0.85 + (i % 4) * 0.12), sc);
      dummy.updateMatrix();
      this.ruinFragments.setMatrixAt(i, dummy.matrix);
      c.setHSL(0.25, 0.1 + (i % 3) * 0.04, 0.44 + (i % 4) * 0.05);
      this.ruinFragments.setColorAt(i, c);
      collisions.addCylinder(`forest_ruin_frag_${i}`, rx, rz, 0.55 * sc, ry - 0.5, ry + 1.8 * sc, false);
    }
    this.ruinFragments.instanceMatrix.needsUpdate = true;
    if (this.ruinFragments.instanceColor) this.ruinFragments.instanceColor.needsUpdate = true;
    this.ruinFragments.computeBoundingSphere();
    this.group.add(this.ruinFragments);
  }

  private buildGrassAndWildflowers(materials: MaterialLibrary): void {
    const rand = seededRand(9201);

    // Crossed blade grass tuft geometry
    const blade1 = new THREE.PlaneGeometry(0.62, 0.55);
    blade1.translate(0, 0.27, 0);
    const blade2 = new THREE.PlaneGeometry(0.62, 0.55);
    blade2.rotateY(Math.PI / 3);
    blade2.translate(0, 0.27, 0);
    const blade3 = new THREE.PlaneGeometry(0.62, 0.55);
    blade3.rotateY((Math.PI * 2) / 3);
    blade3.translate(0, 0.27, 0);
    const tuftGeo = mergeGeometries([blade1, blade2, blade3]);
    blade1.dispose();
    blade2.dispose();
    blade3.dispose();
    this.geometries.push(tuftGeo);

    const grassSpots: { x: number; y: number; z: number; s: number; ry: number }[] = [];
    for (let i = 0; i < 650; i++) {
      const ang = rand() * Math.PI * 2;
      const r = 6 + Math.sqrt(rand()) * 118;
      const x = Math.cos(ang) * r;
      const z = Math.sin(ang) * r;
      const y = getTerrainHeight(x, z);
      if (y < 0.45 || y > 21) continue;
      if (getRoadInfluence(x, z).weight > 0.2) continue;
      grassSpots.push({ x, y, z, s: 0.65 + rand() * 0.75, ry: rand() * Math.PI });
    }

    this.maxGrass = grassSpots.length;
    this.grassInstanced = new THREE.InstancedMesh(tuftGeo, materials.grassTuft, this.maxGrass);
    this.grassInstanced.receiveShadow = true;
    const dummy = new THREE.Object3D();
    const col = new THREE.Color();

    for (let i = 0; i < grassSpots.length; i++) {
      const g = grassSpots[i];
      dummy.position.set(g.x, g.y - 0.04, g.z);
      dummy.rotation.set(0, g.ry, 0);
      dummy.scale.set(g.s, g.s, g.s);
      dummy.updateMatrix();
      this.grassInstanced.setMatrixAt(i, dummy.matrix);
      col.setHSL(0.25 + (rand() - 0.5) * 0.06, 0.42, 0.34 + rand() * 0.12);
      this.grassInstanced.setColorAt(i, col);
    }
    this.grassInstanced.instanceMatrix.needsUpdate = true;
    if (this.grassInstanced.instanceColor) this.grassInstanced.instanceColor.needsUpdate = true;
    this.grassInstanced.computeBoundingSphere();
    this.group.add(this.grassInstanced);

    // Valley Wildflowers (blue/white/gold alpine blossoms clustered richly along Spawn Overlook & Oakhaven!)
    const flowerGeo = new THREE.DodecahedronGeometry(0.16, 0);
    this.geometries.push(flowerGeo);
    const flowerMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.78,
      metalness: 0.0,
    });
    this.localMaterials.push(flowerMat);

    const flowerSpots: { x: number; y: number; z: number; s: number; color: number }[] = [];
    const flowerPalette = [0xf2f4fa, 0x6f94e8, 0xe8c451, 0xd47da4, 0xffffff];
    for (let i = 0; i < 360; i++) {
      // Cluster 55% around the spawn overlook cobblestone path (Ref Image 2 wildflower banks!)
      let x: number;
      let z: number;
      if (i < 195) {
        x = -22 + (rand() - 0.5) * 32;
        z = 46 + (rand() - 0.5) * 28;
      } else {
        x = -34 + (rand() - 0.5) * 70;
        z = 16 + (rand() - 0.5) * 60;
      }
      if (getRoadInfluence(x, z).weight > 0.32) continue;
      const y = getTerrainHeight(x, z);
      if (y < 0.7 || y > 16) continue;
      flowerSpots.push({
        x,
        y,
        z,
        s: 0.7 + rand() * 0.85,
        color: flowerPalette[Math.floor(rand() * flowerPalette.length)],
      });
    }

    this.maxFlowers = flowerSpots.length;
    this.flowerInstanced = new THREE.InstancedMesh(flowerGeo, flowerMat, this.maxFlowers);
    for (let i = 0; i < flowerSpots.length; i++) {
      const f = flowerSpots[i];
      dummy.position.set(f.x, f.y + 0.16 * f.s, f.z);
      dummy.rotation.set(rand(), rand(), rand());
      dummy.scale.set(f.s * 1.25, f.s * 0.65, f.s * 1.25);
      dummy.updateMatrix();
      this.flowerInstanced.setMatrixAt(i, dummy.matrix);
      col.setHex(f.color);
      this.flowerInstanced.setColorAt(i, col);
    }
    this.flowerInstanced.instanceMatrix.needsUpdate = true;
    if (this.flowerInstanced.instanceColor) this.flowerInstanced.instanceColor.needsUpdate = true;
    this.flowerInstanced.computeBoundingSphere();
    this.group.add(this.flowerInstanced);
  }

  private buildFences(materials: MaterialLibrary, collisions: CollisionSystem): void {
    const postGeo = new THREE.BoxGeometry(0.18, 1.25, 0.18);
    const railGeo = new THREE.BoxGeometry(2.6, 0.12, 0.1);
    const mergedFenceParts: THREE.BufferGeometry[] = [];

    for (let s = 0; s < VILLAGE_FENCES.length; s++) {
      const seg = VILLAGE_FENCES[s];
      const dx = seg.x2 - seg.x1;
      const dz = seg.z2 - seg.z1;
      const len = Math.hypot(dx, dz);
      const count = Math.max(2, Math.round(len / 2.5));
      const rotY = -Math.atan2(dz, dx);

      for (let i = 0; i <= count; i++) {
        const t = i / count;
        const px = seg.x1 + dx * t;
        const pz = seg.z1 + dz * t;
        const py = getTerrainHeight(px, pz);
        const postPart = postGeo.clone();
        postPart.translate(px, py + 0.55, pz);
        mergedFenceParts.push(postPart);

        if (i < count) {
          const mx = px + (dx / count) * 0.5;
          const mz = pz + (dz / count) * 0.5;
          const my = getTerrainHeight(mx, mz);
          const scaleX = len / count / 2.5;
          for (const hOff of [0.42, 0.88]) {
            const railPart = railGeo.clone();
            railPart.scale(scaleX, 1, 1);
            railPart.rotateY(rotY);
            railPart.translate(mx, my + hOff, mz);
            mergedFenceParts.push(railPart);
          }
        }
      }

      const midX = (seg.x1 + seg.x2) * 0.5;
      const midZ = (seg.z1 + seg.z2) * 0.5;
      const midY = getTerrainHeight(midX, midZ);
      collisions.addBox(`fence_${s}`, midX, midZ, len, 0.45, rotY, midY - 0.5, midY + 1.3, false);
    }

    postGeo.dispose();
    railGeo.dispose();
    if (mergedFenceParts.length > 0) {
      const fenceCombinedGeo = mergeGeometries(mergedFenceParts);
      for (const p of mergedFenceParts) p.dispose();
      this.geometries.push(fenceCombinedGeo);
      const fenceMesh = new THREE.Mesh(fenceCombinedGeo, materials.weatheredWood);
      fenceMesh.castShadow = false;
      fenceMesh.receiveShadow = true;
      this.group.add(fenceMesh);
    }
  }

  private buildCampfires(materials: MaterialLibrary, collisions: CollisionSystem): void {
    const stoneGeo = new THREE.DodecahedronGeometry(0.24, 0);
    const logGeo = new THREE.CylinderGeometry(0.11, 0.12, 1.2, 6);
    const flameGeo = new THREE.ConeGeometry(0.32, 0.95, 6);
    const flameMat = new THREE.MeshBasicMaterial({
      color: 0xffa638,
      transparent: true,
      opacity: 0.88,
    });
    const innerFlameMat = new THREE.MeshBasicMaterial({
      color: 0xfff0b3,
      transparent: true,
      opacity: 0.92,
    });
    this.geometries.push(stoneGeo, logGeo, flameGeo);
    this.localMaterials.push(flameMat, innerFlameMat);

    for (let i = 0; i < CAMPFIRES.length; i++) {
      const cf = CAMPFIRES[i];
      const y = getTerrainHeight(cf.x, cf.z);
      const cg = new THREE.Group();
      cg.position.set(cf.x, y, cf.z);

      // Ring of hearth stones (merged into 1 draw call per campfire)
      const stoneParts: THREE.BufferGeometry[] = [];
      for (let s = 0; s < 8; s++) {
        const ang = (s / 8) * Math.PI * 2;
        const stPart = stoneGeo.clone();
        stPart.translate(Math.cos(ang) * 0.72, 0.14, Math.sin(ang) * 0.72);
        stoneParts.push(stPart);
      }
      const mergedStones = mergeGeometries(stoneParts);
      for (const sp of stoneParts) sp.dispose();
      this.geometries.push(mergedStones);
      const stoneRing = new THREE.Mesh(mergedStones, materials.darkStone);
      stoneRing.castShadow = false;
      stoneRing.receiveShadow = true;
      cg.add(stoneRing);

      // Crossed firewood logs (merged into 1 draw call per campfire)
      const logParts: THREE.BufferGeometry[] = [];
      for (let l = 0; l < 3; l++) {
        const lgPart = logGeo.clone();
        lgPart.rotateZ(Math.PI * 0.42);
        lgPart.rotateY((l / 3) * Math.PI);
        lgPart.translate(0, 0.18, 0);
        logParts.push(lgPart);
      }
      const mergedLogs = mergeGeometries(logParts);
      for (const lp of logParts) lp.dispose();
      this.geometries.push(mergedLogs);
      cg.add(new THREE.Mesh(mergedLogs, materials.darkTimber));

      // Glowing ember core & animated flame tongues
      const flameA = new THREE.Mesh(flameGeo, flameMat);
      flameA.position.set(0, 0.56, 0);
      const flameB = new THREE.Mesh(flameGeo, innerFlameMat);
      flameB.position.set(0.06, 0.48, -0.05);
      flameB.scale.set(0.62, 0.78, 0.62);
      cg.add(flameA, flameB);

      let light: THREE.PointLight | undefined;
      if (cf.hasPointLight) {
        light = new THREE.PointLight(0xff8e36, 5.5, 16, 1.8);
        light.position.set(0, 1.35, 0);
        cg.add(light);
      }

      this.campfires.push({
        flameA,
        flameB,
        light,
        baseIntensity: 5.5,
        phase: i * 1.9,
      });

      this.group.add(cg);
      collisions.addCylinder(cf.id, cf.x, cf.z, 0.85, y - 0.5, y + 1.2, false);
    }
  }

  private buildBanners(materials: MaterialLibrary): void {
    const poleGeo = new THREE.CylinderGeometry(0.065, 0.09, 1.0, 6);
    const crossGeo = new THREE.CylinderGeometry(0.045, 0.045, 1.35, 6);
    crossGeo.rotateZ(Math.PI * 0.5);
    const finialGeo = new THREE.OctahedronGeometry(0.16, 0);
    const clothGeo = new THREE.PlaneGeometry(1.12, 2.4, 4, 10);
    this.geometries.push(poleGeo, crossGeo, finialGeo, clothGeo);

    for (const b of BANNERS) {
      const h = b.height ?? 5.0;
      const y = getTerrainHeight(b.x, b.z);
      const bg = new THREE.Group();
      bg.position.set(b.x, y, b.z);
      bg.rotation.y = b.rotationY;

      const pole = new THREE.Mesh(poleGeo, materials.darkTimber);
      pole.scale.y = h;
      pole.position.y = h * 0.5;
      pole.castShadow = true;
      bg.add(pole);

      const cross = new THREE.Mesh(crossGeo, materials.ironMetal);
      cross.position.set(0, h - 0.35, 0.12);
      bg.add(cross);

      const finial = new THREE.Mesh(finialGeo, materials.bronzeTrim);
      finial.position.y = h + 0.14;
      bg.add(finial);

      const clothMat = materials.createBannerMaterial(b.color);
      const cloth = new THREE.Mesh(clothGeo, clothMat);
      cloth.position.set(0, h - 1.55, 0.16);
      cloth.castShadow = true;
      bg.add(cloth);

      this.group.add(bg);
    }
  }

  private buildAbandonedCarts(materials: MaterialLibrary, collisions: CollisionSystem): void {
    const bedGeo = new THREE.BoxGeometry(2.6, 0.2, 1.45);
    const sideGeo = new THREE.BoxGeometry(2.6, 0.58, 0.12);
    const wheelRimGeo = new THREE.TorusGeometry(0.55, 0.065, 6, 14);
    const hubGeo = new THREE.CylinderGeometry(0.11, 0.11, 1.7, 8);
    hubGeo.rotateX(Math.PI * 0.5);
    const shaftGeo = new THREE.BoxGeometry(1.6, 0.1, 0.1);
    const crateGeo = new THREE.BoxGeometry(0.68, 0.68, 0.68);
    const barrelGeo = new THREE.CylinderGeometry(0.34, 0.38, 0.85, 8);
    this.geometries.push(bedGeo, sideGeo, wheelRimGeo, hubGeo, shaftGeo, crateGeo, barrelGeo);

    const carts: [number, number, number][] = [
      [43.5, 16.5, 0.42],   // Abandoned supply cart at Whisperwood border
      [48.5, -42.0, -0.75], // Broken timber wagon along castle switchback
      [-15.5, 29.0, 2.5],   // Village merchant wagon near bridge approach
    ];

    for (let i = 0; i < carts.length; i++) {
      const [cx, cz, rotY] = carts[i];
      const cy = getTerrainHeight(cx, cz);
      const cg = new THREE.Group();
      cg.position.set(cx, cy + 0.52, cz);
      cg.rotation.y = rotY;
      cg.rotation.z = i === 0 ? 0.14 : -0.08;

      const bed = new THREE.Mesh(bedGeo, materials.weatheredWood);
      bed.castShadow = true;
      bed.receiveShadow = true;
      cg.add(bed);

      for (const sz of [-0.68, 0.68]) {
        const s = new THREE.Mesh(sideGeo, materials.darkTimber);
        s.position.set(0, 0.34, sz);
        s.castShadow = true;
        cg.add(s);
        const w = new THREE.Mesh(wheelRimGeo, materials.darkTimber);
        w.position.set(0, -0.04, sz * 1.24);
        w.castShadow = true;
        cg.add(w);
      }

      const axle = new THREE.Mesh(hubGeo, materials.ironMetal);
      axle.position.set(0, -0.05, 0);
      cg.add(axle);

      for (const sz of [-0.45, 0.45]) {
        const sh = new THREE.Mesh(shaftGeo, materials.weatheredWood);
        sh.position.set(1.9, -0.1, sz);
        sh.rotation.z = -0.16;
        cg.add(sh);
      }

      const crate = new THREE.Mesh(crateGeo, materials.weatheredWood);
      crate.position.set(-0.5, 0.44, 0.1);
      crate.rotation.y = 0.2;
      cg.add(crate);

      const barrel = new THREE.Mesh(barrelGeo, materials.darkTimber);
      barrel.position.set(0.55, 0.48, -0.15);
      barrel.rotation.z = 0.45;
      cg.add(barrel);

      this.group.add(cg);
      collisions.addBox(`cart_${i}`, cx, cz, 3.0, 1.85, rotY, cy - 0.5, cy + 1.8);
    }
  }

  private buildInteractableProps(materials: MaterialLibrary, collisions: CollisionSystem): void {
    const postGeo = new THREE.CylinderGeometry(0.09, 0.12, 2.5, 6);
    const arrowGeo = new THREE.BoxGeometry(1.15, 0.26, 0.08);
    const boardFrameGeo = new THREE.BoxGeometry(1.9, 1.45, 0.16);
    const parchmentGeo = new THREE.PlaneGeometry(0.45, 0.55);
    const parchmentMat = new THREE.MeshStandardMaterial({ color: 0xe8d8b5, roughness: 0.9 });
    const plinthGeo = new THREE.BoxGeometry(1.2, 1.35, 0.55);
    const plaqueGeo = new THREE.BoxGeometry(0.95, 0.72, 0.12);
    this.geometries.push(postGeo, arrowGeo, boardFrameGeo, parchmentGeo, plinthGeo, plaqueGeo);
    this.localMaterials.push(parchmentMat);

    for (const item of INTERACTABLES) {
      const y = getTerrainHeight(item.x, item.z);
      if (item.kind === 'signpost') {
        const sg = this.createSignpost(item, postGeo, arrowGeo, materials);
        sg.position.set(item.x, y, item.z);
        this.group.add(sg);
        collisions.addCylinder(`sign_${item.id}`, item.x, item.z, 0.35, y - 0.5, y + 2.6, false);
      } else if (item.kind === 'noticeboard') {
        const ng = new THREE.Group();
        ng.position.set(item.x, y, item.z);
        ng.rotation.y = item.rotationY ?? 0;

        for (const sx of [-0.88, 0.88]) {
          const p = new THREE.Mesh(postGeo, materials.darkTimber);
          p.position.set(sx, 1.2, 0);
          p.castShadow = true;
          ng.add(p);
        }
        const board = new THREE.Mesh(boardFrameGeo, materials.weatheredWood);
        board.position.set(0, 1.65, 0);
        board.castShadow = true;
        ng.add(board);

        for (const [px, py, rot] of [
          [-0.45, 1.82, 0.06],
          [0.12, 1.72, -0.08],
          [0.54, 1.45, 0.04],
          [-0.28, 1.38, -0.05],
        ]) {
          const note = new THREE.Mesh(parchmentGeo, parchmentMat);
          note.position.set(px, py, 0.1);
          note.rotation.z = rot;
          ng.add(note);
        }
        this.group.add(ng);
        collisions.addBox(`board_${item.id}`, item.x, item.z, 2.0, 0.45, item.rotationY ?? 0, y - 0.5, y + 2.5, false);
      } else if (item.kind === 'plaque') {
        const pg = new THREE.Group();
        pg.position.set(item.x, y + 0.2, item.z);
        const plinth = new THREE.Mesh(plinthGeo, materials.castleStone);
        plinth.position.y = 0.65;
        plinth.castShadow = true;
        const plaque = new THREE.Mesh(plaqueGeo, materials.bronzeTrim);
        plaque.position.set(0, 1.15, 0.25);
        plaque.rotation.x = -0.35;
        pg.add(plinth, plaque);
        this.group.add(pg);
        collisions.addBox(`plaque_${item.id}`, item.x, item.z, 1.3, 0.7, 0, y - 0.5, y + 1.8, false);
      }
    }
  }

  private createSignpost(
    item: InteractableDefinition,
    postGeo: THREE.BufferGeometry,
    arrowGeo: THREE.BufferGeometry,
    materials: MaterialLibrary,
  ): THREE.Group {
    const sg = new THREE.Group();
    sg.rotation.y = item.rotationY ?? 0;

    const post = new THREE.Mesh(postGeo, materials.darkTimber);
    post.position.y = 1.25;
    post.castShadow = true;
    sg.add(post);

    const count = Math.min(3, item.directions?.length ?? 2);
    for (let i = 0; i < count; i++) {
      const board = new THREE.Mesh(arrowGeo, materials.weatheredWood);
      board.position.set(i % 2 === 0 ? 0.44 : -0.44, 2.18 - i * 0.36, 0);
      board.rotation.y = i * 0.85 - 0.5;
      board.castShadow = true;
      sg.add(board);
    }

    // Small warm trail lantern hung on top of signpost
    const lantern = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.3, 0.22), materials.lanternGlass);
    lantern.position.set(0.32, 2.38, 0);
    this.geometries.push(lantern.geometry);
    sg.add(lantern);

    return sg;
  }

  private buildForestWisps(materials: MaterialLibrary): void {
    const rand = seededRand(5512);
    this.maxWisps = 90;
    const positions = new Float32Array(this.maxWisps * 3);
    this.wispBase = new Float32Array(this.maxWisps * 3);

    for (let i = 0; i < this.maxWisps; i++) {
      const ang = rand() * Math.PI * 2;
      const r = Math.sqrt(rand()) * 46;
      const wx = 70 + Math.cos(ang) * r;
      const wz = 18 + Math.sin(ang) * r;
      const wy = getTerrainHeight(wx, wz) + 1.1 + rand() * 4.5;
      positions[i * 3] = wx;
      positions[i * 3 + 1] = wy;
      positions[i * 3 + 2] = wz;
      this.wispBase[i * 3] = wx;
      this.wispBase[i * 3 + 1] = wy;
      this.wispBase[i * 3 + 2] = wz;
    }

    this.wispGeo = new THREE.BufferGeometry();
    this.wispGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.wispMat = new THREE.PointsMaterial({
      map: materials.textures.wispSprite,
      color: 0xdff7ba,
      size: 0.72,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      sizeAttenuation: true,
    });
    this.wispPoints = new THREE.Points(this.wispGeo, this.wispMat);
    this.group.add(this.wispPoints);
  }

  private buildAlpineBirds(materials: MaterialLibrary): void {
    const bodyGeo = new THREE.ConeGeometry(0.18, 0.9, 5);
    bodyGeo.rotateX(Math.PI * 0.5);
    const wingGeo = new THREE.BoxGeometry(1.15, 0.04, 0.36);
    wingGeo.translate(0.55, 0, 0);
    const wingGeoL = new THREE.BoxGeometry(1.15, 0.04, 0.36);
    wingGeoL.translate(-0.55, 0, 0);
    this.geometries.push(bodyGeo, wingGeo, wingGeoL);

    const configs = [
      { cx: -6, cz: -46, alt: 46, r: 34, speed: 0.24, phase: 0.4 },
      { cx: 12, cz: -38, alt: 54, r: 42, speed: 0.19, phase: 2.8 },
      { cx: 52, cz: 8, alt: 40, r: 28, speed: 0.26, phase: 4.5 },
    ];

    for (const c of configs) {
      const bg = new THREE.Group();
      const body = new THREE.Mesh(bodyGeo, materials.darkTimber);
      const wingR = new THREE.Mesh(wingGeo, materials.darkTimber);
      const wingL = new THREE.Mesh(wingGeoL, materials.darkTimber);
      bg.add(body, wingL, wingR);
      this.group.add(bg);
      this.birds.push({
        group: bg,
        wingL,
        wingR,
        centerX: c.cx,
        centerZ: c.cz,
        altitude: c.alt,
        radius: c.r,
        speed: c.speed,
        phase: c.phase,
      });
    }
  }

  /**
   * Render up to 14 licensed GLB specimens per tree species, replacing the
   * corresponding instanced procedural meshes and prioritizing Whisperwood
   * clearing perimeters with both base and _alt silhouettes (pine_tree,
   * pine_tree_alt, oak_tree, oak_tree_alt). Background trees stay instanced
   * for predictable draw-call counts on integrated GPUs.
   */
  installExternalTrees(assets: AssetManager): number {
    let upgraded = 0;
    const trees = [
      { id: 'pine_tree', locations: this.pineLocations, trunk: this.coniferTrunks,
        crown: this.coniferCrowns, targetHeight: 8.0, altHeight: 7.4 },
      { id: 'oak_tree', locations: this.oakLocations, trunk: this.oakTrunks,
        crown: this.oakCrowns, targetHeight: 6.3, altHeight: 6.9 },
    ];

    for (const tree of trees) {
      const variants = [tree.id, `${tree.id}_alt`].filter((id) => assets.isInstalled(id));
      if (variants.length === 0 || tree.locations.length === 0) continue;
      const count = Math.min(14, tree.locations.length);

      // Prioritize tree spots closest to Whisperwood & Mossgate (68, 20) for foreground GLB variety,
      // while keeping a few scenic valley specimens.
      const rankedIndices = tree.locations
        .map((loc, idx) => ({
          idx,
          forestDist: Math.hypot(loc.x - 68, loc.z - 18),
        }))
        .sort((a, b) => a.forestDist - b.forestDist)
        .map((item) => item.idx);

      const selectedIndices: number[] = [];
      const nearLimit = Math.min(10, rankedIndices.length);
      for (let i = 0; i < nearLimit; i++) {
        selectedIndices.push(rankedIndices[i]);
      }
      const stride = Math.max(1, Math.floor(tree.locations.length / Math.max(1, count - nearLimit)));
      for (let idx = 0; idx < tree.locations.length && selectedIndices.length < count; idx += stride) {
        if (!selectedIndices.includes(idx)) {
          selectedIndices.push(idx);
        }
      }

      const invisibleMatrix = new THREE.Matrix4().makeScale(0, 0, 0);

      for (let installed = 0; installed < selectedIndices.length; installed++) {
        const index = selectedIndices[installed];
        const variant = variants[installed % variants.length];
        const source = assets.instantiateModel(variant);
        if (!source) break;
        const root = source.root;
        const loc = tree.locations[index];
        const baseH = variant.endsWith('_alt') ? tree.altHeight : tree.targetHeight;
        if (!fitModelToBounds(root, { targetHeight: baseH * loc.scale })) {
          break;
        }

        const holder = new THREE.Group();
        holder.name = `External_${variant}_${index}`;
        holder.position.set(loc.x, loc.y, loc.z);
        holder.rotation.y = loc.rotY;
        holder.add(root);
        holder.userData.treeSpecies = tree.id;
        holder.userData.treeVariant = variant;
        holder.userData.visualIndex = installed;
        this.group.add(holder);
        this.externalTreeRoots.push(holder);

        tree.trunk.setMatrixAt(index, invisibleMatrix);
        tree.crown.setMatrixAt(index, invisibleMatrix);
        upgraded++;
      }

      tree.trunk.instanceMatrix.needsUpdate = true;
      tree.crown.instanceMatrix.needsUpdate = true;
      tree.trunk.computeBoundingSphere();
      tree.crown.computeBoundingSphere();
    }
    return upgraded;
  }

  applyQuality(preset: QualityPreset): void {
    const maxVisualsPerSpecies =
      preset.id === 'low' ? 3 : preset.id === 'medium' ? 7 : 10;
    for (const root of this.externalTreeRoots) {
      root.visible = (root.userData.visualIndex as number) < maxVisualsPerSpecies;
    }
    this.coniferTrunks.count = Math.max(20, Math.floor(this.maxConifers * preset.foliageRatio));
    this.coniferCrowns.count = this.coniferTrunks.count;
    this.oakTrunks.count = Math.max(12, Math.floor(this.maxOaks * preset.foliageRatio));
    this.oakCrowns.count = this.oakTrunks.count;
    this.grassInstanced.count = Math.max(40, Math.floor(this.maxGrass * preset.grassRatio));
    this.flowerInstanced.count = Math.max(40, Math.floor(this.maxFlowers * preset.grassRatio));
    if (this.mushroomStems && this.mushroomCaps) {
      const mushCount = Math.max(24, Math.floor(this.maxMushrooms * preset.grassRatio));
      this.mushroomStems.count = mushCount;
      this.mushroomCaps.count = mushCount;
    }
    if (this.ruinFragments) {
      this.ruinFragments.count = Math.max(6, Math.floor(this.maxRuinFragments * preset.foliageRatio));
    }
    this.wispGeo.setDrawRange(0, Math.max(16, Math.floor(this.maxWisps * preset.particleRatio)));
  }

  update(elapsed: number, lanternBoost: number, wispBoost: number): void {
    // Animate flickering campfires
    for (let i = 0; i < this.campfires.length; i++) {
      const cf = this.campfires[i];
      const f1 = Math.sin(elapsed * 9.5 + cf.phase) * 0.16;
      const f2 = Math.cos(elapsed * 13.2 + cf.phase * 1.4) * 0.14;
      cf.flameA.scale.set(1 + f2 * 0.5, 1 + f1, 1 - f2 * 0.5);
      cf.flameB.scale.set(0.62 - f1 * 0.3, 0.78 + f2, 0.62 + f1 * 0.3);
      if (cf.light) {
        cf.light.intensity = (cf.baseIntensity + f1 * 2.2) * lanternBoost;
      }
    }

    // Drift Whisperwood wisps softly
    const pos = this.wispGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < this.maxWisps; i++) {
      const bx = this.wispBase[i * 3];
      const by = this.wispBase[i * 3 + 1];
      const bz = this.wispBase[i * 3 + 2];
      pos.setXYZ(
        i,
        bx + Math.sin(elapsed * 0.55 + i * 1.3) * 0.9,
        by + Math.sin(elapsed * 0.85 + i * 0.7) * 0.55,
        bz + Math.cos(elapsed * 0.48 + i * 1.1) * 0.9,
      );
    }
    pos.needsUpdate = true;
    this.wispMat.opacity = Math.min(0.95, 0.55 * wispBoost);

    // Glide high-altitude alpine eagles over the valley
    for (let i = 0; i < this.birds.length; i++) {
      const b = this.birds[i];
      const ang = elapsed * b.speed + b.phase;
      const x = b.centerX + Math.cos(ang) * b.radius;
      const z = b.centerZ + Math.sin(ang) * b.radius;
      const y = b.altitude + Math.sin(elapsed * 0.6 + b.phase) * 2.2;
      b.group.position.set(x, y, z);
      b.group.rotation.y = -ang;
      const flap = Math.sin(elapsed * 3.8 + b.phase) * 0.22;
      b.wingL.rotation.z = flap;
      b.wingR.rotation.z = -flap;
    }
  }

  dispose(): void {
    for (const tree of this.externalTreeRoots) tree.removeFromParent();
    this.externalTreeRoots.length = 0;
    for (const g of this.geometries) g.dispose();
    for (const m of this.localMaterials) m.dispose();
    this.wispGeo.dispose();
    this.wispMat.dispose();
  }
}
