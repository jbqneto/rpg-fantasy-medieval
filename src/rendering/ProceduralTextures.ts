import * as THREE from 'three';

export interface ProceduralTextureSet {
  stoneAlbedo: THREE.CanvasTexture;
  stoneBump: THREE.CanvasTexture;
  plasterTimberAlbedo: THREE.CanvasTexture;
  plasterTimberBump: THREE.CanvasTexture;
  slateRoofAlbedo: THREE.CanvasTexture;
  slateRoofBump: THREE.CanvasTexture;
  thatchRoofAlbedo: THREE.CanvasTexture;
  woodPlankAlbedo: THREE.CanvasTexture;
  barkAlbedo: THREE.CanvasTexture;
  terrainDetailAlbedo: THREE.CanvasTexture;
  glowingWindowAlbedo: THREE.CanvasTexture;
  waterNormal: THREE.CanvasTexture;
  softShadow: THREE.CanvasTexture;
  wispSprite: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  repeatX: number,
  repeatY: number,
  maxAnisotropy: number,
  registry: THREE.Texture[],
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;
  registry.push(tex);
  return tex;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  const registry: THREE.Texture[] = [];

  // 1. Weathered Ashlar Limestone Masonry (Albedo + Bump)
  const [stoneC, stoneCtx] = makeCanvas(512, 512);
  const [stoneBC, stoneBCtx] = makeCanvas(512, 512);
  {
    const rand = seededRand(101);
    stoneCtx.fillStyle = '#5f5b52';
    stoneCtx.fillRect(0, 0, 512, 512);
    stoneBCtx.fillStyle = '#262626';
    stoneBCtx.fillRect(0, 0, 512, 512);

    const rows = 8;
    const rowH = 512 / rows;
    for (let r = 0; r < rows; r++) {
      const cols = 4 + (r % 2);
      const offset = (r % 2) * 42;
      const colW = 512 / cols;
      for (let c = -1; c <= cols; c++) {
        const bx = c * colW + offset;
        const by = r * rowH;
        const bw = colW - 5;
        const bh = rowH - 5;
        const lum = 132 + Math.floor((rand() - 0.5) * 34);
        const warm = Math.floor((rand() - 0.4) * 14);
        stoneCtx.fillStyle = `rgb(${lum + warm}, ${lum + Math.floor(warm * 0.6)}, ${lum - 8})`;
        stoneCtx.fillRect(bx + 2.5, by + 2.5, bw, bh);

        // Subtle moss tint on occasional lower edges
        if (rand() > 0.72) {
          stoneCtx.fillStyle = `rgba(74, 96, 56, ${0.14 + rand() * 0.16})`;
          stoneCtx.fillRect(bx + 2.5, by + bh - 10, bw, 12);
        }

        const bumpVal = 175 + Math.floor((rand() - 0.5) * 40);
        stoneBCtx.fillStyle = `rgb(${bumpVal},${bumpVal},${bumpVal})`;
        stoneBCtx.fillRect(bx + 3, by + 3, bw - 1, bh - 1);
      }
    }
    // Fine stone grain
    for (let i = 0; i < 4200; i++) {
      const gx = rand() * 512;
      const gy = rand() * 512;
      const a = 0.06 + rand() * 0.08;
      stoneCtx.fillStyle = rand() > 0.5 ? `rgba(255,248,235,${a})` : `rgba(30,28,24,${a})`;
      stoneCtx.fillRect(gx, gy, 2, 2);
    }
  }
  const stoneAlbedo = finalizeTexture(stoneC, true, 2, 2, maxAnisotropy, registry);
  const stoneBump = finalizeTexture(stoneBC, false, 2, 2, maxAnisotropy, registry);

  // 2. Half-Timbered Cream Plaster & Dark Oak Beams (Village Houses)
  const [plasterC, plasterCtx] = makeCanvas(512, 512);
  const [plasterBC, plasterBCtx] = makeCanvas(512, 512);
  {
    const rand = seededRand(202);
    plasterCtx.fillStyle = '#e4d6ba';
    plasterCtx.fillRect(0, 0, 512, 512);
    plasterBCtx.fillStyle = '#909090';
    plasterBCtx.fillRect(0, 0, 512, 512);

    // Subtle warm stucco mottling
    for (let i = 0; i < 900; i++) {
      const x = rand() * 512;
      const y = rand() * 512;
      const rad = 8 + rand() * 24;
      plasterCtx.fillStyle = rand() > 0.5 ? 'rgba(204,185,152,0.09)' : 'rgba(250,242,226,0.08)';
      plasterCtx.beginPath();
      plasterCtx.arc(x, y, rad, 0, Math.PI * 2);
      plasterCtx.fill();
    }

    // Dark oak timber frame
    const drawBeam = (x1: number, y1: number, x2: number, y2: number, w: number) => {
      plasterCtx.strokeStyle = '#3f2b1c';
      plasterCtx.lineWidth = w;
      plasterCtx.beginPath();
      plasterCtx.moveTo(x1, y1);
      plasterCtx.lineTo(x2, y2);
      plasterCtx.stroke();

      plasterCtx.strokeStyle = '#593e28';
      plasterCtx.lineWidth = w * 0.25;
      plasterCtx.beginPath();
      plasterCtx.moveTo(x1, y1);
      plasterCtx.lineTo(x2, y2);
      plasterCtx.stroke();

      plasterBCtx.strokeStyle = '#f2f2f2';
      plasterBCtx.lineWidth = w;
      plasterBCtx.beginPath();
      plasterBCtx.moveTo(x1, y1);
      plasterBCtx.lineTo(x2, y2);
      plasterBCtx.stroke();
    };

    // Horizontal sills & plates
    drawBeam(0, 14, 512, 14, 28);
    drawBeam(0, 256, 512, 256, 26);
    drawBeam(0, 498, 512, 498, 28);
    // Vertical posts
    drawBeam(14, 0, 14, 512, 28);
    drawBeam(256, 0, 256, 512, 24);
    drawBeam(498, 0, 498, 512, 28);
    // Diagonal medieval braces
    drawBeam(14, 256, 130, 14, 18);
    drawBeam(498, 256, 382, 14, 18);
    drawBeam(14, 498, 125, 256, 18);
    drawBeam(498, 498, 387, 256, 18);
  }
  const plasterTimberAlbedo = finalizeTexture(plasterC, true, 1, 1, maxAnisotropy, registry);
  const plasterTimberBump = finalizeTexture(plasterBC, false, 1, 1, maxAnisotropy, registry);

  // 3. Slate Roof Shingles (Albedo + Bump)
  const [slateC, slateCtx] = makeCanvas(512, 512);
  const [slateBC, slateBCtx] = makeCanvas(512, 512);
  {
    const rand = seededRand(303);
    slateCtx.fillStyle = '#2d3540';
    slateCtx.fillRect(0, 0, 512, 512);
    slateBCtx.fillStyle = '#303030';
    slateBCtx.fillRect(0, 0, 512, 512);

    const rows = 16;
    const cols = 10;
    const rh = 512 / rows;
    const cw = 512 / cols;
    for (let r = 0; r < rows; r++) {
      const off = (r % 2) * (cw * 0.5);
      for (let c = -1; c <= cols; c++) {
        const sx = c * cw + off;
        const sy = r * rh;
        const shade = 52 + Math.floor((rand() - 0.5) * 24);
        slateCtx.fillStyle = `rgb(${shade}, ${shade + 8}, ${shade + 17})`;
        slateCtx.fillRect(sx + 1, sy + 1, cw - 2, rh - 2);
        slateCtx.fillStyle = 'rgba(18, 22, 28, 0.45)';
        slateCtx.fillRect(sx + 1, sy + rh - 4, cw - 2, 3);

        const b = 150 + Math.floor((rand() - 0.5) * 40);
        slateBCtx.fillStyle = `rgb(${b},${b},${b})`;
        slateBCtx.fillRect(sx + 2, sy + 2, cw - 4, rh - 5);
      }
    }
  }
  const slateRoofAlbedo = finalizeTexture(slateC, true, 2, 2, maxAnisotropy, registry);
  const slateRoofBump = finalizeTexture(slateBC, false, 2, 2, maxAnisotropy, registry);

  // 4. Golden Thatch Roof
  const [thatchC, thatchCtx] = makeCanvas(256, 256);
  {
    const rand = seededRand(404);
    thatchCtx.fillStyle = '#997d49';
    thatchCtx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2400; i++) {
      const x = rand() * 256;
      const y = rand() * 256;
      const len = 14 + rand() * 26;
      const l = 128 + Math.floor((rand() - 0.5) * 48);
      thatchCtx.strokeStyle = `rgb(${l + 20}, ${l}, ${Math.floor(l * 0.58)})`;
      thatchCtx.lineWidth = 1.4;
      thatchCtx.beginPath();
      thatchCtx.moveTo(x, y);
      thatchCtx.lineTo(x + (rand() - 0.5) * 4, y + len);
      thatchCtx.stroke();
    }
  }
  const thatchRoofAlbedo = finalizeTexture(thatchC, true, 2, 2, maxAnisotropy, registry);

  // 5. Aged Oak Wood Planks
  const [woodC, woodCtx] = makeCanvas(256, 256);
  {
    const rand = seededRand(505);
    woodCtx.fillStyle = '#5c4028';
    woodCtx.fillRect(0, 0, 256, 256);
    const planks = 6;
    const ph = 256 / planks;
    for (let p = 0; p < planks; p++) {
      const lum = 88 + Math.floor((rand() - 0.5) * 24);
      woodCtx.fillStyle = `rgb(${lum + 14}, ${Math.floor(lum * 0.74)}, ${Math.floor(lum * 0.46)})`;
      woodCtx.fillRect(0, p * ph + 1, 256, ph - 2);
      for (let g = 0; g < 18; g++) {
        woodCtx.fillStyle = 'rgba(35, 22, 12, 0.16)';
        woodCtx.fillRect(0, p * ph + rand() * ph, 256, 1.5);
      }
    }
  }
  const woodPlankAlbedo = finalizeTexture(woodC, true, 2, 2, maxAnisotropy, registry);

  // 6. Tree Bark
  const [barkC, barkCtx] = makeCanvas(256, 256);
  {
    const rand = seededRand(606);
    barkCtx.fillStyle = '#473626';
    barkCtx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 650; i++) {
      const x = rand() * 256;
      const y = rand() * 256;
      const h = 18 + rand() * 44;
      barkCtx.fillStyle = rand() > 0.4 ? 'rgba(32,22,14,0.34)' : 'rgba(98,82,60,0.22)';
      barkCtx.fillRect(x, y, 2 + rand() * 3, h);
    }
  }
  const barkAlbedo = finalizeTexture(barkC, true, 1, 2, maxAnisotropy, registry);

  // 7. Subtle Neutral Terrain Micro-Detail (multiplies cleanly with vertex colors!)
  const [terrC, terrCtx] = makeCanvas(256, 256);
  {
    const rand = seededRand(707);
    terrCtx.fillStyle = '#ebebeb';
    terrCtx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 5200; i++) {
      const x = rand() * 256;
      const y = rand() * 256;
      const v = 212 + Math.floor((rand() - 0.5) * 46);
      terrCtx.fillStyle = `rgb(${v},${v},${v})`;
      terrCtx.fillRect(x, y, 2 + rand() * 2, 2 + rand() * 2);
    }
  }
  const terrainDetailAlbedo = finalizeTexture(terrC, true, 48, 48, maxAnisotropy, registry);

  // 8. Warm Glowing Tavern Mullioned Window
  const [winC, winCtx] = makeCanvas(128, 128);
  {
    const grad = winCtx.createRadialGradient(64, 68, 8, 64, 64, 68);
    grad.addColorStop(0, '#fff3c4');
    grad.addColorStop(0.55, '#f2a43c');
    grad.addColorStop(1, '#994816');
    winCtx.fillStyle = grad;
    winCtx.fillRect(0, 0, 128, 128);

    // Timber mullions
    winCtx.strokeStyle = '#362315';
    winCtx.lineWidth = 7;
    winCtx.strokeRect(3, 3, 122, 122);
    winCtx.lineWidth = 5;
    winCtx.beginPath();
    winCtx.moveTo(64, 0);
    winCtx.lineTo(64, 128);
    winCtx.moveTo(0, 44);
    winCtx.lineTo(128, 44);
    winCtx.moveTo(0, 88);
    winCtx.lineTo(128, 88);
    winCtx.stroke();
  }
  const glowingWindowAlbedo = finalizeTexture(winC, true, 1, 1, maxAnisotropy, registry);

  // 9. Procedural Water Normal Map (seamless rippled wavelets)
  const [waterNC, waterNCtx] = makeCanvas(256, 256);
  {
    const img = waterNCtx.createImageData(256, 256);
    const data = img.data;
    for (let y = 0; y < 256; y++) {
      for (let x = 0; x < 256; x++) {
        const u = (x / 256) * Math.PI * 2;
        const v = (y / 256) * Math.PI * 2;
        const dx =
          Math.cos(u * 3 + v * 2) * 0.25 +
          Math.cos(u * 6 - v * 5) * 0.16 +
          Math.cos(u * 11 + v * 7) * 0.08;
        const dy =
          Math.sin(u * 2 + v * 4) * 0.25 +
          Math.sin(u * 5 - v * 6) * 0.16 +
          Math.sin(u * 9 + v * 11) * 0.08;
        const idx = (y * 256 + x) * 4;
        data[idx] = Math.floor((dx * 0.5 + 0.5) * 255);
        data[idx + 1] = Math.floor((dy * 0.5 + 0.5) * 255);
        data[idx + 2] = 235;
        data[idx + 3] = 255;
      }
    }
    waterNCtx.putImageData(img, 0, 0);
  }
  const waterNormal = finalizeTexture(waterNC, false, 8, 8, maxAnisotropy, registry);

  // 10. Radial Contact Shadow
  const [shC, shCtx] = makeCanvas(128, 128);
  {
    const grad = shCtx.createRadialGradient(64, 64, 8, 64, 64, 60);
    grad.addColorStop(0, 'rgba(10, 12, 16, 0.72)');
    grad.addColorStop(0.55, 'rgba(10, 12, 16, 0.30)');
    grad.addColorStop(1, 'rgba(10, 12, 16, 0.0)');
    shCtx.fillStyle = grad;
    shCtx.fillRect(0, 0, 128, 128);
  }
  const softShadow = finalizeTexture(shC, true, 1, 1, maxAnisotropy, registry);
  softShadow.wrapS = THREE.ClampToEdgeWrapping;
  softShadow.wrapT = THREE.ClampToEdgeWrapping;

  // 11. Soft Glow Wisp / Mist Sprite
  const [wispC, wispCtx] = makeCanvas(64, 64);
  {
    const grad = wispCtx.createRadialGradient(32, 32, 2, 32, 32, 30);
    grad.addColorStop(0, 'rgba(255, 250, 224, 1.0)');
    grad.addColorStop(0.4, 'rgba(218, 240, 198, 0.55)');
    grad.addColorStop(1, 'rgba(160, 220, 190, 0.0)');
    wispCtx.fillStyle = grad;
    wispCtx.fillRect(0, 0, 64, 64);
  }
  const wispSprite = finalizeTexture(wispC, true, 1, 1, maxAnisotropy, registry);
  wispSprite.wrapS = THREE.ClampToEdgeWrapping;
  wispSprite.wrapT = THREE.ClampToEdgeWrapping;

  return {
    stoneAlbedo,
    stoneBump,
    plasterTimberAlbedo,
    plasterTimberBump,
    slateRoofAlbedo,
    slateRoofBump,
    thatchRoofAlbedo,
    woodPlankAlbedo,
    barkAlbedo,
    terrainDetailAlbedo,
    glowingWindowAlbedo,
    waterNormal,
    softShadow,
    wispSprite,
    dispose: () => {
      for (const tex of registry) {
        tex.dispose();
      }
    },
  };
}
