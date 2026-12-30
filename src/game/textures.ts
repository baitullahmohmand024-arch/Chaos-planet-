import * as THREE from 'three';

export interface ProceduralTextureSet {
  trackTile: THREE.CanvasTexture;
  trackNormal: THREE.CanvasTexture;
  grass: THREE.CanvasTexture;
  grassNormal: THREE.CanvasTexture;
  ice: THREE.CanvasTexture;
  iceNormal: THREE.CanvasTexture;
  hazard: THREE.CanvasTexture;
  bounce: THREE.CanvasTexture;
  boost: THREE.CanvasTexture;
  finish: THREE.CanvasTexture;
  stone: THREE.CanvasTexture;
  stoneNormal: THREE.CanvasTexture;
  wood: THREE.CanvasTexture;
  woodNormal: THREE.CanvasTexture;
  bark: THREE.CanvasTexture;
  barkNormal: THREE.CanvasTexture;
  softSmoke: THREE.CanvasTexture;
  sunRay: THREE.CanvasTexture;
  shadowBlob: THREE.CanvasTexture;
  dispose: () => void;
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1,
  isColor = true
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = Math.min(8, Math.max(1, anisotropy));
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.needsUpdate = true;
  return tex;
}

/** Deterministic pseudo-random helper for repeatable procedural photogrammetry grain */
function hash2(x: number, y: number, seed = 0): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

/** Convert a scalar height canvas (0..255 red channel) into a tangent-space normal map */
function heightToNormalCanvas(heightCanvas: HTMLCanvasElement, strength = 2.0): HTMLCanvasElement {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const srcCtx = heightCanvas.getContext('2d')!;
  const src = srcCtx.getImageData(0, 0, w, h).data;

  const outCanvas = document.createElement('canvas');
  outCanvas.width = w;
  outCanvas.height = h;
  const outCtx = outCanvas.getContext('2d')!;
  const out = outCtx.createImageData(w, h);

  const sample = (x: number, y: number) => {
    const cx = ((x % w) + w) % w;
    const cy = ((y % h) + h) % h;
    return src[(cy * w + cx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const t = sample(x, y - 1);
      const b = sample(x, y + 1);
      const dx = (l - r) * strength;
      const dy = (t - b) * strength;
      const dz = 1.0;
      const invLen = 1.0 / Math.hypot(dx, dy, dz);
      const i = (y * w + x) * 4;
      out.data[i] = Math.round((dx * invLen * 0.5 + 0.5) * 255);
      out.data[i + 1] = Math.round((dy * invLen * 0.5 + 0.5) * 255);
      out.data[i + 2] = Math.round((dz * invLen * 0.5 + 0.5) * 255);
      out.data[i + 3] = 255;
    }
  }
  outCtx.putImageData(out, 0, 0);
  return outCanvas;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  // 1. Track Tile + tactile micro-grain normal map
  const trackCanvas = document.createElement('canvas');
  trackCanvas.width = 512;
  trackCanvas.height = 512;
  const tctx = trackCanvas.getContext('2d')!;
  const tGrad = tctx.createLinearGradient(0, 0, 512, 0);
  tGrad.addColorStop(0, '#1466EA');
  tGrad.addColorStop(0.5, '#2E96FF');
  tGrad.addColorStop(1, '#1466EA');
  tctx.fillStyle = tGrad;
  tctx.fillRect(0, 0, 512, 512);
  // Subtle geometric panel sheen & micro-pebble sport coating
  tctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
  tctx.fillRect(0, 0, 256, 256);
  tctx.fillRect(256, 256, 256, 256);
  for (let i = 0; i < 1600; i++) {
    const x = hash2(i, 1, 1) * 512;
    const y = hash2(i, 2, 1) * 512;
    tctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.055)' : 'rgba(6,28,94,0.07)';
    tctx.fillRect(x, y, 3, 3);
  }
  // Crisp white racing lane lines
  tctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
  tctx.fillRect(18, 0, 14, 512);
  tctx.fillRect(480, 0, 14, 512);
  tctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
  for (let y = 16; y < 512; y += 96) {
    tctx.fillRect(250, y, 12, 52);
  }
  tctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
  tctx.lineWidth = 4;
  tctx.strokeRect(2, 2, 508, 252);
  tctx.strokeRect(2, 258, 508, 252);
  const trackTile = finalizeTexture(trackCanvas, maxAnisotropy, 1, 1, true);

  const trackH = document.createElement('canvas');
  trackH.width = 256;
  trackH.height = 256;
  const thc = trackH.getContext('2d')!;
  thc.fillStyle = '#808080';
  thc.fillRect(0, 0, 256, 256);
  thc.strokeStyle = '#404040';
  thc.lineWidth = 3;
  thc.strokeRect(2, 2, 252, 124);
  thc.strokeRect(2, 130, 252, 124);
  for (let i = 0; i < 1200; i++) {
    const v = Math.round(112 + hash2(i, 3, 2) * 34);
    thc.fillStyle = `rgb(${v},${v},${v})`;
    thc.fillRect(hash2(i, 4, 2) * 256, hash2(i, 5, 2) * 256, 2, 2);
  }
  const trackNormal = finalizeTexture(heightToNormalCanvas(trackH, 2.2), maxAnisotropy, 1, 1, false);

  // 2. Photogrammetry-inspired lush stylized Grass Turf + normal map
  const grassCanvas = document.createElement('canvas');
  grassCanvas.width = 512;
  grassCanvas.height = 512;
  const gctx = grassCanvas.getContext('2d')!;
  gctx.fillStyle = '#3DC460';
  gctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 520; i++) {
    const x = hash2(i, 1, 3) * 512;
    const y = hash2(i, 2, 3) * 512;
    const r = 8 + hash2(i, 3, 3) * 20;
    gctx.fillStyle =
      i % 5 === 0
        ? 'rgba(134, 239, 132, 0.28)'
        : i % 3 === 0
          ? 'rgba(28, 150, 68, 0.24)'
          : 'rgba(67, 214, 108, 0.26)';
    gctx.beginPath();
    gctx.arc(x, y, r, 0, Math.PI * 2);
    gctx.fill();
  }
  // Tiny blade texture & sunlit clover specks
  const grassH = document.createElement('canvas');
  grassH.width = 256;
  grassH.height = 256;
  const ghc = grassH.getContext('2d')!;
  ghc.fillStyle = '#707070';
  ghc.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 950; i++) {
    const x = hash2(i, 6, 3) * 512;
    const y = hash2(i, 7, 3) * 512;
    gctx.fillStyle = i % 2 === 0 ? 'rgba(182, 250, 146, 0.45)' : 'rgba(24, 118, 56, 0.35)';
    gctx.fillRect(x, y, 2, 6);
    const v = Math.round(90 + hash2(i, 8, 3) * 110);
    ghc.fillStyle = `rgb(${v},${v},${v})`;
    ghc.fillRect(x * 0.5, y * 0.5, 2, 4);
  }
  // Occasional warm soil pebble specks for organic variation
  for (let i = 0; i < 90; i++) {
    gctx.fillStyle = 'rgba(164, 132, 86, 0.32)';
    gctx.beginPath();
    gctx.arc(hash2(i, 9, 4) * 512, hash2(i, 10, 4) * 512, 2.2, 0, Math.PI * 2);
    gctx.fill();
  }
  const grass = finalizeTexture(grassCanvas, maxAnisotropy, 2, 2, true);
  const grassNormal = finalizeTexture(heightToNormalCanvas(grassH, 2.6), maxAnisotropy, 2, 2, false);

  // 3. Glacial Ice Track + crystal fracture normal map
  const iceCanvas = document.createElement('canvas');
  iceCanvas.width = 512;
  iceCanvas.height = 512;
  const ictx = iceCanvas.getContext('2d')!;
  const igrad = ictx.createLinearGradient(0, 0, 512, 512);
  igrad.addColorStop(0, '#82EBFF');
  igrad.addColorStop(0.5, '#CCF9FF');
  igrad.addColorStop(1, '#68D9FA');
  ictx.fillStyle = igrad;
  ictx.fillRect(0, 0, 512, 512);
  // Frost clouds beneath crystal surface
  for (let i = 0; i < 40; i++) {
    const cx = hash2(i, 1, 5) * 512;
    const cy = hash2(i, 2, 5) * 512;
    const cr = 20 + hash2(i, 3, 5) * 55;
    const fg = ictx.createRadialGradient(cx, cy, 2, cx, cy, cr);
    fg.addColorStop(0, 'rgba(255,255,255,0.28)');
    fg.addColorStop(1, 'rgba(255,255,255,0)');
    ictx.fillStyle = fg;
    ictx.fillRect(cx - cr, cy - cr, cr * 2, cr * 2);
  }
  const iceH = document.createElement('canvas');
  iceH.width = 256;
  iceH.height = 256;
  const ihc = iceH.getContext('2d')!;
  ihc.fillStyle = '#909090';
  ihc.fillRect(0, 0, 256, 256);
  ictx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
  ictx.lineWidth = 5;
  ihc.strokeStyle = '#383838';
  ihc.lineWidth = 3;
  for (let i = -2; i < 6; i++) {
    ictx.beginPath();
    ictx.moveTo(i * 120, 0);
    ictx.lineTo(i * 120 + 260, 512);
    ictx.stroke();
    ihc.beginPath();
    ihc.moveTo(i * 60, 0);
    ihc.lineTo(i * 60 + 130, 256);
    ihc.stroke();
  }
  ictx.strokeStyle = 'rgba(255,255,255,0.88)';
  ictx.lineWidth = 3;
  ictx.beginPath();
  ictx.moveTo(80, 120);
  ictx.lineTo(190, 160);
  ictx.lineTo(240, 260);
  ictx.moveTo(350, 80);
  ictx.lineTo(390, 210);
  ictx.lineTo(320, 310);
  ictx.stroke();
  ihc.strokeStyle = '#202020';
  ihc.lineWidth = 2;
  ihc.beginPath();
  ihc.moveTo(40, 60);
  ihc.lineTo(95, 80);
  ihc.lineTo(120, 130);
  ihc.moveTo(175, 40);
  ihc.lineTo(195, 105);
  ihc.lineTo(160, 155);
  ihc.stroke();
  const ice = finalizeTexture(iceCanvas, maxAnisotropy, 1, 2, true);
  const iceNormal = finalizeTexture(heightToNormalCanvas(iceH, 2.4), maxAnisotropy, 1, 2, false);

  // 4. Hazard Stripes — bold canary yellow & coral-red
  const hazCanvas = document.createElement('canvas');
  hazCanvas.width = 256;
  hazCanvas.height = 256;
  const hctx = hazCanvas.getContext('2d')!;
  hctx.fillStyle = '#FFCF24';
  hctx.fillRect(0, 0, 256, 256);
  hctx.fillStyle = '#FF4D6D';
  for (let i = -256; i < 512; i += 64) {
    hctx.beginPath();
    hctx.moveTo(i, 0);
    hctx.lineTo(i + 32, 0);
    hctx.lineTo(i + 160, 256);
    hctx.lineTo(i + 128, 256);
    hctx.closePath();
    hctx.fill();
  }
  const hazard = finalizeTexture(hazCanvas, maxAnisotropy, 2, 1, true);

  // 5. Bounce Pad — concentric energetic coral/gold rings
  const bCanvas = document.createElement('canvas');
  bCanvas.width = 512;
  bCanvas.height = 512;
  const bctx = bCanvas.getContext('2d')!;
  bctx.fillStyle = '#FF4D6D';
  bctx.fillRect(0, 0, 512, 512);
  bctx.fillStyle = '#FFE066';
  bctx.beginPath();
  bctx.arc(256, 256, 200, 0, Math.PI * 2);
  bctx.fill();
  bctx.fillStyle = '#FF7B29';
  bctx.beginPath();
  bctx.arc(256, 256, 138, 0, Math.PI * 2);
  bctx.fill();
  bctx.fillStyle = '#FFFFFF';
  bctx.beginPath();
  bctx.arc(256, 256, 72, 0, Math.PI * 2);
  bctx.fill();
  bctx.strokeStyle = '#FF4D6D';
  bctx.lineWidth = 18;
  bctx.beginPath();
  bctx.moveTo(222, 266);
  bctx.lineTo(256, 226);
  bctx.lineTo(290, 266);
  bctx.stroke();
  const bounce = finalizeTexture(bCanvas, maxAnisotropy, 1, 1, true);

  // 6. Boost Pad — glowing cyan-mint forward chevrons
  const boCanvas = document.createElement('canvas');
  boCanvas.width = 256;
  boCanvas.height = 512;
  const boctx = boCanvas.getContext('2d')!;
  boctx.fillStyle = '#0F766E';
  boctx.fillRect(0, 0, 256, 512);
  for (let y = 0; y < 512; y += 128) {
    boctx.fillStyle = '#2DD4BF';
    boctx.beginPath();
    boctx.moveTo(24, y + 96);
    boctx.lineTo(128, y + 20);
    boctx.lineTo(232, y + 96);
    boctx.lineTo(232, y + 124);
    boctx.lineTo(128, y + 48);
    boctx.lineTo(24, y + 124);
    boctx.closePath();
    boctx.fill();
  }
  const boost = finalizeTexture(boCanvas, maxAnisotropy, 1, 1, true);

  // 7. Finish Checkered Ribbon
  const fCanvas = document.createElement('canvas');
  fCanvas.width = 512;
  fCanvas.height = 512;
  const fctx = fCanvas.getContext('2d')!;
  const cell = 64;
  for (let y = 0; y < 512; y += cell) {
    for (let x = 0; x < 512; x += cell) {
      const dark = (x / cell + y / cell) % 2 === 0;
      fctx.fillStyle = dark ? '#1E293B' : '#FFFDF8';
      fctx.fillRect(x, y, cell, cell);
    }
  }
  const finish = finalizeTexture(fCanvas, maxAnisotropy, 2, 1, true);

  // 8. Photogrammetry-inspired Layered Island Cliff Rock + normal map
  const sCanvas = document.createElement('canvas');
  sCanvas.width = 512;
  sCanvas.height = 512;
  const sctx = sCanvas.getContext('2d')!;
  sctx.fillStyle = '#BA7E53';
  sctx.fillRect(0, 0, 512, 512);
  const stoneH = document.createElement('canvas');
  stoneH.width = 256;
  stoneH.height = 256;
  const shc = stoneH.getContext('2d')!;
  shc.fillStyle = '#808080';
  shc.fillRect(0, 0, 256, 256);

  const bands = ['#A86740', '#C98A5B', '#965A38', '#D89E6E', '#B0744C', '#8F5A3B'];
  for (let y = 0; y < 512; y += 24) {
    sctx.fillStyle = bands[(y / 24) % bands.length];
    sctx.beginPath();
    sctx.moveTo(0, y);
    for (let x = 0; x <= 512; x += 64) {
      const wave = Math.sin(x * 0.03 + y * 0.1) * 5 + (hash2(x, y, 11) - 0.5) * 6;
      sctx.lineTo(x, y + wave);
    }
    sctx.lineTo(512, y + 32);
    sctx.lineTo(0, y + 32);
    sctx.closePath();
    sctx.fill();

    const bv = Math.round(92 + ((y / 24) % 3) * 32);
    shc.fillStyle = `rgb(${bv},${bv},${bv})`;
    shc.fillRect(0, y * 0.5, 256, 12);
  }
  // Natural sedimentary crack lines & mineral pitting
  for (let i = 0; i < 650; i++) {
    const px = hash2(i, 1, 12) * 512;
    const py = hash2(i, 2, 12) * 512;
    const pr = 2 + hash2(i, 3, 12) * 7;
    sctx.fillStyle = i % 2 === 0 ? 'rgba(62, 34, 20, 0.18)' : 'rgba(244, 206, 166, 0.16)';
    sctx.beginPath();
    sctx.arc(px, py, pr, 0, Math.PI * 2);
    sctx.fill();
    const hv = i % 2 === 0 ? 52 : 196;
    shc.fillStyle = `rgba(${hv},${hv},${hv},0.45)`;
    shc.beginPath();
    shc.arc(px * 0.5, py * 0.5, pr * 0.5, 0, Math.PI * 2);
    shc.fill();
  }
  // Subtle green moss crest near top edge of rock texture
  const mossGrad = sctx.createLinearGradient(0, 0, 0, 74);
  mossGrad.addColorStop(0, 'rgba(66, 166, 82, 0.65)');
  mossGrad.addColorStop(1, 'rgba(66, 166, 82, 0.0)');
  sctx.fillStyle = mossGrad;
  sctx.fillRect(0, 0, 512, 74);

  const stone = finalizeTexture(sCanvas, maxAnisotropy, 2, 1, true);
  const stoneNormal = finalizeTexture(heightToNormalCanvas(stoneH, 3.2), maxAnisotropy, 2, 1, false);

  // 9. Grained Carnival Wood Plank + normal map
  const wCanvas = document.createElement('canvas');
  wCanvas.width = 512;
  wCanvas.height = 512;
  const wctx = wCanvas.getContext('2d')!;
  const woodH = document.createElement('canvas');
  woodH.width = 256;
  woodH.height = 256;
  const whc = woodH.getContext('2d')!;
  whc.fillStyle = '#888888';
  whc.fillRect(0, 0, 256, 256);

  for (let y = 0; y < 512; y += 64) {
    wctx.fillStyle = y % 128 === 0 ? '#C48550' : '#AA6A3A';
    wctx.fillRect(0, y, 512, 60);
    // Fine longitudinal wood grain fibers
    for (let g = 0; g < 18; g++) {
      const gy = y + g * 3.2;
      wctx.fillStyle = g % 2 === 0 ? 'rgba(92, 48, 22, 0.16)' : 'rgba(246, 200, 152, 0.14)';
      wctx.fillRect(0, gy, 512, 1.5);
      const v = g % 2 === 0 ? 110 : 155;
      whc.fillStyle = `rgb(${v},${v},${v})`;
      whc.fillRect(0, gy * 0.5, 256, 1.5);
    }
    wctx.fillStyle = '#6A3818';
    wctx.fillRect(0, y + 60, 512, 4);
    whc.fillStyle = '#202020';
    whc.fillRect(0, (y + 60) * 0.5, 256, 3);
  }
  const wood = finalizeTexture(wCanvas, maxAnisotropy, 1, 1, true);
  const woodNormal = finalizeTexture(heightToNormalCanvas(woodH, 2.8), maxAnisotropy, 1, 1, false);

  // 10. Tree Bark albedo + normal map (organic ridges & warm knots)
  const barkCanvas = document.createElement('canvas');
  barkCanvas.width = 256;
  barkCanvas.height = 256;
  const bkctx = barkCanvas.getContext('2d')!;
  bkctx.fillStyle = '#7C4B2A';
  bkctx.fillRect(0, 0, 256, 256);
  const barkH = document.createElement('canvas');
  barkH.width = 256;
  barkH.height = 256;
  const bkhc = barkH.getContext('2d')!;
  bkhc.fillStyle = '#787878';
  bkhc.fillRect(0, 0, 256, 256);

  for (let x = 0; x < 256; x += 6) {
    const shade = hash2(x, 1, 17);
    bkctx.fillStyle = shade > 0.5 ? '#8E5835' : '#5E341A';
    bkctx.fillRect(x, 0, 4 + (shade > 0.7 ? 2 : 0), 256);
    const hv = shade > 0.5 ? 195 : 58;
    bkhc.fillStyle = `rgb(${hv},${hv},${hv})`;
    bkhc.fillRect(x, 0, 4, 256);
  }
  for (let i = 0; i < 45; i++) {
    const kx = hash2(i, 3, 19) * 256;
    const ky = hash2(i, 4, 19) * 256;
    bkctx.fillStyle = 'rgba(42, 22, 10, 0.38)';
    bkctx.fillRect(kx, ky, 3, 18);
    bkhc.fillStyle = '#242424';
    bkhc.fillRect(kx, ky, 3, 18);
  }
  const bark = finalizeTexture(barkCanvas, maxAnisotropy, 1, 2, true);
  const barkNormal = finalizeTexture(heightToNormalCanvas(barkH, 3.6), maxAnisotropy, 1, 2, false);

  // 11. Soft Volumetric Smoke / Waterfall Mist puff sprite
  const smCanvas = document.createElement('canvas');
  smCanvas.width = 128;
  smCanvas.height = 128;
  const smctx = smCanvas.getContext('2d')!;
  const smGrad = smctx.createRadialGradient(64, 64, 4, 64, 64, 60);
  smGrad.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
  smGrad.addColorStop(0.45, 'rgba(240, 249, 255, 0.45)');
  smGrad.addColorStop(0.8, 'rgba(224, 242, 254, 0.12)');
  smGrad.addColorStop(1, 'rgba(255, 255, 255, 0.0)');
  smctx.fillStyle = smGrad;
  smctx.fillRect(0, 0, 128, 128);
  const softSmoke = new THREE.CanvasTexture(smCanvas);
  softSmoke.colorSpace = THREE.SRGBColorSpace;

  // 12. Soft Feathered Sunbeam / God-Ray shaft texture
  const rayCanvas = document.createElement('canvas');
  rayCanvas.width = 128;
  rayCanvas.height = 256;
  const rctx = rayCanvas.getContext('2d')!;
  const vGrad = rctx.createLinearGradient(0, 0, 0, 256);
  vGrad.addColorStop(0, 'rgba(255, 252, 224, 0.0)');
  vGrad.addColorStop(0.22, 'rgba(255, 248, 200, 0.55)');
  vGrad.addColorStop(0.75, 'rgba(255, 242, 180, 0.18)');
  vGrad.addColorStop(1, 'rgba(255, 242, 180, 0.0)');
  rctx.fillStyle = vGrad;
  rctx.fillRect(0, 0, 128, 256);
  // Soft horizontal feathering using destination-in mask
  rctx.globalCompositeOperation = 'destination-in';
  const hGrad = rctx.createLinearGradient(0, 0, 128, 0);
  hGrad.addColorStop(0, 'rgba(255,255,255,0)');
  hGrad.addColorStop(0.32, 'rgba(255,255,255,0.85)');
  hGrad.addColorStop(0.5, 'rgba(255,255,255,1)');
  hGrad.addColorStop(0.68, 'rgba(255,255,255,0.85)');
  hGrad.addColorStop(1, 'rgba(255,255,255,0)');
  rctx.fillStyle = hGrad;
  rctx.fillRect(0, 0, 128, 256);
  rctx.globalCompositeOperation = 'source-over';
  const sunRay = new THREE.CanvasTexture(rayCanvas);
  sunRay.colorSpace = THREE.SRGBColorSpace;

  // 13. Ground Contact Shadow Blob
  const shCanvas = document.createElement('canvas');
  shCanvas.width = 128;
  shCanvas.height = 128;
  const shctx = shCanvas.getContext('2d')!;
  const shGrad = shctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  shGrad.addColorStop(0, 'rgba(15, 23, 42, 0.58)');
  shGrad.addColorStop(0.55, 'rgba(15, 23, 42, 0.25)');
  shGrad.addColorStop(1, 'rgba(15, 23, 42, 0.0)');
  shctx.fillStyle = shGrad;
  shctx.fillRect(0, 0, 128, 128);
  const shadowBlob = new THREE.CanvasTexture(shCanvas);
  shadowBlob.colorSpace = THREE.SRGBColorSpace;

  const all: THREE.Texture[] = [
    trackTile,
    trackNormal,
    grass,
    grassNormal,
    ice,
    iceNormal,
    hazard,
    bounce,
    boost,
    finish,
    stone,
    stoneNormal,
    wood,
    woodNormal,
    bark,
    barkNormal,
    softSmoke,
    sunRay,
    shadowBlob,
  ];

  return {
    trackTile,
    trackNormal,
    grass,
    grassNormal,
    ice,
    iceNormal,
    hazard,
    bounce,
    boost,
    finish,
    stone,
    stoneNormal,
    wood,
    woodNormal,
    bark,
    barkNormal,
    softSmoke,
    sunRay,
    shadowBlob,
    dispose: () => {
      all.forEach((t) => t.dispose());
    },
  };
}
