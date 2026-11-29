import * as THREE from 'three';

export function addMesh(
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
export function createGableRoofGeo(width: number, height: number, length: number): THREE.BufferGeometry {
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
export function createStoneArchGroup(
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

