import * as THREE from 'three';
import type { AssetManager } from '../assets/AssetManager';
import { fitModelToBounds } from '../assets/ModelPlacement';
import { addMesh, createGableRoofGeo } from './ArchitecturePrimitives';

export type CottageTypology = 'transverse_hall' | 'gable_front' | 'artisan_chimney';

export interface CottageSize {
  width: number;
  depth: number;
  height: number;
  roof: 'modular_roof_large' | 'modular_roof_small';
  typology?: CottageTypology;
}

const REQUIRED = ['modular_wall', 'modular_window', 'modular_door'] as const;

// Shared, lightweight architectural filler materials for foundation, timber posts, and gable closure
const PLINTH_STONE_MAT = new THREE.MeshStandardMaterial({
  color: 0x55595e,
  roughness: 0.92,
  metalness: 0.04,
});
const TIMBER_FRAME_MAT = new THREE.MeshStandardMaterial({
  color: 0x3b2a1e,
  roughness: 0.88,
  metalness: 0.02,
});
const PLASTER_INFILL_MAT = new THREE.MeshStandardMaterial({
  color: 0xd9cdb4,
  roughness: 0.86,
  metalness: 0.01,
});
const SHUTTER_WOOD_MAT = new THREE.MeshStandardMaterial({
  color: 0x5c402c,
  roughness: 0.85,
  metalness: 0.03,
});
const CHIMNEY_STONE_MAT = new THREE.MeshStandardMaterial({
  color: 0x676a6e,
  roughness: 0.9,
  metalness: 0.04,
});

interface PanelSpec {
  id: 'modular_wall' | 'modular_window' | 'modular_door';
  x: number;
  y: number;
  z: number;
  yaw: number;
  width: number;
  height: number;
}

function buildPanelsForTypology(
  typology: CottageTypology,
  width: number,
  depth: number,
  wallHeight: number,
): PanelSpec[] {
  if (typology === 'transverse_hall') {
    // Broad 2-bay timber façade: front entrance flanked by a front window bay, solid rear, side windows
    const doorBayW = width * 0.52;
    const winBayW = width - doorBayW;
    return [
      {
        id: 'modular_door',
        x: -width * 0.5 + doorBayW * 0.5,
        y: 0,
        z: depth * 0.5,
        yaw: 0,
        width: doorBayW + 0.08,
        height: wallHeight,
      },
      {
        id: 'modular_window',
        x: width * 0.5 - winBayW * 0.5,
        y: 0,
        z: depth * 0.5,
        yaw: 0,
        width: winBayW + 0.08,
        height: wallHeight,
      },
      {
        id: 'modular_wall',
        x: 0,
        y: 0,
        z: -depth * 0.5,
        yaw: Math.PI,
        width: width + 0.08,
        height: wallHeight,
      },
      {
        id: 'modular_window',
        x: -width * 0.5,
        y: 0,
        z: 0,
        yaw: -Math.PI * 0.5,
        width: depth + 0.08,
        height: wallHeight,
      },
      {
        id: 'modular_wall',
        x: width * 0.5,
        y: 0,
        z: 0,
        yaw: Math.PI * 0.5,
        width: depth + 0.08,
        height: wallHeight,
      },
    ];
  }

  if (typology === 'gable_front' || typology === 'artisan_chimney') {
    // 2-bay front façade (door + window) so door opening keeps natural human proportions
    const doorBayW = width * 0.44;
    const winBayW = width - doorBayW;
    const isChimney = typology === 'artisan_chimney';
    return [
      {
        id: 'modular_door',
        x: isChimney ? (width * 0.5 - doorBayW * 0.5) : (-width * 0.5 + doorBayW * 0.5),
        y: 0,
        z: depth * 0.5,
        yaw: 0,
        width: doorBayW + 0.08,
        height: wallHeight,
      },
      {
        id: 'modular_window',
        x: isChimney ? (-width * 0.5 + winBayW * 0.5) : (width * 0.5 - winBayW * 0.5),
        y: 0,
        z: depth * 0.5,
        yaw: 0,
        width: winBayW + 0.08,
        height: wallHeight,
      },
      {
        id: isChimney ? 'modular_window' : 'modular_wall',
        x: 0,
        y: 0,
        z: -depth * 0.5,
        yaw: Math.PI,
        width: width + 0.08,
        height: wallHeight,
      },
      {
        id: 'modular_window',
        x: -width * 0.5,
        y: 0,
        z: 0,
        yaw: -Math.PI * 0.5,
        width: depth + 0.08,
        height: wallHeight,
      },
      {
        id: isChimney ? 'modular_wall' : 'modular_window',
        x: width * 0.5,
        y: 0,
        z: 0,
        yaw: Math.PI * 0.5,
        width: depth + 0.08,
        height: wallHeight,
      },
    ];
  }

  return [];
}

/**
 * Build a coherent, sealed static cottage using Quaternius modular pieces.
 * Includes a stone foundation plinth, corner timber posts, interior shadow core,
 * and sealed gable triangles across 3 distinct architectural typologies.
 * Keep root.children length === 5 (4 structural wall groups + 1 roof/trim assembly)
 * so existing unit test structural invariants remain intact.
 */
export function createQuaterniusCottage(
  assets: AssetManager,
  size: CottageSize,
): THREE.Group | null {
  if (![...REQUIRED, size.roof].every((id) => assets.isInstalled(id))) return null;

  const typology: CottageTypology =
    size.typology ?? (size.roof === 'modular_roof_large' ? 'transverse_hall' : 'gable_front');
  const wallHeight = size.height;
  const root = new THREE.Group();
  root.name = 'QuaterniusModularCottage';
  root.userData.typology = typology;

  const panels = buildPanelsForTypology(typology, size.width, size.depth, wallHeight);

  // Pack the modular wall panels into exactly 4 top-level wall holders on root
  const wallHolders: THREE.Group[] = [
    new THREE.Group(),
    new THREE.Group(),
    new THREE.Group(),
    new THREE.Group(),
  ];

  for (let i = 0; i < panels.length; i++) {
    const panel = panels[i];
    const instance = assets.instantiateModel(panel.id);
    if (!instance || !fitModelToBounds(instance.root, {})) return null;

    const bounds = new THREE.Box3().setFromObject(instance.root);
    const extent = bounds.getSize(new THREE.Vector3());
    if (extent.x < 0.001 || extent.y < 0.001) return null;

    instance.root.scale.x *= panel.width / extent.x;
    instance.root.scale.y *= panel.height / extent.y;

    const holder = new THREE.Group();
    holder.position.set(panel.x, panel.y, panel.z);
    holder.rotation.y = panel.yaw;
    holder.add(instance.root);

    // Group the two front bays of 'transverse_hall' into wallHolders[0] so root keeps 4 wall children
    const slotIndex = panels.length === 5 ? (i <= 1 ? 0 : i - 1) : i;
    wallHolders[slotIndex].add(holder);
  }

  for (const wh of wallHolders) {
    root.add(wh);
  }

  // 5th top-level child: Roof + Gable Infill + Stone Plinth + Corner Posts + Typology Accents
  const crownGroup = new THREE.Group();
  crownGroup.name = `CottageCrown_${typology}`;

  const roof = assets.instantiateModel(size.roof);
  if (!roof || !fitModelToBounds(roof.root, { maxHeight: 2.7 })) return null;

  // Quaternius roof_large & roof_small GLBs have their open triangular gable along the X axis
  // and their ridge running along the Z axis.
  // - For 'transverse_hall', we rotate the roof 90 degrees around Y so the ridge runs parallel
  //   to the front façade (X axis) and the eaves overhang the front door.
  // - For 'gable_front' and 'artisan_chimney', the gable faces the front (+Z) and back (-Z).
  const isTransverseRidge = typology === 'transverse_hall';
  if (isTransverseRidge) {
    roof.root.rotation.y = Math.PI * 0.5;
    roof.root.updateMatrixWorld(true);
  }

  const roofBounds = new THREE.Box3().setFromObject(roof.root);
  const roofSize = roofBounds.getSize(new THREE.Vector3());
  if (roofSize.x < 0.001 || roofSize.z < 0.001) return null;

  const targetRoofW = size.width + 0.65;
  const targetRoofD = size.depth + 0.65;

  if (isTransverseRidge) {
    // When rotated 90 deg around Y, local X maps to world Z and local Z maps to world X
    roof.root.scale.z *= targetRoofW / roofSize.x;
    roof.root.scale.x *= targetRoofD / roofSize.z;
  } else {
    roof.root.scale.x *= targetRoofW / roofSize.x;
    roof.root.scale.z *= targetRoofD / roofSize.z;
  }

  roof.root.updateMatrixWorld(true);
  const scaledRoofBox = new THREE.Box3().setFromObject(roof.root);
  const scaledRoofCenter = scaledRoofBox.getCenter(new THREE.Vector3());
  const scaledRoofSize = scaledRoofBox.getSize(new THREE.Vector3());

  // Seat roof eaves slightly overlapping the top wall plate (wallHeight - 0.14) to eliminate horizontal seam
  const eaveY = wallHeight - 0.14;
  roof.root.position.x -= scaledRoofCenter.x;
  roof.root.position.y += eaveY - scaledRoofBox.min.y;
  roof.root.position.z -= scaledRoofCenter.z;
  crownGroup.add(roof.root);

  // 1. Sealed Triangular Gable Infill (eliminates hollow roof triangles from every viewing angle)
  const gablePeakH = Math.max(1.2, scaledRoofSize.y - 0.12);
  if (isTransverseRidge) {
    // Gable triangles face Left (-X) and Right (+X); ridge runs along X (length = size.width + 0.06)
    const gableGeo = createGableRoofGeo(size.depth - 0.04, gablePeakH, size.width + 0.04);
    gableGeo.rotateY(Math.PI * 0.5);
    addMesh(crownGroup, gableGeo, PLASTER_INFILL_MAT, 0, eaveY, 0);

    // Timber collar beams on both side gables
    const sideBeamGeo = new THREE.BoxGeometry(0.14, 0.18, size.depth + 0.12);
    addMesh(crownGroup, sideBeamGeo, TIMBER_FRAME_MAT, -size.width * 0.5, eaveY + 0.06, 0);
    addMesh(crownGroup, sideBeamGeo, TIMBER_FRAME_MAT, size.width * 0.5, eaveY + 0.06, 0);
  } else {
    // Gable triangles face Front (+Z) and Back (-Z); ridge runs along Z (length = size.depth + 0.04)
    const gableGeo = createGableRoofGeo(size.width - 0.04, gablePeakH, size.depth + 0.04);
    addMesh(crownGroup, gableGeo, PLASTER_INFILL_MAT, 0, eaveY, 0);

    // Half-timbered gable collar beam & king post on front/back gables
    const frontBeamGeo = new THREE.BoxGeometry(size.width + 0.12, 0.18, 0.16);
    const kingPostGeo = new THREE.BoxGeometry(0.18, gablePeakH * 0.86, 0.16);
    for (const zSide of [-1, 1]) {
      const gz = zSide * (size.depth * 0.5 + 0.02);
      addMesh(crownGroup, frontBeamGeo, TIMBER_FRAME_MAT, 0, eaveY + 0.06, gz);
      addMesh(crownGroup, kingPostGeo, TIMBER_FRAME_MAT, 0, eaveY + gablePeakH * 0.45, gz);
    }
  }

  // 2. Interior Opaque Backing Core (seals open GLB door/window cutouts so camera never sees empty grass inside)
  const coreGeo = new THREE.BoxGeometry(size.width - 0.32, wallHeight - 0.08, size.depth - 0.32);
  addMesh(crownGroup, coreGeo, SHUTTER_WOOD_MAT, 0, (wallHeight - 0.08) * 0.5, 0);

  // 3. Grounding Stone Foundation Plinth (prevents floating corners on uneven valley slopes)
  const plinthGeo = new THREE.BoxGeometry(size.width + 0.42, 1.35, size.depth + 0.42);
  addMesh(crownGroup, plinthGeo, PLINTH_STONE_MAT, 0, -0.62, 0);

  // 4. Four Heavy Oak Corner Posts & Upper Wall Plates (seals vertical corner seams between modular panels)
  const cornerPostGeo = new THREE.BoxGeometry(0.32, wallHeight + 0.12, 0.32);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      addMesh(
        crownGroup,
        cornerPostGeo,
        TIMBER_FRAME_MAT,
        sx * (size.width * 0.5),
        wallHeight * 0.5,
        sz * (size.depth * 0.5),
      );
    }
  }
  // Center mullion post between the front door bay and front window bay + heavy oak door leaf
  const doorBayRatio = typology === 'transverse_hall' ? 0.52 : 0.44;
  const isRightDoor = typology === 'artisan_chimney';
  const midX = isRightDoor
    ? size.width * 0.5 - size.width * doorBayRatio
    : -size.width * 0.5 + size.width * doorBayRatio;
  addMesh(crownGroup, cornerPostGeo, TIMBER_FRAME_MAT, midX, wallHeight * 0.5, size.depth * 0.5);

  const doorCenterX = isRightDoor
    ? size.width * 0.5 - (size.width * doorBayRatio) * 0.5
    : -size.width * 0.5 + (size.width * doorBayRatio) * 0.5;
  const doorPlankGeo = new THREE.BoxGeometry(1.18, 2.15, 0.16);
  const doorBandGeo = new THREE.BoxGeometry(1.12, 0.1, 0.2);
  addMesh(crownGroup, doorPlankGeo, TIMBER_FRAME_MAT, doorCenterX, 1.08, size.depth * 0.5 - 0.04);
  addMesh(crownGroup, doorBandGeo, PLINTH_STONE_MAT, doorCenterX, 1.55, size.depth * 0.5 - 0.03);
  addMesh(crownGroup, doorBandGeo, PLINTH_STONE_MAT, doorCenterX, 0.65, size.depth * 0.5 - 0.03);

  // 5. Typology-specific architectural accents for distinct silhouettes
  if (typology === 'gable_front') {
    // Timber porch awning over front door bay
    const porchRoofGeo = new THREE.BoxGeometry(1.85, 0.14, 0.95);
    const porchMesh = addMesh(
      crownGroup,
      porchRoofGeo,
      TIMBER_FRAME_MAT,
      doorCenterX,
      wallHeight * 0.72,
      size.depth * 0.5 + 0.42,
    );
    porchMesh.rotation.x = 0.22;
  } else if (typology === 'artisan_chimney') {
    // Exterior masonry chimney stack & timber lean-to storage chest
    const chimneyGeo = new THREE.BoxGeometry(1.15, wallHeight + gablePeakH + 0.75, 1.25);
    addMesh(
      crownGroup,
      chimneyGeo,
      CHIMNEY_STONE_MAT,
      size.width * 0.5 + 0.42,
      (wallHeight + gablePeakH) * 0.5 - 0.1,
      -size.depth * 0.12,
    );
  } else if (typology === 'transverse_hall') {
    // Ridge chimney stack on the transverse hall roof
    const ridgeChimneyGeo = new THREE.BoxGeometry(1.05, wallHeight + gablePeakH + 0.65, 1.05);
    addMesh(
      crownGroup,
      ridgeChimneyGeo,
      CHIMNEY_STONE_MAT,
      size.width * 0.24,
      (wallHeight + gablePeakH) * 0.5,
      -size.depth * 0.18,
    );
  }

  root.add(crownGroup);
  return root;
}
