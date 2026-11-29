import * as THREE from 'three';
import { WORLD_CONFIG } from '../config/constants';
import { MaterialLibrary } from '../rendering/MaterialLibrary';

export class WaterSystem {
  readonly group = new THREE.Group();
  private waterfallStreaks: THREE.Mesh[] = [];
  private foamRings: THREE.Mesh[] = [];
  private mistPoints: THREE.Points;
  private mistBase: Float32Array;
  private mistGeo: THREE.BufferGeometry;
  private mistMat: THREE.PointsMaterial;
  private geometries: THREE.BufferGeometry[] = [];

  constructor(materials: MaterialLibrary) {
    this.group.name = 'WaterSystem';

    // 1. Continuous Mirror Tarn lake + Silverbrook river surface plane at WATER_LEVEL
    // Covers the entire valley water basin seamlessly beneath sculpted terrain banks
    const waterGeo = new THREE.PlaneGeometry(170, 230, 32, 32);
    waterGeo.rotateX(-Math.PI / 2);
    this.geometries.push(waterGeo);

    const waterMesh = new THREE.Mesh(waterGeo, materials.water);
    waterMesh.position.set(-4, WORLD_CONFIG.WATER_LEVEL, 42);
    waterMesh.receiveShadow = true;
    waterMesh.renderOrder = 2;
    this.group.add(waterMesh);

    // 2. Highspire Falls — Cascading waterfall from the castle cliff into Mirror Tarn
    const fallsGroup = new THREE.Group();
    fallsGroup.position.set(2, 0, -45);

    const mainSheetGeo = new THREE.PlaneGeometry(5.8, 17.5, 6, 12);
    // Curve the waterfall slightly outward at the top lip and downward into the lake
    const pos = mainSheetGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const py = pos.getY(i);
      const t = (py + 8.75) / 17.5; // 0 at bottom, 1 at top
      const curveZ = Math.sin(t * Math.PI * 0.5) * -2.8 - t * 6.5;
      const swayX = Math.sin(t * Math.PI) * 0.25;
      pos.setZ(i, curveZ);
      pos.setX(i, pos.getX(i) * (1.15 - t * 0.28) + swayX);
    }
    mainSheetGeo.computeVertexNormals();
    this.geometries.push(mainSheetGeo);

    const mainFalls = new THREE.Mesh(mainSheetGeo, materials.waterfall);
    mainFalls.position.set(0, 8.6, 3.2);
    fallsGroup.add(mainFalls);

    // Animated glistening whitewater ribbons over the waterfall face
    for (let i = 0; i < 4; i++) {
      const streakGeo = new THREE.PlaneGeometry(0.9 + (i % 2) * 0.4, 3.4);
      this.geometries.push(streakGeo);
      const streak = new THREE.Mesh(streakGeo, materials.waterfall);
      streak.position.set(-1.8 + i * 1.2, 4 + i * 3.5, 1.5 - i * 1.1);
      streak.rotation.x = -0.34;
      fallsGroup.add(streak);
      this.waterfallStreaks.push(streak);
    }

    // Expanding foam rings at the splash pool base
    for (let i = 0; i < 3; i++) {
      const ringGeo = new THREE.RingGeometry(1.4 + i * 0.8, 2.3 + i * 0.9, 24);
      ringGeo.rotateX(-Math.PI / 2);
      this.geometries.push(ringGeo);
      const ring = new THREE.Mesh(ringGeo, materials.waterfall);
      ring.position.set(0, WORLD_CONFIG.WATER_LEVEL + 0.06, 4.4);
      fallsGroup.add(ring);
      this.foamRings.push(ring);
    }

    this.group.add(fallsGroup);

    // 3. Rising waterfall mist spray particles
    const mistCount = 48;
    const mistPositions = new Float32Array(mistCount * 3);
    this.mistBase = new Float32Array(mistCount * 3);
    for (let i = 0; i < mistCount; i++) {
      const bx = 2 + (Math.random() - 0.5) * 9.5;
      const by = 0.4 + Math.random() * 6.5;
      const bz = -40.5 + (Math.random() - 0.5) * 6.5;
      mistPositions[i * 3] = bx;
      mistPositions[i * 3 + 1] = by;
      mistPositions[i * 3 + 2] = bz;
      this.mistBase[i * 3] = bx;
      this.mistBase[i * 3 + 1] = Math.random(); // phase
      this.mistBase[i * 3 + 2] = bz;
    }
    this.mistGeo = new THREE.BufferGeometry();
    this.mistGeo.setAttribute('position', new THREE.BufferAttribute(mistPositions, 3));
    this.mistMat = new THREE.PointsMaterial({
      map: materials.textures.wispSprite,
      color: 0xeaf8fb,
      size: 3.4,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
      sizeAttenuation: true,
    });
    this.mistPoints = new THREE.Points(this.mistGeo, this.mistMat);
    this.group.add(this.mistPoints);
  }

  setParticleRatio(ratio: number): void {
    const maxCount = this.mistBase.length / 3;
    this.mistGeo.setDrawRange(0, Math.max(8, Math.floor(maxCount * ratio)));
  }

  update(elapsed: number): void {
    // Animate cascading water streaks downward
    for (let i = 0; i < this.waterfallStreaks.length; i++) {
      const s = this.waterfallStreaks[i];
      const cycle = (elapsed * 0.95 + i * 0.27) % 1;
      const t = 1 - cycle; // top to bottom
      s.position.y = 0.8 + t * 15.2;
      s.position.z = 3.2 - t * 6.2;
    }

    // Pulse foam splash rings
    for (let i = 0; i < this.foamRings.length; i++) {
      const r = this.foamRings[i];
      const phase = (elapsed * 0.55 + i * 0.33) % 1;
      const scale = 0.75 + phase * 1.35;
      r.scale.set(scale, 1, scale);
    }

    // Drift waterfall mist gently upward & outward
    const pos = this.mistGeo.attributes.position as THREE.BufferAttribute;
    const count = this.mistBase.length / 3;
    for (let i = 0; i < count; i++) {
      const bx = this.mistBase[i * 3];
      const phase = (this.mistBase[i * 3 + 1] + elapsed * 0.22) % 1;
      const bz = this.mistBase[i * 3 + 2];
      pos.setXYZ(
        i,
        bx + Math.sin(elapsed * 0.9 + i) * 0.9,
        0.3 + phase * 5.8,
        bz + phase * 2.2,
      );
    }
    pos.needsUpdate = true;
  }

  dispose(): void {
    for (const g of this.geometries) g.dispose();
    this.mistGeo.dispose();
    this.mistMat.dispose();
  }
}
