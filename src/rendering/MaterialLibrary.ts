import * as THREE from 'three';
import { createProceduralTextures, ProceduralTextureSet } from './ProceduralTextures';

export class MaterialLibrary {
  readonly textures: ProceduralTextureSet;
  readonly terrain: THREE.MeshStandardMaterial;
  readonly castleStone: THREE.MeshStandardMaterial;
  readonly ruinStone: THREE.MeshStandardMaterial;
  readonly darkStone: THREE.MeshStandardMaterial;
  readonly mossyStone: THREE.MeshStandardMaterial;
  readonly plasterTimber: THREE.MeshStandardMaterial;
  readonly slateRoof: THREE.MeshStandardMaterial;
  readonly thatchRoof: THREE.MeshStandardMaterial;
  readonly darkTimber: THREE.MeshStandardMaterial;
  readonly weatheredWood: THREE.MeshStandardMaterial;
  readonly bark: THREE.MeshStandardMaterial;
  readonly coniferFoliage: THREE.MeshStandardMaterial;
  readonly oakFoliage: THREE.MeshStandardMaterial;
  readonly grassTuft: THREE.MeshStandardMaterial;
  readonly ironMetal: THREE.MeshStandardMaterial;
  readonly bronzeTrim: THREE.MeshStandardMaterial;
  readonly glowingWindow: THREE.MeshStandardMaterial;
  readonly lanternGlass: THREE.MeshStandardMaterial;
  readonly emberGlow: THREE.MeshStandardMaterial;
  readonly runeGlow: THREE.MeshStandardMaterial;
  readonly water: THREE.MeshPhysicalMaterial;
  readonly waterfall: THREE.MeshStandardMaterial;
  readonly cavernVoid: THREE.MeshBasicMaterial;
  readonly contactShadow: THREE.MeshBasicMaterial;
  readonly bannerMaterials: THREE.MeshStandardMaterial[] = [];

  private allMaterials: THREE.Material[] = [];
  private timeUniform = { value: 0 };

  // P5-02: stone/wood/plaster are dielectrics (metalness 0). envMapIntensity < 1 on
  // foliage/terrain stops the neutral studio IBL flattening forest shade; metals/water > 1 keep their sheen.
  constructor(maxAnisotropy: number, isSoftwareGl: boolean) {
    this.textures = createProceduralTextures(maxAnisotropy);

    this.terrain = this.reg(
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        map: this.textures.terrainDetailAlbedo,
        roughness: 0.93,
        metalness: 0.0,
        envMapIntensity: 0.55,
      }),
    );

    this.castleStone = this.reg(
      new THREE.MeshStandardMaterial({
        color: 0xd8d1c2,
        map: this.textures.stoneAlbedo,
        bumpMap: this.textures.stoneBump,
        bumpScale: 0.14,
        roughness: 0.86,
        metalness: 0.0,
      }),
    );

    this.ruinStone = this.reg(
      new THREE.MeshStandardMaterial({
        color: 0xbab4a3,
        map: this.textures.stoneAlbedo,
        bumpMap: this.textures.stoneBump,
        bumpScale: 0.18,
        roughness: 0.9,
        metalness: 0.0,
      }),
    );

    this.darkStone = this.reg(
      new THREE.MeshStandardMaterial({
        color: 0x6f6e6b,
        map: this.textures.stoneAlbedo,
        bumpMap: this.textures.stoneBump,
        bumpScale: 0.16,
        roughness: 0.88,
        metalness: 0.0,
      }),
    );

    this.mossyStone = this.reg(
      new THREE.MeshStandardMaterial({
        color: 0x87917c,
        map: this.textures.stoneAlbedo,
        bumpMap: this.textures.stoneBump,
        bumpScale: 0.16,
        roughness: 0.92,
        metalness: 0.0,
        envMapIntensity: 0.7,
      }),
    );

    this.plasterTimber = this.reg(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: this.textures.plasterTimberAlbedo,
        bumpMap: this.textures.plasterTimberBump,
        bumpScale: 0.1,
        roughness: 0.84,
        metalness: 0.0,
      }),
    );

    this.slateRoof = this.reg(
      new THREE.MeshStandardMaterial({
        color: 0x9aa6b5,
        map: this.textures.slateRoofAlbedo,
        bumpMap: this.textures.slateRoofBump,
        bumpScale: 0.14,
        roughness: 0.7,
        metalness: 0.0,
      }),
    );

    this.thatchRoof = this.reg(
      new THREE.MeshStandardMaterial({
        color: 0xd8c395,
        map: this.textures.thatchRoofAlbedo,
        roughness: 0.95,
        metalness: 0.0,
      }),
    );

    this.darkTimber = this.reg(
      new THREE.MeshStandardMaterial({
        color: 0x5c3e26,
        map: this.textures.woodPlankAlbedo,
        roughness: 0.82,
        metalness: 0.0,
      }),
    );

    this.weatheredWood = this.reg(
      new THREE.MeshStandardMaterial({
        color: 0x9c7b59,
        map: this.textures.woodPlankAlbedo,
        roughness: 0.86,
        metalness: 0.0,
      }),
    );

    this.bark = this.reg(
      new THREE.MeshStandardMaterial({
        color: 0x735c47,
        map: this.textures.barkAlbedo,
        roughness: 0.94,
        metalness: 0.0,
        envMapIntensity: 0.6,
      }),
    );

    this.coniferFoliage = this.reg(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.84,
        metalness: 0.0,
        envMapIntensity: 0.5,
        flatShading: true,
      }),
    );

    this.oakFoliage = this.reg(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.82,
        metalness: 0.0,
        envMapIntensity: 0.5,
        flatShading: true,
      }),
    );

    this.grassTuft = this.reg(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.88,
        metalness: 0.0,
        envMapIntensity: 0.5,
        side: THREE.DoubleSide,
      }),
    );

    this.ironMetal = this.reg(
      new THREE.MeshStandardMaterial({
        color: 0x454952,
        roughness: 0.36,
        metalness: 0.82,
        envMapIntensity: 1.25,
      }),
    );

    this.bronzeTrim = this.reg(
      new THREE.MeshStandardMaterial({
        color: 0xb88b4a,
        roughness: 0.28,
        metalness: 0.86,
        envMapIntensity: 1.35,
      }),
    );

    this.glowingWindow = this.reg(
      new THREE.MeshStandardMaterial({
        color: 0xfff0cc,
        map: this.textures.glowingWindowAlbedo,
        emissive: new THREE.Color(0xff9a36),
        emissiveMap: this.textures.glowingWindowAlbedo,
        emissiveIntensity: 1.2,
        roughness: 0.25,
        metalness: 0.05,
      }),
    );

    this.lanternGlass = this.reg(
      new THREE.MeshStandardMaterial({
        color: 0xffe4a8,
        emissive: new THREE.Color(0xff9c33),
        emissiveIntensity: 1.9,
        roughness: 0.2,
        metalness: 0.0,
      }),
    );

    this.emberGlow = this.reg(
      new THREE.MeshStandardMaterial({
        color: 0xff621a,
        emissive: new THREE.Color(0xff5510),
        emissiveIntensity: 2.2,
        roughness: 0.7,
      }),
    );

    this.runeGlow = this.reg(
      new THREE.MeshStandardMaterial({
        color: 0x79e2d8,
        emissive: new THREE.Color(0x47d1c4),
        emissiveIntensity: 1.35,
        roughness: 0.35,
      }),
    );

    // Alpine Turquoise Water using MeshPhysicalMaterial + subtle animated normal scroll
    this.water = this.reg(
      new THREE.MeshPhysicalMaterial({
        color: 0x226e7d,
        roughness: 0.14,
        metalness: 0.08,
        envMapIntensity: 1.2,
        clearcoat: isSoftwareGl ? 0.0 : 0.75,
        clearcoatRoughness: 0.12,
        normalMap: this.textures.waterNormal,
        normalScale: new THREE.Vector2(0.45, 0.45),
        transparent: true,
        opacity: 0.84,
      }),
    );

    this.waterfall = this.reg(
      new THREE.MeshStandardMaterial({
        color: 0xdff5f7,
        emissive: new THREE.Color(0x6ba7b5),
        emissiveIntensity: 0.35,
        roughness: 0.28,
        metalness: 0.0,
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide,
      }),
    );

    this.cavernVoid = this.reg(new THREE.MeshBasicMaterial({ color: 0x06080c }));

    this.contactShadow = this.reg(
      new THREE.MeshBasicMaterial({
        map: this.textures.softShadow,
        transparent: true,
        depthWrite: false,
        opacity: 0.55,
      }),
    );
  }

  createBannerMaterial(colorHex: number): THREE.MeshStandardMaterial {
    const mat = new THREE.MeshStandardMaterial({
      color: colorHex,
      roughness: 0.82,
      metalness: 0.05,
      side: THREE.DoubleSide,
    });
    const timeUniform = this.timeUniform;
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = timeUniform;
      shader.vertexShader = `uniform float uTime;\n` + shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        float flutterWeight = clamp(1.0 - uv.y, 0.0, 1.0);
        transformed.z += sin(uTime * 3.1 + position.y * 2.4 + position.x * 1.5) * 0.14 * flutterWeight;
        transformed.x += cos(uTime * 2.2 + position.y * 1.8) * 0.04 * flutterWeight;
        `,
      );
    };
    this.bannerMaterials.push(mat);
    return this.reg(mat);
  }

  createAwningMaterial(colorHex: number): THREE.MeshStandardMaterial {
    return this.reg(
      new THREE.MeshStandardMaterial({
        color: colorHex,
        roughness: 0.88,
        metalness: 0.02,
        side: THREE.DoubleSide,
      }),
    );
  }

  update(elapsed: number, lanternBoost: number): void {
    this.timeUniform.value = elapsed;
    this.textures.waterNormal.offset.set(elapsed * 0.022, elapsed * 0.036);
    this.glowingWindow.emissiveIntensity = 1.05 * lanternBoost;
    this.lanternGlass.emissiveIntensity = 1.75 * lanternBoost;
    this.emberGlow.emissiveIntensity = (1.9 + Math.sin(elapsed * 7.5) * 0.35) * Math.max(0.85, lanternBoost);
    this.runeGlow.emissiveIntensity = (1.1 + Math.sin(elapsed * 1.9) * 0.3) * Math.max(0.9, lanternBoost);
  }

  private reg<T extends THREE.Material>(m: T): T {
    this.allMaterials.push(m);
    return m;
  }

  dispose(): void {
    for (const m of this.allMaterials) {
      m.dispose();
    }
    this.allMaterials.length = 0;
    this.bannerMaterials.length = 0;
    this.textures.dispose();
  }
}
