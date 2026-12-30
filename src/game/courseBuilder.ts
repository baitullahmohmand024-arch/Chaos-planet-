import * as THREE from 'three';
import { ProceduralTextureSet } from './textures';
import {
  BumperDef,
  CheckpointDef,
  GraphicsQuality,
  PendulumDef,
  PlatformDef,
  StarDef,
  SweeperDef,
} from './types';

export interface CourseRuntime {
  group: THREE.Group;
  platforms: PlatformDef[];
  platformMeshes: Map<string, THREE.Object3D>;
  sweepers: SweeperDef[];
  sweeperMeshes: Map<string, THREE.Group>;
  pendulums: PendulumDef[];
  pendulumMeshes: Map<string, THREE.Group>;
  bumpers: BumperDef[];
  bumperMeshes: Map<string, THREE.Mesh>;
  stars: StarDef[];
  starMeshes: Map<string, THREE.Group>;
  checkpoints: CheckpointDef[];
  checkpointGlowMats: Map<number, THREE.MeshStandardMaterial>;
  clouds: { group: THREE.Group; baseX: number; speed: number; range: number; bobPhase: number }[];
  windmills: THREE.Group[];
  balloons: { group: THREE.Group; baseY: number; phase: number }[];
  emissiveMaterials: THREE.MeshStandardMaterial[];
  reflectiveMaterials: THREE.MeshStandardMaterial[];
  updateVisuals: (time: number, dt: number) => void;
  setQuality: (quality: GraphicsQuality) => void;
  resetCollectibles: () => void;
  dispose: () => void;
}

/** Inject gentle wind sway + sun-backlit leaf translucency (SSS glow) into a PBR material */
function attachFoliageShader(
  mat: THREE.MeshStandardMaterial,
  timeUniform: { value: number },
  windUniform: { value: number },
  translucencyTint: string,
  swayScale = 0.14
): void {
  const sssColor = new THREE.Color(translucencyTint);
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uWindTime = timeUniform;
    shader.uniforms.uWindStrength = windUniform;
    shader.uniforms.uTranslucencyColor = { value: sssColor };

    shader.vertexShader =
      `uniform float uWindTime;\nuniform float uWindStrength;\nvarying float vLeafHeight;\n` +
      shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `
      #include <begin_vertex>
      vLeafHeight = clamp(position.y * 0.5 + 0.5, 0.0, 1.0);
      float sway = sin(uWindTime * 1.9 + position.x * 1.7 + position.z * 1.3) * ${swayScale.toFixed(3)} * uWindStrength;
      #ifdef USE_INSTANCING
        vec3 ip = instanceMatrix[3].xyz;
        sway = sin(uWindTime * 2.2 + ip.x * 0.9 + ip.z * 0.8) * ${swayScale.toFixed(3)} * uWindStrength * vLeafHeight;
        transformed.x += sway;
        transformed.z += cos(uWindTime * 1.7 + ip.x * 0.7) * ${(swayScale * 0.5).toFixed(3)} * uWindStrength * vLeafHeight;
      #else
        transformed.x += sway * vLeafHeight;
      #endif
      `
    );

    shader.fragmentShader =
      `uniform vec3 uTranslucencyColor;\nvarying float vLeafHeight;\n` + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <dithering_fragment>',
      `
      // Subtle sun-lit leaf translucency (warm backlit glow near upper/outer edges)
      float rimGlow = pow(1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition))), 2.1);
      gl_FragColor.rgb += uTranslucencyColor * (rimGlow * 0.22 + vLeafHeight * 0.09);
      #include <dithering_fragment>
      `
    );
  };
  mat.customProgramCacheKey = () => `chaos_foliage_${translucencyTint}_${swayScale}`;
}

/**
 * Builds the upgraded "Sunburst Sprint" floating island & obstacle course:
 * - Paired photogrammetry-inspired normal maps for stone, grass, wood, bark, track & ice
 * - Clearcoat & metallic finishes on stars, crowns, portal, pedestal & ice
 * - Multi-tier layered rock formations & instanced mossy boulders
 * - Bark trees with wind-animated, sun-translucent canopies + swaying grass/wildflowers
 * - Animated scrolling waterfall shader & futuristic steam vents
 */
export function buildSunburstCourse(
  textures: ProceduralTextureSet,
  waterfallMat: THREE.ShaderMaterial
): CourseRuntime {
  const group = new THREE.Group();
  const platforms: PlatformDef[] = [];
  const platformMeshes = new Map<string, THREE.Object3D>();
  const sweepers: SweeperDef[] = [];
  const sweeperMeshes = new Map<string, THREE.Group>();
  const pendulums: PendulumDef[] = [];
  const pendulumMeshes = new Map<string, THREE.Group>();
  const bumpers: BumperDef[] = [];
  const bumperMeshes = new Map<string, THREE.Mesh>();
  const stars: StarDef[] = [];
  const starMeshes = new Map<string, THREE.Group>();
  const checkpoints: CheckpointDef[] = [];
  const checkpointGlowMats = new Map<number, THREE.MeshStandardMaterial>();
  const clouds: CourseRuntime['clouds'] = [];
  const windmills: THREE.Group[] = [];
  const balloons: CourseRuntime['balloons'] = [];
  const emissiveMaterials: THREE.MeshStandardMaterial[] = [];
  const reflectiveMaterials: THREE.MeshStandardMaterial[] = [];

  // Shared foliage wind shader uniforms
  const uWindTime = { value: 0 };
  const uWindStrength = { value: 1.0 };

  // Shared PBR materials with normal maps & calibrated clearcoat/metalness
  const grassMat = new THREE.MeshStandardMaterial({
    map: textures.grass,
    normalMap: textures.grassNormal,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughness: 0.86,
    metalness: 0.0,
  });
  const stoneMat = new THREE.MeshStandardMaterial({
    map: textures.stone,
    normalMap: textures.stoneNormal,
    normalScale: new THREE.Vector2(1.05, 1.05),
    roughness: 0.9,
    metalness: 0.04,
  });
  const trackMat = new THREE.MeshPhysicalMaterial({
    map: textures.trackTile,
    normalMap: textures.trackNormal,
    normalScale: new THREE.Vector2(0.42, 0.42),
    roughness: 0.48,
    metalness: 0.06,
    clearcoat: 0.25,
    clearcoatRoughness: 0.35,
  });
  reflectiveMaterials.push(trackMat);

  const woodMat = new THREE.MeshStandardMaterial({
    map: textures.wood,
    normalMap: textures.woodNormal,
    normalScale: new THREE.Vector2(0.82, 0.82),
    roughness: 0.74,
    metalness: 0.04,
  });
  const barkMat = new THREE.MeshStandardMaterial({
    map: textures.bark,
    normalMap: textures.barkNormal,
    normalScale: new THREE.Vector2(1.25, 1.25),
    roughness: 0.92,
    metalness: 0.0,
  });
  const iceMat = new THREE.MeshPhysicalMaterial({
    map: textures.ice,
    normalMap: textures.iceNormal,
    normalScale: new THREE.Vector2(0.65, 0.65),
    roughness: 0.1,
    metalness: 0.08,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    reflectivity: 1.0,
    envMapIntensity: 1.45,
  });
  reflectiveMaterials.push(iceMat);

  const bounceMat = new THREE.MeshPhysicalMaterial({
    map: textures.bounce,
    emissive: '#FF5E3A',
    emissiveIntensity: 0.25,
    roughness: 0.28,
    metalness: 0.12,
    clearcoat: 0.75,
    clearcoatRoughness: 0.18,
  });
  emissiveMaterials.push(bounceMat);

  const boostMat = new THREE.MeshPhysicalMaterial({
    map: textures.boost,
    emissive: '#2DD4BF',
    emissiveIntensity: 0.42,
    roughness: 0.22,
    metalness: 0.28,
    clearcoat: 0.9,
    clearcoatRoughness: 0.1,
  });
  emissiveMaterials.push(boostMat);
  reflectiveMaterials.push(boostMat);

  const finishMat = new THREE.MeshPhysicalMaterial({
    map: textures.finish,
    roughness: 0.36,
    metalness: 0.08,
    clearcoat: 0.45,
    clearcoatRoughness: 0.25,
  });
  const hazardMat = new THREE.MeshPhysicalMaterial({
    map: textures.hazard,
    roughness: 0.32,
    metalness: 0.15,
    clearcoat: 0.55,
    clearcoatRoughness: 0.2,
  });
  const whiteMat = new THREE.MeshPhysicalMaterial({
    color: '#FFFDF8',
    roughness: 0.34,
    metalness: 0.08,
    clearcoat: 0.4,
    clearcoatRoughness: 0.25,
  });
  const coralMat = new THREE.MeshPhysicalMaterial({
    color: '#FF5A5F',
    roughness: 0.3,
    metalness: 0.1,
    clearcoat: 0.68,
    clearcoatRoughness: 0.16,
  });
  const skyTrimMat = new THREE.MeshPhysicalMaterial({
    color: '#2B9CF2',
    roughness: 0.28,
    metalness: 0.22,
    clearcoat: 0.85,
    clearcoatRoughness: 0.14,
  });
  reflectiveMaterials.push(skyTrimMat);

  const brushedSteelMat = new THREE.MeshPhysicalMaterial({
    color: '#CBD5E1',
    roughness: 0.22,
    metalness: 0.9,
    clearcoat: 0.6,
    clearcoatRoughness: 0.15,
    envMapIntensity: 1.5,
  });
  reflectiveMaterials.push(brushedSteelMat);

  const goldMat = new THREE.MeshPhysicalMaterial({
    color: '#FFD147',
    emissive: '#FFAB00',
    emissiveIntensity: 0.38,
    roughness: 0.16,
    metalness: 0.94,
    clearcoat: 0.92,
    clearcoatRoughness: 0.08,
    envMapIntensity: 1.65,
  });
  emissiveMaterials.push(goldMat);
  reflectiveMaterials.push(goldMat);

  // Leaf canopy materials (one per stylized palette hue) with wind + translucency shader
  const leafMats = new Map<string, THREE.MeshStandardMaterial>();
  const getLeafMat = (tint: string): THREE.MeshStandardMaterial => {
    let m = leafMats.get(tint);
    if (!m) {
      m = new THREE.MeshStandardMaterial({
        color: tint,
        roughness: 0.68,
        metalness: 0.0,
      });
      attachFoliageShader(m, uWindTime, uWindStrength, '#D9F99D', 0.14);
      leafMats.set(tint, m);
    }
    return m;
  };

  // Sculpted organic rock geometry helper (subtle deterministic displacement)
  const createFacetedRockGeo = (rTop: number, rBot: number, height: number, radialSeg = 11, seed = 1) => {
    const geo = new THREE.CylinderGeometry(rTop, rBot, height, radialSeg, 3);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      const ang = Math.atan2(vz, vx);
      const jitter = 0.88 + Math.sin(ang * 3 + seed) * 0.08 + Math.cos(vy * 0.9 + seed * 2) * 0.07;
      pos.setX(i, vx * jitter);
      pos.setZ(i, vz * jitter);
    }
    geo.computeVertexNormals();
    return geo;
  };

  // Helper: layered photogrammetry-inspired floating rock formation underside
  const addIslandUnderside = (x: number, topY: number, z: number, w: number, d: number, depth = 9) => {
    const maxR = Math.max(w, d);
    const rockGeo = createFacetedRockGeo(maxR * 0.52, maxR * 0.14, depth, 11, x * 0.3 + z * 0.2);
    const rock = new THREE.Mesh(rockGeo, stoneMat);
    rock.scale.set(w / maxR, 1, d / maxR);
    rock.position.set(x, topY - depth / 2 - 0.8, z);
    rock.receiveShadow = true;
    group.add(rock);

    // Secondary craggy ledge collar for sculpted layered look
    const ledgeGeo = createFacetedRockGeo(maxR * 0.55, maxR * 0.44, Math.min(2.6, depth * 0.32), 10, z * 0.4);
    const ledge = new THREE.Mesh(ledgeGeo, stoneMat);
    ledge.scale.set(w / maxR, 1, d / maxR);
    ledge.position.set(x, topY - 1.5, z);
    ledge.rotation.y = 0.45;
    ledge.receiveShadow = true;
    group.add(ledge);

    // Two small floating satellite rocks below main spire
    for (const side of [-1, 1] as const) {
      const sub = new THREE.Mesh(new THREE.DodecahedronGeometry(maxR * 0.09, 0), stoneMat);
      sub.position.set(
        x + side * w * 0.32,
        topY - depth * (0.55 + (side > 0 ? 0.18 : 0)),
        z + side * d * 0.18
      );
      sub.scale.set(1.1, 0.8, 0.95);
      sub.rotation.set(side * 0.4, 0.8, 0.3);
      group.add(sub);
    }
  };

  // Instanced Grass Blades & Wildflowers collector
  const grassOffsets: { x: number; y: number; z: number; s: number; rot: number; tint: string }[] = [];
  const flowerOffsets: { x: number; y: number; z: number; s: number; color: string }[] = [];
  const flowerColors = ['#FFF176', '#FF80AB', '#FFFFFF', '#7DD3FC', '#FDE047'];

  const scatterFloraRing = (cx: number, y: number, cz: number, rx: number, rz: number, count: number, seed = 1) => {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + seed * 0.7;
      const rFrac = 0.74 + ((i * 37) % 10) * 0.022;
      const gx = cx + Math.cos(a) * rx * rFrac;
      const gz = cz + Math.sin(a) * rz * rFrac;
      grassOffsets.push({
        x: gx,
        y,
        z: gz,
        s: 0.78 + ((i * 19) % 10) * 0.05,
        rot: a,
        tint: i % 2 === 0 ? '#5AE072' : '#2CC15B',
      });
      if (i % 3 === 0) {
        flowerOffsets.push({
          x: gx + Math.sin(i * 3.1) * 0.3,
          y: y + 0.18,
          z: gz + Math.cos(i * 2.7) * 0.3,
          s: 0.85 + (i % 3) * 0.2,
          color: flowerColors[i % flowerColors.length],
        });
      }
    }
  };

  // Helper: add playable platform with crisp side trim & clearcoat lips
  const addPlatform = (
    def: PlatformDef,
    opts?: { island?: boolean; wood?: boolean; grassRim?: boolean; railSides?: boolean; waterBasin?: boolean }
  ) => {
    def.cx = def.x;
    def.cy = def.y;
    def.cz = def.z;
    def.vx = 0;
    def.vy = 0;
    def.vz = 0;
    platforms.push(def);

    const holder = new THREE.Group();
    holder.position.set(def.x, def.y, def.z);

    let topMat: THREE.Material = trackMat;
    if (def.kind === 'ice') topMat = iceMat;
    else if (def.kind === 'bounce') topMat = bounceMat;
    else if (def.kind === 'boost') topMat = boostMat;
    else if (def.kind === 'finish') topMat = finishMat;
    else if (opts?.wood) topMat = woodMat;
    else if (opts?.grassRim) topMat = grassMat;

    const body = new THREE.Mesh(new THREE.BoxGeometry(def.w, def.h, def.d), topMat);
    body.castShadow = def.kind !== 'finish';
    body.receiveShadow = true;
    holder.add(body);

    const trimColor =
      def.kind === 'ice'
        ? '#38BDF8'
        : def.kind === 'bounce'
          ? '#FFD400'
          : def.kind === 'boost'
            ? '#0D9488'
            : def.kind === 'finish'
              ? '#FFD400'
              : opts?.grassRim
                ? '#36A856'
                : '#FFD400';
    const rimMat = new THREE.MeshPhysicalMaterial({
      color: trimColor,
      roughness: 0.36,
      metalness: 0.25,
      clearcoat: 0.65,
      clearcoatRoughness: 0.2,
    });
    const rim = new THREE.Mesh(
      new THREE.BoxGeometry(def.w + 0.32, Math.min(0.45, def.h * 0.45), def.d + 0.32),
      rimMat
    );
    rim.position.y = -def.h * 0.28;
    rim.receiveShadow = true;
    holder.add(rim);

    // Extra metallic top ring on bounce pads
    if (def.kind === 'bounce') {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(Math.min(def.w, def.d) * 0.46, 0.18, 12, 28),
        goldMat
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.y = def.h / 2 + 0.05;
      holder.add(ring);
    }

    // Playful sleek side rails on ice lane
    if (opts?.railSides) {
      for (const side of [-1, 1] as const) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.28, def.d - 0.8), brushedSteelMat);
        rail.position.set(side * (def.w / 2 - 0.2), def.h / 2 + 0.58, 0);
        rail.castShadow = true;
        holder.add(rail);
        const postCount = Math.max(2, Math.floor(def.d / 4));
        for (let i = 0; i <= postCount; i++) {
          const pz = -def.d / 2 + 0.6 + (i / postCount) * (def.d - 1.2);
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.72, 10), coralMat);
          post.position.set(side * (def.w / 2 - 0.2), def.h / 2 + 0.35, pz);
          post.castShadow = true;
          holder.add(post);
        }
      }
    }

    // Sandy stone rim framing the interactive Splash Lagoon basin on Elevated Landing
    if (opts?.waterBasin) {
      const basinMat = new THREE.MeshStandardMaterial({
        color: '#D6B88C',
        roughness: 0.9,
        metalness: 0,
      });
      const bed = new THREE.Mesh(new THREE.BoxGeometry(10.8, 0.08, 9.6), basinMat);
      bed.position.y = def.h / 2 + 0.01;
      bed.receiveShadow = true;
      holder.add(bed);
    }

    if (opts?.island) {
      addIslandUnderside(
        def.x,
        def.y,
        def.z,
        def.w,
        def.d,
        Math.min(12, Math.max(6, Math.min(def.w, def.d) * 0.65))
      );
    }

    group.add(holder);
    platformMeshes.set(def.id, holder);
  };

  // Helper: inflatable/metallic carnival arch
  const addArch = (x: number, y: number, z: number, width: number, colorMat: THREE.Material, pennant = true) => {
    const arch = new THREE.Group();
    arch.position.set(x, y, z);
    const radius = width * 0.52;
    const tube = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.58, 12, 28, Math.PI), colorMat);
    tube.position.y = 2.6;
    tube.castShadow = true;
    arch.add(tube);

    for (const side of [-1, 1] as const) {
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.74, 3.0, 14), whiteMat);
      pillar.position.set(side * radius, 1.5, 0);
      pillar.castShadow = true;
      arch.add(pillar);
      const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.45, 14), colorMat);
      collar.position.set(side * radius, 2.65, 0);
      arch.add(collar);
    }

    if (pennant) {
      const colors = ['#FFE066', '#2DD4BF', '#FF5A5F', '#2B9CF2', '#A78BFA'];
      for (let i = 0; i < 7; i++) {
        const px = -radius + 0.9 + (i / 6) * (radius * 2 - 1.8);
        const flag = new THREE.Mesh(
          new THREE.ConeGeometry(0.32, 0.68, 4),
          new THREE.MeshStandardMaterial({ color: colors[i % colors.length], roughness: 0.48 })
        );
        flag.rotation.z = Math.PI;
        flag.position.set(px, 2.6 + radius * 0.52 - Math.abs(i - 3) * 0.22, 0);
        arch.add(flag);
      }
    }
    group.add(arch);
    return arch;
  };

  // Helper: futuristic steam vent prop flanking obstacles (visual anchor for smoke & heat haze)
  const addSteamVent = (x: number, y: number, z: number) => {
    const vent = new THREE.Group();
    vent.position.set(x, y, z);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.58, 0.55, 12), brushedSteelMat);
    base.position.y = 0.27;
    base.castShadow = true;
    vent.add(base);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.08, 8, 16), goldMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.54;
    vent.add(rim);
    const glow = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.32, 0.08, 12),
      new THREE.MeshStandardMaterial({
        color: '#FF9248',
        emissive: '#FF5A1F',
        emissiveIntensity: 1.1,
        roughness: 0.25,
      })
    );
    glow.position.y = 0.54;
    vent.add(glow);
    group.add(vent);
  };

  // Helper: checkpoint arch with emissive indicator material
  const addCheckpoint = (index: number, x: number, y: number, z: number, label: string) => {
    checkpoints.push({ index, x, y, z, label, activated: false });
    const cpMat = new THREE.MeshPhysicalMaterial({
      color: '#FF7B54',
      emissive: '#FF5A36',
      emissiveIntensity: 0.28,
      roughness: 0.28,
      metalness: 0.2,
      clearcoat: 0.72,
      clearcoatRoughness: 0.16,
    });
    checkpointGlowMats.set(index, cpMat);
    emissiveMaterials.push(cpMat);
    addArch(x, y, z, 9.2, cpMat, false);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(9.0, 0.14, 1.5), cpMat);
    strip.position.set(x, y + 0.02, z);
    group.add(strip);
  };

  // Helper: spinning sweeper obstacle (metallic hub + clearcoat hazard arms)
  const addSweeper = (def: SweeperDef) => {
    def.angle = def.phase;
    sweepers.push(def);
    const holder = new THREE.Group();
    holder.position.set(def.px, def.py, def.pz);

    const basePlate = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.5, 0.28, 20), brushedSteelMat);
    basePlate.position.y = 0.14;
    basePlate.receiveShadow = true;
    holder.add(basePlate);

    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.98, 2.2, 18), skyTrimMat);
    hub.position.y = 0.9;
    hub.castShadow = true;
    holder.add(hub);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.82, 16, 12), goldMat);
    cap.position.y = 2.0;
    holder.add(cap);

    const armCount = def.arms === 2 ? 2 : 1;
    for (let i = 0; i < armCount; i++) {
      const armGroup = new THREE.Group();
      armGroup.rotation.y = i * Math.PI;
      const bar = new THREE.Mesh(
        new THREE.CylinderGeometry(def.thickness * 0.5, def.thickness * 0.5, def.radius, 14),
        hazardMat
      );
      bar.rotation.z = Math.PI / 2;
      bar.position.set(def.radius / 2, def.barHeight, 0);
      bar.castShadow = true;
      armGroup.add(bar);

      const bumperTip = new THREE.Mesh(new THREE.SphereGeometry(def.thickness * 0.62, 14, 10), coralMat);
      bumperTip.position.set(def.radius, def.barHeight, 0);
      bumperTip.castShadow = true;
      armGroup.add(bumperTip);

      holder.add(armGroup);
    }

    group.add(holder);
    sweeperMeshes.set(def.id, holder);
  };

  // Helper: swinging pendulum hammer (brushed steel supports + clearcoat bob)
  const addPendulum = (def: PendulumDef) => {
    def.bx = def.px;
    def.by = def.py - def.length;
    def.bz = def.pz;
    def.bvx = 0;
    pendulums.push(def);

    const frame = new THREE.Group();
    frame.position.set(def.px, def.py, def.pz);
    const crossbar = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.72, 0.72), skyTrimMat);
    crossbar.castShadow = true;
    frame.add(crossbar);
    for (const side of [-1, 1] as const) {
      const leg = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.38, def.length + 2.5, 12),
        brushedSteelMat
      );
      leg.position.set(side * 4.9, -(def.length + 2.5) / 2, 0);
      leg.castShadow = true;
      frame.add(leg);
    }
    group.add(frame);

    const swingGroup = new THREE.Group();
    swingGroup.position.set(def.px, def.py, def.pz);

    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, def.length, 10), brushedSteelMat);
    rod.position.y = -def.length / 2;
    rod.castShadow = true;
    swingGroup.add(rod);

    const bob = new THREE.Mesh(
      new THREE.CylinderGeometry(def.bobRadius, def.bobRadius, def.bobHeight, 18),
      hazardMat
    );
    bob.rotation.x = Math.PI / 2;
    bob.position.y = -def.length;
    bob.castShadow = true;
    swingGroup.add(bob);

    for (const side of [-1, 1] as const) {
      const cap = new THREE.Mesh(new THREE.SphereGeometry(def.bobRadius * 0.96, 14, 10), coralMat);
      cap.scale.set(1, 1, 0.32);
      cap.position.set(0, -def.length, side * (def.bobHeight / 2));
      swingGroup.add(cap);
    }

    group.add(swingGroup);
    pendulumMeshes.set(def.id, swingGroup);
  };

  // Helper: bouncy bumper pillar
  const addBumper = (def: BumperDef) => {
    bumpers.push(def);
    const mesh = new THREE.Mesh(
      new THREE.CylinderGeometry(def.radius, def.radius * 1.08, def.height, 20),
      coralMat
    );
    mesh.position.set(def.x, def.y + def.height / 2, def.z);
    mesh.castShadow = true;
    const band = new THREE.Mesh(new THREE.TorusGeometry(def.radius * 1.02, 0.14, 10, 24), goldMat);
    band.rotation.x = Math.PI / 2;
    band.position.y = def.height * 0.12;
    mesh.add(band);
    group.add(mesh);
    bumperMeshes.set(def.id, mesh);
  };

  // Helper: floating collectible metallic golden star
  const addStar = (id: string, x: number, y: number, z: number) => {
    stars.push({ id, x, y, z, collected: false });
    const holder = new THREE.Group();
    holder.position.set(x, y, z);

    const starShape = new THREE.Shape();
    const outer = 0.62;
    const inner = 0.28;
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? outer : inner;
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      if (i === 0) starShape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else starShape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    starShape.closePath();

    const starGeo = new THREE.ExtrudeGeometry(starShape, {
      depth: 0.24,
      bevelEnabled: true,
      bevelThickness: 0.08,
      bevelSize: 0.06,
      bevelSegments: 2,
    });
    starGeo.center();
    const starMesh = new THREE.Mesh(starGeo, goldMat);
    starMesh.castShadow = true;
    holder.add(starMesh);

    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.78, 0.045, 8, 24),
      new THREE.MeshBasicMaterial({ color: '#FFF7B2', transparent: true, opacity: 0.62 })
    );
    holder.add(halo);

    group.add(holder);
    starMeshes.set(id, holder);
  };

  // Helper: organic stylized tree with bark normal map, branches & wind-swaying translucent leaves!
  const addTree = (x: number, y: number, z: number, scale = 1, tint = '#22C55E') => {
    const t = new THREE.Group();
    t.position.set(x, y, z);
    t.scale.setScalar(scale);

    // Flared base root collar + tapered bark trunk
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.4, 2.25, 10), barkMat);
    trunk.position.y = 1.1;
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    t.add(trunk);

    // Two angled side branches
    for (const side of [-1, 1] as const) {
      const br = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, 0.9, 8), barkMat);
      br.position.set(side * 0.36, 1.85, side * 0.1);
      br.rotation.z = side * -0.7;
      br.castShadow = true;
      t.add(br);
    }

    const leafMat = getLeafMat(tint);
    const puff1 = new THREE.Mesh(new THREE.IcosahedronGeometry(1.18, 1), leafMat);
    puff1.position.set(0, 2.65, 0);
    puff1.castShadow = true;
    const puff2 = new THREE.Mesh(new THREE.IcosahedronGeometry(0.82, 1), leafMat);
    puff2.position.set(0.72, 2.25, 0.3);
    puff2.castShadow = true;
    const puff3 = new THREE.Mesh(new THREE.IcosahedronGeometry(0.76, 1), leafMat);
    puff3.position.set(-0.68, 2.35, -0.2);
    puff3.castShadow = true;
    const puff4 = new THREE.Mesh(new THREE.IcosahedronGeometry(0.62, 1), leafMat);
    puff4.position.set(0.1, 3.25, -0.25);
    t.add(puff1, puff2, puff3, puff4);
    group.add(t);
  };

  // Helper: distant scenic windmill
  const addWindmill = (x: number, y: number, z: number) => {
    const wm = new THREE.Group();
    wm.position.set(x, y, z);
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 2.2, 7.5, 14), whiteMat);
    tower.position.y = 3.75;
    tower.castShadow = true;
    wm.add(tower);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(1.9, 2.2, 14), coralMat);
    roof.position.y = 8.4;
    wm.add(roof);

    const blades = new THREE.Group();
    blades.position.set(0, 6.2, 1.85);
    for (let i = 0; i < 4; i++) {
      const arm = new THREE.Group();
      arm.rotation.z = (i * Math.PI) / 2;
      const sail = new THREE.Mesh(
        new THREE.BoxGeometry(0.9, 4.4, 0.14),
        i % 2 === 0 ? goldMat : skyTrimMat
      );
      sail.position.y = 2.4;
      arm.add(sail);
      blades.add(arm);
    }
    wm.add(blades);
    windmills.push(blades);
    group.add(wm);
  };

  // =========================================================
  // BUILD COURSE: SUNBURST SPRINT (Start Z=0 → Finish Z=-186.5)
  // =========================================================

  // START ISLAND PLAZA
  addPlatform(
    { id: 'start_plaza', x: 0, y: -0.75, z: 0, w: 18, h: 1.5, d: 18, kind: 'normal' },
    { island: true, grassRim: true }
  );
  addPlatform({ id: 'start_runway', x: 0, y: -0.68, z: -1, w: 8.5, h: 1.5, d: 15.5, kind: 'normal' });
  addArch(0, 0.08, -7.2, 9.8, skyTrimMat, true);
  scatterFloraRing(0, 0.02, 0, 8.6, 8.6, 22, 1);

  // Iconic glowing circular Lobby Pedestal under Hero & Robo-Buddy (reflective metal + gold!)
  const pedestalBase = new THREE.Mesh(
    new THREE.CylinderGeometry(2.35, 2.55, 0.16, 40),
    new THREE.MeshPhysicalMaterial({
      color: '#1E293B',
      roughness: 0.24,
      metalness: 0.78,
      clearcoat: 0.85,
      clearcoatRoughness: 0.14,
      envMapIntensity: 1.5,
    })
  );
  pedestalBase.position.set(0, 0.02, 3.5);
  pedestalBase.receiveShadow = true;
  group.add(pedestalBase);
  const pedGoldRing = new THREE.Mesh(new THREE.TorusGeometry(2.32, 0.11, 12, 42), goldMat);
  pedGoldRing.rotation.x = Math.PI / 2;
  pedGoldRing.position.set(0, 0.1, 3.5);
  group.add(pedGoldRing);
  const pedGlowRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.75, 0.055, 8, 36),
    new THREE.MeshStandardMaterial({
      color: '#38F9FF',
      emissive: '#06B6D4',
      emissiveIntensity: 1.25,
      roughness: 0.18,
    })
  );
  pedGlowRing.rotation.x = Math.PI / 2;
  pedGlowRing.position.set(0, 0.105, 3.5);
  group.add(pedGlowRing);

  // Giant swirling blue energy portal ring framing the plaza background behind the hero!
  const startPortal = new THREE.Group();
  startPortal.position.set(0, 0.05, -7.4);
  const portalSwirlMat = new THREE.ShaderMaterial({
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
    uniforms: { uTime: { value: 0 } },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        vec2 c = vUv - 0.5;
        float r = length(c) * 2.0;
        float a = atan(c.y, c.x);
        float swirl = sin(a * 5.0 - r * 11.0 + uTime * 3.2) * 0.5 + 0.5;
        float ring = smoothstep(0.05, 0.45, r) * smoothstep(1.0, 0.85, r);
        float core = smoothstep(0.55, 0.0, r) * 0.35;
        vec3 col = mix(vec3(0.06, 0.58, 0.98), vec3(0.55, 0.96, 1.0), swirl * 0.7 + core);
        float alpha = (ring * (0.18 + swirl * 0.22) + core * 0.22) * smoothstep(1.02, 0.88, r);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
  const portalDisc = new THREE.Mesh(new THREE.CircleGeometry(4.6, 36), portalSwirlMat);
  portalDisc.position.y = 4.0;
  startPortal.add(portalDisc);
  const portalRim = new THREE.Mesh(
    new THREE.TorusGeometry(4.6, 0.18, 12, 44),
    new THREE.MeshStandardMaterial({
      color: '#22D3EE',
      emissive: '#0EA5E9',
      emissiveIntensity: 1.15,
      roughness: 0.18,
      metalness: 0.4,
    })
  );
  portalRim.position.y = 4.0;
  startPortal.add(portalRim);

  // Golden Crown perched proudly atop the portal arch!
  const crownShape = new THREE.Shape();
  crownShape.moveTo(-1.8, -0.7);
  crownShape.lineTo(-2.2, 1.1);
  crownShape.lineTo(-0.85, 0.2);
  crownShape.lineTo(0, 1.65);
  crownShape.lineTo(0.85, 0.2);
  crownShape.lineTo(2.2, 1.1);
  crownShape.lineTo(1.8, -0.7);
  crownShape.closePath();
  const crownGeo = new THREE.ExtrudeGeometry(crownShape, {
    depth: 0.5,
    bevelEnabled: true,
    bevelThickness: 0.12,
    bevelSize: 0.08,
    bevelSegments: 2,
  });
  crownGeo.center();
  const portalCrown = new THREE.Mesh(crownGeo, goldMat);
  portalCrown.position.y = 9.0;
  portalCrown.castShadow = true;
  startPortal.add(portalCrown);
  group.add(startPortal);

  addTree(-6.8, 0.0, 4.5, 1.15, '#2DD4BF');
  addTree(6.8, 0.0, 3.8, 1.0, '#4ADE80');
  addTree(-6.6, 0.0, -3.5, 0.9, '#34D399');
  addTree(6.9, 0.0, -4.2, 1.2, '#22C55E');

  // Star #1 right along opening warmup leap
  addPlatform({ id: 'step_1', x: 0, y: -0.7, z: -15.5, w: 6.5, h: 1.4, d: 6.5, kind: 'normal' });
  addStar('star_1', 0, 2.2, -15.5);

  // ZONE 1: BOUNCE CANYON → Interactive SPLASH LAGOON Landing Island!
  addPlatform({
    id: 'bounce_pad_1',
    x: 0,
    y: -0.5,
    z: -24.5,
    w: 6.2,
    h: 1.0,
    d: 6.2,
    kind: 'bounce',
    bouncePower: 19.6,
  });
  addStar('star_2', 0, 7.6, -32.2);
  addPlatform(
    { id: 'elevated_landing', x: 0, y: 2.2, z: -37.2, w: 12.5, h: 1.6, d: 13.5, kind: 'normal' },
    { island: true, waterBasin: true }
  );
  addPlatform({
    id: 'bounce_pad_2',
    x: 0,
    y: 2.6,
    z: -42.5,
    w: 4.8,
    h: 0.9,
    d: 4.0,
    kind: 'bounce',
    bouncePower: 15.5,
  });

  // ZONE 2: SWEEPER DECK + side futuristic steam/heat vents
  addPlatform(
    { id: 'sweeper_arena', x: 0, y: 2.2, z: -59, w: 18, h: 1.6, d: 24, kind: 'normal' },
    { island: true }
  );
  addSteamVent(-8.6, 3.0, -53.5);
  addSteamVent(8.6, 3.0, -53.5);
  addSteamVent(-8.6, 3.0, -64.5);
  addSteamVent(8.6, 3.0, -64.5);

  addSweeper({
    id: 'sweeper_1',
    px: 0,
    py: 3.0,
    pz: -53.5,
    radius: 7.4,
    barHeight: 0.85,
    thickness: 0.92,
    speed: 1.45,
    phase: 0.2,
    arms: 2,
    knockback: 14.5,
  });
  addSweeper({
    id: 'sweeper_2',
    px: 0,
    py: 3.0,
    pz: -64.5,
    radius: 7.4,
    barHeight: 0.85,
    thickness: 0.92,
    speed: -1.75,
    phase: 1.2,
    arms: 2,
    knockback: 14.5,
  });

  // CHECKPOINT 1 ISLAND
  addPlatform(
    { id: 'cp1_island', x: 0, y: 2.2, z: -76.5, w: 14, h: 1.6, d: 10, kind: 'normal' },
    { island: true, grassRim: true }
  );
  addCheckpoint(1, 0, 3.0, -76.5, 'Sweeper Deck Cleared!');
  addTree(-5.4, 3.0, -76.5, 0.95, '#4ADE80');
  addTree(5.4, 3.0, -76.5, 1.05, '#2DD4BF');
  scatterFloraRing(0, 3.02, -76.5, 6.2, 4.4, 14, 2);

  // ZONE 3: SHIFTING SKY BRIDGES
  addPlatform(
    {
      id: 'move_bridge_1',
      x: 0,
      y: 2.3,
      z: -87.5,
      w: 6.2,
      h: 1.2,
      d: 6.2,
      kind: 'normal',
      moveAxis: 'x',
      moveAmp: 4.5,
      moveSpeed: 1.25,
      movePhase: 0,
    },
    { wood: true }
  );
  addPlatform(
    {
      id: 'move_bridge_2',
      x: 0,
      y: 2.5,
      z: -97.0,
      w: 6.2,
      h: 1.2,
      d: 6.2,
      kind: 'normal',
      moveAxis: 'x',
      moveAmp: 4.8,
      moveSpeed: 1.45,
      movePhase: Math.PI,
    },
    { wood: true }
  );
  addPlatform(
    { id: 'bonus_star_deck', x: 9.2, y: 3.1, z: -97.0, w: 5.2, h: 1.1, d: 5.2, kind: 'normal' },
    { island: true }
  );
  addStar('star_3', 9.2, 5.2, -97.0);

  addPlatform(
    {
      id: 'move_bridge_3',
      x: 0,
      y: 2.6,
      z: -106.5,
      w: 6.2,
      h: 1.2,
      d: 6.2,
      kind: 'normal',
      moveAxis: 'x',
      moveAmp: 4.2,
      moveSpeed: 1.35,
      movePhase: Math.PI * 0.5,
    },
    { wood: true }
  );

  // ZONE 4: FROSTBITE SLIDE (High-clearcoat glossy ice + bumpers!)
  addPlatform(
    { id: 'ice_rink', x: 0, y: 2.5, z: -124.5, w: 12.5, h: 1.4, d: 24, kind: 'ice' },
    { island: true, railSides: true }
  );
  addBumper({ id: 'bumper_1', x: -2.8, y: 3.2, z: -119.5, radius: 1.25, height: 1.6, knockback: 14 });
  addBumper({ id: 'bumper_2', x: 2.8, y: 3.2, z: -125.0, radius: 1.25, height: 1.6, knockback: 14 });
  addBumper({ id: 'bumper_3', x: -2.4, y: 3.2, z: -130.5, radius: 1.25, height: 1.6, knockback: 14 });
  addStar('star_4', 0, 4.9, -125.0);

  // CHECKPOINT 2 ISLAND
  addPlatform(
    { id: 'cp2_island', x: 0, y: 2.4, z: -141.5, w: 13, h: 1.6, d: 9, kind: 'normal' },
    { island: true, grassRim: true }
  );
  addCheckpoint(2, 0, 3.2, -141.5, 'Frostbite Slide Cleared!');
  scatterFloraRing(0, 3.22, -141.5, 5.8, 3.8, 12, 3);

  // ZONE 5: PENDULUM GAUNTLET
  addPlatform(
    { id: 'pendulum_causeway', x: 0, y: 2.4, z: -158.0, w: 8.6, h: 1.5, d: 24, kind: 'normal' },
    { wood: true }
  );
  addPendulum({
    id: 'pendulum_1',
    px: 0,
    py: 10.6,
    pz: -151.0,
    length: 6.1,
    bobRadius: 1.35,
    bobHeight: 1.3,
    maxAngle: 0.72,
    speed: 1.85,
    phase: 0,
    knockback: 15,
  });
  addPendulum({
    id: 'pendulum_2',
    px: 0,
    py: 10.6,
    pz: -158.0,
    length: 6.1,
    bobRadius: 1.35,
    bobHeight: 1.3,
    maxAngle: 0.76,
    speed: 2.05,
    phase: Math.PI * 0.7,
    knockback: 15,
  });
  addPendulum({
    id: 'pendulum_3',
    px: 0,
    py: 10.6,
    pz: -165.0,
    length: 6.1,
    bobRadius: 1.35,
    bobHeight: 1.3,
    maxAngle: 0.74,
    speed: 1.95,
    phase: Math.PI * 1.4,
    knockback: 15,
  });

  // ZONE 6: BOOST PAD & FINAL FINISH ISLAND!
  addPlatform({
    id: 'boost_strip',
    x: 0,
    y: 2.45,
    z: -172.0,
    w: 7.4,
    h: 1.5,
    d: 6.0,
    kind: 'boost',
    boostSpeed: 22.5,
  });
  addSteamVent(-4.1, 3.2, -172.0);
  addSteamVent(4.1, 3.2, -172.0);
  addStar('star_5', 0, 4.15, -176.2);

  addPlatform(
    { id: 'finish_island', x: 0, y: 2.4, z: -186.5, w: 20, h: 1.8, d: 20, kind: 'normal' },
    { island: true, grassRim: true }
  );
  addPlatform({
    id: 'finish_line_zone',
    x: 0,
    y: 2.52,
    z: -182.5,
    w: 11.5,
    h: 1.75,
    d: 4.5,
    kind: 'finish',
  });
  addArch(0, 3.35, -182.5, 11.6, goldMat, true);
  addTree(-7.6, 3.3, -188.0, 1.3, '#2DD4BF');
  addTree(7.6, 3.3, -188.0, 1.25, '#4ADE80');
  addTree(-7.2, 3.3, -182.0, 0.95, '#34D399');
  addTree(7.2, 3.3, -182.0, 1.0, '#22C55E');
  scatterFloraRing(0, 3.32, -186.5, 9.2, 9.2, 24, 4);

  // =========================================================
  // SCENIC SURROUNDING ARCHIPELAGO, WATERFALLS, ROCKS, WINDMILLS
  // =========================================================
  const scenicIslands: { x: number; y: number; z: number; r: number; treeColor: string; windmill?: boolean }[] = [
    { x: -32, y: -4, z: -26, r: 10, treeColor: '#2DD4BF', windmill: true },
    { x: 34, y: 2, z: -55, r: 12, treeColor: '#4ADE80', windmill: true },
    { x: -36, y: 5, z: -98, r: 11, treeColor: '#34D399' },
    { x: 33, y: -2, z: -135, r: 9.5, treeColor: '#22C55E', windmill: true },
    { x: -28, y: 4, z: -175, r: 12, treeColor: '#2DD4BF' },
    { x: 29, y: 8, z: -195, r: 11, treeColor: '#4ADE80' },
  ];
  scenicIslands.forEach((si, idx) => {
    const islandTop = new THREE.Mesh(
      new THREE.CylinderGeometry(si.r, si.r * 0.92, 2.2, 12),
      grassMat
    );
    islandTop.position.set(si.x, si.y, si.z);
    islandTop.receiveShadow = true;
    group.add(islandTop);
    addIslandUnderside(si.x, si.y + 1.0, si.z, si.r * 1.9, si.r * 1.9, si.r * 1.5);
    addTree(si.x - 2.4, si.y + 1.1, si.z + 1.6, 1.2, si.treeColor);
    addTree(si.x + 2.8, si.y + 1.1, si.z - 2.0, 0.95, '#34D399');
    if (si.windmill) {
      addWindmill(si.x, si.y + 1.1, si.z);
    }
    if (idx % 2 === 0 || idx === 1) {
      const wf = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 28, 4, 12), waterfallMat);
      wf.position.set(si.x + (si.x < 0 ? si.r * 0.72 : -si.r * 0.72), si.y - 12.2, si.z + 1.5);
      wf.rotation.y = si.x < 0 ? Math.PI * 0.35 : -Math.PI * 0.35;
      group.add(wf);
    }
  });

  // BUILD INSTANCED SWAYING GRASS TUFTS
  const grassBladeGeo = new THREE.ConeGeometry(0.14, 0.56, 5);
  grassBladeGeo.translate(0, 0.28, 0);
  const instancedGrassMat = new THREE.MeshStandardMaterial({
    color: '#FFFFFF',
    roughness: 0.72,
    metalness: 0.0,
  });
  attachFoliageShader(instancedGrassMat, uWindTime, uWindStrength, '#D9F99D', 0.22);
  const grassMesh = new THREE.InstancedMesh(grassBladeGeo, instancedGrassMat, grassOffsets.length);
  const _m = new THREE.Matrix4();
  const _pos = new THREE.Vector3();
  const _quat = new THREE.Quaternion();
  const _euler = new THREE.Euler();
  const _scl = new THREE.Vector3();
  const _col = new THREE.Color();
  grassOffsets.forEach((g, i) => {
    _pos.set(g.x, g.y, g.z);
    _euler.set(0.08 * Math.sin(i), g.rot, 0.08 * Math.cos(i));
    _quat.setFromEuler(_euler);
    _scl.set(g.s, g.s, g.s);
    _m.compose(_pos, _quat, _scl);
    grassMesh.setMatrixAt(i, _m);
    _col.set(g.tint);
    grassMesh.setColorAt(i, _col);
  });
  grassMesh.instanceMatrix.needsUpdate = true;
  if (grassMesh.instanceColor) grassMesh.instanceColor.needsUpdate = true;
  grassMesh.computeBoundingSphere();
  group.add(grassMesh);

  // BUILD INSTANCED WILDFLOWERS
  const flowerGeo = new THREE.DodecahedronGeometry(0.12, 0);
  const flowerMat = new THREE.MeshStandardMaterial({
    color: '#FFFFFF',
    roughness: 0.45,
    metalness: 0.02,
  });
  const flowerMesh = new THREE.InstancedMesh(flowerGeo, flowerMat, flowerOffsets.length);
  flowerOffsets.forEach((f, i) => {
    _pos.set(f.x, f.y, f.z);
    _quat.identity();
    _scl.set(f.s, f.s * 0.75, f.s);
    _m.compose(_pos, _quat, _scl);
    flowerMesh.setMatrixAt(i, _m);
    _col.set(f.color);
    flowerMesh.setColorAt(i, _col);
  });
  flowerMesh.instanceMatrix.needsUpdate = true;
  if (flowerMesh.instanceColor) flowerMesh.instanceColor.needsUpdate = true;
  flowerMesh.computeBoundingSphere();
  group.add(flowerMesh);

  // Hot-air balloons bobbing peacefully on the horizon
  const balloonColors = ['#FF6B35', '#2B9CF2', '#F59E0B', '#EC4899'];
  [
    [-26, 22, -48],
    [28, 25, -88],
    [-24, 24, -138],
    [24, 26, -168],
  ].forEach(([bx, by, bz], idx) => {
    const bGroup = new THREE.Group();
    bGroup.position.set(bx, by, bz);
    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(3.8, 16, 14),
      new THREE.MeshPhysicalMaterial({
        color: balloonColors[idx],
        roughness: 0.42,
        clearcoat: 0.35,
        clearcoatRoughness: 0.3,
      })
    );
    bulb.scale.set(1, 1.2, 1);
    bGroup.add(bulb);
    const stripe = new THREE.Mesh(new THREE.TorusGeometry(3.75, 0.35, 8, 24), whiteMat);
    stripe.rotation.x = Math.PI / 2;
    bGroup.add(stripe);
    const basket = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.2, 1.4), woodMat);
    basket.position.y = -5.8;
    bGroup.add(basket);
    group.add(bGroup);
    balloons.push({ group: bGroup, baseY: by, phase: idx * 1.6 });
  });

  // Fluffy drifting clouds (composite multi-puff groups)
  const cloudMat = new THREE.MeshStandardMaterial({
    color: '#FFFFFF',
    roughness: 0.94,
    metalness: 0,
  });
  for (let i = 0; i < 18; i++) {
    const cGroup = new THREE.Group();
    const baseX = (i % 2 === 0 ? -1 : 1) * (18 + ((i * 11) % 38));
    const cy = -12 + ((i * 7) % 28);
    const cz = 18 - i * 13;
    const scale = 1.0 + ((i * 17) % 10) * 0.14;
    cGroup.position.set(baseX, cy, cz);
    cGroup.scale.setScalar(scale);

    const p1 = new THREE.Mesh(new THREE.SphereGeometry(2.6, 12, 10), cloudMat);
    const p2 = new THREE.Mesh(new THREE.SphereGeometry(1.9, 10, 8), cloudMat);
    p2.position.set(2.1, -0.35, 0.3);
    const p3 = new THREE.Mesh(new THREE.SphereGeometry(1.8, 10, 8), cloudMat);
    p3.position.set(-2.0, -0.45, -0.2);
    cGroup.add(p1, p2, p3);
    group.add(cGroup);
    clouds.push({
      group: cGroup,
      baseX,
      speed: 0.18 + (i % 5) * 0.06,
      range: 7 + (i % 4) * 3,
      bobPhase: i * 0.85,
    });
  }

  const resetCollectibles = () => {
    stars.forEach((s) => {
      s.collected = false;
      const m = starMeshes.get(s.id);
      if (m) m.visible = true;
    });
    checkpoints.forEach((cp) => {
      cp.activated = false;
      const mat = checkpointGlowMats.get(cp.index);
      if (mat) {
        mat.color.set('#FF7B54');
        mat.emissive.set('#FF5A36');
      }
    });
  };

  const setQuality: CourseRuntime['setQuality'] = (quality) => {
    grassMesh.visible = quality !== 'low';
    flowerMesh.visible = quality !== 'low';
    uWindStrength.value = quality === 'low' ? 0.35 : quality === 'medium' ? 0.8 : 1.15;
    const envBoost = quality === 'high' ? 1.55 : quality === 'medium' ? 1.05 : 0.65;
    reflectiveMaterials.forEach((m) => {
      m.envMapIntensity = envBoost;
    });
  };

  const updateVisuals = (time: number, dt: number) => {
    uWindTime.value = time;
    portalSwirlMat.uniforms.uTime.value = time;

    // Gentle hover breathe on portal golden crown
    portalCrown.position.y = 9.0 + Math.sin(time * 1.9) * 0.22;
    portalCrown.rotation.y = Math.sin(time * 0.8) * 0.14;

    // Animate moving platforms & keep runtime coordinates synced
    platforms.forEach((p) => {
      if (p.moveAxis && p.moveAmp && p.moveSpeed) {
        const phase = time * p.moveSpeed + (p.movePhase ?? 0);
        const offset = Math.sin(phase) * p.moveAmp;
        const vel = Math.cos(phase) * p.moveAmp * p.moveSpeed;
        p.cx = p.x + (p.moveAxis === 'x' ? offset : 0);
        p.cy = p.y + (p.moveAxis === 'y' ? offset : 0);
        p.cz = p.z + (p.moveAxis === 'z' ? offset : 0);
        p.vx = p.moveAxis === 'x' ? vel : 0;
        p.vy = p.moveAxis === 'y' ? vel : 0;
        p.vz = p.moveAxis === 'z' ? vel : 0;
        const mesh = platformMeshes.get(p.id);
        if (mesh) mesh.position.set(p.cx, p.cy, p.cz);
      } else {
        p.cx = p.x;
        p.cy = p.y;
        p.cz = p.z;
        p.vx = 0;
        p.vy = 0;
        p.vz = 0;
      }
    });

    sweepers.forEach((s) => {
      s.angle = s.phase + time * s.speed;
      const mesh = sweeperMeshes.get(s.id);
      if (mesh) mesh.rotation.y = s.angle;
    });

    pendulums.forEach((p) => {
      const ang = Math.sin(time * p.speed + p.phase) * p.maxAngle;
      const angVel = Math.cos(time * p.speed + p.phase) * p.maxAngle * p.speed;
      p.bx = p.px + Math.sin(ang) * p.length;
      p.by = p.py - Math.cos(ang) * p.length;
      p.bz = p.pz;
      p.bvx = Math.cos(ang) * p.length * angVel;
      const mesh = pendulumMeshes.get(p.id);
      if (mesh) mesh.rotation.z = ang;
    });

    stars.forEach((s, idx) => {
      if (s.collected) return;
      const mesh = starMeshes.get(s.id);
      if (mesh) {
        mesh.rotation.y += dt * 2.4;
        mesh.position.y = s.y + Math.sin(time * 3.1 + idx) * 0.28;
      }
    });

    bumperMeshes.forEach((mesh) => {
      mesh.scale.x = THREE.MathUtils.damp(mesh.scale.x, 1, 10, dt);
      mesh.scale.z = THREE.MathUtils.damp(mesh.scale.z, 1, 10, dt);
    });

    clouds.forEach((c) => {
      c.group.position.x = c.baseX + Math.sin(time * c.speed + c.bobPhase) * c.range;
      c.group.position.y += Math.sin(time * 0.6 + c.bobPhase) * dt * 0.15;
    });

    windmills.forEach((blades, i) => {
      blades.rotation.z -= dt * (0.75 + i * 0.14);
    });

    balloons.forEach((b) => {
      b.group.position.y = b.baseY + Math.sin(time * 0.7 + b.phase) * 1.4;
    });

    textures.boost.offset.y -= dt * 1.5;
  };

  const dispose = () => {
    portalSwirlMat.dispose();
    group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((m) => m.dispose());
      }
    });
  };

  return {
    group,
    platforms,
    platformMeshes,
    sweepers,
    sweeperMeshes,
    pendulums,
    pendulumMeshes,
    bumpers,
    bumperMeshes,
    stars,
    starMeshes,
    checkpoints,
    checkpointGlowMats,
    clouds,
    windmills,
    balloons,
    emissiveMaterials,
    reflectiveMaterials,
    updateVisuals,
    setQuality,
    resetCollectibles,
    dispose,
  };
}
