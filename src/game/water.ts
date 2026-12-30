import * as THREE from 'three';
import { GraphicsQuality } from './types';

export interface SplashZone {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  surfaceY: number;
  material: THREE.ShaderMaterial;
  mesh: THREE.Mesh;
  ripples: THREE.Vector4[]; // (worldX, worldZ, startTime, strength)
  nextRippleIdx: number;
}

export interface WaterSystem {
  group: THREE.Group;
  splashZones: SplashZone[];
  lowerOceanMat: THREE.ShaderMaterial;
  waterfallMat: THREE.ShaderMaterial;
  triggerRipple: (worldX: number, worldZ: number, time: number, strength?: number, zoneId?: string) => void;
  findSplashZoneAt: (worldX: number, worldY: number, worldZ: number) => SplashZone | null;
  update: (time: number, sunDir: THREE.Vector3) => void;
  setWeatherColors: (shallow: string, deep: string, skyReflect: string, sunColor: string) => void;
  setQuality: (quality: GraphicsQuality) => void;
  dispose: () => void;
}

const MAX_RIPPLES = 8;

function createRippleUniforms(): THREE.Vector4[] {
  const arr: THREE.Vector4[] = [];
  for (let i = 0; i < MAX_RIPPLES; i++) {
    arr.push(new THREE.Vector4(0, 0, -999, 0));
  }
  return arr;
}

function createWaterMaterial(params: {
  ripples: THREE.Vector4[];
  shallowColor: string;
  deepColor: string;
  skyReflect: string;
  sunColor: string;
  opacity: number;
  isPool: boolean;
}): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uQuality: { value: 2 }, // 0=low, 1=medium, 2=high
      uShallowColor: { value: new THREE.Color(params.shallowColor) },
      uDeepColor: { value: new THREE.Color(params.deepColor) },
      uSkyReflect: { value: new THREE.Color(params.skyReflect) },
      uSunColor: { value: new THREE.Color(params.sunColor) },
      uSunDir: { value: new THREE.Vector3(0.45, 0.78, 0.35).normalize() },
      uOpacity: { value: params.opacity },
      uIsPool: { value: params.isPool ? 1.0 : 0.0 },
      uRipples: { value: params.ripples },
    },
    vertexShader: `
      uniform float uTime;
      uniform float uIsPool;
      uniform float uQuality;
      uniform vec4 uRipples[${MAX_RIPPLES}];
      varying vec3 vWorldPos;
      varying vec2 vUv;
      varying float vRippleDisp;

      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        float wave = sin(wp.x * 0.55 + uTime * 1.9) * cos(wp.z * 0.45 - uTime * 1.4) * (uIsPool > 0.5 ? 0.024 : 0.22);
        if (uQuality > 0.5) {
          wave += sin(wp.x * 1.2 - wp.z * 0.8 + uTime * 2.5) * (uIsPool > 0.5 ? 0.012 : 0.09);
        }
        float disp = wave;
        float ripSum = 0.0;
        for (int i = 0; i < ${MAX_RIPPLES}; i++) {
          vec4 rip = uRipples[i];
          float age = uTime - rip.z;
          if (age > 0.0 && age < 2.6 && rip.w > 0.001) {
            float d = length(wp.xz - rip.xy);
            float radius = age * 3.8;
            float ring = exp(-pow(d - radius, 2.0) * 3.2);
            float fade = (1.0 - age / 2.6) * rip.w;
            float r = sin((d - radius) * 10.5) * ring * fade;
            disp += r * (uIsPool > 0.5 ? 0.065 : 0.14);
            ripSum += ring * fade;
          }
        }
        wp.y += disp;
        vWorldPos = wp.xyz;
        vRippleDisp = ripSum;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uQuality;
      uniform vec3 uShallowColor;
      uniform vec3 uDeepColor;
      uniform vec3 uSkyReflect;
      uniform vec3 uSunColor;
      uniform vec3 uSunDir;
      uniform float uOpacity;
      uniform float uIsPool;
      uniform vec4 uRipples[${MAX_RIPPLES}];

      varying vec3 vWorldPos;
      varying vec2 vUv;
      varying float vRippleDisp;

      float waveHeight(vec2 p) {
        float h = sin(p.x * 0.9 + uTime * 1.8) * cos(p.y * 0.8 - uTime * 1.4) * 0.35;
        h += sin(p.x * 2.1 - p.y * 1.7 + uTime * 2.7) * 0.16;
        return h;
      }

      void main() {
        vec2 p = vWorldPos.xz * (uIsPool > 0.5 ? 0.95 : 0.12);
        // Compute animated wave normal for crisp reflections & specular sparkle
        float e = 0.08;
        float h0 = waveHeight(p);
        float hx = waveHeight(p + vec2(e, 0.0));
        float hz = waveHeight(p + vec2(0.0, e));
        vec3 N = normalize(vec3((h0 - hx) * 1.4, 1.0, (h0 - hz) * 1.4));

        // Add expanding circular ripple rings directly into normal & bright crest
        float crestFoam = 0.0;
        for (int i = 0; i < ${MAX_RIPPLES}; i++) {
          vec4 rip = uRipples[i];
          float age = uTime - rip.z;
          if (age > 0.0 && age < 2.6 && rip.w > 0.001) {
            vec2 dv = vWorldPos.xz - rip.xy;
            float d = length(dv) + 0.0001;
            float radius = age * 3.8;
            float env = exp(-pow(d - radius, 2.0) * 5.2) * (1.0 - age / 2.6) * rip.w;
            float wave = sin((d - radius) * 12.0);
            N.xz -= (dv / d) * wave * env * 0.65;
            crestFoam += smoothstep(0.35, 0.9, abs(wave)) * env;
          }
        }
        N = normalize(N);

        vec3 V = normalize(cameraPosition - vWorldPos);
        float fresnel = pow(1.0 - max(0.0, dot(V, N)), 3.2);

        // Animated underwater caustics shimmer (medium/high)
        float caustics = 0.0;
        if (uQuality > 0.5) {
          vec2 cp = p * 1.7 + N.xz * 0.5;
          float c1 = abs(sin(cp.x * 2.4 + uTime * 1.5) + cos(cp.y * 2.2 - uTime * 1.2));
          float c2 = abs(sin(cp.x * 3.1 - cp.y * 2.8 + uTime * 1.9));
          caustics = smoothstep(0.75, 0.05, min(c1, c2)) * (uIsPool > 0.5 ? 0.36 : 0.22);
        }

        // Shallow-to-deep gradient + edge foam for playable lagoon pools
        float edgeDist = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y));
        float edgeFactor = uIsPool > 0.5 ? smoothstep(0.0, 0.22, edgeDist) : 0.65;
        vec3 waterCol = mix(uShallowColor, uDeepColor, edgeFactor * 0.72 + 0.14);
        waterCol += uSunColor * caustics * 0.45;

        // Environment Fresnel reflection of sky dome
        waterCol = mix(waterCol, uSkyReflect, clamp(fresnel * (uQuality > 1.5 ? 0.78 : 0.55) + 0.1, 0.0, 0.85));

        // Crisp sunlight specular glint (balanced so water stays readable)
        if (uQuality > 0.5) {
          vec3 H = normalize(uSunDir + V);
          float spec = pow(max(0.0, dot(N, H)), uQuality > 1.5 ? 110.0 : 64.0);
          waterCol += uSunColor * spec * (uIsPool > 0.5 ? 0.85 : 0.65);
        }

        // Soft shoreline foam + expanding ripple foam rings
        float shoreFoam = uIsPool > 0.5
          ? (1.0 - smoothstep(0.0, 0.085, edgeDist + sin(vUv.x * 28.0 + uTime * 2.2) * 0.014))
          : 0.0;
        float foam = clamp(shoreFoam * 0.78 + crestFoam * 1.15, 0.0, 1.0);
        waterCol = mix(waterCol, vec3(0.95, 0.99, 1.0), foam * 0.82);

        float alpha = clamp(uOpacity + fresnel * 0.18 + foam * 0.35, 0.35, 0.95);
        gl_FragColor = vec4(waterCol, alpha);
      }
    `,
  });
}

function createWaterfallMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uTopColor: { value: new THREE.Color('#7EE8FA') },
      uMidColor: { value: new THREE.Color('#22A6F2') },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uTopColor;
      uniform vec3 uMidColor;
      varying vec2 vUv;

      void main() {
        float flow1 = sin(vUv.x * 22.0 + sin(vUv.y * 6.0 + uTime * 4.5) * 0.6) * 0.5 + 0.5;
        float streak = sin(vUv.x * 38.0) * 0.5 + 0.5;
        float scroll = fract(vUv.y * 2.2 + uTime * 0.95);
        float foam = smoothstep(0.58, 0.92, sin((vUv.y + uTime * 0.82) * 18.0 + flow1 * 2.0) * 0.5 + 0.5) * streak;
        float edgeFade = smoothstep(0.0, 0.14, vUv.x) * smoothstep(1.0, 0.86, vUv.x);
        float bottomMist = smoothstep(0.0, 0.24, vUv.y);
        float topCrest = smoothstep(0.84, 0.98, vUv.y);
        vec3 col = mix(uMidColor, uTopColor, vUv.y * 0.55 + scroll * 0.25);
        col = mix(col, vec3(0.95, 0.99, 1.0), clamp(foam * 0.72 + topCrest * 0.85, 0.0, 1.0));
        float alpha = edgeFade * bottomMist * (0.64 + foam * 0.28 + topCrest * 0.2);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

export function createWaterSystem(): WaterSystem {
  const group = new THREE.Group();
  const splashZones: SplashZone[] = [];

  // 1. Playable interactive shallow Splash Lagoon right on the Elevated Landing island!
  //    (z = -37.2, w = 12.5, d = 13.5, top surface at y = 3.0)
  const poolRipples = createRippleUniforms();
  const poolMat = createWaterMaterial({
    ripples: poolRipples,
    shallowColor: '#5EEAD4',
    deepColor: '#0EA5E9',
    skyReflect: '#BAE6FD',
    sunColor: '#FFF5CC',
    opacity: 0.72,
    isPool: true,
  });
  const poolW = 10.6;
  const poolD = 9.4;
  const poolGeo = new THREE.PlaneGeometry(poolW, poolD, 28, 28);
  poolGeo.rotateX(-Math.PI / 2);
  const poolMesh = new THREE.Mesh(poolGeo, poolMat);
  poolMesh.position.set(0, 3.09, -37.2);
  poolMesh.renderOrder = 2;
  group.add(poolMesh);

  splashZones.push({
    id: 'elevated_lagoon',
    minX: -poolW / 2,
    maxX: poolW / 2,
    minZ: -37.2 - poolD / 2,
    maxZ: -37.2 + poolD / 2,
    surfaceY: 3.09,
    material: poolMat,
    mesh: poolMesh,
    ripples: poolRipples,
    nextRippleIdx: 0,
  });

  // 2. Decorative glistening sky-bay water basin beneath Start Plaza (visual backdrop behind hero!)
  const bayRipples = createRippleUniforms();
  const lowerOceanMat = createWaterMaterial({
    ripples: bayRipples,
    shallowColor: '#38BDF8',
    deepColor: '#0369A1',
    skyReflect: '#E0F2FE',
    sunColor: '#FFF7D6',
    opacity: 0.76,
    isPool: false,
  });
  const oceanGeo = new THREE.PlaneGeometry(480, 480, 48, 48);
  oceanGeo.rotateX(-Math.PI / 2);
  const oceanMesh = new THREE.Mesh(oceanGeo, lowerOceanMat);
  oceanMesh.position.set(0, -22.5, -95);
  group.add(oceanMesh);

  // Register waterfall ocean drop zone so waterfalls continuously spawn expanding ocean ripples!
  splashZones.push({
    id: 'lower_bay',
    minX: -240,
    maxX: 240,
    minZ: -335,
    maxZ: 145,
    surfaceY: -22.5,
    material: lowerOceanMat,
    mesh: oceanMesh,
    ripples: bayRipples,
    nextRippleIdx: 0,
  });

  const waterfallMat = createWaterfallMaterial();

  const triggerRipple: WaterSystem['triggerRipple'] = (
    worldX,
    worldZ,
    time,
    strength = 1.0,
    zoneId
  ) => {
    const zone = zoneId
      ? splashZones.find((z) => z.id === zoneId)
      : splashZones.find(
          (z) =>
            z.id !== 'lower_bay' &&
            worldX >= z.minX &&
            worldX <= z.maxX &&
            worldZ >= z.minZ &&
            worldZ <= z.maxZ
        ) ?? splashZones[1];
    if (!zone) return;
    zone.ripples[zone.nextRippleIdx].set(worldX, worldZ, time, Math.min(1.4, strength));
    zone.nextRippleIdx = (zone.nextRippleIdx + 1) % MAX_RIPPLES;
  };

  const findSplashZoneAt: WaterSystem['findSplashZoneAt'] = (worldX, worldY, worldZ) => {
    for (const z of splashZones) {
      if (z.id === 'lower_bay') continue;
      if (
        worldX >= z.minX &&
        worldX <= z.maxX &&
        worldZ >= z.minZ &&
        worldZ <= z.maxZ &&
        worldY >= z.surfaceY - 0.85 &&
        worldY <= z.surfaceY + 0.35
      ) {
        return z;
      }
    }
    return null;
  };

  const waterfallDropPoints: [number, number][] = [
    [-25.0, -24.5],
    [25.4, -53.5],
    [-28.1, -96.5],
    [-19.4, -173.5],
  ];
  let lastAutoRipple = -10;

  const update: WaterSystem['update'] = (time, sunDir) => {
    poolMat.uniforms.uTime.value = time;
    poolMat.uniforms.uSunDir.value.copy(sunDir).normalize();
    lowerOceanMat.uniforms.uTime.value = time;
    lowerOceanMat.uniforms.uSunDir.value.copy(sunDir).normalize();
    waterfallMat.uniforms.uTime.value = time;

    // Gentle rhythmic ripples where scenic island waterfalls hit the lower sky-bay ocean
    if (time - lastAutoRipple > 0.65) {
      lastAutoRipple = time;
      const idx = Math.floor(time * 1.5) % waterfallDropPoints.length;
      const [wx, wz] = waterfallDropPoints[idx];
      triggerRipple(wx, wz, time, 0.95, 'lower_bay');
    }
  };

  const setWeatherColors: WaterSystem['setWeatherColors'] = (
    shallow,
    deep,
    skyReflect,
    sunColor
  ) => {
    [poolMat, lowerOceanMat].forEach((m) => {
      m.uniforms.uShallowColor.value.set(shallow);
      m.uniforms.uDeepColor.value.set(deep);
      m.uniforms.uSkyReflect.value.set(skyReflect);
      m.uniforms.uSunColor.value.set(sunColor);
    });
    waterfallMat.uniforms.uTopColor.value.set(skyReflect);
    waterfallMat.uniforms.uMidColor.value.set(shallow);
  };

  const setQuality: WaterSystem['setQuality'] = (quality) => {
    const q = quality === 'low' ? 0 : quality === 'medium' ? 1 : 2;
    poolMat.uniforms.uQuality.value = q;
    lowerOceanMat.uniforms.uQuality.value = q;
  };

  const dispose = () => {
    group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((m) => m.dispose());
      }
    });
    waterfallMat.dispose();
  };

  return {
    group,
    splashZones,
    lowerOceanMat,
    waterfallMat,
    triggerRipple,
    findSplashZoneAt,
    update,
    setWeatherColors,
    setQuality,
    dispose,
  };
}
