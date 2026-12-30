import * as THREE from 'three';
import { CharacterConfig } from './types';

export interface CharacterRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftEye: THREE.Mesh;
  rightEye: THREE.Mesh;
  propellerBlade: THREE.Group | null;
  flameMesh: THREE.Mesh | null;
  bannerCloth: THREE.Mesh | null;
  applyConfig: (config: CharacterConfig) => void;
  updateAnimation: (params: {
    dt: number;
    time: number;
    speed: number;
    grounded: boolean;
    verticalVel: number;
    dashing: boolean;
    knockbackTimer: number;
    victory: boolean;
    wading?: boolean;
    emote: CharacterConfig['emote'];
  }) => void;
  dispose: () => void;
}

/** Procedural rounded-box ellipsoid matching `make_hero_91b16069.py` (power < 1 = soft bevel box) */
function createSuperEllipsoid(
  rx: number,
  ry: number,
  rz: number,
  nu = 20,
  nv = 14,
  power = 1.0
): THREE.BufferGeometry {
  const f = (a: number) => Math.sign(a) * Math.pow(Math.abs(a), power);
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let j = 0; j <= nv; j++) {
    const p = -Math.PI / 2 + (Math.PI * j) / nv;
    const cp = Math.cos(p);
    const sp = Math.sin(p);
    for (let i = 0; i <= nu; i++) {
      const t = (2 * Math.PI * i) / nu;
      const st = Math.sin(t);
      const ct = Math.cos(t);
      positions.push(rx * f(cp) * f(st), ry * f(sp), rz * f(cp) * f(ct));
      uvs.push(i / nu, 1 - j / nv);
    }
  }
  for (let j = 0; j < nv; j++) {
    for (let i = 0; i < nu; i++) {
      const a = j * (nu + 1) + i;
      const b = a + nu + 1;
      if (j > 0) indices.push(a, a + 1, b);
      if (j < nv - 1) indices.push(a + 1, b + 1, b);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Procedural crisp crown emblem texture (used on jacket back, sleeves, shoes, and tee) */
function createCrownTexture(colorHex: string, withLabel = false): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 256);

  ctx.fillStyle = colorHex;
  ctx.beginPath();
  ctx.moveTo(42, withLabel ? 132 : 178);
  ctx.lineTo(28, withLabel ? 64 : 84);
  ctx.lineTo(86, withLabel ? 100 : 128);
  ctx.lineTo(128, withLabel ? 42 : 56);
  ctx.lineTo(170, withLabel ? 100 : 128);
  ctx.lineTo(228, withLabel ? 64 : 84);
  ctx.lineTo(214, withLabel ? 132 : 178);
  ctx.closePath();
  ctx.fill();

  // Base band
  ctx.fillRect(46, withLabel ? 138 : 186, 164, withLabel ? 16 : 22);

  if (withLabel) {
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 34px "Fredoka", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('CHAOS', 128, 194);
    ctx.font = 'bold 28px "Fredoka", sans-serif';
    ctx.fillText('PLANET', 128, 226);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Procedural crown 3D shape mesh for chunky high-top / back emblem pop */
function createCrownMesh(mat: THREE.Material, scale = 1): THREE.Mesh {
  const shape = new THREE.Shape();
  shape.moveTo(-0.85, -0.5);
  shape.lineTo(-1.05, 0.55);
  shape.lineTo(-0.42, 0.12);
  shape.lineTo(0, 0.82);
  shape.lineTo(0.42, 0.12);
  shape.lineTo(1.05, 0.55);
  shape.lineTo(0.85, -0.5);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.14,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.03,
    bevelSegments: 2,
  });
  geo.center();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.scale.setScalar(scale);
  return mesh;
}

/**
 * Exact 3D implementation of the CHAOS PLANET hero character from the user's
 * reference sheet (`file_00000000fa0c9211869b52c8084cb11f_1b8c71f6.png`) and
 * `make_hero_91b16069.py` proportions & skeleton hierarchy.
 *
 * Local forward = +Z (matches engine `Math.atan2(nx, nz)` convention).
 * Feet bottom = y = 0.0. Total height ≈ 1.78m.
 */
export function createCharacterRig(initialConfig: CharacterConfig): CharacterRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  // Materials matching `make_hero_91b16069.py` + reference sheet
  const jacketMat = new THREE.MeshStandardMaterial({
    color: initialConfig.primaryColor || '#181A20',
    roughness: 0.62,
    metalness: 0.05,
  });
  const accentMat = new THREE.MeshPhysicalMaterial({
    color: initialConfig.accentColor || '#FFD400',
    roughness: 0.34,
    metalness: 0.16,
    clearcoat: 0.52,
    clearcoatRoughness: 0.2,
  });
  const frameMat = new THREE.MeshPhysicalMaterial({
    color: initialConfig.visorColor || '#1677FF',
    roughness: 0.14,
    metalness: 0.28,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    envMapIntensity: 1.4,
  });
  const lensMat = new THREE.MeshPhysicalMaterial({
    color: '#63B8FF',
    emissive: '#1677FF',
    emissiveIntensity: 0.18,
    roughness: 0.05,
    metalness: 0.15,
    transparent: true,
    opacity: 0.38,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    iridescence: 0.45,
    iridescenceIOR: 1.35,
    envMapIntensity: 1.6,
    depthWrite: false,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: '#F2B48C',
    roughness: 0.56,
    metalness: 0.0,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: '#5A321C',
    roughness: 0.72,
    metalness: 0.04,
  });
  const hairHighlightMat = new THREE.MeshStandardMaterial({
    color: '#7A4627',
    roughness: 0.64,
    metalness: 0.04,
  });
  const trousersMat = new THREE.MeshStandardMaterial({
    color: '#252932',
    roughness: 0.74,
    metalness: 0.04,
  });
  const whiteMat = new THREE.MeshPhysicalMaterial({
    color: '#FFFFFF',
    roughness: 0.38,
    metalness: 0.04,
    clearcoat: 0.35,
    clearcoatRoughness: 0.25,
  });
  const cyanGlowMat = new THREE.MeshPhysicalMaterial({
    color: '#22D3EE',
    emissive: '#0EA5E9',
    emissiveIntensity: 0.9,
    roughness: 0.14,
    metalness: 0.32,
    clearcoat: 0.95,
    clearcoatRoughness: 0.08,
  });
  const eyeIrisMat = new THREE.MeshStandardMaterial({
    color: '#1E66CC',
    roughness: 0.18,
  });
  const pupilMat = new THREE.MeshStandardMaterial({
    color: '#16110E',
    roughness: 0.15,
  });
  const mouthInnerMat = new THREE.MeshStandardMaterial({
    color: '#8E2F35',
    roughness: 0.55,
  });
  const tongueMat = new THREE.MeshStandardMaterial({
    color: '#F472B6',
    roughness: 0.5,
  });
  const goldHatMat = new THREE.MeshPhysicalMaterial({
    color: '#FFD400',
    roughness: 0.16,
    metalness: 0.92,
    clearcoat: 0.9,
    clearcoatRoughness: 0.08,
    envMapIntensity: 1.5,
  });

  // Procedural crown textures
  const chestBadgeTex = createCrownTexture('#FFD400', true);
  const chestBadgeMat = new THREE.MeshBasicMaterial({
    map: chestBadgeTex,
    transparent: true,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });

  const teeCrownTex = createCrownTexture('#FFD400', false);
  const teeCrownMat = new THREE.MeshBasicMaterial({
    map: teeCrownTex,
    transparent: true,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });

  // ---------------- HIPS / PELVIS / UTILITY BELT ----------------
  const hipsGroup = new THREE.Group();
  hipsGroup.position.set(0, 0.74, 0);
  bodyGroup.add(hipsGroup);

  const pelvis = new THREE.Mesh(createSuperEllipsoid(0.175, 0.098, 0.125, 22, 14, 0.78), trousersMat);
  pelvis.castShadow = true;
  hipsGroup.add(pelvis);

  // Black utility belt strap
  const beltStrap = new THREE.Mesh(createSuperEllipsoid(0.182, 0.028, 0.132, 22, 10, 0.5), jacketMat);
  beltStrap.position.y = 0.068;
  beltStrap.castShadow = true;
  hipsGroup.add(beltStrap);

  // Glowing blue/cyan rectangular buckle (signature belt detail)
  const buckleFrame = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.068, 0.04), frameMat);
  buckleFrame.position.set(0, 0.068, 0.128);
  hipsGroup.add(buckleFrame);
  const buckleCore = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.038, 0.045), cyanGlowMat);
  buckleCore.position.set(0, 0.068, 0.13);
  hipsGroup.add(buckleCore);

  // Yellow belt loops
  for (const lx of [-0.095, 0.095, -0.155, 0.155]) {
    const loop = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.066, 0.032), accentMat);
    loop.position.set(lx, 0.068, Math.abs(lx) > 0.12 ? 0.06 : 0.118);
    hipsGroup.add(loop);
  }

  // Glowing hip gadget pouch (left hip)
  const pouch = new THREE.Mesh(createSuperEllipsoid(0.042, 0.056, 0.036, 12, 10, 0.5), frameMat);
  pouch.position.set(-0.175, 0.02, 0.06);
  pouch.rotation.y = -0.5;
  hipsGroup.add(pouch);
  const pouchGlow = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.06, 0.02), cyanGlowMat);
  pouchGlow.position.set(-0.19, 0.02, 0.065);
  pouchGlow.rotation.y = -0.5;
  hipsGroup.add(pouchGlow);

  // ---------------- SPINE / CHEST / HOODIE ----------------
  const spineGroup = new THREE.Group();
  spineGroup.position.set(0, 0.12, 0);
  hipsGroup.add(spineGroup);

  const chestGroup = new THREE.Group();
  chestGroup.position.set(0, 0.15, 0);
  spineGroup.add(chestGroup);

  // White inner t-shirt front panel
  const whiteTee = new THREE.Mesh(createSuperEllipsoid(0.145, 0.185, 0.122, 20, 14, 0.72), whiteMat);
  whiteTee.position.set(0, -0.015, 0.018);
  whiteTee.castShadow = true;
  chestGroup.add(whiteTee);

  // Golden crown emblem on white tee
  const teeCrown = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.11), teeCrownMat);
  teeCrown.position.set(0, -0.01, 0.142);
  chestGroup.add(teeCrown);

  // Open zip-up black hoodie jacket panels (left + right + full back)
  const jacketBack = new THREE.Mesh(createSuperEllipsoid(0.205, 0.195, 0.115, 22, 14, 0.65), jacketMat);
  jacketBack.position.set(0, 0.0, -0.035);
  jacketBack.castShadow = true;
  chestGroup.add(jacketBack);

  for (const side of [-1, 1] as const) {
    const frontPanel = new THREE.Mesh(createSuperEllipsoid(0.088, 0.188, 0.095, 16, 12, 0.6), jacketMat);
    frontPanel.position.set(side * 0.122, 0.0, 0.065);
    frontPanel.castShadow = true;
    chestGroup.add(frontPanel);

    // Golden-yellow zipper edge trim along open jacket front
    const zipTrim = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.34, 0.025), accentMat);
    zipTrim.position.set(side * 0.056, -0.01, 0.142);
    chestGroup.add(zipTrim);

    // Golden bottom hem trim
    const hemTrim = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.026, 0.06), accentMat);
    hemTrim.position.set(side * 0.125, -0.175, 0.09);
    chestGroup.add(hemTrim);
  }

  // Yellow bottom back hem strip
  const backHem = new THREE.Mesh(createSuperEllipsoid(0.198, 0.028, 0.095, 18, 8, 0.55), accentMat);
  backHem.position.set(0, -0.175, -0.04);
  chestGroup.add(backHem);

  // Small Crown + "CHAOS PLANET" badge on character's left chest (+X side)
  const chestBadge = new THREE.Mesh(new THREE.PlaneGeometry(0.115, 0.115), chestBadgeMat);
  chestBadge.position.set(0.125, 0.055, 0.163);
  chestGroup.add(chestBadge);

  // ICONIC LARGE GOLDEN CROWN on the back of the jacket (seen prominently in third-person chase cam!)
  const backCrown = createCrownMesh(accentMat, 0.115);
  backCrown.position.set(0, 0.02, -0.156);
  backCrown.rotation.y = Math.PI;
  chestGroup.add(backCrown);

  // PLUSH GOLDEN-YELLOW HOOD draped behind the neck and shoulders
  const hoodMain = new THREE.Mesh(createSuperEllipsoid(0.215, 0.115, 0.155, 22, 14, 0.72), accentMat);
  hoodMain.position.set(0, 0.215, -0.095);
  hoodMain.rotation.x = 0.28;
  hoodMain.castShadow = true;
  chestGroup.add(hoodMain);

  const hoodCollar = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.048, 12, 24, Math.PI * 1.45), accentMat);
  hoodCollar.position.set(0, 0.175, -0.01);
  hoodCollar.rotation.x = Math.PI / 2 + 0.16;
  hoodCollar.rotation.z = -Math.PI * 1.22;
  hoodCollar.castShadow = true;
  chestGroup.add(hoodCollar);

  // Hood drawstrings
  for (const side of [-1, 1] as const) {
    const string = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.12, 8), accentMat);
    string.position.set(side * 0.068, 0.115, 0.145);
    string.rotation.z = side * 0.12;
    chestGroup.add(string);
  }

  // ---------------- NECK & HEAD ----------------
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.22, 0.01);
  chestGroup.add(headGroup);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.078, 0.14, 14), skinMat);
  neck.position.y = 0.01;
  headGroup.add(neck);

  // Main head sphere (big expressive cartoon proportions from reference)
  const headMesh = new THREE.Mesh(createSuperEllipsoid(0.255, 0.262, 0.235, 36, 26, 0.96), skinMat);
  headMesh.position.set(0, 0.275, 0.01);
  headMesh.castShadow = true;
  headMesh.receiveShadow = true;
  headGroup.add(headMesh);

  // Ears
  for (const side of [-1, 1] as const) {
    const ear = new THREE.Mesh(createSuperEllipsoid(0.038, 0.062, 0.038, 12, 10, 0.95), skinMat);
    ear.position.set(side * 0.258, 0.26, -0.015);
    ear.castShadow = true;
    headGroup.add(ear);
  }

  // Nose
  const nose = new THREE.Mesh(createSuperEllipsoid(0.028, 0.022, 0.034, 12, 10, 0.95), skinMat);
  nose.position.set(0, 0.228, 0.242);
  headGroup.add(nose);

  // Eyes (big expressive white sclera + blue iris + dark pupil + sparkle dot)
  const leftEyeGroup = new THREE.Group();
  leftEyeGroup.position.set(0.095, 0.295, 0.21);
  headGroup.add(leftEyeGroup);

  const rightEyeGroup = new THREE.Group();
  rightEyeGroup.position.set(-0.095, 0.295, 0.21);
  headGroup.add(rightEyeGroup);

  const buildEye = (parent: THREE.Group): THREE.Mesh => {
    const sclera = new THREE.Mesh(createSuperEllipsoid(0.056, 0.066, 0.028, 16, 12, 0.95), whiteMat);
    parent.add(sclera);
    const iris = new THREE.Mesh(createSuperEllipsoid(0.036, 0.044, 0.018, 14, 10, 0.95), eyeIrisMat);
    iris.position.set(0, -0.004, 0.02);
    parent.add(iris);
    const pupil = new THREE.Mesh(createSuperEllipsoid(0.023, 0.028, 0.014, 12, 10, 0.95), pupilMat);
    pupil.position.set(0, -0.003, 0.028);
    parent.add(pupil);
    const shine = new THREE.Mesh(new THREE.SphereGeometry(0.011, 8, 8), whiteMat);
    shine.position.set(0.013, 0.015, 0.036);
    parent.add(shine);
    return sclera;
  };
  const leftEye = buildEye(leftEyeGroup);
  const rightEye = buildEye(rightEyeGroup);

  // Sculpted expressive eyebrows
  const browGroups: THREE.Mesh[] = [];
  for (const side of [-1, 1] as const) {
    const brow = new THREE.Mesh(createSuperEllipsoid(0.058, 0.015, 0.018, 12, 8, 0.7), hairMat);
    brow.position.set(side * 0.098, 0.39, 0.228);
    brow.rotation.z = side * -0.14;
    brow.rotation.y = side * -0.18;
    headGroup.add(brow);
    browGroups.push(brow);
  }

  // Cheerful smiling mouth + toggleable surprised "O" mouth
  const smileGroup = new THREE.Group();
  smileGroup.position.set(0, 0.148, 0.215);
  const smileArc = new THREE.Mesh(
    new THREE.TorusGeometry(0.052, 0.014, 8, 18, Math.PI),
    mouthInnerMat
  );
  smileArc.rotation.z = Math.PI;
  smileArc.position.y = 0.018;
  smileGroup.add(smileArc);
  const teeth = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.016, 0.014), whiteMat);
  teeth.position.set(0, 0.014, 0.002);
  smileGroup.add(teeth);
  headGroup.add(smileGroup);

  const openMouthGroup = new THREE.Group();
  openMouthGroup.position.set(0, 0.142, 0.222);
  const oRing = new THREE.Mesh(new THREE.SphereGeometry(0.044, 14, 12), mouthInnerMat);
  oRing.scale.set(0.95, 1.15, 0.45);
  openMouthGroup.add(oRing);
  const oTongue = new THREE.Mesh(new THREE.SphereGeometry(0.026, 10, 8), tongueMat);
  oTongue.scale.set(1.0, 0.55, 0.45);
  oTongue.position.set(0, -0.024, 0.012);
  openMouthGroup.add(oTongue);
  openMouthGroup.visible = false;
  headGroup.add(openMouthGroup);

  // ---------------- SIGNATURE ELECTRIC-BLUE GOGGLES/GLASSES ----------------
  const goggleGroup = new THREE.Group();
  goggleGroup.position.set(0, 0.3, 0.264);
  headGroup.add(goggleGroup);

  for (const side of [-1, 1] as const) {
    const gx = side * 0.098;
    // Thick rounded sport goggle rim (4 bars matching reference sheet)
    const topBar = new THREE.Mesh(createSuperEllipsoid(0.088, 0.016, 0.024, 14, 8, 0.45), frameMat);
    topBar.position.set(gx, 0.072, 0);
    const botBar = new THREE.Mesh(createSuperEllipsoid(0.084, 0.015, 0.022, 14, 8, 0.45), frameMat);
    botBar.position.set(gx, -0.07, 0);
    const outBar = new THREE.Mesh(createSuperEllipsoid(0.016, 0.078, 0.024, 10, 10, 0.45), frameMat);
    outBar.position.set(gx + side * 0.078, 0, -0.004);
    const inBar = new THREE.Mesh(createSuperEllipsoid(0.014, 0.07, 0.022, 10, 10, 0.45), frameMat);
    inBar.position.set(gx - side * 0.072, 0.002, 0.004);
    goggleGroup.add(topBar, botBar, outBar, inBar);

    // Translucent glossy blue lens
    const lens = new THREE.Mesh(createSuperEllipsoid(0.072, 0.066, 0.008, 16, 12, 0.45), lensMat);
    lens.position.set(gx, 0.001, 0.004);
    lens.renderOrder = 4;
    goggleGroup.add(lens);

    // Side strap/temple arm running back over the ear
    const temple = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.032, 0.25), frameMat);
    temple.position.set(side * 0.215, 0.022, -0.145);
    temple.rotation.y = side * -0.18;
    goggleGroup.add(temple);
  }
  const bridge = new THREE.Mesh(createSuperEllipsoid(0.036, 0.014, 0.02, 10, 8, 0.45), frameMat);
  bridge.position.set(0, 0.016, 0.008);
  goggleGroup.add(bridge);

  // ---------------- SCULPTED SPIKY TOUSLED BROWN HAIR ----------------
  const hairGroup = new THREE.Group();
  hairGroup.position.set(0, 0.42, -0.02);
  headGroup.add(hairGroup);

  // Main crown hair cap
  const hairCap = new THREE.Mesh(createSuperEllipsoid(0.285, 0.165, 0.265, 26, 18, 0.92), hairMat);
  hairCap.castShadow = true;
  hairGroup.add(hairCap);

  // Back hair fullness so rear view looks crisp & layered
  const backHair = new THREE.Mesh(createSuperEllipsoid(0.265, 0.17, 0.18, 22, 14, 0.9), hairMat);
  backHair.position.set(0, -0.075, -0.12);
  backHair.castShadow = true;
  hairGroup.add(backHair);

  // Layered dynamic spikes sweeping up & back/right (iconic silhouette!)
  const spikes: {
    pos: [number, number, number];
    rot: [number, number, number];
    scale: [number, number, number];
    light?: boolean;
  }[] = [
    // Front high hero quiff
    { pos: [0.06, 0.15, 0.16], rot: [-0.75, 0.25, -0.35], scale: [0.13, 0.26, 0.11], light: true },
    { pos: [-0.05, 0.16, 0.14], rot: [-0.62, -0.18, 0.28], scale: [0.12, 0.24, 0.1] },
    { pos: [0.16, 0.1, 0.11], rot: [-0.45, 0.35, -0.78], scale: [0.1, 0.22, 0.09], light: true },
    { pos: [-0.15, 0.11, 0.11], rot: [-0.45, -0.35, 0.72], scale: [0.1, 0.21, 0.09] },
    // Crown volume spikes
    { pos: [0.0, 0.21, 0.02], rot: [-0.25, 0.1, -0.12], scale: [0.13, 0.25, 0.12], light: true },
    { pos: [-0.12, 0.18, -0.02], rot: [0.1, -0.2, 0.55], scale: [0.11, 0.23, 0.11] },
    { pos: [0.13, 0.17, -0.01], rot: [0.05, 0.2, -0.58], scale: [0.11, 0.22, 0.11], light: true },
    // Side tousled tufts
    { pos: [-0.25, 0.03, 0.02], rot: [0.15, -0.3, 1.15], scale: [0.09, 0.2, 0.1] },
    { pos: [0.25, 0.02, 0.03], rot: [0.15, 0.3, -1.18], scale: [0.09, 0.2, 0.1] },
    { pos: [-0.23, -0.04, -0.08], rot: [0.35, -0.45, 1.25], scale: [0.085, 0.18, 0.095] },
    { pos: [0.23, -0.04, -0.08], rot: [0.35, 0.45, -1.25], scale: [0.085, 0.18, 0.095] },
    // Back layered spikes
    { pos: [0, 0.06, -0.22], rot: [1.05, 0, 0], scale: [0.11, 0.23, 0.11], light: true },
    { pos: [-0.12, 0.01, -0.22], rot: [1.15, -0.2, 0.35], scale: [0.095, 0.2, 0.095] },
    { pos: [0.12, 0.01, -0.22], rot: [1.15, 0.2, -0.35], scale: [0.095, 0.2, 0.095] },
    { pos: [0, -0.09, -0.22], rot: [1.45, 0, 0], scale: [0.1, 0.18, 0.085] },
  ];
  const spikeGeo = new THREE.ConeGeometry(1, 1, 9);
  spikes.forEach((sp) => {
    const m = new THREE.Mesh(spikeGeo, sp.light ? hairHighlightMat : hairMat);
    m.position.set(...sp.pos);
    m.rotation.set(...sp.rot);
    m.scale.set(...sp.scale);
    m.castShadow = true;
    hairGroup.add(m);
  });

  // ---------------- ARTICULATED ARMS (Jacket sleeves, yellow cuffs, crowns, watch, fingerless gloves!) ----------------
  const createArm = (side: -1 | 1): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.22, 0.11, 0);

    // Upper sleeve (black jacket)
    const upper = new THREE.Mesh(createSuperEllipsoid(0.068, 0.128, 0.068, 14, 10, 0.72), jacketMat);
    upper.position.set(side * 0.025, -0.095, 0);
    upper.castShadow = true;
    pivot.add(upper);

    // Tiny golden crown emblem on outer upper sleeve!
    const sleeveCrown = createCrownMesh(accentMat, 0.036);
    sleeveCrown.position.set(side * 0.096, -0.085, 0);
    sleeveCrown.rotation.y = side * (Math.PI / 2);
    pivot.add(sleeveCrown);

    // Rolled-up golden-yellow sleeve cuff
    const cuff = new THREE.Mesh(createSuperEllipsoid(0.072, 0.038, 0.072, 14, 10, 0.58), accentMat);
    cuff.position.set(side * 0.032, -0.195, 0);
    cuff.castShadow = true;
    pivot.add(cuff);

    // Exposed forearm skin
    const forearm = new THREE.Mesh(createSuperEllipsoid(0.048, 0.098, 0.048, 12, 10, 0.85), skinMat);
    forearm.position.set(side * 0.036, -0.285, 0.008);
    forearm.castShadow = true;
    pivot.add(forearm);

    // Glowing cyan smartwatch on right forearm (-X side)
    if (side === -1) {
      const watchBand = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.042, 14), jacketMat);
      watchBand.position.set(side * 0.036, -0.33, 0.008);
      pivot.add(watchBand);
      const watchDial = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.02, 12), cyanGlowMat);
      watchDial.rotation.z = Math.PI / 2;
      watchDial.position.set(side * 0.086, -0.33, 0.015);
      pivot.add(watchDial);
    }

    // Fingerless tactical glove (black + yellow knuckle stripe)
    const glove = new THREE.Mesh(createSuperEllipsoid(0.056, 0.058, 0.054, 14, 10, 0.65), jacketMat);
    glove.position.set(side * 0.04, -0.4, 0.012);
    glove.castShadow = true;
    pivot.add(glove);

    const knuckleStripe = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.024, 0.092), accentMat);
    knuckleStripe.position.set(side * 0.086, -0.39, 0.012);
    pivot.add(knuckleStripe);

    // Exposed skin fingers & thumb
    for (let k = 0; k < 3; k++) {
      const finger = new THREE.Mesh(createSuperEllipsoid(0.015, 0.028, 0.015, 8, 8, 0.9), skinMat);
      finger.position.set(side * 0.038, -0.468, -0.022 + k * 0.026);
      pivot.add(finger);
    }
    const thumb = new THREE.Mesh(createSuperEllipsoid(0.018, 0.026, 0.02, 8, 8, 0.9), skinMat);
    thumb.position.set(side * 0.018, -0.425, 0.064);
    thumb.rotation.x = 0.5;
    pivot.add(thumb);

    return pivot;
  };
  const leftArm = createArm(1);
  const rightArm = createArm(-1);
  chestGroup.add(leftArm, rightArm);

  // ---------------- ARTICULATED LEGS (Cargo joggers, yellow flaps, socks, chunky high-top sneakers!) ----------------
  const createLeg = (side: -1 | 1): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.115, 0.72, 0);

    // Thigh (cargo jogger)
    const thigh = new THREE.Mesh(createSuperEllipsoid(0.088, 0.185, 0.092, 16, 12, 0.75), trousersMat);
    thigh.position.set(0, -0.155, 0);
    thigh.castShadow = true;
    pivot.add(thigh);

    // Side cargo pocket with golden-yellow flap
    const pocket = new THREE.Mesh(createSuperEllipsoid(0.032, 0.072, 0.062, 10, 8, 0.45), trousersMat);
    pocket.position.set(side * 0.092, -0.225, 0);
    pivot.add(pocket);
    const flap = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.032, 0.11), accentMat);
    flap.position.set(side * 0.104, -0.172, 0);
    pivot.add(flap);

    // Shin (tapered jogger)
    const shin = new THREE.Mesh(createSuperEllipsoid(0.072, 0.16, 0.076, 16, 12, 0.75), trousersMat);
    shin.position.set(0, -0.415, 0);
    shin.castShadow = true;
    pivot.add(shin);

    // Golden-yellow ribbed sock peek above sneaker
    const sock = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.068, 0.09, 14), accentMat);
    sock.position.set(0, -0.545, 0);
    pivot.add(sock);

    // Oversized chunky high-top sneaker (bottom sits flush at y = -0.72 → world y = 0!)
    const shoeGroup = new THREE.Group();
    shoeGroup.position.set(0, -0.64, 0.05);
    pivot.add(shoeGroup);

    // Upper black body
    const shoeUpper = new THREE.Mesh(createSuperEllipsoid(0.092, 0.075, 0.155, 18, 12, 0.72), jacketMat);
    shoeUpper.position.set(0, 0.015, 0);
    shoeUpper.castShadow = true;
    shoeGroup.add(shoeUpper);

    // High-top golden-yellow collar & heel tab
    const collar = new THREE.Mesh(createSuperEllipsoid(0.088, 0.04, 0.095, 14, 10, 0.68), accentMat);
    collar.position.set(0, 0.072, -0.042);
    shoeGroup.add(collar);

    // Crisp white sculpted midsole
    const midsole = new THREE.Mesh(createSuperEllipsoid(0.104, 0.028, 0.168, 18, 10, 0.55), whiteMat);
    midsole.position.set(0, -0.042, 0.004);
    midsole.castShadow = true;
    shoeGroup.add(midsole);

    // Electric-blue chunky sole accent pods (matching side view of reference sheet!)
    const blueHeel = new THREE.Mesh(new THREE.BoxGeometry(0.205, 0.026, 0.095), frameMat);
    blueHeel.position.set(0, -0.06, -0.08);
    shoeGroup.add(blueHeel);
    const blueToe = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.024, 0.075), frameMat);
    blueToe.position.set(0, -0.06, 0.11);
    shoeGroup.add(blueToe);

    // Golden-yellow outsole bottom strip
    const outSole = new THREE.Mesh(createSuperEllipsoid(0.1, 0.014, 0.162, 16, 8, 0.5), accentMat);
    outSole.position.set(0, -0.068, 0.004);
    shoeGroup.add(outSole);

    // Golden-yellow laces bars
    for (let i = 0; i < 3; i++) {
      const lace = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.012, 0.016), accentMat);
      lace.position.set(0, 0.062 - i * 0.018, 0.042 + i * 0.032);
      lace.rotation.x = 0.45;
      shoeGroup.add(lace);
    }

    // Side golden crown emblem on outer sneaker!
    const shoeCrown = createCrownMesh(accentMat, 0.032);
    shoeCrown.position.set(side * 0.095, 0.018, -0.01);
    shoeCrown.rotation.y = side * (Math.PI / 2);
    shoeGroup.add(shoeCrown);

    return pivot;
  };
  const leftLeg = createLeg(1);
  const rightLeg = createLeg(-1);
  bodyGroup.add(leftLeg, rightLeg);

  // ---------------- OPTIONAL EXTRA HATS & BACKPACKS (default = none to keep exact Hero silhouette) ----------------
  const hatMount = new THREE.Group();
  hatMount.position.set(0, 0.62, -0.02);
  headGroup.add(hatMount);

  const backMount = new THREE.Group();
  backMount.position.set(0, 0.0, -0.175);
  chestGroup.add(backMount);

  let propellerBlade: THREE.Group | null = null;
  let flameMesh: THREE.Mesh | null = null;
  let bannerCloth: THREE.Mesh | null = null;

  const clearGroup = (group: THREE.Group) => {
    while (group.children.length > 0) {
      group.remove(group.children[0]);
    }
  };

  const buildHat = (hat: CharacterConfig['hat']) => {
    clearGroup(hatMount);
    propellerBlade = null;

    if (hat === 'propeller') {
      const cap = new THREE.Mesh(
        new THREE.SphereGeometry(0.24, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.52),
        accentMat
      );
      cap.position.y = -0.06;
      hatMount.add(cap);
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.03, 0.16, 10), jacketMat);
      stem.position.y = 0.18;
      hatMount.add(stem);
      const bladeGroup = new THREE.Group();
      bladeGroup.position.y = 0.26;
      bladeGroup.add(
        new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.03, 0.1), frameMat),
        new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.03, 0.58), whiteMat),
        new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), goldHatMat)
      );
      hatMount.add(bladeGroup);
      propellerBlade = bladeGroup;
    } else if (hat === 'crown') {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.18, 0.16, 16), goldHatMat);
      base.position.y = 0.06;
      hatMount.add(base);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.2, 8), goldHatMat);
        spike.position.set(Math.sin(a) * 0.17, 0.19, Math.cos(a) * 0.17);
        hatMount.add(spike);
      }
    } else if (hat === 'explorer') {
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.46, 0.05, 20), accentMat);
      brim.position.y = -0.02;
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(0.26, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
        accentMat
      );
      hatMount.add(brim, dome);
    } else if (hat === 'halo') {
      const halo = new THREE.Mesh(
        new THREE.TorusGeometry(0.28, 0.04, 10, 26),
        new THREE.MeshStandardMaterial({
          color: '#FFF4A3',
          emissive: '#FFD400',
          emissiveIntensity: 0.9,
        })
      );
      halo.rotation.x = Math.PI / 2;
      halo.position.y = 0.22;
      hatMount.add(halo);
    } else if (hat === 'horns') {
      const hornMat = new THREE.MeshStandardMaterial({ color: '#FFF7E6', roughness: 0.35 });
      for (const side of [-1, 1] as const) {
        const horn = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.3, 12), hornMat);
        horn.position.set(side * 0.21, 0.06, 0.02);
        horn.rotation.z = -side * 0.58;
        hatMount.add(horn);
      }
    }
  };

  const buildBackpack = (back: CharacterConfig['backpack']) => {
    clearGroup(backMount);
    flameMesh = null;
    bannerCloth = null;
    // Show back crown cleanly when no backpack obscures it
    backCrown.visible = back === 'none';

    if (back === 'rocket') {
      for (const side of [-1, 1] as const) {
        const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.08, 0.34, 12), whiteMat);
        tank.position.set(side * 0.095, 0.0, -0.05);
        tank.castShadow = true;
        backMount.add(tank);
        const cap = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), accentMat);
        cap.position.set(side * 0.095, 0.17, -0.05);
        backMount.add(cap);
      }
      const flameGeo = new THREE.ConeGeometry(0.095, 0.34, 10);
      flameGeo.rotateX(Math.PI);
      flameMesh = new THREE.Mesh(
        flameGeo,
        new THREE.MeshBasicMaterial({ color: '#FFD400', transparent: true, opacity: 0.9 })
      );
      flameMesh.position.set(0, -0.32, -0.05);
      flameMesh.visible = false;
      backMount.add(flameMesh);
    } else if (back === 'shell') {
      const shell = new THREE.Mesh(
        createSuperEllipsoid(0.22, 0.24, 0.14, 14, 10, 0.8),
        new THREE.MeshStandardMaterial({ color: '#10B981', roughness: 0.45 })
      );
      shell.position.set(0, 0, -0.05);
      backMount.add(shell);
    } else if (back === 'kite') {
      const wingMat = new THREE.MeshStandardMaterial({
        color: '#FFD400',
        roughness: 0.4,
        side: THREE.DoubleSide,
      });
      for (const side of [-1, 1] as const) {
        const wing = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.04, 0.28), wingMat);
        wing.position.set(side * 0.28, 0.1, -0.08);
        wing.rotation.z = side * 0.22;
        backMount.add(wing);
      }
    } else if (back === 'banner') {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.9, 8), jacketMat);
      pole.position.set(0.14, 0.35, -0.05);
      backMount.add(pole);
      const flag = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.26, 0.42), accentMat);
      flag.position.set(0.14, 0.68, -0.26);
      backMount.add(flag);
      bannerCloth = flag;
    }
  };

  let currentConfig = { ...initialConfig };

  const applyConfig = (config: CharacterConfig) => {
    currentConfig = { ...config };
    jacketMat.color.set(config.primaryColor || '#181A20');
    accentMat.color.set(config.accentColor || '#FFD400');
    frameMat.color.set(config.visorColor || '#1677FF');
    buildHat(config.hat);
    buildBackpack(config.backpack);
  };

  applyConfig(initialConfig);

  let walkPhase = 0;
  let squashY = 1;
  let prevGrounded = true;
  let blinkTimer = 2.4;

  const updateAnimation: CharacterRig['updateAnimation'] = ({
    dt,
    time,
    speed,
    grounded,
    verticalVel,
    dashing,
    knockbackTimer,
    victory,
    wading = false,
    emote,
  }) => {
    // Landing squash & jump stretch
    if (grounded && !prevGrounded && verticalVel < -5) {
      squashY = 0.8;
    } else if (!grounded && prevGrounded && verticalVel > 4) {
      squashY = 1.15;
    }
    prevGrounded = grounded;
    squashY = THREE.MathUtils.damp(squashY, 1, 12, dt);

    const baseSX = currentConfig.bodyStyle === 'chunky' ? 1.12 : currentConfig.bodyStyle === 'slim' ? 0.92 : 1.0;
    const baseSY = currentConfig.bodyStyle === 'chunky' ? 0.94 : currentConfig.bodyStyle === 'slim' ? 1.07 : 1.0;
    const baseSZ = currentConfig.bodyStyle === 'chunky' ? 1.1 : currentConfig.bodyStyle === 'slim' ? 0.94 : 1.0;
    const invXZ = 1 / Math.sqrt(Math.max(0.6, squashY));
    bodyGroup.scale.set(baseSX * invXZ, baseSY * squashY, baseSZ * invXZ);

    if (propellerBlade) {
      propellerBlade.rotation.y += dt * (dashing ? 28 : !grounded ? 18 : 7 + speed * 1.1);
    }
    if (flameMesh) {
      const showFlame = dashing || (!grounded && verticalVel > 10);
      flameMesh.visible = showFlame;
      if (showFlame) flameMesh.scale.set(1, 0.85 + Math.sin(time * 48) * 0.25, 1);
    }
    if (bannerCloth) {
      bannerCloth.rotation.y = Math.sin(time * (6 + speed * 0.8)) * 0.22;
    }

    // Expressions: blink / surprised "O" mouth (fall, knockback, high bounce) / happy smile
    blinkTimer -= dt;
    let eyeSY = 1.0;
    if (blinkTimer <= 0) {
      eyeSY = 0.14;
      if (blinkTimer <= -0.11) blinkTimer = 2.6 + Math.random() * 2.2;
    }
    const surprised = knockbackTimer > 0 || (!grounded && Math.abs(verticalVel) > 11.5);
    if (surprised) eyeSY = 1.18;

    leftEyeGroup.scale.y = victory ? 0.32 + Math.abs(Math.sin(time * 8)) * 0.12 : eyeSY;
    rightEyeGroup.scale.y = victory ? 0.32 + Math.abs(Math.sin(time * 8)) * 0.12 : eyeSY;
    smileGroup.visible = !surprised;
    openMouthGroup.visible = surprised;

    browGroups[0].position.y = surprised ? 0.425 : 0.39;
    browGroups[1].position.y = surprised ? 0.425 : 0.39;

    // Reset hair bounce subtly
    headGroup.rotation.z = Math.sin(time * 2.5) * 0.025;

    if (victory) {
      const s = Math.sin(time * 6.5);
      if (emote === 'spin') {
        bodyGroup.rotation.y += dt * 6.5;
        bodyGroup.position.y = Math.abs(Math.sin(time * 6.5)) * 0.28;
        leftArm.rotation.z = 2.35 + s * 0.22;
        rightArm.rotation.z = -2.35 - s * 0.22;
      } else if (emote === 'wave') {
        bodyGroup.rotation.y = Math.sin(time * 2.8) * 0.18;
        bodyGroup.position.y = Math.abs(Math.sin(time * 5)) * 0.12;
        leftArm.rotation.z = 2.55 + Math.sin(time * 12) * 0.35;
        rightArm.rotation.z = -2.55 - Math.sin(time * 12) * 0.35;
      } else {
        bodyGroup.rotation.y = Math.sin(time * 3.5) * 0.18;
        bodyGroup.position.y = Math.abs(Math.sin(time * 7.5)) * 0.32;
        leftArm.rotation.z = 2.25 + s * 0.26;
        rightArm.rotation.z = -2.25 - s * 0.26;
        leftArm.rotation.x = -0.25;
        rightArm.rotation.x = -0.25;
        leftLeg.rotation.x = Math.sin(time * 7.5) * 0.28;
        rightLeg.rotation.x = -Math.sin(time * 7.5) * 0.28;
      }
      spineGroup.rotation.x = 0;
      headGroup.rotation.x = -0.14;
      return;
    }

    bodyGroup.rotation.y = THREE.MathUtils.damp(bodyGroup.rotation.y, 0, 12, dt);

    if (knockbackTimer > 0) {
      spineGroup.rotation.x = -0.28;
      leftArm.rotation.z = 1.75;
      rightArm.rotation.z = -1.75;
      leftArm.rotation.x = -0.4;
      rightArm.rotation.x = -0.4;
      leftLeg.rotation.x = 0.35;
      rightLeg.rotation.x = -0.35;
      bodyGroup.position.y = 0;
      return;
    }

    if (dashing) {
      spineGroup.rotation.x = 0.38;
      leftArm.rotation.x = 0.9;
      rightArm.rotation.x = 0.9;
      leftArm.rotation.z = 0.35;
      rightArm.rotation.z = -0.35;
      leftLeg.rotation.x = 0.52;
      rightLeg.rotation.x = -0.35;
      bodyGroup.position.y = 0.05;
      return;
    }

    if (!grounded) {
      spineGroup.rotation.x = THREE.MathUtils.clamp(speed * 0.018, 0, 0.16);
      leftArm.rotation.x = THREE.MathUtils.damp(leftArm.rotation.x, -1.35, 10, dt);
      rightArm.rotation.x = THREE.MathUtils.damp(rightArm.rotation.x, -1.35, 10, dt);
      leftArm.rotation.z = THREE.MathUtils.damp(leftArm.rotation.z, 0.75, 10, dt);
      rightArm.rotation.z = THREE.MathUtils.damp(rightArm.rotation.z, -0.75, 10, dt);
      leftLeg.rotation.x = THREE.MathUtils.damp(leftLeg.rotation.x, 0.42, 10, dt);
      rightLeg.rotation.x = THREE.MathUtils.damp(rightLeg.rotation.x, -0.35, 10, dt);
      headGroup.rotation.x = 0;
      bodyGroup.position.y = 0;
      return;
    }

    if (speed > 0.35) {
      // Crisp athletic gait matching `make_hero_91b16069.py` Walk / Run cycle + playful wading lift in water!
      const runFactor = THREE.MathUtils.clamp(speed / 9, 0, 1);
      walkPhase += dt * (wading ? 6.2 + speed * 0.95 : 7.2 + speed * 1.15);
      const s = Math.sin(walkPhase);
      const legAmp = THREE.MathUtils.lerp(0.45, 0.85, runFactor) * (wading ? 1.18 : 1.0);
      const armAmp = THREE.MathUtils.lerp(0.42, 0.88, runFactor);
      leftLeg.rotation.x = -s * legAmp;
      rightLeg.rotation.x = s * legAmp;
      leftArm.rotation.x = s * armAmp;
      rightArm.rotation.x = -s * armAmp;
      leftArm.rotation.z = THREE.MathUtils.damp(leftArm.rotation.z, wading ? 0.42 : 0.18, 12, dt);
      rightArm.rotation.z = THREE.MathUtils.damp(rightArm.rotation.z, wading ? -0.42 : -0.18, 12, dt);
      spineGroup.rotation.x = THREE.MathUtils.damp(spineGroup.rotation.x, 0.2 * runFactor, 12, dt);
      headGroup.rotation.x = -0.1 * runFactor;
      bodyGroup.position.y = Math.abs(Math.cos(walkPhase)) * (wading ? 0.095 : 0.065) * runFactor - (wading ? 0.05 : 0);
    } else {
      // Alive breathing idle matching `make_hero_91b16069.py` Idle clip
      const breathe = Math.sin(time * 3.1);
      bodyGroup.position.y = breathe * 0.012;
      spineGroup.rotation.x = THREE.MathUtils.damp(spineGroup.rotation.x, breathe * 0.03, 10, dt);
      headGroup.rotation.y = Math.sin(time * 1.6) * 0.08;
      headGroup.rotation.x = 0;
      leftArm.rotation.x = THREE.MathUtils.damp(leftArm.rotation.x, 0.04, 10, dt);
      rightArm.rotation.x = THREE.MathUtils.damp(rightArm.rotation.x, 0.04, 10, dt);
      leftArm.rotation.z = THREE.MathUtils.damp(leftArm.rotation.z, 0.22 + breathe * 0.03, 10, dt);
      rightArm.rotation.z = THREE.MathUtils.damp(rightArm.rotation.z, -0.22 - breathe * 0.03, 10, dt);
      leftLeg.rotation.x = THREE.MathUtils.damp(leftLeg.rotation.x, 0, 10, dt);
      rightLeg.rotation.x = THREE.MathUtils.damp(rightLeg.rotation.x, 0, 10, dt);
    }
  };

  const dispose = () => {
    chestBadgeTex.dispose();
    teeCrownTex.dispose();
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((m) => m.dispose());
      }
    });
  };

  return {
    root,
    bodyGroup,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    leftEye,
    rightEye,
    propellerBlade,
    flameMesh,
    bannerCloth,
    applyConfig,
    updateAnimation,
    dispose,
  };
}
