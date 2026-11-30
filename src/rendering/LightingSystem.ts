import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  AUDIO_CONFIG,
  LIGHTING_PRESETS,
  LightingPreset,
  LightingPresetId,
  QualityPreset,
} from '../config/constants';

export class LightingSystem {
  readonly sunLight: THREE.DirectionalLight;
  readonly hemiLight: THREE.HemisphereLight;
  readonly rimLight: THREE.DirectionalLight;
  readonly fog: THREE.FogExp2;
  readonly skyMesh: THREE.Mesh;

  private envTexture: THREE.Texture;
  private skyMat: THREE.ShaderMaterial;
  private currentPreset: LightingPreset = LIGHTING_PRESETS.golden;
  private targetPreset: LightingPreset = LIGHTING_PRESETS.golden;
  private currentSunDir = new THREE.Vector3(-0.62, 0.42, -0.66).normalize();
  private targetSunDir = new THREE.Vector3(-0.62, 0.42, -0.66).normalize();
  private currentLanternBoost = 1.0;
  private currentWispBoost = 0.85;
  private shadowFrustumSize = 68;
  private fogScale = 1.0;
  private tmpColor = new THREE.Color();
  private gradeColor = new THREE.Color();
  /** 0 = open/town (warm), 1 = deep Whisperwood (cool canopy). Smoothed. */
  private forestWeight = 0;

  constructor(
    scene: THREE.Scene,
    renderer: THREE.WebGLRenderer,
    initialPresetId: LightingPresetId,
    isSoftwareGl: boolean,
  ) {
    this.currentPreset = LIGHTING_PRESETS[initialPresetId];
    this.targetPreset = this.currentPreset;
    this.currentSunDir.set(...this.currentPreset.sunDirection).normalize();
    this.targetSunDir.copy(this.currentSunDir);
    this.currentLanternBoost = this.currentPreset.lanternBoost;
    this.currentWispBoost = this.currentPreset.wispBoost;

    // Procedural Studio IBL Environment (RoomEnvironment) for realistic PBR metallic/water reflections
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    this.envTexture = pmremGenerator.fromScene(roomEnv, 0.04).texture;
    scene.environment = this.envTexture;
    scene.environmentIntensity = 0.55;
    roomEnv.dispose();
    pmremGenerator.dispose();

    // Horizon-matched exponential fog
    this.fog = new THREE.FogExp2(this.currentPreset.fogColor, this.currentPreset.fogDensity);
    scene.fog = this.fog;
    scene.background = new THREE.Color(this.currentPreset.skyHorizonColor);

    // Warm golden directional key light (sole shadow caster for stable 60 FPS)
    this.sunLight = new THREE.DirectionalLight(
      this.currentPreset.sunColor,
      this.currentPreset.sunIntensity,
    );
    this.sunLight.castShadow = !isSoftwareGl;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 260;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.035;
    this.applyShadowBounds(this.shadowFrustumSize);
    scene.add(this.sunLight);
    scene.add(this.sunLight.target);

    // Cool sky / warm mossy ground hemisphere fill
    this.hemiLight = new THREE.HemisphereLight(
      this.currentPreset.hemiSkyColor,
      this.currentPreset.hemiGroundColor,
      this.currentPreset.hemiIntensity,
    );
    scene.add(this.hemiLight);

    // Subtle cool counter-rim light for silhouette separation
    this.rimLight = new THREE.DirectionalLight(
      this.currentPreset.rimColor,
      this.currentPreset.rimIntensity,
    );
    this.rimLight.position.set(80, 50, 90);
    scene.add(this.rimLight);

    // Procedural Atmospheric Sky Dome with Sun Disc & Painterly Clouds
    const skyGeo = new THREE.SphereGeometry(520, 32, 20);
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        uTopColor: { value: new THREE.Color(this.currentPreset.skyTopColor) },
        uMidColor: { value: new THREE.Color(this.currentPreset.skyMidColor) },
        uHorizonColor: { value: new THREE.Color(this.currentPreset.skyHorizonColor) },
        uSunColor: { value: new THREE.Color(this.currentPreset.sunDiscColor) },
        uSunDir: { value: this.currentSunDir.clone() },
        uTime: { value: 0 },
      },
      vertexShader: `
        varying vec3 vWorldDir;
        void main() {
          vWorldDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uTopColor;
        uniform vec3 uMidColor;
        uniform vec3 uHorizonColor;
        uniform vec3 uSunColor;
        uniform vec3 uSunDir;
        uniform float uTime;
        varying vec3 vWorldDir;

        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
        }

        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float a = hash(i);
          float b = hash(i + vec2(1.0, 0.0));
          float c = hash(i + vec2(0.0, 1.0));
          float d = hash(i + vec2(1.0, 1.0));
          return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
        }

        float fbm(vec2 p) {
          float v = 0.0;
          float a = 0.5;
          for (int i = 0; i < 4; i++) {
            v += a * noise(p);
            p *= 2.05;
            a *= 0.5;
          }
          return v;
        }

        void main() {
          vec3 dir = normalize(vWorldDir);
          float h = clamp(dir.y, 0.0, 1.0);

          vec3 col = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.28, h));
          col = mix(col, uTopColor, smoothstep(0.22, 0.82, h));

          // Sun halo and soft solar disc
          float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
          float halo = pow(sunDot, 10.0) * 0.34;
          float core = smoothstep(0.9965, 0.9992, sunDot) * 0.95;
          col += uSunColor * (halo + core);

          // Soft alpine clouds above the horizon
          if (dir.y > 0.04) {
            vec2 cloudUv = dir.xz / (dir.y + 0.22) * 1.45 + vec2(uTime * 0.008, uTime * 0.004);
            float c = fbm(cloudUv);
            float cloudMask = smoothstep(0.50, 0.78, c) * smoothstep(0.04, 0.22, dir.y) * smoothstep(0.92, 0.45, dir.y);
            vec3 cloudCol = mix(uHorizonColor * 1.05, uSunColor, 0.32 + pow(sunDot, 3.0) * 0.45);
            col = mix(col, cloudCol, cloudMask * 0.58);
          }

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });

    this.skyMesh = new THREE.Mesh(skyGeo, this.skyMat);
    this.skyMesh.frustumCulled = false;
    scene.add(this.skyMesh);
  }

  private applyShadowBounds(d: number): void {
    const cam = this.sunLight.shadow.camera;
    cam.left = -d;
    cam.right = d;
    cam.top = d;
    cam.bottom = -d;
    cam.updateProjectionMatrix();
  }

  setPreset(presetId: LightingPresetId): void {
    this.targetPreset = LIGHTING_PRESETS[presetId];
    this.targetSunDir.set(...this.targetPreset.sunDirection).normalize();
  }

  applyQuality(preset: QualityPreset, isSoftwareGl: boolean): void {
    this.fogScale = preset.fogScale;
    this.shadowFrustumSize = preset.shadowDistance;
    this.sunLight.castShadow = preset.shadowsEnabled && !isSoftwareGl;
    if (this.sunLight.shadow.mapSize.width !== preset.shadowMapSize) {
      this.sunLight.shadow.mapSize.set(preset.shadowMapSize, preset.shadowMapSize);
      this.sunLight.shadow.map?.dispose();
      this.sunLight.shadow.map = null;
    }
    this.applyShadowBounds(this.shadowFrustumSize);
  }

  getLanternBoost(): number {
    return this.currentLanternBoost;
  }

  getWispBoost(): number {
    return this.currentWispBoost;
  }

  update(
    dt: number,
    elapsed: number,
    playerPos: THREE.Vector3,
    renderer: THREE.WebGLRenderer,
  ): void {
    const alpha = 1 - Math.exp(-dt * 2.8);

    // Regional grade on top of the preset: warm Oakhaven vs cool, shaded Whisperwood.
    // Pure per-frame colour math, no extra passes.
    const forestDist = Math.hypot(playerPos.x - AUDIO_CONFIG.FOREST_CENTER.x, playerPos.z - AUDIO_CONFIG.FOREST_CENTER.z);
    const targetForest = 1 - THREE.MathUtils.smoothstep(forestDist, AUDIO_CONFIG.FOREST_RADIUS - 22, AUDIO_CONFIG.FOREST_RADIUS + 6);
    this.forestWeight = THREE.MathUtils.lerp(this.forestWeight, targetForest, 1 - Math.exp(-dt * 1.5));
    const w = this.forestWeight;
    const grade = (hex: number, forestTint: number, forestK: number, townTint: number, townK: number) =>
      this.gradeColor.setHex(hex).lerp(this.tmpColor.setHex(forestTint), forestK * w).lerp(this.tmpColor.setHex(townTint), townK * (1 - w));

    // Smoothly interpolate sun direction & lighting atmosphere
    this.currentSunDir.lerp(this.targetSunDir, alpha).normalize();
    this.sunLight.color.lerp(grade(this.targetPreset.sunColor, 0xcfe6d8, 0.45, 0xffb260, 0.2), alpha);
    this.sunLight.intensity = THREE.MathUtils.lerp(
      this.sunLight.intensity,
      this.targetPreset.sunIntensity * (1 - 0.18 * w + 0.05 * (1 - w)),
      alpha,
    );

    this.hemiLight.color.lerp(grade(this.targetPreset.hemiSkyColor, 0x5fa88a, 0.6, 0xc9b89a, 0.15), alpha);
    this.hemiLight.groundColor.lerp(grade(this.targetPreset.hemiGroundColor, 0x24402a, 0.6, 0x7a5a32, 0.3), alpha);
    this.hemiLight.intensity = THREE.MathUtils.lerp(
      this.hemiLight.intensity,
      this.targetPreset.hemiIntensity,
      alpha,
    );

    this.tmpColor.setHex(this.targetPreset.rimColor);
    this.rimLight.color.lerp(this.tmpColor, alpha);
    this.rimLight.intensity = THREE.MathUtils.lerp(
      this.rimLight.intensity,
      this.targetPreset.rimIntensity + 0.12 * w,
      alpha,
    );

    // Fog & exposure
    this.fog.color.lerp(grade(this.targetPreset.fogColor, 0x86a596, 0.55, 0xeec08a, 0.15), alpha);
    const targetFogDensity = this.targetPreset.fogDensity * this.fogScale * (1 + 0.3 * w);
    this.fog.density = THREE.MathUtils.lerp(this.fog.density, targetFogDensity, alpha);
    renderer.toneMappingExposure = THREE.MathUtils.lerp(
      renderer.toneMappingExposure,
      this.targetPreset.exposure * (1 - 0.07 * w + 0.03 * (1 - w)),
      alpha,
    );

    this.currentLanternBoost = THREE.MathUtils.lerp(
      this.currentLanternBoost,
      this.targetPreset.lanternBoost,
      alpha,
    );
    this.currentWispBoost = THREE.MathUtils.lerp(
      this.currentWispBoost,
      this.targetPreset.wispBoost,
      alpha,
    );

    // Sky uniforms
    this.tmpColor.setHex(this.targetPreset.skyTopColor);
    (this.skyMat.uniforms.uTopColor.value as THREE.Color).lerp(this.tmpColor, alpha);
    this.tmpColor.setHex(this.targetPreset.skyMidColor);
    (this.skyMat.uniforms.uMidColor.value as THREE.Color).lerp(this.tmpColor, alpha);
    this.tmpColor.setHex(this.targetPreset.skyHorizonColor);
    (this.skyMat.uniforms.uHorizonColor.value as THREE.Color).lerp(this.tmpColor, alpha);
    this.tmpColor.setHex(this.targetPreset.sunDiscColor);
    (this.skyMat.uniforms.uSunColor.value as THREE.Color).lerp(this.tmpColor, alpha);
    (this.skyMat.uniforms.uSunDir.value as THREE.Vector3).copy(this.currentSunDir);
    this.skyMat.uniforms.uTime.value = elapsed;

    // Anchor sky dome to player so horizon never moves closer
    this.skyMesh.position.set(playerPos.x, 0, playerPos.z);

    // Snap directional shadow camera target to 2m grid around player to eliminate shadow shimmer
    const snap = 2.0;
    const sx = Math.round(playerPos.x / snap) * snap;
    const sz = Math.round(playerPos.z / snap) * snap;
    this.sunLight.target.position.set(sx, playerPos.y, sz);
    this.sunLight.position.set(
      sx + this.currentSunDir.x * 130,
      playerPos.y + this.currentSunDir.y * 130,
      sz + this.currentSunDir.z * 130,
    );
    this.sunLight.target.updateMatrixWorld();
  }

  dispose(): void {
    this.skyMesh.geometry.dispose();
    this.skyMat.dispose();
    this.envTexture.dispose();
  }
}
