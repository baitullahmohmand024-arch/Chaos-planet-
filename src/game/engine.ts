import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { AtmosphereSystem, createAtmosphereSystem } from './atmosphere';
import { SoundEngine } from './audio';
import { CharacterRig, createCharacterRig } from './character';
import { createRoboBuddy, RoboBuddyRig } from './companion';
import { COURSE_TOTAL_LENGTH, PHYSICS, WEATHER_OPTIONS } from './constants';
import { buildSunburstCourse, CourseRuntime } from './courseBuilder';
import {
  createInitialPlayerState,
  getZoneLabel,
  PlayerPhysicsState,
  stepPlayerPhysics,
} from './physics';
import { createProceduralTextures, ProceduralTextureSet } from './textures';
import { createWaterSystem, WaterSystem } from './water';
import {
  CharacterConfig,
  GamePhase,
  GameSettings,
  HUDState,
  VirtualInputState,
  WeatherMode,
} from './types';

interface Particle {
  active: boolean;
  life: number;
  maxLife: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  vrx: number;
  vry: number;
  scale: number;
  color: THREE.Color;
  gravity: number;
}

export interface EngineCallbacks {
  onHudUpdate: (hud: HUDState) => void;
  onFinishRun: (stats: {
    timeMs: number;
    starsCollected: number;
    totalStars: number;
    falls: number;
    knockbacks: number;
    checkpointsReached: number;
  }) => void;
  onWebglError?: (msg: string) => void;
}

// Reusable math helpers outside render loop
const _tmpMat = new THREE.Matrix4();
const _tmpPos = new THREE.Vector3();
const _tmpQuat = new THREE.Quaternion();
const _tmpEuler = new THREE.Euler();
const _tmpScale = new THREE.Vector3();
const _camTarget = new THREE.Vector3();
const _desiredCamPos = new THREE.Vector3();
const _lookAtPos = new THREE.Vector3();
const _sunDir = new THREE.Vector3(0.45, 0.78, 0.35);
const _playerVec = new THREE.Vector3();

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class ChaosPlanetEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private textures: ProceduralTextureSet;
  private water: WaterSystem;
  private atmosphere: AtmosphereSystem;
  private course: CourseRuntime;
  private character: CharacterRig;
  private buddy: RoboBuddyRig;
  private shadowMesh: THREE.Mesh;
  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;
  private skyMat: THREE.ShaderMaterial;
  private baseEnvMap: THREE.Texture;
  private cubeRenderTarget: THREE.WebGLCubeRenderTarget | null = null;
  private cubeCamera: THREE.CubeCamera | null = null;
  private pmremGenerator: THREE.PMREMGenerator;
  private rainPoints: THREE.Points;
  private rainPositions: Float32Array;
  private rainActive = false;
  private wasInWater = false;
  private waterStepCooldown = 0;

  // Particle pool (InstancedMesh)
  private particleMesh: THREE.InstancedMesh;
  private particles: Particle[] = [];
  private readonly MAX_PARTICLES = 180;

  public sound: SoundEngine;
  private settings: GameSettings;
  private characterConfig: CharacterConfig;

  private phase: GamePhase = 'lobby';
  private previewCustomize = false;
  private previewHeroYaw = 0; // degrees-free radians for CharacterPreview drag/spin
  private previewLastTouchTime = -100;
  private previewVictoryTimer = 0;
  private dragMovedDist = 0;
  private player: PlayerPhysicsState = createInitialPlayerState();
  private worldTime = 0;
  private countdownTimer = 0;
  private lastCountdownInt = 4;
  private elapsedMs = 0;
  private bannerMessage: string | null = null;
  private bannerTimer = 0;
  private cameraYaw = 0; // 0 = behind player looking toward -Z
  private cameraPitch = 0.34;
  private cameraZoom = 10.5;
  private screenShake = 0;
  private accum = 0;
  private lastFrameMs = 0;
  private lastHudPushMs = 0;
  private frameId = 0;
  private disposed = false;

  // Inputs
  private keys = new Set<string>();
  private jumpQueued = false;
  private dashQueued = false;
  private virtualInput: VirtualInputState = {
    moveX: 0,
    moveZ: 0,
    jumpPressed: false,
    dashPressed: false,
  };

  // Drag camera state
  private dragPointerId: number | null = null;
  private lastPointerX = 0;
  private lastPointerY = 0;

  constructor(
    container: HTMLElement,
    initialCharacter: CharacterConfig,
    initialSettings: GameSettings,
    callbacks: EngineCallbacks
  ) {
    this.container = container;
    this.callbacks = callbacks;
    this.settings = { ...initialSettings };
    this.characterConfig = { ...initialCharacter };
    this.sound = new SoundEngine(this.settings);
    this.isSoftwareGl = detectSoftwareGl();

    // Renderer
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.applyGraphicsQuality();

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    this.renderer.setSize(width, height);
    container.innerHTML = '';
    container.appendChild(this.renderer.domElement);

    // WebGL context loss guard
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost, false);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.handleContextRestored, false);

    // Scene & Camera
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog('#CBEFFF', 52, 185);
    this.camera = new THREE.PerspectiveCamera(58, width / height, 0.2, 420);
    this.camera.position.set(0, 7, 15);

    // Procedural Studio Environment Map for glossy visor, gold crown, ice sheen
    this.pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    const envScene = new RoomEnvironment();
    this.baseEnvMap = this.pmremGenerator.fromScene(envScene, 0.04).texture;
    this.scene.environment = this.baseEnvMap;
    envScene.dispose();

    // Local Reflection Probe (CubeCamera) on real GPUs for dynamic sky/portal reflections
    if (!this.isSoftwareGl) {
      this.cubeRenderTarget = new THREE.WebGLCubeRenderTarget(128, {
        generateMipmaps: true,
        minFilter: THREE.LinearMipmapLinearFilter,
      });
      this.cubeCamera = new THREE.CubeCamera(0.5, 320, this.cubeRenderTarget);
      this.cubeCamera.position.set(0, 2.2, 3.5);
    }

    // Gradient Sky Dome
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: new THREE.Color('#3BAEF5') },
        bottomColor: { value: new THREE.Color('#DDF5FF') },
      },
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 bottomColor;
        varying vec3 vWorldPos;
        void main() {
          float h = clamp(normalize(vWorldPos).y * 1.15 + 0.15, 0.0, 1.0);
          gl_FragColor = vec4(mix(bottomColor, topColor, smoothstep(0.0, 1.0, h)), 1.0);
        }
      `,
    });
    const skyDome = new THREE.Mesh(new THREE.SphereGeometry(290, 20, 14), this.skyMat);
    this.scene.add(skyDome);

    // Three-point warm/cool lighting rig
    this.hemiLight = new THREE.HemisphereLight('#B8ECFF', '#C59A6B', 1.05);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight('#FFF3D6', 2.35);
    this.sunLight.position.set(28, 48, 22);
    this.sunLight.castShadow = !this.isSoftwareGl && this.settings.graphics !== 'low';
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 140;
    const d = 34;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.03;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.rimLight = new THREE.DirectionalLight('#A5F3FC', 0.72);
    this.rimLight.position.set(-25, 18, -35);
    this.scene.add(this.rimLight);

    // Textures, Water, Course & Volumetric Atmosphere
    this.textures = createProceduralTextures(this.renderer.capabilities.getMaxAnisotropy());
    this.water = createWaterSystem();
    this.course = buildSunburstCourse(this.textures, this.water.waterfallMat);
    this.atmosphere = createAtmosphereSystem(this.textures);
    this.scene.add(this.course.group);
    this.scene.add(this.water.group);
    this.scene.add(this.atmosphere.group);

    // Player character
    this.character = createCharacterRig(this.characterConfig);
    this.character.root.position.set(this.player.x, this.player.y, this.player.z);
    this.character.root.rotation.y = this.player.facingAngle;
    this.scene.add(this.character.root);

    // Floating Robo-Buddy companion (right next to the hero just like the Lobby screenshot!)
    this.buddy = createRoboBuddy();
    this.buddy.root.position.set(this.player.x + 1.15, this.player.y + 0.92, this.player.z + 0.35);
    this.scene.add(this.buddy.root);

    // Grounded contact shadow directly beneath character
    const shadowGeo = new THREE.PlaneGeometry(1.7, 1.7);
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: this.textures.shadowBlob,
      transparent: true,
      depthWrite: false,
      opacity: 0.72,
    });
    this.shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
    this.scene.add(this.shadowMesh);

    // Pooled 3D particle/confetti InstancedMesh
    const pGeo = new THREE.BoxGeometry(0.24, 0.24, 0.08);
    const pMat = new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      roughness: 0.4,
      metalness: 0.1,
    });
    this.particleMesh = new THREE.InstancedMesh(pGeo, pMat, this.MAX_PARTICLES);
    this.particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.particleMesh.frustumCulled = false;
    for (let i = 0; i < this.MAX_PARTICLES; i++) {
      this.particles.push({
        active: false,
        life: 0,
        maxLife: 1,
        x: 0,
        y: -999,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        rx: 0,
        ry: 0,
        vrx: 0,
        vry: 0,
        scale: 0,
        color: new THREE.Color('#FFD147'),
        gravity: -14,
      });
      _tmpMat.makeScale(0, 0, 0);
      this.particleMesh.setMatrixAt(i, _tmpMat);
      this.particleMesh.setColorAt(i, new THREE.Color('#FFD147'));
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
    if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
    this.scene.add(this.particleMesh);

    // Weather rain particle cloud
    const rainCount = 420;
    this.rainPositions = new Float32Array(rainCount * 3);
    for (let i = 0; i < rainCount; i++) {
      this.rainPositions[i * 3] = (Math.random() - 0.5) * 44;
      this.rainPositions[i * 3 + 1] = Math.random() * 26;
      this.rainPositions[i * 3 + 2] = (Math.random() - 0.5) * 44;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(this.rainPositions, 3));
    const rainMat = new THREE.PointsMaterial({
      color: '#D8F1FF',
      size: 0.24,
      transparent: true,
      opacity: 0.72,
    });
    this.rainPoints = new THREE.Points(rainGeo, rainMat);
    this.rainPoints.visible = false;
    this.rainPoints.frustumCulled = false;
    this.scene.add(this.rainPoints);

    // Apply initial weather & quality preset
    this.applyWeather(this.settings.weather);
    this.applyGraphicsQuality();

    // Pre-warm shaders & bake initial sky reflection probe on GPU devices
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Bind events
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown, { passive: false });
    window.addEventListener('keyup', this.handleKeyUp);
    this.renderer.domElement.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    window.addEventListener('pointercancel', this.handlePointerUp);

    // Push initial HUD
    this.pushHud(true);

    // Start loop
    this.lastFrameMs = performance.now();
    this.tick();
  }

  private handleContextLost = (e: Event) => {
    e.preventDefault();
    this.callbacks.onWebglError?.('Graphics context was lost. Please wait or reload.');
  };

  private handleContextRestored = () => {
    this.renderer.compile(this.scene, this.camera);
  };

  private handleResize = () => {
    if (this.disposed) return;
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.applyGraphicsQuality();
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    const code = e.code;
    if (
      ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code) &&
      (this.phase === 'playing' || this.phase === 'countdown')
    ) {
      e.preventDefault();
    }
    this.sound.unlock();
    if (!this.keys.has(code)) {
      if (code === 'Space') this.jumpQueued = true;
      if (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'KeyE') {
        this.dashQueued = true;
      }
      if (code === 'KeyR' && this.phase === 'playing') {
        this.startRun();
      }
      if (code === 'Escape' || code === 'KeyP') {
        if (this.phase === 'playing') this.setPaused(true);
        else if (this.phase === 'paused') this.setPaused(false);
      }
    }
    this.keys.add(code);
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private handlePointerDown = (e: PointerEvent) => {
    this.sound.unlock();
    if (this.dragPointerId !== null) return;
    this.dragPointerId = e.pointerId;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.dragMovedDist = 0;
  };

  private handlePointerMove = (e: PointerEvent) => {
    if (this.dragPointerId !== e.pointerId) return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.dragMovedDist += Math.hypot(dx, dy);

    if (this.previewCustomize) {
      // Exact CharacterPreview.cs drag behavior: dragSpeed = 0.3 deg/px
      this.previewLastTouchTime = this.worldTime;
      this.previewHeroYaw += (dx * 0.3 * Math.PI) / 180;
    } else if (this.phase === 'playing' || this.phase === 'countdown') {
      const sens = 0.0055 * this.settings.cameraSensitivity;
      this.cameraYaw -= dx * sens;
      this.cameraPitch = THREE.MathUtils.clamp(this.cameraPitch + dy * sens * 0.7, 0.14, 0.85);
    }
  };

  private handlePointerUp = (e: PointerEvent) => {
    if (this.dragPointerId === e.pointerId) {
      // Exact CharacterPreview.cs tap-to-cheer behavior when not dragging
      if (this.previewCustomize && this.dragMovedDist < 8) {
        this.previewLastTouchTime = this.worldTime;
        this.previewVictoryTimer = 1.6;
        this.sound.playVictory();
        this.spawnBurst(
          this.player.x,
          this.player.y + 1.85,
          this.player.z,
          26,
          ['#FFD400', '#1677FF', '#22D3EE', '#FFFFFF', '#FF6B35'],
          7.5,
          -9
        );
      }
      this.dragPointerId = null;
    }
  };

  public setVirtualInput(next: Partial<VirtualInputState>): void {
    if (next.moveX !== undefined) this.virtualInput.moveX = next.moveX;
    if (next.moveZ !== undefined) this.virtualInput.moveZ = next.moveZ;
    if (next.jumpPressed) {
      this.sound.unlock();
      this.jumpQueued = true;
    }
    if (next.dashPressed) {
      this.sound.unlock();
      this.dashQueued = true;
    }
  }

  private bakeReflectionProbe(): void {
    if (this.isSoftwareGl || !this.cubeCamera || !this.cubeRenderTarget || !this.character) return;
    if (this.settings.graphics !== 'high') {
      this.scene.environment = this.baseEnvMap;
      return;
    }
    const prevHero = this.character.root.visible;
    const prevBuddy = this.buddy.root.visible;
    this.character.root.visible = false;
    this.buddy.root.visible = false;
    this.cubeCamera.update(this.renderer, this.scene);
    this.character.root.visible = prevHero;
    this.buddy.root.visible = prevBuddy;
    this.scene.environment = this.cubeRenderTarget.texture;
  }

  public applyGraphicsQuality(): void {
    const q = this.settings.graphics;
    if (this.water) this.water.setQuality(q);
    if (this.atmosphere) this.atmosphere.setQuality(q);
    if (this.course) this.course.setQuality(q);

    if (this.isSoftwareGl) {
      this.renderer.setPixelRatio(1);
      this.renderer.shadowMap.enabled = false;
      this.scene.environment = this.baseEnvMap;
      return;
    }

    if (q === 'low') {
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1));
      this.renderer.shadowMap.enabled = false;
      this.scene.environment = this.baseEnvMap;
    } else if (q === 'medium') {
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.35));
      this.renderer.shadowMap.enabled = true;
      if (this.sunLight) {
        this.sunLight.shadow.mapSize.set(1024, 1024);
        this.sunLight.shadow.radius = 2.0;
        const d = 32;
        this.sunLight.shadow.camera.left = -d;
        this.sunLight.shadow.camera.right = d;
        this.sunLight.shadow.camera.top = d;
        this.sunLight.shadow.camera.bottom = -d;
        this.sunLight.shadow.camera.updateProjectionMatrix();
        this.sunLight.shadow.map?.dispose();
        this.sunLight.shadow.map = null;
      }
      this.scene.environment = this.baseEnvMap;
    } else {
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      this.renderer.shadowMap.enabled = true;
      if (this.sunLight) {
        this.sunLight.shadow.mapSize.set(2048, 2048);
        this.sunLight.shadow.radius = 2.8;
        const d = 28;
        this.sunLight.shadow.camera.left = -d;
        this.sunLight.shadow.camera.right = d;
        this.sunLight.shadow.camera.top = d;
        this.sunLight.shadow.camera.bottom = -d;
        this.sunLight.shadow.camera.updateProjectionMatrix();
        this.sunLight.shadow.map?.dispose();
        this.sunLight.shadow.map = null;
      }
      this.bakeReflectionProbe();
    }
    if (this.sunLight) {
      this.sunLight.castShadow = this.renderer.shadowMap.enabled;
    }
  }

  public applyWeather(mode: WeatherMode): void {
    const preset = WEATHER_OPTIONS.find((w) => w.id === mode) ?? WEATHER_OPTIONS[0];
    this.skyMat.uniforms.topColor.value.set(preset.skyTop);
    this.skyMat.uniforms.bottomColor.value.set(preset.skyHorizon);
    if (this.scene.fog instanceof THREE.Fog) {
      this.scene.fog.color.set(preset.fog);
      this.scene.fog.near = preset.fogNear;
      this.scene.fog.far = preset.fogFar;
    }
    this.sunLight.color.set(preset.sunColor);
    this.sunLight.intensity = preset.sunIntensity;
    this.hemiLight.color.set(preset.hemiSky);
    this.hemiLight.groundColor.set(preset.hemiGround);
    this.hemiLight.intensity = preset.hemiIntensity;
    this.renderer.toneMappingExposure = preset.exposure;
    this.course.emissiveMaterials.forEach((m) => {
      m.emissiveIntensity = preset.emissiveBoost;
    });
    this.rainActive = preset.rain;
    this.rainPoints.visible = preset.rain;

    // Sync water reflections & volumetric atmosphere with sky mood
    if (this.water) {
      if (mode === 'sunset') {
        this.water.setWeatherColors('#FDBA74', '#0C4A6E', '#FDE68A', '#FF9F6E');
      } else if (mode === 'twilight') {
        this.water.setWeatherColors('#2DD4BF', '#1E1B4B', '#818CF8', '#A5F3FC');
      } else if (mode === 'rain') {
        this.water.setWeatherColors('#64748B', '#1E3A5F', '#CBD5E1', '#E2E8F0');
      } else {
        this.water.setWeatherColors('#5EEAD4', '#0EA5E9', '#BAE6FD', '#FFF5CC');
      }
    }
    if (this.atmosphere) {
      if (mode === 'sunset') {
        this.atmosphere.setWeatherAtmosphere('#FFD199', 0.28, '#FFE4B5');
      } else if (mode === 'twilight') {
        this.atmosphere.setWeatherAtmosphere('#67E8F9', 0.22, '#A5F3FC');
      } else if (mode === 'rain') {
        this.atmosphere.setWeatherAtmosphere('#CBD5E1', 0.08, '#E0F2FE');
      } else {
        this.atmosphere.setWeatherAtmosphere('#FFF4C2', 0.24, '#FFF3B0');
      }
    }
    this.bakeReflectionProbe();
  }

  public updateSettings(settings: GameSettings): void {
    const prevWeather = this.settings.weather;
    const prevGraphics = this.settings.graphics;
    this.settings = { ...settings };
    this.sound.updateSettings(this.settings);
    if (prevWeather !== settings.weather) this.applyWeather(settings.weather);
    if (prevGraphics !== settings.graphics) this.applyGraphicsQuality();
  }

  public updateCharacter(config: CharacterConfig): void {
    this.characterConfig = { ...config };
    this.character.applyConfig(config);
  }

  public setCustomizePreview(active: boolean): void {
    this.previewCustomize = active;
    if (active) {
      this.previewHeroYaw = 0;
      this.previewLastTouchTime = this.worldTime;
      this.previewVictoryTimer = 0;
    } else if (this.phase === 'lobby') {
      this.cameraYaw = 0;
    }
  }

  public startRun(): void {
    this.sound.unlock();
    this.course.resetCollectibles();
    this.player = createInitialPlayerState();
    this.character.root.position.set(this.player.x, this.player.y, this.player.z);
    this.character.root.rotation.y = this.player.facingAngle;
    this.cameraYaw = 0;
    this.cameraPitch = 0.34;
    this.elapsedMs = 0;
    this.countdownTimer = 2.65;
    this.lastCountdownInt = 4;
    this.bannerMessage = null;
    this.bannerTimer = 0;
    this.phase = 'countdown';
    this.previewCustomize = false;
    this.jumpQueued = false;
    this.dashQueued = false;
    this.pushHud(true);
  }

  public respawnAtCheckpoint(): void {
    if (this.phase !== 'playing' && this.phase !== 'paused') return;
    this.player.x = this.player.respawnX;
    this.player.y = this.player.respawnY + 1.5;
    this.player.z = this.player.respawnZ;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.vz = 0;
    this.player.knockbackTimer = 0;
    this.player.dashTimer = 0;
    this.cameraYaw = 0;
    this.phase = 'playing';
    this.spawnBurst(this.player.x, this.player.y, this.player.z, 16, ['#2DD4BF', '#FFFFFF', '#FFE066'], 7);
    this.pushHud(true);
  }

  public setPaused(paused: boolean): void {
    if (paused && this.phase === 'playing') {
      this.phase = 'paused';
      this.pushHud(true);
    } else if (!paused && this.phase === 'paused') {
      this.phase = 'playing';
      this.lastFrameMs = performance.now();
      this.pushHud(true);
    }
  }

  public returnToLobby(): void {
    this.phase = 'lobby';
    this.previewCustomize = false;
    this.course.resetCollectibles();
    this.player = createInitialPlayerState();
    this.character.root.position.set(this.player.x, this.player.y, this.player.z);
    this.character.root.rotation.y = this.player.facingAngle;
    this.cameraYaw = 0;
    this.bannerMessage = null;
    this.pushHud(true);
  }

  public recenterCamera(): void {
    this.cameraYaw = 0;
    this.cameraPitch = 0.34;
    this.sound.playClick();
  }

  private spawnBurst(
    x: number,
    y: number,
    z: number,
    count: number,
    palette: string[],
    speed = 8,
    gravity = -15
  ): void {
    let spawned = 0;
    for (let i = 0; i < this.particles.length && spawned < count; i++) {
      const pt = this.particles[i];
      if (pt.active) continue;
      pt.active = true;
      pt.life = 0;
      pt.maxLife = 0.55 + Math.random() * 0.75;
      pt.x = x + (Math.random() - 0.5) * 0.5;
      pt.y = y + (Math.random() - 0.5) * 0.4;
      pt.z = z + (Math.random() - 0.5) * 0.5;
      const a = Math.random() * Math.PI * 2;
      const sp = speed * (0.35 + Math.random() * 0.75);
      pt.vx = Math.cos(a) * sp;
      pt.vy = speed * (0.45 + Math.random() * 0.9);
      pt.vz = Math.sin(a) * sp;
      pt.rx = Math.random() * Math.PI;
      pt.ry = Math.random() * Math.PI;
      pt.vrx = (Math.random() - 0.5) * 10;
      pt.vry = (Math.random() - 0.5) * 10;
      pt.scale = 0.8 + Math.random() * 0.75;
      pt.color.set(palette[Math.floor(Math.random() * palette.length)]);
      pt.gravity = gravity;
      this.particleMesh.setColorAt(i, pt.color);
      spawned += 1;
    }
    if (this.particleMesh.instanceColor) {
      this.particleMesh.instanceColor.needsUpdate = true;
    }
  }

  private updateParticles(dt: number): void {
    let anyChange = false;
    for (let i = 0; i < this.particles.length; i++) {
      const pt = this.particles[i];
      if (!pt.active) continue;
      anyChange = true;
      pt.life += dt;
      if (pt.life >= pt.maxLife) {
        pt.active = false;
        _tmpMat.makeScale(0, 0, 0);
        this.particleMesh.setMatrixAt(i, _tmpMat);
        continue;
      }
      pt.vy += pt.gravity * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.z += pt.vz * dt;
      pt.rx += pt.vrx * dt;
      pt.ry += pt.vry * dt;
      const s = pt.scale * (1 - pt.life / pt.maxLife);
      _tmpPos.set(pt.x, pt.y, pt.z);
      _tmpEuler.set(pt.rx, pt.ry, 0);
      _tmpQuat.setFromEuler(_tmpEuler);
      _tmpScale.set(s, s, s);
      _tmpMat.compose(_tmpPos, _tmpQuat, _tmpScale);
      this.particleMesh.setMatrixAt(i, _tmpMat);
    }
    if (anyChange) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
    }
  }

  private updateRain(dt: number): void {
    if (!this.rainActive) return;
    const pos = this.rainPoints.geometry.attributes.position as THREE.BufferAttribute;
    const arr = pos.array as Float32Array;
    for (let i = 0; i < arr.length; i += 3) {
      arr[i + 1] -= 32 * dt;
      arr[i] += 2.4 * dt;
      if (arr[i + 1] < -6) {
        arr[i] = this.player.x + (Math.random() - 0.5) * 44;
        arr[i + 1] = this.player.y + 18 + Math.random() * 10;
        arr[i + 2] = this.player.z + (Math.random() - 0.5) * 44;
      }
    }
    pos.needsUpdate = true;
  }

  private computeWorldInput(): { moveWorldX: number; moveWorldZ: number } {
    let localX = this.virtualInput.moveX;
    let localZ = this.virtualInput.moveZ;

    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) localX -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) localX += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) localZ += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) localZ -= 1;

    // Transform input relative to camera yaw so forward is always away from camera
    const sinY = Math.sin(this.cameraYaw);
    const cosY = Math.cos(this.cameraYaw);
    // Forward direction at yaw=0 is (0, -1). Right is (1, 0).
    const moveWorldX = localX * cosY - localZ * sinY;
    const moveWorldZ = -localX * sinY - localZ * cosY;
    return { moveWorldX, moveWorldZ };
  }

  private pushHud(force = false): void {
    const now = performance.now();
    if (!force && now - this.lastHudPushMs < 55) return;
    this.lastHudPushMs = now;

    const progressRatio = THREE.MathUtils.clamp(
      (3.5 - this.player.z) / (COURSE_TOTAL_LENGTH + 4.5),
      0,
      1
    );

    this.callbacks.onHudUpdate({
      phase: this.phase,
      countdownValue: Math.max(0, Math.ceil(this.countdownTimer)),
      elapsedMs: this.elapsedMs,
      checkpointIndex: this.player.checkpointIndex,
      totalCheckpoints: this.course.checkpoints.length,
      starsCollected: this.player.starsCollected,
      totalStars: this.course.stars.length,
      falls: this.player.falls,
      dashCooldownRatio: THREE.MathUtils.clamp(
        1 - this.player.dashCooldown / PHYSICS.DASH_COOLDOWN,
        0,
        1
      ),
      speedNormalized: Math.hypot(this.player.vx, this.player.vz) / PHYSICS.MOVE_SPEED,
      onIce: this.player.onIce,
      zoneLabel: getZoneLabel(this.player.z),
      bannerMessage: this.bannerMessage,
      progressRatio,
      result: null,
    });
  }

  private showBanner(msg: string, duration = 2.0): void {
    this.bannerMessage = msg;
    this.bannerTimer = duration;
    this.pushHud(true);
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = (): void => {
    if (this.disposed) return;

    const now = performance.now();
    const rawDt = (now - this.lastFrameMs) / 1000;
    this.lastFrameMs = now;
    const dt = Math.min(PHYSICS.MAX_DT, Math.max(0.001, rawDt));

    if (this.phase !== 'paused') {
      this.worldTime += dt;
      this.course.updateVisuals(this.worldTime, dt);
    }

    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) {
        this.bannerMessage = null;
        this.pushHud(true);
      }
    }

    // Countdown lifecycle
    if (this.phase === 'countdown') {
      this.countdownTimer -= dt;
      const currInt = Math.ceil(this.countdownTimer);
      if (currInt < this.lastCountdownInt && currInt >= 1) {
        this.lastCountdownInt = currInt;
        this.sound.playCountdown(false);
        this.pushHud(true);
      }
      if (this.countdownTimer <= 0) {
        this.phase = 'playing';
        this.sound.playCountdown(true);
        this.atmosphere.triggerEventFlash(0.65);
        this.showBanner('GO!', 0.9);
      }
    }

    // Fixed-timestep physics simulation during active gameplay
    if (this.phase === 'playing') {
      this.elapsedMs += dt * 1000;
      this.accum += dt;
      const inputVec = this.computeWorldInput();

      while (this.accum >= PHYSICS.FIXED_DT) {
        const ev = stepPlayerPhysics(
          this.player,
          this.course,
          {
            moveWorldX: inputVec.moveWorldX,
            moveWorldZ: inputVec.moveWorldZ,
            jumpPressed: this.jumpQueued,
            dashPressed: this.dashQueued,
          },
          PHYSICS.FIXED_DT
        );
        this.jumpQueued = false;
        this.dashQueued = false;

        if (ev.jumped) {
          this.sound.playJump();
          this.spawnBurst(this.player.x, this.player.y + 0.1, this.player.z, 6, ['#FFFFFF', '#FFE066'], 4.2, -9);
        }
        if (ev.dashed) {
          this.sound.playDash();
          this.spawnBurst(this.player.x, this.player.y + 0.6, this.player.z, 10, ['#FF7B29', '#FFE066', '#FFFFFF'], 6, -5);
        }
        if (ev.landedIntensity > 0) {
          this.sound.playLand(ev.landedIntensity);
          this.spawnBurst(this.player.x, this.player.y + 0.08, this.player.z, 5, ['#FFFFFF', '#FDE68A'], 3.5, -8);
        }
        if (ev.bounced) {
          this.sound.playBounce();
          this.screenShake = 0.25;
          this.spawnBurst(this.player.x, this.player.y, this.player.z, 16, ['#FFE066', '#FF4D6D', '#FFFFFF'], 9.5, -11);
        }
        if (ev.boosted) {
          this.sound.playBoost();
          this.screenShake = 0.22;
          this.atmosphere.triggerEventFlash(0.45);
          this.spawnBurst(this.player.x, this.player.y + 0.2, this.player.z, 14, ['#2DD4BF', '#FFFFFF', '#FFE066'], 8, -4);
        }
        if (ev.bumped) {
          this.sound.playBump();
          this.screenShake = 0.45;
          this.spawnBurst(this.player.x, this.player.y + 0.9, this.player.z, 12, ['#FF5A5F', '#FFD147', '#FFFFFF'], 9, -12);
        }
        if (ev.starPicked) {
          this.sound.playStar();
          this.atmosphere.triggerEventFlash(0.4);
          this.spawnBurst(
            ev.starPicked.x,
            ev.starPicked.y,
            ev.starPicked.z,
            18,
            ['#FFD147', '#FFF7B2', '#FFFFFF'],
            9,
            -8
          );
          this.showBanner(`Star ${this.player.starsCollected} / ${this.course.stars.length}`, 1.35);
        }
        if (ev.checkpointReached) {
          this.sound.playCheckpoint();
          this.atmosphere.triggerEventFlash(0.75);
          this.spawnBurst(
            ev.checkpointReached.x,
            ev.checkpointReached.y,
            ev.checkpointReached.z,
            24,
            ['#10B981', '#FFE066', '#FFFFFF'],
            10,
            -10
          );
          this.showBanner(`Checkpoint! ${ev.checkpointReached.label}`, 2.1);
        }
        if (ev.fell) {
          this.sound.playFall();
          this.showBanner('Back to Checkpoint', 1.2);
        }
        if (ev.finished) {
          this.phase = 'finished';
          this.sound.playVictory();
          this.atmosphere.triggerEventFlash(1.0);
          this.spawnBurst(
            this.player.x,
            this.player.y + 2.8,
            this.player.z,
            70,
            ['#FFD147', '#FF5A5F', '#2B9CF2', '#10B981', '#EC4899', '#FFFFFF'],
            14,
            -9
          );
          this.callbacks.onFinishRun({
            timeMs: this.elapsedMs,
            starsCollected: this.player.starsCollected,
            totalStars: this.course.stars.length,
            falls: this.player.falls,
            knockbacks: this.player.knockbacks,
            checkpointsReached: this.player.checkpointIndex,
          });
          this.pushHud(true);
          break;
        }
        this.accum -= PHYSICS.FIXED_DT;
      }
    }

    // Update character transform & expressive animation
    if (this.previewVictoryTimer > 0) {
      this.previewVictoryTimer = Math.max(0, this.previewVictoryTimer - dt);
    }
    this.character.root.position.set(this.player.x, this.player.y, this.player.z);
    if (this.phase === 'finished') {
      this.character.root.rotation.y = 0; // Face cheering camera
    } else if (this.previewCustomize) {
      // Exact CharacterPreview.cs idleSpin = 12 deg/s after spinDelay = 3s
      if (this.worldTime - this.previewLastTouchTime > 3.0) {
        this.previewHeroYaw += (12 * Math.PI / 180) * dt;
      }
      this.character.root.rotation.y = this.previewHeroYaw;
    } else if (this.phase === 'lobby') {
      // Hero stands proudly facing forward on the plaza during lobby orbit
      this.character.root.rotation.y = 0;
    } else {
      this.character.root.rotation.y = this.player.facingAngle;
    }

    // Real-time interactive Splash Lagoon water detection, ripples & SFX!
    const splashZone = this.water.findSplashZoneAt(this.player.x, this.player.y, this.player.z);
    const inWater = splashZone !== null;
    const hSpeed = Math.hypot(this.player.vx, this.player.vz);
    if (inWater && !this.wasInWater) {
      this.water.triggerRipple(this.player.x, this.player.z, this.worldTime, 1.25, splashZone.id);
      this.sound.playSplash(Math.min(1, Math.max(0.45, Math.abs(this.player.vy) / 10)));
      this.spawnBurst(
        this.player.x,
        splashZone.surfaceY + 0.1,
        this.player.z,
        16,
        ['#FFFFFF', '#BAE6FD', '#5EEAD4'],
        6.5,
        -13
      );
    } else if (inWater && hSpeed > 1.2) {
      this.waterStepCooldown -= dt;
      if (this.waterStepCooldown <= 0) {
        this.waterStepCooldown = 0.24;
        this.water.triggerRipple(this.player.x, this.player.z, this.worldTime, 0.72, splashZone.id);
        this.sound.playWaterStep();
        this.spawnBurst(
          this.player.x,
          splashZone.surfaceY + 0.05,
          this.player.z,
          4,
          ['#FFFFFF', '#BAE6FD'],
          3.2,
          -10
        );
      }
    }
    this.wasInWater = inWater;

    this.character.updateAnimation({
      dt,
      time: this.worldTime,
      speed: hSpeed,
      grounded: this.player.grounded,
      verticalVel: this.player.vy,
      dashing: this.player.dashTimer > 0,
      knockbackTimer: this.player.knockbackTimer,
      victory: this.phase === 'finished' || (this.previewCustomize && this.previewVictoryTimer > 0),
      wading: inWater,
      emote: this.characterConfig.emote,
    });

    // Update grounded contact shadow directly under player
    if (this.player.shadowY > -500) {
      this.shadowMesh.visible = true;
      this.shadowMesh.position.set(this.player.x, this.player.shadowY + 0.04, this.player.z);
      const heightAbove = Math.max(0, this.player.y - this.player.shadowY);
      const shScale = THREE.MathUtils.clamp(1.05 - heightAbove * 0.06, 0.38, 1.05);
      this.shadowMesh.scale.setScalar(shScale);
      const sMat = this.shadowMesh.material as THREE.MeshBasicMaterial;
      sMat.opacity = THREE.MathUtils.clamp(0.72 - heightAbove * 0.055, 0.16, 0.72);
    } else {
      this.shadowMesh.visible = false;
    }

    // Keep directional shadow frustum centered around player for crisp shadows everywhere
    this.sunLight.position.set(this.player.x + 28, this.player.y + 44, this.player.z + 22);
    this.sunLight.target.position.set(this.player.x, this.player.y, this.player.z - 6);

    // Camera choreography
    this.screenShake = Math.max(0, this.screenShake - dt * 1.8);
    const shakeX = this.screenShake > 0 ? (Math.random() - 0.5) * this.screenShake : 0;
    const shakeY = this.screenShake > 0 ? (Math.random() - 0.5) * this.screenShake : 0;

    let targetFov = 58;
    if (this.previewCustomize) {
      // Crisp full-body front showcase positioned slightly left so right-hand Customize drawer never overlaps hero!
      _desiredCamPos.set(this.player.x + 0.65, this.player.y + 1.32, this.player.z + 4.35);
      _lookAtPos.set(this.player.x + 0.55, this.player.y + 0.92, this.player.z);
      this.camera.position.lerp(_desiredCamPos, 1 - Math.exp(-8 * dt));
      _camTarget.lerp(_lookAtPos, 1 - Math.exp(-10 * dt));
      targetFov = 45;
    } else if (this.phase === 'lobby') {
      // Matches middle-left panel of key art: Left vertical menu + Hero & Robo-Buddy framed cleanly on pedestal with Crown Energy Portal behind!
      const orbitA = Math.sin(this.worldTime * 0.25) * 0.24;
      _desiredCamPos.set(
        Math.sin(orbitA) * 5.2 - 0.85,
        2.35 + Math.sin(this.worldTime * 0.35) * 0.18,
        this.player.z + 5.7
      );
      _lookAtPos.set(-0.35, 1.35, this.player.z - 2.2);
      this.camera.position.lerp(_desiredCamPos, 1 - Math.exp(-4.0 * dt));
      _camTarget.lerp(_lookAtPos, 1 - Math.exp(-5.0 * dt));
      targetFov = 50;
    } else if (this.phase === 'finished') {
      const a = this.worldTime * 0.7;
      _desiredCamPos.set(
        this.player.x + Math.sin(a) * 6.8,
        this.player.y + 3.4,
        this.player.z + Math.cos(a) * 6.8
      );
      _lookAtPos.set(this.player.x, this.player.y + 1.25, this.player.z);
      this.camera.position.lerp(_desiredCamPos, 1 - Math.exp(-4.5 * dt));
      _camTarget.lerp(_lookAtPos, 1 - Math.exp(-6 * dt));
      targetFov = 52;
    } else {
      // Smooth spring-damped third-person chase camera
      const horizDist = Math.cos(this.cameraPitch) * this.cameraZoom;
      const vertDist = Math.sin(this.cameraPitch) * this.cameraZoom + 1.8;
      _desiredCamPos.set(
        this.player.x + Math.sin(this.cameraYaw) * horizDist + shakeX,
        this.player.y + vertDist + shakeY,
        this.player.z + Math.cos(this.cameraYaw) * horizDist
      );
      _lookAtPos.set(this.player.x, this.player.y + 1.35, this.player.z - 1.5);
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _desiredCamPos.x, 9, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _desiredCamPos.y, 7.5, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _desiredCamPos.z, 9, dt);
      _camTarget.x = THREE.MathUtils.damp(_camTarget.x, _lookAtPos.x, 12, dt);
      _camTarget.y = THREE.MathUtils.damp(_camTarget.y, _lookAtPos.y, 10, dt);
      _camTarget.z = THREE.MathUtils.damp(_camTarget.z, _lookAtPos.z, 12, dt);

      const speed = Math.hypot(this.player.vx, this.player.vz);
      targetFov = 58 + THREE.MathUtils.clamp((speed - 8) * 1.15, 0, 12);
    }

    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 7, dt);
    this.camera.updateProjectionMatrix();
    this.camera.lookAt(_camTarget);

    // Extra periodic celebration confetti during finish
    if (this.phase === 'finished' && Math.random() < dt * 3.5) {
      this.spawnBurst(
        this.player.x + (Math.random() - 0.5) * 6,
        this.player.y + 4.5,
        this.player.z + (Math.random() - 0.5) * 4,
        12,
        ['#FFD147', '#FF5A5F', '#2B9CF2', '#10B981', '#EC4899'],
        8,
        -6
      );
    }

    // Update floating Robo-Buddy companion smoothly beside hero
    const buddyOffX = this.phase === 'lobby' || this.phase === 'finished' || this.previewCustomize ? 1.15 : 1.05;
    const buddyOffZ = this.phase === 'lobby' || this.phase === 'finished' || this.previewCustomize ? 0.35 : 0.7;
    this.buddy.root.position.x = THREE.MathUtils.damp(this.buddy.root.position.x, this.player.x + buddyOffX, 5.5, dt);
    this.buddy.root.position.y = THREE.MathUtils.damp(this.buddy.root.position.y, this.player.y + 0.92, 5.5, dt);
    this.buddy.root.position.z = THREE.MathUtils.damp(this.buddy.root.position.z, this.player.z + buddyOffZ, 5.5, dt);
    this.buddy.update(
      this.worldTime,
      dt,
      this.phase === 'finished' || (this.previewCustomize && this.previewVictoryTimer > 0)
    );

    this.updateParticles(dt);
    this.updateRain(dt);
    _sunDir.set(28, 44, 22).normalize();
    this.water.update(this.worldTime, _sunDir);
    _playerVec.set(this.player.x, this.player.y, this.player.z);
    this.atmosphere.update(this.worldTime, dt, _playerVec);

    if (this.phase === 'playing' || this.phase === 'countdown') {
      this.pushHud(false);
    }

    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    this.renderer.domElement.removeEventListener('pointerdown', this.handlePointerDown);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    window.removeEventListener('pointercancel', this.handlePointerUp);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.handleContextRestored);

    this.sound.dispose();
    this.course.dispose();
    this.water.dispose();
    this.atmosphere.dispose();
    this.character.dispose();
    this.buddy.dispose();
    this.textures.dispose();
    this.cubeRenderTarget?.dispose();
    this.baseEnvMap.dispose();
    this.pmremGenerator.dispose();
    this.shadowMesh.geometry.dispose();
    (this.shadowMesh.material as THREE.Material).dispose();
    this.particleMesh.geometry.dispose();
    (this.particleMesh.material as THREE.Material).dispose();
    this.rainPoints.geometry.dispose();
    (this.rainPoints.material as THREE.Material).dispose();
    this.skyMat.dispose();
    this.renderer.dispose();
  }
}
