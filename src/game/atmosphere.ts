import * as THREE from 'three';
import { ProceduralTextureSet } from './textures';
import { GraphicsQuality } from './types';

export interface SmokeEmitter {
  x: number;
  y: number;
  z: number;
  spread: number;
  riseSpeed: number;
  baseScale: number;
  color: string;
  opacity: number;
  rate: number; // puffs/sec
  accum: number;
}

interface SmokePuff {
  active: boolean;
  life: number;
  maxLife: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  startScale: number;
  endScale: number;
  opacity: number;
  sprite: THREE.Sprite;
}

export interface AtmosphereSystem {
  group: THREE.Group;
  godRaysGroup: THREE.Group;
  heatHazeGroup: THREE.Group;
  motes: THREE.Points;
  addEmitter: (emitter: Omit<SmokeEmitter, 'accum'>) => void;
  update: (time: number, dt: number, playerPos: THREE.Vector3) => void;
  setWeatherAtmosphere: (rayColor: string, rayOpacity: number, moteColor: string) => void;
  triggerEventFlash: (strength?: number) => void;
  setQuality: (quality: GraphicsQuality) => void;
  dispose: () => void;
}

export function createAtmosphereSystem(textures: ProceduralTextureSet): AtmosphereSystem {
  const group = new THREE.Group();
  const godRaysGroup = new THREE.Group();
  const heatHazeGroup = new THREE.Group();
  group.add(godRaysGroup, heatHazeGroup);

  let currentQuality: GraphicsQuality = 'high';
  let baseRayOpacity = 0.24;
  let eventFlash = 0;

  // 1. CINEMATIC GOD RAYS (Soft additive volumetric sunbeams framing hero portal, course & finish)
  const rayMat = new THREE.MeshBasicMaterial({
    map: textures.sunRay,
    color: '#FFF4C2',
    transparent: true,
    opacity: baseRayOpacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const raySpecs: { pos: [number, number, number]; rot: [number, number, number]; w: number; h: number }[] = [
    // Hero framing beams near Start Plaza & Crown Portal
    { pos: [-7, 22, -16], rot: [0.15, 0.25, -0.34], w: 14, h: 48 },
    { pos: [10, 25, -19], rot: [0.12, -0.22, -0.36], w: 11, h: 52 },
    // Mid-course golden sunbeams over Lagoon & Sweeper Deck
    { pos: [-14, 28, -56], rot: [0.12, 0.35, -0.38], w: 18, h: 58 },
    { pos: [16, 26, -104], rot: [0.1, -0.3, -0.35], w: 16, h: 56 },
    // Dramatic finish-island victory beams
    { pos: [-8, 28, -184], rot: [0.14, 0.2, -0.34], w: 16, h: 56 },
    { pos: [10, 30, -187], rot: [0.1, -0.25, -0.34], w: 14, h: 54 },
  ];
  const rayMeshes: THREE.Mesh[] = [];
  raySpecs.forEach((spec) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(spec.w, spec.h), rayMat);
    m.position.set(...spec.pos);
    m.rotation.set(...spec.rot);
    m.renderOrder = 1;
    godRaysGroup.add(m);
    rayMeshes.push(m);
  });

  // 2. SUBTLE HEAT HAZE SHIMMER (Rising translucent distortion ribbons around hot obstacle vents & boost exhaust)
  const heatMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 0.26 },
      uColorA: { value: new THREE.Color('#FFBA75') },
      uColorB: { value: new THREE.Color('#38F9FF') },
    },
    vertexShader: `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 p = position;
        p.x += sin(uv.y * 9.0 - uTime * 5.2 + p.z * 0.4) * 0.14 * uv.y;
        p.z += cos(uv.y * 7.5 - uTime * 4.4) * 0.1 * uv.y;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uIntensity;
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      varying vec2 vUv;

      void main() {
        float w1 = sin(vUv.x * 16.0 + sin(vUv.y * 12.0 - uTime * 4.5) * 1.4) * 0.5 + 0.5;
        float w2 = sin(vUv.y * 18.0 - uTime * 5.6 + vUv.x * 6.0) * 0.5 + 0.5;
        float fadeY = smoothstep(0.0, 0.18, vUv.y) * smoothstep(1.0, 0.05, vUv.y);
        float fadeX = smoothstep(0.0, 0.25, vUv.x) * smoothstep(1.0, 0.75, vUv.x);
        float shimmer = (w1 * 0.6 + w2 * 0.4) * fadeY * fadeX;
        vec3 col = mix(uColorA, uColorB, smoothstep(0.2, 0.85, vUv.y));
        gl_FragColor = vec4(col, shimmer * uIntensity);
      }
    `,
  });

  // Place heat shimmer strictly on outer hazard exhaust vents / sides so player & platforms stay crystal clear
  const heatZones: [number, number, number, number, number][] = [
    [-8.6, 4.9, -53.5, 2.4, 3.8],
    [8.6, 4.9, -53.5, 2.4, 3.8],
    [-8.6, 4.9, -64.5, 2.4, 3.8],
    [8.6, 4.9, -64.5, 2.4, 3.8],
    [-4.1, 4.6, -172.0, 1.8, 3.4],
    [4.1, 4.6, -172.0, 1.8, 3.4],
  ];
  heatZones.forEach(([x, y, z, w, h]) => {
    const plane1 = new THREE.Mesh(new THREE.PlaneGeometry(w, h, 8, 12), heatMat);
    plane1.position.set(x, y, z);
    const plane2 = plane1.clone();
    plane2.rotation.y = Math.PI / 2;
    heatHazeGroup.add(plane1, plane2);
  });

  // 3. POOLED VOLUMETRIC SMOKE / WATERFALL MIST / STEAM SPRITES
  const MAX_PUFFS = 48;
  const puffs: SmokePuff[] = [];
  const emitters: SmokeEmitter[] = [];
  const puffGroup = new THREE.Group();
  group.add(puffGroup);

  for (let i = 0; i < MAX_PUFFS; i++) {
    const smat = new THREE.SpriteMaterial({
      map: textures.softSmoke,
      color: '#FFFFFF',
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const sprite = new THREE.Sprite(smat);
    sprite.visible = false;
    puffGroup.add(sprite);
    puffs.push({
      active: false,
      life: 0,
      maxLife: 2,
      x: 0,
      y: -999,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      startScale: 1,
      endScale: 3,
      opacity: 0.35,
      sprite,
    });
  }

  const spawnPuff = (em: SmokeEmitter) => {
    for (let i = 0; i < puffs.length; i++) {
      const pf = puffs[i];
      if (pf.active) continue;
      pf.active = true;
      pf.life = 0;
      pf.maxLife = 1.6 + Math.random() * 1.4;
      pf.x = em.x + (Math.random() - 0.5) * em.spread;
      pf.y = em.y + (Math.random() - 0.5) * 0.4;
      pf.z = em.z + (Math.random() - 0.5) * em.spread;
      pf.vx = (Math.random() - 0.5) * 0.55;
      pf.vy = em.riseSpeed * (0.75 + Math.random() * 0.45);
      pf.vz = (Math.random() - 0.5) * 0.55;
      pf.startScale = em.baseScale * (0.8 + Math.random() * 0.3);
      pf.endScale = em.baseScale * (2.2 + Math.random() * 0.8);
      pf.opacity = em.opacity;
      (pf.sprite.material as THREE.SpriteMaterial).color.set(em.color);
      pf.sprite.position.set(pf.x, pf.y, pf.z);
      pf.sprite.scale.setScalar(pf.startScale);
      pf.sprite.visible = true;
      return;
    }
  };

  // Pre-seed default emitters: waterfall mist plumes + futuristic sweeper steam vents
  const addEmitter: AtmosphereSystem['addEmitter'] = (emitter) => {
    emitters.push({ ...emitter, accum: Math.random() * 0.5 });
  };

  // Waterfall splash mist plumes
  addEmitter({ x: -25, y: -21, z: -24.5, spread: 3.5, riseSpeed: 1.8, baseScale: 5.5, color: '#E0F7FF', opacity: 0.36, rate: 1.1 });
  addEmitter({ x: 25.4, y: -21, z: -53.5, spread: 3.5, riseSpeed: 1.8, baseScale: 5.5, color: '#E0F7FF', opacity: 0.36, rate: 1.1 });
  addEmitter({ x: -28.1, y: -21, z: -96.5, spread: 3.5, riseSpeed: 1.8, baseScale: 5.5, color: '#E0F7FF', opacity: 0.34, rate: 0.9 });
  // Sweeper futuristic machinery soft steam vents (outer edges so view stays clear)
  addEmitter({ x: -8.6, y: 3.3, z: -53.5, spread: 0.6, riseSpeed: 1.6, baseScale: 1.1, color: '#F1F5F9', opacity: 0.25, rate: 1.4 });
  addEmitter({ x: 8.6, y: 3.3, z: -64.5, spread: 0.6, riseSpeed: 1.6, baseScale: 1.1, color: '#F1F5F9', opacity: 0.25, rate: 1.4 });

  // 4. FLOATING GOLDEN ISLAND POLLEN / MAGIC MOTES
  const moteCount = 95;
  const motePos = new Float32Array(moteCount * 3);
  for (let i = 0; i < moteCount; i++) {
    motePos[i * 3] = (Math.random() - 0.5) * 34;
    motePos[i * 3 + 1] = Math.random() * 14 + 0.5;
    motePos[i * 3 + 2] = (Math.random() - 0.5) * 34;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  const moteMat = new THREE.PointsMaterial({
    color: '#FFF3B0',
    size: 0.22,
    transparent: true,
    opacity: 0.65,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const motes = new THREE.Points(moteGeo, moteMat);
  motes.frustumCulled = false;
  group.add(motes);

  const update: AtmosphereSystem['update'] = (time, dt, playerPos) => {
    eventFlash = Math.max(0, eventFlash - dt * 1.4);

    // Gently breathe god rays
    if (godRaysGroup.visible) {
      rayMat.opacity =
        (baseRayOpacity * (currentQuality === 'high' ? 1 : 0.55) + eventFlash * 0.24) *
        (0.9 + Math.sin(time * 0.55) * 0.1);
      rayMeshes.forEach((m, i) => {
        m.position.x += Math.sin(time * 0.35 + i) * dt * 0.18;
      });
    }

    // Update heat haze distortion shader
    if (heatHazeGroup.visible) {
      heatMat.uniforms.uTime.value = time;
    }

    // Update volumetric smoke / mist puffs (skip spawning on low preset)
    if (currentQuality !== 'low') {
      emitters.forEach((em) => {
        const rateMult = currentQuality === 'high' ? 1.0 : 0.55;
        em.accum += dt * em.rate * rateMult;
        while (em.accum >= 1.0) {
          em.accum -= 1.0;
          spawnPuff(em);
        }
      });
    }
    puffs.forEach((pf) => {
      if (!pf.active) return;
      pf.life += dt;
      if (pf.life >= pf.maxLife) {
        pf.active = false;
        pf.sprite.visible = false;
        return;
      }
      const t = pf.life / pf.maxLife;
      pf.x += pf.vx * dt;
      pf.y += pf.vy * dt;
      pf.z += pf.vz * dt;
      pf.sprite.position.set(pf.x, pf.y, pf.z);
      const scale = THREE.MathUtils.lerp(pf.startScale, pf.endScale, t);
      pf.sprite.scale.setScalar(scale);
      const fade = t < 0.25 ? t / 0.25 : 1 - (t - 0.25) / 0.75;
      (pf.sprite.material as THREE.SpriteMaterial).opacity = pf.opacity * fade;
    });

    // Ambient floating pollen motes follow around player seamlessly
    if (motes.visible) {
      const attr = moteGeo.attributes.position as THREE.BufferAttribute;
      const arr = attr.array as Float32Array;
      for (let i = 0; i < moteCount; i++) {
        const i3 = i * 3;
        arr[i3 + 1] += Math.sin(time * 0.9 + i * 1.7) * dt * 0.35 + dt * 0.12;
        arr[i3] += Math.cos(time * 0.6 + i * 2.1) * dt * 0.18;
        // Keep motes wrapped within a box around the player
        if (arr[i3] - playerPos.x > 18) arr[i3] -= 36;
        if (arr[i3] - playerPos.x < -18) arr[i3] += 36;
        if (arr[i3 + 2] - playerPos.z > 18) arr[i3 + 2] -= 36;
        if (arr[i3 + 2] - playerPos.z < -18) arr[i3 + 2] += 36;
        if (arr[i3 + 1] - playerPos.y > 14) arr[i3 + 1] = playerPos.y - 1;
        if (arr[i3 + 1] - playerPos.y < -2) arr[i3 + 1] = playerPos.y + 12;
      }
      attr.needsUpdate = true;
    }
  };

  const setWeatherAtmosphere: AtmosphereSystem['setWeatherAtmosphere'] = (
    rayColor,
    rayOpacity,
    moteColor
  ) => {
    baseRayOpacity = rayOpacity;
    rayMat.color.set(rayColor);
    moteMat.color.set(moteColor);
  };

  const triggerEventFlash = (strength = 0.85) => {
    eventFlash = Math.min(1.0, eventFlash + strength);
  };

  const setQuality: AtmosphereSystem['setQuality'] = (quality) => {
    currentQuality = quality;
    godRaysGroup.visible = quality !== 'low';
    heatHazeGroup.visible = quality !== 'low';
    heatMat.uniforms.uIntensity.value = quality === 'high' ? 0.28 : 0.16;
    motes.visible = quality !== 'low';
    puffGroup.visible = quality !== 'low';
  };

  const dispose = () => {
    rayMeshes.forEach((m) => m.geometry.dispose());
    rayMat.dispose();
    heatHazeGroup.traverse((obj) => {
      if (obj instanceof THREE.Mesh) obj.geometry.dispose();
    });
    heatMat.dispose();
    puffs.forEach((pf) => (pf.sprite.material as THREE.SpriteMaterial).dispose());
    moteGeo.dispose();
    moteMat.dispose();
  };

  return {
    group,
    godRaysGroup,
    heatHazeGroup,
    motes,
    addEmitter,
    update,
    setWeatherAtmosphere,
    triggerEventFlash,
    setQuality,
    dispose,
  };
}
