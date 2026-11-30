import * as THREE from 'three';
import { SurfaceType, WORLD_CONFIG } from '../config/constants';
import { ROAD_SPLINES, WHISPERWOOD_CLEARINGS } from '../config/worldData';

// Fast deterministic 2D value noise + fBM
function hash2(ix: number, iz: number): number {
  const n = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export function noise2D(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);

  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);

  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

export function fbm2D(x: number, z: number, octaves = 4): number {
  let val = 0;
  let amp = 0.5;
  let freq = 1.0;
  for (let i = 0; i < octaves; i++) {
    val += amp * (noise2D(x * freq, z * freq) * 2 - 1);
    freq *= 2.04;
    amp *= 0.48;
  }
  return val;
}

interface RoadSegmentSample {
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  width: number;
  surface: 'cobble' | 'dirt';
  roadId: string;
  tStart: number;
  tEnd: number;
}

const ROAD_SEGMENTS: RoadSegmentSample[] = [];
const RIVER_POINTS: [number, number][] = [
  [5, 4],
  [7, 16],
  [7, 26], // Under Old Arch Bridge
  [4, 42],
  [-2, 58],
  [-8, 80],
  [-15, 110],
  [-22, 148],
];

// Precompute polyline road segments from smooth Catmull-Rom splines
(function initRoadSegments() {
  for (const splineDef of ROAD_SPLINES) {
    const pts = splineDef.points.map(([x, z]) => new THREE.Vector3(x, 0, z));
    const curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.45);
    const divisions = Math.max(16, splineDef.points.length * 6);
    const sampled = curve.getPoints(divisions);
    for (let i = 0; i < sampled.length - 1; i++) {
      ROAD_SEGMENTS.push({
        x1: sampled[i].x,
        z1: sampled[i].z,
        x2: sampled[i + 1].x,
        z2: sampled[i + 1].z,
        width: splineDef.width,
        surface: splineDef.surface,
        roadId: splineDef.id,
        tStart: i / (sampled.length - 1),
        tEnd: (i + 1) / (sampled.length - 1),
      });
    }
  }
})();

function distToSegmentSq(
  px: number,
  pz: number,
  x1: number,
  z1: number,
  x2: number,
  z2: number,
): { distSq: number; t: number } {
  const dx = x2 - x1;
  const dz = z2 - z1;
  const lenSq = dx * dx + dz * dz;
  if (lenSq < 1e-6) {
    const ex = px - x1;
    const ez = pz - z1;
    return { distSq: ex * ex + ez * ez, t: 0 };
  }
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (pz - z1) * dz) / lenSq));
  const cx = x1 + t * dx;
  const cz = z1 + t * dz;
  const ex = px - cx;
  const ez = pz - cz;
  return { distSq: ex * ex + ez * ez, t };
}

export function getRiverDistance(x: number, z: number): number {
  let minSq = Infinity;
  for (let i = 0; i < RIVER_POINTS.length - 1; i++) {
    const [x1, z1] = RIVER_POINTS[i];
    const [x2, z2] = RIVER_POINTS[i + 1];
    const { distSq } = distToSegmentSq(x, z, x1, z1, x2, z2);
    if (distSq < minSq) minSq = distSq;
  }
  return Math.sqrt(minSq);
}

export function getRoadInfluence(x: number, z: number): {
  weight: number;
  surface: 'cobble' | 'dirt';
  castleRoadT: number;
  castleRoadWeight: number;
} {
  let bestWeight = 0;
  let bestSurface: 'cobble' | 'dirt' = 'dirt';
  let castleRoadT = 0;
  let castleRoadWeight = 0;

  for (let i = 0; i < ROAD_SEGMENTS.length; i++) {
    const seg = ROAD_SEGMENTS[i];
    const { distSq, t } = distToSegmentSq(x, z, seg.x1, seg.z1, seg.x2, seg.z2);
    const halfW = seg.width * 0.5;
    const outerW = halfW + 2.8;
    if (distSq < outerW * outerW) {
      const dist = Math.sqrt(distSq);
      const w = 1 - smoothstep(halfW * 0.55, outerW, dist);
      if (w > bestWeight) {
        bestWeight = w;
        bestSurface = seg.surface;
      }
      if (seg.roadId === 'castle_ascent_road') {
        const cw = 1 - smoothstep(halfW * 0.85, outerW + 4.5, dist);
        if (cw > castleRoadWeight) {
          castleRoadWeight = cw;
          castleRoadT = seg.tStart + (seg.tEnd - seg.tStart) * t;
        }
      }
    }
  }

  return { weight: bestWeight, surface: bestSurface, castleRoadT, castleRoadWeight };
}

/**
 * Deterministic analytical heightfield for the Vale of Eldermere.
 * Shared across terrain mesh generation, prop grounding, player physics, and camera collision.
 */
export function getTerrainHeight(x: number, z: number): number {
  // 1. Base rolling alpine valley hills
  let h = 3.8 + fbm2D(x * 0.011, z * 0.011, 4) * 5.2 + fbm2D(x * 0.032 + 12, z * 0.032 - 7, 2) * 1.1;

  // Gentle basin bowl rising outward
  const radialDist = Math.hypot(x, z);
  h += smoothstep(75, 165, radialDist) * 14.0;

  // 2. Highspire Keep northern crag plateau at (0, -90)
  const dxCastle = x;
  const dzCastle = z + 90;
  const distCastle = Math.hypot(dxCastle * 0.88, dzCastle);
  const castleHill = 1 - smoothstep(23, 56, distCastle);
  const castlePlateauTarget = 22.0;
  h = h * (1 - castleHill) + castlePlateauTarget * castleHill;

  // Add dramatic rocky buttress shelf for the waterfall at (2, -55)
  const distFallsShelf = Math.hypot((x - 2) * 0.7, z + 56);
  const fallsRock = (1 - smoothstep(5, 16, distFallsShelf)) * 7.5;
  h += fallsRock;

  // 3. Smoothly graded switchback road climbing up to Highspire Keep
  const roadInfo = getRoadInfluence(x, z);
  if (roadInfo.castleRoadWeight > 0.001) {
    // Smooth S-curve elevation climb from ~3.4m at crossroads to 22.0m at castle gate
    const climbProfile = smoothstep(0.18, 0.84, roadInfo.castleRoadT);
    const desiredRoadY = 3.4 + climbProfile * (castlePlateauTarget - 3.4);
    h = h * (1 - roadInfo.castleRoadWeight * 0.92) + desiredRoadY * (roadInfo.castleRoadWeight * 0.92);
  }

  // 4. Mirror Tarn lake basin centered at (0, -18)
  const lakeNorm = Math.hypot(x / 40.5, (z + 18) / 24.5);
  const lakeCarve = 1 - smoothstep(0.62, 1.14, lakeNorm);
  if (lakeCarve > 0.001) {
    const lakeBed = -4.2 + fbm2D(x * 0.05, z * 0.05, 2) * 0.45;
    // Keep southern waterfall base indented cleanly
    h = h * (1 - lakeCarve) + lakeBed * lakeCarve;
  }

  // 5. Silverbrook shallow river channel (flows south from Mirror Tarn under Old Arch Bridge)
  const riverDist = getRiverDistance(x, z);
  const riverWidth = z > 10 && z < 38 ? 6.8 : 7.8;
  const riverCarve = 1 - smoothstep(riverWidth * 0.42, riverWidth * 1.45, riverDist);
  if (riverCarve > 0.001 && z > -2) {
    const riverBed = -1.28;
    h = h * (1 - riverCarve) + riverBed * riverCarve;
  }

  // 6. Oakhaven Village gentle terrace around (-36, 22)
  const villageDist = Math.hypot((x + 36) / 29, (z - 22) / 25);
  const villageFlat = 1 - smoothstep(0.62, 1.18, villageDist);
  if (villageFlat > 0.001) {
    const villageY = 3.65 + fbm2D(x * 0.025, z * 0.025, 2) * 0.45;
    h = h * (1 - villageFlat * 0.86) + villageY * (villageFlat * 0.86);
  }

  // 7. Spawn Overlook ridge around (-24, 54) looking NNE across the valley
  const overlookDist = Math.hypot((x + 24) / 18, (z - 54) / 16);
  const overlookBlend = 1 - smoothstep(0.45, 1.15, overlookDist);
  if (overlookBlend > 0.001) {
    const overlookTarget = 8.4 - Math.max(0, (54 - z) * 0.24);
    h = h * (1 - overlookBlend * 0.78) + overlookTarget * (overlookBlend * 0.78);
  }

  // 8. Whisperwood & Mossgate Ruins clearing at (72, 16) + 3 Whisperwood combat clearings (P3-01)
  const ruinsDist = Math.hypot(x - 72, z - 16);
  const ruinsFlat = 1 - smoothstep(10, 22, ruinsDist);
  if (ruinsFlat > 0.001) {
    h = h * (1 - ruinsFlat * 0.82) + 7.2 * (ruinsFlat * 0.82);
  }
  for (let i = 0; i < WHISPERWOOD_CLEARINGS.length; i++) {
    const glade = WHISPERWOOD_CLEARINGS[i];
    const gDist = Math.hypot(x - glade.x, z - glade.z);
    const gFlat = 1 - smoothstep(glade.radius * 0.58, glade.radius * 1.35, gDist);
    if (gFlat > 0.001) {
      h = h * (1 - gFlat * 0.72) + glade.targetElevation * (gFlat * 0.72);
    }
  }

  // 9. Sunken Watch lakeside promontory at (-36, -26)
  const watchDist = Math.hypot(x + 38, z + 26);
  const watchBlend = 1 - smoothstep(7, 17, watchDist);
  if (watchBlend > 0.001) {
    h = h * (1 - watchBlend * 0.75) + 2.4 * (watchBlend * 0.75);
  }

  // 10. Hollowdeep Cavern eastern cliff face & entrance terrace
  const cavernTerraceDist = Math.hypot(x - 96, z + 18);
  const cavernTerrace = 1 - smoothstep(6, 16, cavernTerraceDist);
  if (cavernTerrace > 0.001) {
    h = h * (1 - cavernTerrace * 0.88) + 8.4 * (cavernTerrace * 0.88);
  }
  const eastCliffDist = Math.hypot((x - 122) / 20, (z + 18) / 28);
  const eastCliff = 1 - smoothstep(0.35, 1.05, eastCliffDist);
  if (eastCliff > 0.001) {
    const ridgeNoise = Math.abs(fbm2D(x * 0.06, z * 0.06, 3)) * 8.5;
    h += eastCliff * (20.0 + ridgeNoise);
  }

  // 11. Distant snow-capped alpine mountain ring outside playable valley
  const ringT = smoothstep(138, 285, radialDist);
  if (ringT > 0.001) {
    const angle = Math.atan2(z, x);
    // Ridged peaks around horizon, taller in the northern backdrop behind the castle
    const northBoost = 1.0 + 0.45 * Math.max(0, -Math.sin(angle));
    const ridge1 = 1.0 - Math.abs(fbm2D(x * 0.009 + 3.1, z * 0.009 - 4.2, 4));
    const ridge2 = 1.0 - Math.abs(fbm2D(x * 0.022 - 7.4, z * 0.022 + 1.8, 3));
    const peakHeight = (ridge1 * ridge1 * 88 + ridge2 * 26) * northBoost;
    h += ringT * (24 + peakHeight);
  }

  return h;
}

export function getTerrainNormal(x: number, z: number, out = new THREE.Vector3()): THREE.Vector3 {
  const eps = 0.6;
  const hL = getTerrainHeight(x - eps, z);
  const hR = getTerrainHeight(x + eps, z);
  const hD = getTerrainHeight(x, z - eps);
  const hU = getTerrainHeight(x, z + eps);
  out.set(hL - hR, 2 * eps, hD - hU).normalize();
  return out;
}

export function getTerrainSurfaceType(x: number, z: number): SurfaceType {
  const y = getTerrainHeight(x, z);
  if (y < WORLD_CONFIG.WATER_LEVEL + 0.15) {
    return 'water';
  }
  // Castle stone courtyard
  if (Math.hypot(x, z + 90) < 22) {
    return 'stone';
  }
  const road = getRoadInfluence(x, z);
  if (road.weight > 0.35) {
    return road.surface === 'cobble' ? 'cobble' : 'dirt';
  }
  const n = getTerrainNormal(x, z);
  if (n.y < 0.78) {
    return 'stone';
  }
  return 'grass';
}

export function createTerrainMesh(material: THREE.MeshStandardMaterial): THREE.Mesh {
  const size = WORLD_CONFIG.TERRAIN_SIZE;
  const segments = WORLD_CONFIG.TERRAIN_SEGMENTS;
  const geo = new THREE.PlaneGeometry(size, size, segments, segments);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position as THREE.BufferAttribute;
  const count = pos.count;
  const colors = new Float32Array(count * 3);

  // Palette colors for painterly high-fantasy biome blending
  const cMeadowLight = new THREE.Color(0x6d8c46);
  const cMeadowRich = new THREE.Color(0x4c7036);
  const cForestMoss = new THREE.Color(0x365732);
  const cShoreSand = new THREE.Color(0xb6a37a);
  const cRiverBed = new THREE.Color(0x45544a);
  const cDirtRoad = new THREE.Color(0x937b5a);
  const cCobbleRoad = new THREE.Color(0x888175);
  const cCliffRock = new THREE.Color(0x696762);
  const cAlpineRock = new THREE.Color(0x5b616b);
  const cSnowPeak = new THREE.Color(0xe6edf4);
  const tmpColor = new THREE.Color();
  const tmpNorm = new THREE.Vector3();

  for (let i = 0; i < count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = getTerrainHeight(x, z);
    pos.setY(i, y);
  }

  geo.computeVertexNormals();
  const normals = geo.attributes.normal as THREE.BufferAttribute;

  for (let i = 0; i < count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    tmpNorm.set(normals.getX(i), normals.getY(i), normals.getZ(i));

    const nPatch = noise2D(x * 0.045 + 9.2, z * 0.045 - 3.7);
    const forestMask = 1 - smoothstep(26, 62, Math.hypot(x - 68, z - 20));

    // Base grass tint
    tmpColor.copy(cMeadowRich).lerp(cMeadowLight, nPatch);
    if (forestMask > 0.01) {
      tmpColor.lerp(cForestMoss, forestMask * 0.78);
    }

    // Underwater & shoreline pebbles/sand
    if (y < 1.15) {
      const shoreT = 1 - smoothstep(-0.3, 1.15, y);
      tmpColor.lerp(cShoreSand, shoreT * 0.85);
      if (y < -0.25) {
        const bedT = smoothstep(-0.25, -2.5, y);
        tmpColor.lerp(cRiverBed, bedT * 0.9);
      }
    }

    // Roads & cobblestone paths
    const road = getRoadInfluence(x, z);
    if (road.weight > 0.02 && y > 0.15) {
      const roadColor = road.surface === 'cobble' ? cCobbleRoad : cDirtRoad;
      const roadNoise = (noise2D(x * 0.25, z * 0.25) - 0.5) * 0.12;
      tmpColor.lerp(roadColor, road.weight * 0.92);
      tmpColor.offsetHSL(0, 0, roadNoise * road.weight);
    }

    // Castle stone plateau
    const castleFlat = 1 - smoothstep(16, 23, Math.hypot(x, z + 90));
    if (castleFlat > 0.02) {
      tmpColor.lerp(cCobbleRoad, castleFlat * 0.85);
    }

    // Rocky cliffs on steep slopes
    const slope = 1 - tmpNorm.y;
    const rockT = smoothstep(0.14, 0.34, slope);
    if (rockT > 0.01) {
      const targetRock = y > 26 ? cAlpineRock : cCliffRock;
      tmpColor.lerp(targetRock, rockT * 0.94);
    }

    // High-altitude alpine rock & snow caps on distant mountains
    if (y > 32) {
      const alpineT = smoothstep(32, 48, y);
      tmpColor.lerp(cAlpineRock, alpineT * 0.72);
    }
    if (y > 44) {
      const snowLine = 46 + fbm2D(x * 0.03, z * 0.03, 2) * 7.0;
      const snowT = smoothstep(snowLine, snowLine + 16, y) * smoothstep(0.32, 0.68, tmpNorm.y);
      tmpColor.lerp(cSnowPeak, snowT);
    }

    colors[i * 3] = tmpColor.r;
    colors[i * 3 + 1] = tmpColor.g;
    colors[i * 3 + 2] = tmpColor.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeBoundingSphere();

  const mesh = new THREE.Mesh(geo, material);
  mesh.name = 'EldermereTerrain';
  mesh.receiveShadow = true;
  mesh.castShadow = false;
  return mesh;
}
