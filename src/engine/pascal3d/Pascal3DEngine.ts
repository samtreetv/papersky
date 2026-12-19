// Pascal3DEngine: Full Playable Three.js PBR Architectural World + Semantic Scene Graph Compiler
// Supports standalone play & live building AND Pascal3D JSON / MCP command interop.

import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { WeatherMode } from '../../data/virginiaTrees';
import type { ColorPaletteId } from '../deckSystem';
import { sharedAdaptiveStackHub } from '../adaptiveStackGenome';
import { sharedHorizonAudioHub } from '../horizonAudioHub';
import { sharedVortexMenuHub } from '../vortexMenuKernel';
import { VortexThreeRig } from '../vortexThreeRig';
import { createPascalMaterialSet, PascalMaterialSet } from './pascalMaterials';
import {
  getLevels,
  getParentLevel,
  PascalCameraMode,
  PascalCommand,
  PascalItemKind,
  PascalItemNode,
  PascalLevelNode,
  PascalMaterialId,
  PascalRoofNode,
  PascalSceneDocument,
  PascalSlabNode,
  PascalStairNode,
  PascalToolId,
  PascalWallNode,
} from './pascalSchema';

export interface PascalEngineState {
  cameraMode: PascalCameraMode;
  tool: PascalToolId;
  activeMaterial: PascalMaterialId;
  activeItemKind: PascalItemKind;
  levelFilter: 'all' | string;
  timeOfDay: number;
  weather: WeatherMode;
  wind: number;
  palette: ColorPaletteId;
  soundEnabled: boolean;
  reducedMotion: boolean;
  selectedNodeId: string | null;
  stippleMode?: boolean;
  invert?: boolean;
}

export interface PascalRuntimeTelemetry {
  playerPos: [number, number, number];
  currentLevelName: string;
  nearbyPrompt: string | null;
  beaconsActivated: number;
  beaconsTotal: number;
  hoveredNodeName: string | null;
}

export interface PascalEngineCallbacks {
  onCommand: (cmd: PascalCommand) => void;
  onSelectNode: (nodeId: string | null) => void;
  onTelemetry: (t: PascalRuntimeTelemetry) => void;
  onCameraModeChange?: (mode: PascalCameraMode) => void;
  onNotice?: (msg: string) => void;
}

interface WallSegmentCollider {
  ax: number;
  az: number;
  bx: number;
  bz: number;
  minY: number;
  maxY: number;
  halfThick: number;
  wallId: string;
}

interface SlabSurface {
  minY: number;
  topY: number;
  polygon: [number, number][];
  cutouts?: [number, number, number, number][];
}

interface StairRamp {
  sx: number;
  sz: number;
  ex: number;
  ez: number;
  dirX: number;
  dirZ: number;
  length: number;
  halfWidth: number;
  baseY: number;
  rise: number;
}

interface DoorAnimEntry {
  wallId: string;
  openingId: string;
  hingeGroup: THREE.Group;
  worldPos: THREE.Vector3;
  targetRatio: number;
  currentRatio: number;
  hingeSign: number;
}

interface BeaconAnimEntry {
  nodeId: string;
  name: string;
  coreMesh: THREE.Mesh;
  ringOuter: THREE.Mesh;
  ringInner: THREE.Mesh;
  haloMesh: THREE.Mesh;
  worldPos: THREE.Vector3;
  activated: boolean;
  toneHz: number;
}

interface SwayTreeEntry {
  crownGroup: THREE.Group;
  phase: number;
}

function pointInPolygon2D(px: number, pz: number, poly: [number, number][]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0];
    const zi = poly[i][1];
    const xj = poly[j][0];
    const zj = poly[j][1];
    const intersect = zi > pz !== zj > pz && px < ((xj - xi) * (pz - zi)) / (zj - zi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function closestPointOnSegment2D(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number,
): { x: number; z: number; t: number; distSq: number } {
  const abx = bx - ax;
  const abz = bz - az;
  const lenSq = abx * abx + abz * abz;
  const t = lenSq > 1e-6 ? Math.max(0, Math.min(1, ((px - ax) * abx + (pz - az) * abz) / lenSq)) : 0;
  const x = ax + abx * t;
  const z = az + abz * t;
  const dx = px - x;
  const dz = pz - z;
  return { x, z, t, distSq: dx * dx + dz * dz };
}

function detectSoftwareWebGL(renderer: THREE.WebGLRenderer): boolean {
  try {
    const gl = renderer.getContext();
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    if (dbg) {
      const str = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '');
      if (/SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(str)) {
        return true;
      }
    }
  } catch {
    // ignore
  }
  return false;
}

export class Pascal3DEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private isSoftwareGl: boolean;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private pmrem: THREE.PMREMGenerator;
  private envRT: THREE.WebGLRenderTarget;
  private mats: PascalMaterialSet;

  // Lighting & Atmosphere
  private sunLight: THREE.DirectionalLight;
  private fillLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private skyMesh: THREE.Mesh;
  private skyUniforms: {
    uZenith: { value: THREE.Color };
    uHorizon: { value: THREE.Color };
    uGround: { value: THREE.Color };
    uSunDir: { value: THREE.Vector3 };
    uNight: { value: number };
    uStipple: { value: number };
    uInvert: { value: number };
  };
  private weatherPoints: THREE.Points;
  private weatherPosAttr: THREE.BufferAttribute;

  // Groups
  private terrainGroup: THREE.Group;
  private buildingGroup: THREE.Group;
  private ghostGroup: THREE.Group;
  private gridHelper: THREE.GridHelper;

  // Avatar
  private avatarGroup: THREE.Group;
  private avatarLimbs: {
    leftArm: THREE.Mesh;
    rightArm: THREE.Mesh;
    leftLeg: THREE.Mesh;
    rightLeg: THREE.Mesh;
    cloak: THREE.Mesh;
    shadow: THREE.Mesh;
  };

  // Document & Runtime State
  private doc: PascalSceneDocument;
  private state: PascalEngineState;
  private callbacks: PascalEngineCallbacks;
  private compiledDoc: PascalSceneDocument | null = null;
  private siteSignature = '';

  // Physics & Collision Data
  private wallColliders: WallSegmentCollider[] = [];
  private slabSurfaces: SlabSurface[] = [];
  private stairRamps: StairRamp[] = [];
  private doorAnims: DoorAnimEntry[] = [];
  private beaconAnims: BeaconAnimEntry[] = [];
  private swayTrees: SwayTreeEntry[] = [];
  private levelGroups = new Map<string, { group: THREE.Group; index: number }>();
  private pickableMeshes: THREE.Object3D[] = [];
  private solidCameraMeshes: THREE.Object3D[] = [];

  // Player Kinematic State
  private playerPos = new THREE.Vector3(0, 0.05, 11.8);
  private playerVel = new THREE.Vector3();
  private playerYaw = Math.PI; // Facing North (-Z) toward pavilion
  private camYaw = Math.PI;
  private camPitch = 0.24;
  private thirdPersonDist = 6.2;
  private orbitTarget = new THREE.Vector3(0, 1.8, 0);
  private orbitDist = 24;
  private orbitYaw = 0.65;
  private orbitPitch = 0.52;
  private grounded = true;
  private jumpsUsed = 0;
  private stridePhase = 0;
  private footstepTimer = 0;

  // Input & Raycasting
  private keys = new Set<string>();
  private dragging = false;
  private dragMoved = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private raycaster = new THREE.Raycaster();
  private camRaycaster = new THREE.Raycaster();
  private pointerNdc = new THREE.Vector2();
  private wallDraftStart: [number, number] | null = null;
  private hoveredNodeId: string | null = null;
  private hoveredNodeName: string | null = null;
  private vortexRig!: VortexThreeRig;
  private vortexGrabbing = false;
  private vortexWheelAccum = 0;

  // Reusable Scratch Vectors (Zero per-frame GC)
  private _v1 = new THREE.Vector3();
  private _v2 = new THREE.Vector3();
  private _v3 = new THREE.Vector3();
  private _plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private _hitPt = new THREE.Vector3();
  private _cZenith = new THREE.Color();
  private _cHorizon = new THREE.Color();
  private _cGround = new THREE.Color();
  private _cSun = new THREE.Color();

  // Audio Context for tactile footsteps / doors / resonance beacons
  private audioCtx: AudioContext | null = null;

  // Loop & Lifecycle
  private disposed = false;
  private paused = false;
  private inputPaused = false;
  private rafId = 0;
  private softwareTimer = 0;
  private lastTime = 0;
  private elapsed = 0;
  private lastTelemetrySync = 0;
  private lastTelemetryKey = '';
  private resizeObserver: ResizeObserver;

  constructor(
    container: HTMLElement,
    initialDoc: PascalSceneDocument,
    initialState: PascalEngineState,
    callbacks: PascalEngineCallbacks,
  ) {
    this.container = container;
    this.doc = initialDoc;
    this.state = { ...initialState };
    this.callbacks = callbacks;

    // 1. Renderer setup with Software-WebGL safety
    const probeCanvas = document.createElement('canvas');
    let softGl = false;
    try {
      const testGl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
      if (testGl) {
        const dbg = testGl.getExtension('WEBGL_debug_renderer_info');
        if (dbg) {
          const str = String(testGl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '');
          softGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(str);
        }
      }
    } catch {
      softGl = false;
    }

    this.renderer = new THREE.WebGLRenderer({
      antialias: !softGl,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true,
    });
    this.isSoftwareGl = softGl || detectSoftwareWebGL(this.renderer);

    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
    );

    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    this.renderer.setSize(w, h, false);
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.outline = 'none';
    this.renderer.domElement.tabIndex = 0;
    container.appendChild(this.renderer.domElement);

    // 2. Scene, Camera & Procedural RoomEnvironment IBL (kept on all GPUs!)
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2('#c6d9e8', 0.0095);

    this.camera = new THREE.PerspectiveCamera(54, w / h, 0.12, 320);

    this.pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envRT = this.pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRT.texture;

    // 2b. Native 3D Kinetic Card Vortex Rig (Zero-Container Spatial Menu)
    this.vortexRig = new VortexThreeRig(this.renderer.capabilities.getMaxAnisotropy());
    this.scene.add(this.vortexRig.mesh);

    // 3. Procedural PBR Materials
    this.mats = createPascalMaterialSet(this.renderer, this.isSoftwareGl);

    // 4. Three-Point Architectural Lighting
    this.hemiLight = new THREE.HemisphereLight('#c8e2ff', '#7a6c5a', 0.72);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight('#fff2da', 2.2);
    this.sunLight.position.set(22, 28, 18);
    if (!this.isSoftwareGl) {
      this.sunLight.castShadow = true;
      this.sunLight.shadow.mapSize.set(2048, 2048);
      this.sunLight.shadow.camera.near = 2;
      this.sunLight.shadow.camera.far = 95;
      const d = 26;
      this.sunLight.shadow.camera.left = -d;
      this.sunLight.shadow.camera.right = d;
      this.sunLight.shadow.camera.top = d;
      this.sunLight.shadow.camera.bottom = -d;
      this.sunLight.shadow.bias = -0.00035;
      this.sunLight.shadow.normalBias = 0.032;
      this.sunLight.shadow.radius = 2.6;
    }
    this.scene.add(this.sunLight);

    // Cool opposite fill / rim directional light to prevent muddy shadows
    this.fillLight = new THREE.DirectionalLight('#8cb8e8', 0.55);
    this.fillLight.position.set(-18, 12, -16);
    this.scene.add(this.fillLight);

    // 5. Procedural Gradient Sky Dome
    this.skyUniforms = {
      uZenith: { value: new THREE.Color('#3e77b8') },
      uHorizon: { value: new THREE.Color('#cfe0ec') },
      uGround: { value: new THREE.Color('#8e897b') },
      uSunDir: { value: new THREE.Vector3(0.5, 0.65, 0.45).normalize() },
      uNight: { value: 0 },
      uStipple: { value: initialState.stippleMode ? 1 : 0 },
      uInvert: { value: initialState.invert ? 1 : 0 },
    };
    const skyGeo = new THREE.SphereGeometry(220, 28, 18);
    const skyMat = new THREE.ShaderMaterial({
      uniforms: this.skyUniforms,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      vertexShader: `
        varying vec3 vWorldDir;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldDir = normalize(position);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uZenith;
        uniform vec3 uHorizon;
        uniform vec3 uGround;
        uniform vec3 uSunDir;
        uniform float uNight;
        uniform float uStipple;
        uniform float uInvert;
        varying vec3 vWorldDir;
        float hash31(vec3 p) {
          p = fract(p * 0.3183099 + 0.1);
          p *= 17.0;
          return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
        }
        void main() {
          vec3 d = normalize(vWorldDir);
          float h = d.y;
          if (uStipple > 0.5) {
            vec3 mist = uInvert > 0.5 ? vec3(0.075, 0.078, 0.102) : vec3(0.953, 0.941, 0.910);
            float az = fract(atan(d.z, d.x) / 6.2831853 + 0.5);
            vec3 c1 = vec3(0.14, 0.36, 0.78);
            vec3 c2 = vec3(0.12, 0.62, 0.44);
            vec3 c3 = vec3(0.96, 0.80, 0.16);
            vec3 c4 = vec3(0.93, 0.36, 0.56);
            vec3 prism = az < 0.28
              ? mix(c1, c2, az / 0.28)
              : (az < 0.55
                  ? mix(c2, c3, (az - 0.28) / 0.27)
                  : (az < 0.80 ? mix(c3, c4, (az - 0.55) / 0.25) : mix(c4, c1, (az - 0.80) / 0.20)));
            float bandMask = smoothstep(-0.04, 0.42, h) * (1.0 - smoothstep(0.45, 0.95, h)) + smoothstep(0.02, -0.35, h) * 0.7;
            float ig = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy * 0.75), vec2(0.06711056, 0.00583715))));
            float dotHit = step(ig, clamp(bandMask * 0.82, 0.04, 0.86));
            vec3 wash = mix(mist, prism, bandMask * 0.38);
            vec3 finalCol = mix(wash, prism, dotHit * bandMask * 0.48);
            gl_FragColor = vec4(finalCol, 1.0);
            return;
          }
          vec3 col = h >= 0.0
            ? mix(uHorizon, uZenith, pow(clamp(h, 0.0, 1.0), 0.58))
            : mix(uHorizon, uGround, clamp(-h * 2.2, 0.0, 1.0));
          float sunAmt = max(0.0, dot(d, normalize(uSunDir)));
          col += vec3(1.0, 0.92, 0.76) * pow(sunAmt, 36.0) * (1.0 - uNight * 0.8) * 0.45;
          col += vec3(1.0, 0.97, 0.88) * smoothstep(0.9965, 0.9992, sunAmt) * (1.0 - uNight * 0.75) * 0.9;
          if (uNight > 0.15 && h > 0.08) {
            float star = step(0.995, hash31(floor(d * 180.0)));
            col += vec3(0.85, 0.92, 1.0) * star * uNight * smoothstep(0.08, 0.35, h) * 0.75;
          }
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.skyMesh = new THREE.Mesh(skyGeo, skyMat);
    this.scene.add(this.skyMesh);

    // 6. Weather Particle Layer (Rain / Snow / Mist motes)
    const particleCount = this.isSoftwareGl ? 220 : 620;
    const pArr = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i++) {
      pArr[i * 3] = (Math.random() - 0.5) * 46;
      pArr[i * 3 + 1] = Math.random() * 18;
      pArr[i * 3 + 2] = (Math.random() - 0.5) * 46;
    }
    const pGeo = new THREE.BufferGeometry();
    this.weatherPosAttr = new THREE.BufferAttribute(pArr, 3);
    pGeo.setAttribute('position', this.weatherPosAttr);
    const pMat = new THREE.PointsMaterial({
      color: '#eef6ff',
      size: 0.14,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.weatherPoints = new THREE.Points(pGeo, pMat);
    this.scene.add(this.weatherPoints);

    // 7. World Containers & Architectural Edit Grid
    this.terrainGroup = new THREE.Group();
    this.buildingGroup = new THREE.Group();
    this.ghostGroup = new THREE.Group();
    this.scene.add(this.terrainGroup, this.buildingGroup, this.ghostGroup);

    this.gridHelper = new THREE.GridHelper(32, 64, '#f3c978', '#7fa1b8');
    const gridMat = this.gridHelper.material as THREE.Material;
    gridMat.transparent = true;
    gridMat.opacity = 0.24;
    this.gridHelper.position.y = 0.03;
    this.gridHelper.visible = false;
    this.scene.add(this.gridHelper);

    // 8. Articulated 6-Part Explorer Avatar (for Third-Person / Orbit / Plan)
    const av = this.buildExplorerAvatar();
    this.avatarGroup = av.group;
    this.avatarLimbs = av.limbs;
    this.scene.add(this.avatarGroup);

    // 9. Compile Initial Pascal3D Document & Place Player at Spawn
    this.rebuildTerrainIfNeeded();
    this.rebuildBuildingFromDocument();
    this.resetSpawn();
    this.applyAtmosphere();

    // 10. Bind DOM Events
    this.bindEvents();

    // 11. ResizeObserver
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    // 12. Start Render Loop
    this.lastTime = performance.now();
    this.scheduleNextFrame();
  }

  private buildExplorerAvatar() {
    const group = new THREE.Group();

    // Grounded contact shadow disc
    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.46, 20),
      new THREE.MeshBasicMaterial({
        color: '#090b0e',
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
      }),
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.025;
    group.add(shadow);

    // Legs
    const legGeo = new THREE.CapsuleGeometry(0.085, 0.44, 4, 8);
    const leftLeg = new THREE.Mesh(legGeo, this.mats.materials.slate);
    leftLeg.position.set(-0.14, 0.38, 0);
    leftLeg.castShadow = !this.isSoftwareGl;
    const rightLeg = new THREE.Mesh(legGeo, this.mats.materials.slate);
    rightLeg.position.set(0.14, 0.38, 0);
    rightLeg.castShadow = !this.isSoftwareGl;
    group.add(leftLeg, rightLeg);

    // Tapered architectural cloak / torso
    const cloak = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.31, 0.78, 12),
      this.mats.avatarCloak,
    );
    cloak.position.set(0, 1.0, 0);
    cloak.castShadow = !this.isSoftwareGl;
    group.add(cloak);

    // Bronze collar / shoulder mantle
    const mantle = new THREE.Mesh(
      new THREE.TorusGeometry(0.19, 0.045, 8, 16),
      this.mats.avatarAccent,
    );
    mantle.rotation.x = Math.PI / 2;
    mantle.position.set(0, 1.36, 0);
    group.add(mantle);

    // Arms
    const armGeo = new THREE.CapsuleGeometry(0.065, 0.38, 4, 8);
    const leftArm = new THREE.Mesh(armGeo, this.mats.avatarCloak);
    leftArm.position.set(-0.27, 1.04, 0);
    leftArm.castShadow = !this.isSoftwareGl;
    const rightArm = new THREE.Mesh(armGeo, this.mats.avatarCloak);
    rightArm.position.set(0.27, 1.04, 0);
    rightArm.castShadow = !this.isSoftwareGl;
    group.add(leftArm, rightArm);

    // Head + architectural hat brim
    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.165, 14, 12),
      this.mats.materials.travertine,
    );
    head.position.set(0, 1.56, 0);
    head.castShadow = !this.isSoftwareGl;
    group.add(head);

    const brim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.28, 0.05, 14),
      this.mats.avatarAccent,
    );
    brim.position.set(0, 1.67, 0);
    brim.castShadow = !this.isSoftwareGl;
    group.add(brim);

    return {
      group,
      limbs: { leftArm, rightArm, leftLeg, rightLeg, cloak, shadow },
    };
  }

  private terrainHeightAt(x: number, z: number): number {
    const site = this.doc.nodes[this.doc.rootId];
    const seed = site?.type === 'site' ? site.terrainSeed : 17;
    const amp = site?.type === 'site' ? site.terrainAmplitude : 3.2;
    const dist = Math.hypot(x, z);
    // Keep a gently graded flat architectural terrace pad inside radius 15m
    const blend = THREE.MathUtils.smoothstep(dist, 14.5, 36);
    if (blend <= 0.001) return -0.18;
    const h1 = Math.sin(x * 0.055 + seed * 0.7) * Math.cos(z * 0.05 - seed * 0.4);
    const h2 = Math.sin((x + z) * 0.028 + seed) * 0.65;
    const h3 = Math.cos((x - z) * 0.09 - seed * 0.3) * 0.25;
    const rise = Math.max(0, (dist - 24) * 0.08);
    return -0.18 + blend * ((h1 + h2 + h3) * amp + rise);
  }

  private rebuildTerrainIfNeeded(): void {
    const site = this.doc.nodes[this.doc.rootId];
    const stippleOn = Boolean(this.state.stippleMode);
    const invertOn = Boolean(this.state.invert);
    const sig =
      site?.type === 'site'
        ? `${site.terrainSeed}_${site.terrainAmplitude}_${site.biome}_${stippleOn ? 1 : 0}_${invertOn ? 1 : 0}`
        : `default_${stippleOn ? 1 : 0}_${invertOn ? 1 : 0}`;
    if (sig === this.siteSignature) return;
    this.siteSignature = sig;

    this.disposeGroupChildren(this.terrainGroup);

    const biome = site?.type === 'site' ? site.biome : 'blue-ridge';
    const geo = new THREE.PlaneGeometry(180, 180, 72, 72);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(pos.count * 3);

    const cLow = new THREE.Color(
      biome === 'limestone-cliff' ? '#b89c78' : biome === 'alpine-meadow' ? '#5e7e56' : '#4a6847',
    );
    const cMid = new THREE.Color(
      biome === 'limestone-cliff' ? '#9c8264' : biome === 'alpine-meadow' ? '#496b4d' : '#3a5743',
    );
    const cHigh = new THREE.Color(
      biome === 'limestone-cliff' ? '#7b6c5c' : biome === 'alpine-meadow' ? '#7d8a86' : '#536878',
    );
    const tmp = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const y = this.terrainHeightAt(x, z);
      pos.setY(i, y);

      const t = THREE.MathUtils.clamp((y + 1.2) / 9.5, 0, 1);
      if (t < 0.5) tmp.copy(cLow).lerp(cMid, t * 2);
      else tmp.copy(cMid).lerp(cHigh, (t - 0.5) * 2);
      colors[i * 3] = tmp.r;
      colors[i * 3 + 1] = tmp.g;
      colors[i * 3 + 2] = tmp.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();

    const terrainMat = stippleOn
      ? new THREE.ShaderMaterial({
          uniforms: {
            uInvert: { value: invertOn ? 1 : 0 },
          },
          vertexShader: `
            varying vec3 vWorldPos;
            varying vec3 vNormalDir;
            void main() {
              vec4 wp = modelMatrix * vec4(position, 1.0);
              vWorldPos = wp.xyz;
              vNormalDir = normalize(mat3(modelMatrix) * normal);
              gl_Position = projectionMatrix * viewMatrix * wp;
            }
          `,
          fragmentShader: `
            uniform float uInvert;
            varying vec3 vWorldPos;
            varying vec3 vNormalDir;
            void main() {
              vec3 mist = uInvert > 0.5 ? vec3(0.075, 0.078, 0.102) : vec3(0.953, 0.941, 0.910);
              float dist = length(vWorldPos.xz);
              float ang = fract(atan(vWorldPos.z, vWorldPos.x) / 6.2831853 + 0.5);
              float elev = clamp((vWorldPos.y + 1.0) / 8.5, 0.0, 1.0);
              // Chromatic mountain washes (rose-magenta, saffron-gold, emerald-meadow, cobalt-shadow)
              vec3 cRose = vec3(0.92, 0.34, 0.54);
              vec3 cSaff = vec3(0.96, 0.80, 0.16);
              vec3 cEmer = vec3(0.11, 0.60, 0.40);
              vec3 cCob  = vec3(0.14, 0.34, 0.76);
              vec3 slopeHue = ang < 0.25
                ? mix(cRose, cSaff, ang / 0.25)
                : (ang < 0.5
                    ? mix(cSaff, cEmer, (ang - 0.25) / 0.25)
                    : (ang < 0.75 ? mix(cEmer, cCob, (ang - 0.5) / 0.25) : mix(cCob, cRose, (ang - 0.75) / 0.25)));
              float sunSlope = clamp(dot(normalize(vNormalDir), normalize(vec3(0.45, 0.82, 0.35))) * 0.5 + 0.5, 0.0, 1.0);
              float igA = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy * 0.78), vec2(0.06711056, 0.00583715))));
              float igB = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy * 1.18) + vec2(11.0, 23.0), vec2(0.06711056, 0.00583715))));
              float clearCourtyard = 1.0 - smoothstep(10.0, 24.0, dist);
              float mistFade = clamp(smoothstep(14.0, 74.0, dist) * 0.78 + clearCourtyard * 0.55 + elev * 0.28, 0.0, 0.94);
              float cov = clamp((1.0 - mistFade) * 0.92 + (1.0 - sunSlope) * 0.35, 0.05, 0.95);
              float dotHit = step(igA, cov) * 0.75 + step(igB, cov * 0.58) * 0.24;
              vec3 basePaper = mix(mist, slopeHue, (1.0 - mistFade) * 0.34);
              vec3 col = mix(basePaper, slopeHue, clamp(dotHit * (1.0 - mistFade * 0.55), 0.0, 1.0));
              gl_FragColor = vec4(col, 1.0);
            }
          `,
        })
      : new THREE.MeshStandardMaterial({
          vertexColors: true,
          roughness: 0.92,
          metalness: 0.02,
          envMapIntensity: 0.55,
        });
    const terrainMesh = new THREE.Mesh(geo, terrainMat);
    terrainMesh.receiveShadow = !this.isSoftwareGl && !stippleOn;
    this.terrainGroup.add(terrainMesh);

    // Instanced Perimeter Woodland Grove (grounded cleanly onto terrain!)
    const treeCount = this.isSoftwareGl ? 60 : 120;
    const trunkGeo = new THREE.CylinderGeometry(0.16, 0.28, 2.2, 6);
    trunkGeo.translate(0, 1.1, 0);
    const crownGeo = new THREE.ConeGeometry(1.45, 4.4, 7);
    crownGeo.translate(0, 3.8, 0);

    const trunkInst = new THREE.InstancedMesh(trunkGeo, this.mats.bark, treeCount);
    const stippleCrownMat = stippleOn
      ? new THREE.MeshBasicMaterial({ color: '#2154b8' })
      : biome === 'limestone-cliff'
        ? this.mats.materials.cedar
        : this.mats.foliagePrimary;
    const crownInst = new THREE.InstancedMesh(crownGeo, stippleCrownMat, treeCount);
    if (stippleOn) {
      const stippleTreePalette = [
        new THREE.Color('#1f4ba8'),
        new THREE.Color('#1a8c62'),
        new THREE.Color('#e85686'),
        new THREE.Color('#f0b624'),
        new THREE.Color('#2c64c4'),
      ];
      for (let c = 0; c < treeCount; c++) {
        crownInst.setColorAt(c, stippleTreePalette[c % stippleTreePalette.length]);
      }
      if (crownInst.instanceColor) crownInst.instanceColor.needsUpdate = true;
    }
    trunkInst.castShadow = !this.isSoftwareGl;
    crownInst.castShadow = !this.isSoftwareGl;
    crownInst.receiveShadow = !this.isSoftwareGl;

    const dummy = new THREE.Object3D();
    const seed = site?.type === 'site' ? site.terrainSeed : 17;
    let placed = 0;
    for (let i = 0; i < treeCount * 2 && placed < treeCount; i++) {
      const angle = ((i * 2.39996 + seed) % (Math.PI * 2));
      const radius = 17.5 + ((i * 37.3 + seed * 11) % 48);
      const tx = Math.cos(angle) * radius;
      const tz = Math.sin(angle) * radius;
      // Keep south approach corridor open so view of architecture is framed cleanly
      if (tz > 10 && Math.abs(tx) < 8) continue;
      const ty = this.terrainHeightAt(tx, tz);
      const s = 0.75 + ((i * 17) % 100) / 115;
      dummy.position.set(tx, ty - 0.15, tz);
      dummy.rotation.set(0, angle * 1.7, 0);
      dummy.scale.set(s, s * (0.9 + ((i * 13) % 40) / 100), s);
      dummy.updateMatrix();
      trunkInst.setMatrixAt(placed, dummy.matrix);
      crownInst.setMatrixAt(placed, dummy.matrix);
      placed++;
    }
    trunkInst.count = placed;
    crownInst.count = placed;
    trunkInst.instanceMatrix.needsUpdate = true;
    crownInst.instanceMatrix.needsUpdate = true;
    this.terrainGroup.add(trunkInst, crownInst);
  }

  private disposeGroupChildren(group: THREE.Group): void {
    group.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.LineSegments) {
        obj.geometry.dispose();
        // Do NOT dispose shared PBR materials from this.mats; only dispose ad-hoc materials
        const mat = obj.material;
        const isShared = (m: THREE.Material) =>
          Object.values(this.mats.materials).includes(m as THREE.MeshStandardMaterial) ||
          m === this.mats.glass ||
          m === this.mats.water ||
          m === this.mats.foliagePrimary ||
          m === this.mats.foliageSecondary ||
          m === this.mats.bark ||
          m === this.mats.beaconIdle ||
          m === this.mats.beaconActive ||
          m === this.mats.lanternGlow ||
          m === this.mats.avatarCloak ||
          m === this.mats.avatarAccent;
        if (Array.isArray(mat)) {
          mat.forEach((m) => {
            if (!isShared(m)) m.dispose();
          });
        } else if (mat && !isShared(mat)) {
          mat.dispose();
        }
      }
    });
    while (group.children.length > 0) {
      group.remove(group.children[0]);
    }
  }

  private isVisibleInHierarchy(obj: THREE.Object3D): boolean {
    let cur: THREE.Object3D | null = obj;
    while (cur) {
      if (!cur.visible) return false;
      cur = cur.parent;
    }
    return true;
  }

  private rebuildBuildingFromDocument(): void {
    if (this.doc === this.compiledDoc) return;
    this.compiledDoc = this.doc;

    // Preserve smooth door hinge ratios across rebuilds
    const prevDoorRatios = new Map<string, number>();
    for (const d of this.doorAnims) {
      prevDoorRatios.set(`${d.wallId}:${d.openingId}`, d.currentRatio);
    }

    this.disposeGroupChildren(this.buildingGroup);
    this.wallColliders = [];
    this.slabSurfaces = [];
    this.stairRamps = [];
    this.doorAnims = [];
    this.beaconAnims = [];
    this.swayTrees = [];
    this.levelGroups.clear();
    this.pickableMeshes = [];
    this.solidCameraMeshes = [];

    const levels = getLevels(this.doc);
    let lanternLightBudget = this.isSoftwareGl ? 2 : 5;

    for (const lvl of levels) {
      const lvlGroup = new THREE.Group();
      lvlGroup.name = lvl.id;
      lvlGroup.position.y = lvl.elevation;
      this.buildingGroup.add(lvlGroup);
      this.levelGroups.set(lvl.id, { group: lvlGroup, index: lvl.index });

      for (const childId of lvl.children) {
        const node = this.doc.nodes[childId];
        if (!node || node.visible === false) continue;

        if (node.type === 'slab') {
          this.buildSlabMesh(node, lvl, lvlGroup);
        } else if (node.type === 'wall') {
          this.buildWallMesh(node, lvl, lvlGroup, prevDoorRatios);
        } else if (node.type === 'stair') {
          this.buildStairMesh(node, lvl, lvlGroup);
        } else if (node.type === 'roof') {
          this.buildRoofMesh(node, lvl, lvlGroup);
        } else if (node.type === 'item') {
          const usedLight = this.buildItemMesh(node, lvl, lvlGroup, lanternLightBudget > 0);
          if (usedLight) lanternLightBudget--;
        }
      }
    }

    this.applyLevelCutaway();
  }

  private buildSlabMesh(node: PascalSlabNode, lvl: PascalLevelNode, parent: THREE.Group): void {
    if (node.polygon.length < 3) return;
    const shape = new THREE.Shape();
    shape.moveTo(node.polygon[0][0], -node.polygon[0][1]);
    for (let i = 1; i < node.polygon.length; i++) {
      shape.lineTo(node.polygon[i][0], -node.polygon[i][1]);
    }
    shape.closePath();

    if (node.cutouts) {
      for (const [minX, minZ, maxX, maxZ] of node.cutouts) {
        const hole = new THREE.Path();
        hole.moveTo(minX, -minZ);
        hole.lineTo(maxX, -minZ);
        hole.lineTo(maxX, -maxZ);
        hole.lineTo(minX, -maxZ);
        hole.closePath();
        shape.holes.push(hole);
      }
    }

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: node.thickness,
      bevelEnabled: true,
      bevelSegments: 1,
      steps: 1,
      bevelSize: 0.02,
      bevelThickness: 0.02,
    });
    // ExtrudeGeometry extrudes along +Z; rotating X by -PI/2 maps shape Y -> -Z and depth Z -> +Y
    geo.rotateX(-Math.PI / 2);
    // Align top of slab cleanly with level elevation (y = 0 in level local space)
    geo.translate(0, -node.thickness, 0);

    const mesh = new THREE.Mesh(geo, this.mats.materials[node.material] ?? this.mats.materials.travertine);
    mesh.castShadow = !this.isSoftwareGl;
    mesh.receiveShadow = !this.isSoftwareGl;
    mesh.userData = { nodeId: node.id, nodeType: 'slab', nodeName: node.name };
    parent.add(mesh);
    this.pickableMeshes.push(mesh);
    this.solidCameraMeshes.push(mesh);

    // Architectural bronze drip-edge trim around slab perimeter
    const edges = new THREE.EdgesGeometry(geo, 32);
    const line = new THREE.LineSegments(
      edges,
      new THREE.LineBasicMaterial({ color: '#3b332c', transparent: true, opacity: 0.35 }),
    );
    parent.add(line);

    this.slabSurfaces.push({
      minY: lvl.elevation - node.thickness,
      topY: lvl.elevation,
      polygon: node.polygon,
      cutouts: node.cutouts,
    });
  }

  private buildRoofMesh(node: PascalRoofNode, lvl: PascalLevelNode, parent: THREE.Group): void {
    if (node.polygon.length < 3) return;
    const shape = new THREE.Shape();
    shape.moveTo(node.polygon[0][0], -node.polygon[0][1]);
    for (let i = 1; i < node.polygon.length; i++) {
      shape.lineTo(node.polygon[i][0], -node.polygon[i][1]);
    }
    shape.closePath();

    if (node.oculus) {
      const [cx, cz, w, d] = node.oculus;
      const hole = new THREE.Path();
      hole.moveTo(cx - w / 2, -(cz - d / 2));
      hole.lineTo(cx + w / 2, -(cz - d / 2));
      hole.lineTo(cx + w / 2, -(cz + d / 2));
      hole.lineTo(cx - w / 2, -(cz + d / 2));
      hole.closePath();
      shape.holes.push(hole);
    }

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: node.thickness,
      bevelEnabled: true,
      bevelSegments: 1,
      steps: 1,
      bevelSize: 0.025,
      bevelThickness: 0.025,
    });
    geo.rotateX(-Math.PI / 2);
    geo.translate(0, lvl.height, 0);

    const mesh = new THREE.Mesh(geo, this.mats.materials[node.material] ?? this.mats.materials.slate);
    mesh.castShadow = !this.isSoftwareGl;
    mesh.receiveShadow = !this.isSoftwareGl;
    mesh.userData = { nodeId: node.id, nodeType: 'roof', nodeName: node.name };
    parent.add(mesh);
    this.pickableMeshes.push(mesh);
    this.solidCameraMeshes.push(mesh);

    // Underside warm cedar soffit liner aligned identically to roof (no Z-mirroring!)
    const soffitGeo = new THREE.ShapeGeometry(shape);
    soffitGeo.rotateX(-Math.PI / 2);
    const idx = soffitGeo.getIndex();
    if (idx) {
      const arr = idx.array as Uint16Array | Uint32Array;
      for (let i = 0; i < arr.length; i += 3) {
        const tmp = arr[i + 1];
        arr[i + 1] = arr[i + 2];
        arr[i + 2] = tmp;
      }
      idx.needsUpdate = true;
    }
    soffitGeo.computeVertexNormals();
    soffitGeo.translate(0, lvl.height - 0.015, 0);
    const soffit = new THREE.Mesh(soffitGeo, this.mats.materials.cedar);
    soffit.receiveShadow = !this.isSoftwareGl;
    parent.add(soffit);
  }

  private buildWallMesh(
    node: PascalWallNode,
    lvl: PascalLevelNode,
    parent: THREE.Group,
    prevDoorRatios: Map<string, number>,
  ): void {
    const dx = node.end[0] - node.start[0];
    const dz = node.end[1] - node.start[1];
    const len = Math.hypot(dx, dz);
    if (len < 0.15) return;

    const angle = Math.atan2(-dz, dx);
    const wallGroup = new THREE.Group();
    wallGroup.position.set(node.start[0], 0, node.start[1]);
    wallGroup.rotation.y = angle;
    parent.add(wallGroup);

    // 2D wall elevation shape with real boolean holes for doors & windows
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.lineTo(len, 0);
    shape.lineTo(len, node.height);
    shape.lineTo(0, node.height);
    shape.closePath();

    const validOpenings = node.openings
      .filter((op) => op.offset >= 0.05 && op.offset + op.width <= len - 0.05)
      .sort((a, b) => a.offset - b.offset);

    for (const op of validOpenings) {
      const y0 = Math.max(0.005, op.sill);
      const y1 = Math.min(node.height - 0.08, op.sill + op.height);
      if (y1 - y0 < 0.2) continue;
      const hole = new THREE.Path();
      hole.moveTo(op.offset, y0);
      hole.lineTo(op.offset + op.width, y0);
      hole.lineTo(op.offset + op.width, y1);
      hole.lineTo(op.offset, y1);
      hole.closePath();
      shape.holes.push(hole);
    }

    const wallGeo = new THREE.ExtrudeGeometry(shape, {
      depth: node.thickness,
      bevelEnabled: true,
      bevelSegments: 1,
      steps: 1,
      bevelSize: 0.014,
      bevelThickness: 0.014,
    });
    // Center wall thickness along local Z=0
    wallGeo.translate(0, 0, -node.thickness * 0.5);

    const wallMesh = new THREE.Mesh(
      wallGeo,
      this.mats.materials[node.material] ?? this.mats.materials.travertine,
    );
    wallMesh.castShadow = !this.isSoftwareGl;
    wallMesh.receiveShadow = !this.isSoftwareGl;
    wallMesh.userData = {
      nodeId: node.id,
      nodeType: 'wall',
      nodeName: node.name,
    };
    wallGroup.add(wallMesh);
    this.pickableMeshes.push(wallMesh);
    this.solidCameraMeshes.push(wallMesh);

    // Build recessed bronze frames, window glazing, sills, and interactive hinged doors
    const frameDepth = node.thickness + 0.05;
    const jambW = 0.065;

    for (const op of validOpenings) {
      const y0 = op.sill;
      const y1 = Math.min(node.height - 0.08, op.sill + op.height);
      const oh = y1 - y0;
      const cx = op.offset + op.width * 0.5;

      // Jambs & Header
      const leftJamb = new THREE.Mesh(
        new THREE.BoxGeometry(jambW, oh, frameDepth),
        this.mats.materials.bronze,
      );
      leftJamb.position.set(op.offset + jambW * 0.5, y0 + oh * 0.5, 0);
      const rightJamb = new THREE.Mesh(
        new THREE.BoxGeometry(jambW, oh, frameDepth),
        this.mats.materials.bronze,
      );
      rightJamb.position.set(op.offset + op.width - jambW * 0.5, y0 + oh * 0.5, 0);
      const header = new THREE.Mesh(
        new THREE.BoxGeometry(op.width, jambW, frameDepth),
        this.mats.materials.bronze,
      );
      header.position.set(cx, y1 - jambW * 0.5, 0);
      wallGroup.add(leftJamb, rightJamb, header);

      if (op.kind === 'window') {
        // Projecting architectural sill
        const sill = new THREE.Mesh(
          new THREE.BoxGeometry(op.width + 0.08, 0.075, frameDepth + 0.08),
          this.mats.materials.slate,
        );
        sill.position.set(cx, y0 + 0.03, 0);
        wallGroup.add(sill);

        // Glass pane
        const pane = new THREE.Mesh(
          new THREE.PlaneGeometry(op.width - jambW * 1.6, oh - jambW * 1.4),
          this.mats.glass,
        );
        pane.position.set(cx, y0 + oh * 0.5, 0);
        wallGroup.add(pane);

        // Slim vertical mullion on wide picture windows
        if (op.width >= 3.2) {
          const mullion = new THREE.Mesh(
            new THREE.BoxGeometry(0.045, oh - jambW, frameDepth * 0.6),
            this.mats.materials.bronze,
          );
          mullion.position.set(cx, y0 + oh * 0.5, 0);
          wallGroup.add(mullion);
        }
      } else {
        // Hinged pivot door leaf
        const leafW = op.width - jambW * 2;
        const leafH = oh - jambW;
        const hingeRight = op.hinge === 'right';
        const hingeX = hingeRight ? op.offset + op.width - jambW : op.offset + jambW;
        const hingeGroup = new THREE.Group();
        hingeGroup.position.set(hingeX, y0, 0);
        wallGroup.add(hingeGroup);

        const leaf = new THREE.Mesh(
          new THREE.BoxGeometry(leafW, leafH, 0.07),
          this.mats.materials.cedar,
        );
        leaf.position.set(hingeRight ? -leafW * 0.5 : leafW * 0.5, leafH * 0.5, 0);
        leaf.castShadow = !this.isSoftwareGl;
        leaf.receiveShadow = !this.isSoftwareGl;
        leaf.userData = {
          nodeId: node.id,
          nodeType: 'door',
          openingId: op.id,
          nodeName: `${node.name} Door`,
        };
        hingeGroup.add(leaf);
        this.pickableMeshes.push(leaf);

        // Brushed bronze vertical pull handle on both sides
        const handleX = hingeRight ? -leafW * 0.84 : leafW * 0.84;
        const handle = new THREE.Mesh(
          new THREE.CylinderGeometry(0.018, 0.018, 0.52, 8),
          this.mats.materials.bronze,
        );
        handle.position.set(handleX, 1.08, 0.065);
        const handleBack = handle.clone();
        handleBack.position.z = -0.065;
        hingeGroup.add(handle, handleBack);

        // World position of doorway center for proximity prompt & E-key interaction
        const cosA = Math.cos(angle);
        const sinA = Math.sin(angle);
        const wx = node.start[0] + cosA * cx;
        const wz = node.start[1] - sinA * cx;
        const targetRatio = op.openRatio ?? 0;
        const key = `${node.id}:${op.id}`;
        const currentRatio = prevDoorRatios.get(key) ?? targetRatio;
        const hingeSign = hingeRight ? -1 : 1;
        hingeGroup.rotation.y = currentRatio * 1.48 * hingeSign;

        this.doorAnims.push({
          wallId: node.id,
          openingId: op.id,
          hingeGroup,
          worldPos: new THREE.Vector3(wx, lvl.elevation + 1.2, wz),
          targetRatio,
          currentRatio,
          hingeSign,
        });
      }
    }

    // Build solid wall AABB colliders split around OPEN doors so player walks cleanly through open doors!
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);
    const openDoorIntervals: [number, number][] = validOpenings
      .filter((op) => op.kind === 'door' && (op.openRatio ?? 0) > 0.32)
      .map((op) => [op.offset + 0.08, op.offset + op.width - 0.08]);

    let cursor = 0;
    const pushSeg = (s0: number, s1: number) => {
      if (s1 - s0 < 0.08) return;
      this.wallColliders.push({
        ax: node.start[0] + cosA * s0,
        az: node.start[1] - sinA * s0,
        bx: node.start[0] + cosA * s1,
        bz: node.start[1] - sinA * s1,
        minY: lvl.elevation,
        maxY: lvl.elevation + node.height,
        halfThick: node.thickness * 0.5,
        wallId: node.id,
      });
    };

    for (const [d0, d1] of openDoorIntervals) {
      pushSeg(cursor, d0);
      cursor = Math.max(cursor, d1);
    }
    pushSeg(cursor, len);
  }

  private buildStairMesh(node: PascalStairNode, lvl: PascalLevelNode, parent: THREE.Group): void {
    const dx = node.end[0] - node.start[0];
    const dz = node.end[1] - node.start[1];
    const run = Math.hypot(dx, dz);
    if (run < 0.5) return;

    const dirX = dx / run;
    const dirZ = dz / run;
    const angle = Math.atan2(dirX, dirZ); // Local +Z goes from start -> end

    const group = new THREE.Group();
    group.position.set(node.start[0], 0, node.start[1]);
    group.rotation.y = angle;
    parent.add(group);

    const stepCount = Math.max(4, node.steps);
    const stepDepth = run / stepCount;
    const stepRise = node.rise / stepCount;
    const treadMat = this.mats.materials[node.material] ?? this.mats.materials.oak;

    // Individual sculptural treads
    const treadGeo = new THREE.BoxGeometry(node.width, 0.09, stepDepth * 1.12);
    for (let i = 0; i < stepCount; i++) {
      const tread = new THREE.Mesh(treadGeo, treadMat);
      tread.position.set(0, (i + 1) * stepRise - 0.045, (i + 0.5) * stepDepth);
      tread.castShadow = !this.isSoftwareGl;
      tread.receiveShadow = !this.isSoftwareGl;
      tread.userData = { nodeId: node.id, nodeType: 'stair', nodeName: node.name };
      group.add(tread);
    }

    // Twin inclined brushed-bronze architectural stringers
    const slopeLen = Math.hypot(run, node.rise);
    const pitch = Math.atan2(node.rise, run);
    const stringerGeo = new THREE.BoxGeometry(0.09, 0.24, slopeLen);
    for (const side of [-1, 1]) {
      const str = new THREE.Mesh(stringerGeo, this.mats.materials.bronze);
      str.position.set(side * (node.width * 0.44), node.rise * 0.5 - 0.12, run * 0.5);
      str.rotation.x = -pitch;
      str.castShadow = !this.isSoftwareGl;
      group.add(str);

      if (node.railing) {
        const rail = new THREE.Mesh(
          new THREE.BoxGeometry(0.055, 0.055, slopeLen),
          this.mats.materials.bronze,
        );
        rail.position.set(side * (node.width * 0.48), node.rise * 0.5 + 0.92, run * 0.5);
        rail.rotation.x = -pitch;
        group.add(rail);

        const glassPanel = new THREE.Mesh(
          new THREE.BoxGeometry(0.025, 0.85, slopeLen * 0.95),
          this.mats.glass,
        );
        glassPanel.position.set(side * (node.width * 0.48), node.rise * 0.5 + 0.48, run * 0.5);
        glassPanel.rotation.x = -pitch;
        group.add(glassPanel);
      }
    }

    this.stairRamps.push({
      sx: node.start[0],
      sz: node.start[1],
      ex: node.end[0],
      ez: node.end[1],
      dirX,
      dirZ,
      length: run,
      halfWidth: node.width * 0.52,
      baseY: lvl.elevation,
      rise: node.rise,
    });

    // Side railing colliders along the staircase run so the player never clips sideways off the glass balustrade
    if (node.railing && run > 1.2) {
      const perpX = -dirZ;
      const perpZ = dirX;
      const railOffset = node.width * 0.48 + 0.04;
      const trim = 0.25;
      for (const side of [-1, 1]) {
        const ox = perpX * railOffset * side;
        const oz = perpZ * railOffset * side;
        this.wallColliders.push({
          ax: node.start[0] + dirX * trim + ox,
          az: node.start[1] + dirZ * trim + oz,
          bx: node.end[0] - dirX * trim + ox,
          bz: node.end[1] - dirZ * trim + oz,
          minY: lvl.elevation + 0.25,
          maxY: lvl.elevation + node.rise + 1.05,
          halfThick: 0.04,
          wallId: node.id,
        });
      }
    }
  }

  private buildItemMesh(
    node: PascalItemNode,
    lvl: PascalLevelNode,
    parent: THREE.Group,
    allowPointLight: boolean,
  ): boolean {
    const g = new THREE.Group();
    g.position.set(node.position[0], node.position[1], node.position[2]);
    g.rotation.y = node.rotationY;
    g.scale.set(node.scale[0], node.scale[1], node.scale[2]);
    g.userData = { nodeId: node.id, nodeType: 'item', nodeName: node.name };
    parent.add(g);

    let usedLight = false;

    if (node.kind === 'reflecting-pool') {
      // Composite 6-part architectural reflecting pool with stepping stones
      const coping = new THREE.Mesh(
        new THREE.BoxGeometry(1.06, 0.16, 1.06),
        this.mats.materials.slate,
      );
      coping.position.y = 0.06;
      coping.receiveShadow = !this.isSoftwareGl;
      g.add(coping);

      const basin = new THREE.Mesh(
        new THREE.BoxGeometry(0.94, 0.14, 0.94),
        this.mats.materials.bronze,
      );
      basin.position.y = 0.05;
      g.add(basin);

      // Rotate geometry into XZ plane directly so the onBeforeCompile water shader displaces true vertical Y ripples
      const waterGeo = new THREE.PlaneGeometry(0.92, 0.92, 18, 18);
      waterGeo.rotateX(-Math.PI / 2);
      const waterMesh = new THREE.Mesh(waterGeo, this.mats.water);
      waterMesh.position.y = 0.135;
      waterMesh.receiveShadow = !this.isSoftwareGl;
      g.add(waterMesh);

      // Stepping stone plinths across pool
      for (const zOff of [-0.24, 0, 0.24]) {
        const stone = new THREE.Mesh(
          new THREE.BoxGeometry(0.24, 0.18, 0.16),
          this.mats.materials.travertine,
        );
        stone.position.set(0, 0.09, zOff);
        stone.castShadow = !this.isSoftwareGl;
        stone.receiveShadow = !this.isSoftwareGl;
        g.add(stone);
      }
      this.pickableMeshes.push(coping);
    } else if (node.kind === 'courtyard-tree') {
      // Composite 9-part sculpted architectural maple/cypress tree + circular planter
      const curb = new THREE.Mesh(
        new THREE.CylinderGeometry(0.95, 1.02, 0.28, 16),
        this.mats.materials.travertine,
      );
      curb.position.y = 0.14;
      curb.receiveShadow = !this.isSoftwareGl;
      curb.castShadow = !this.isSoftwareGl;
      g.add(curb);

      const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.22, 1.9, 8),
        this.mats.bark,
      );
      trunk.position.y = 1.05;
      trunk.castShadow = !this.isSoftwareGl;
      g.add(trunk);

      const crownGroup = new THREE.Group();
      crownGroup.position.y = 1.95;
      g.add(crownGroup);

      const branchOffsets: [number, number, number, number, boolean][] = [
        [0, 0.9, 0, 1.15, false],
        [0.65, 0.45, 0.35, 0.85, true],
        [-0.6, 0.55, -0.3, 0.9, false],
        [0.2, 0.5, -0.65, 0.78, true],
        [-0.35, 0.95, 0.45, 0.75, true],
      ];
      for (const [bx, by, bz, rad, warm] of branchOffsets) {
        const puff = new THREE.Mesh(
          new THREE.IcosahedronGeometry(rad, 1),
          warm ? this.mats.foliageSecondary : this.mats.foliagePrimary,
        );
        puff.position.set(bx, by, bz);
        puff.scale.set(1.15, 0.78, 1.15);
        puff.castShadow = !this.isSoftwareGl;
        puff.receiveShadow = !this.isSoftwareGl;
        crownGroup.add(puff);
      }
      this.swayTrees.push({
        crownGroup,
        phase: node.position[0] * 0.7 + node.position[2] * 0.5,
      });
      this.pickableMeshes.push(curb, trunk);
    } else if (node.kind === 'lantern-column') {
      // Composite 5-part bronze architectural lantern bollard
      const base = new THREE.Mesh(
        new THREE.BoxGeometry(0.46, 0.32, 0.46),
        this.mats.materials.travertine,
      );
      base.position.y = 0.16;
      base.castShadow = !this.isSoftwareGl;
      const shaft = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 1.25, 0.24),
        this.mats.materials.bronze,
      );
      shaft.position.y = 0.92;
      shaft.castShadow = !this.isSoftwareGl;
      const diffuser = new THREE.Mesh(
        new THREE.BoxGeometry(0.28, 0.46, 0.28),
        this.mats.lanternGlow,
      );
      diffuser.position.y = 1.72;
      const cap = new THREE.Mesh(
        new THREE.BoxGeometry(0.42, 0.08, 0.42),
        this.mats.materials.bronze,
      );
      cap.position.y = 1.98;
      cap.castShadow = !this.isSoftwareGl;
      g.add(base, shaft, diffuser, cap);
      if (allowPointLight) {
        const pl = new THREE.PointLight('#ffcf86', 4.5, 11, 2);
        pl.position.set(0, 1.76, 0);
        g.add(pl);
        usedLight = true;
      }
      this.pickableMeshes.push(base, shaft, diffuser);
    } else if (node.kind === 'bench-plinth') {
      // Composite 5-part travertine & cedar gallery bench
      for (const sx of [-0.72, 0.72]) {
        const leg = new THREE.Mesh(
          new THREE.BoxGeometry(0.24, 0.42, 0.56),
          this.mats.materials.travertine,
        );
        leg.position.set(sx, 0.21, 0);
        leg.castShadow = !this.isSoftwareGl;
        leg.receiveShadow = !this.isSoftwareGl;
        g.add(leg);
      }
      for (const sz of [-0.18, 0, 0.18]) {
        const plank = new THREE.Mesh(
          new THREE.BoxGeometry(2.15, 0.075, 0.15),
          this.mats.materials.cedar,
        );
        plank.position.set(0, 0.45, sz);
        plank.castShadow = !this.isSoftwareGl;
        plank.receiveShadow = !this.isSoftwareGl;
        g.add(plank);
        this.pickableMeshes.push(plank);
      }
    } else if (node.kind === 'acoustic-monolith') {
      // Composite 4-part resonant bronze-slotted architectural stele
      const plinth = new THREE.Mesh(
        new THREE.BoxGeometry(0.92, 0.22, 0.62),
        this.mats.materials.slate,
      );
      plinth.position.y = 0.11;
      const bodyL = new THREE.Mesh(
        new THREE.BoxGeometry(0.26, 2.2, 0.36),
        this.mats.materials.travertine,
      );
      bodyL.position.set(-0.2, 1.32, 0);
      bodyL.castShadow = !this.isSoftwareGl;
      const bodyR = bodyL.clone();
      bodyR.position.x = 0.2;
      const resonator = new THREE.Mesh(
        new THREE.CylinderGeometry(0.055, 0.055, 1.85, 10),
        this.mats.materials.bronze,
      );
      resonator.position.set(0, 1.32, 0);
      g.add(plinth, bodyL, bodyR, resonator);
      this.pickableMeshes.push(plinth, bodyL, bodyR);
    } else if (node.kind === 'beacon-orb') {
      // Composite 6-part playable architectural Resonance Beacon
      const ped = new THREE.Mesh(
        new THREE.CylinderGeometry(0.42, 0.54, 0.38, 8),
        this.mats.materials.travertine,
      );
      ped.position.y = 0.19;
      ped.castShadow = !this.isSoftwareGl;
      ped.receiveShadow = !this.isSoftwareGl;
      g.add(ped);

      const collar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.36, 0.12, 12),
        this.mats.materials.bronze,
      );
      collar.position.y = 0.44;
      g.add(collar);

      const coreMat = node.activated ? this.mats.beaconActive : this.mats.beaconIdle;
      const coreMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), coreMat);
      coreMesh.position.y = 1.24;
      coreMesh.userData = { nodeId: node.id, nodeType: 'beacon', nodeName: node.name };
      g.add(coreMesh);

      const ringOuter = new THREE.Mesh(
        new THREE.TorusGeometry(0.46, 0.025, 8, 28),
        this.mats.materials.bronze,
      );
      ringOuter.position.y = 1.24;
      g.add(ringOuter);

      const ringInner = new THREE.Mesh(
        new THREE.TorusGeometry(0.36, 0.018, 8, 24),
        coreMat,
      );
      ringInner.position.y = 1.24;
      g.add(ringInner);

      const haloMesh = new THREE.Mesh(
        new THREE.RingGeometry(0.55, 0.68, 28),
        new THREE.MeshBasicMaterial({
          color: node.activated ? '#8ee6a8' : '#f3c978',
          transparent: true,
          opacity: node.activated ? 0.58 : 0.3,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      haloMesh.rotation.x = -Math.PI / 2;
      haloMesh.position.y = 0.04;
      g.add(haloMesh);

      this.pickableMeshes.push(ped, coreMesh);

      this.beaconAnims.push({
        nodeId: node.id,
        name: node.name,
        coreMesh,
        ringOuter,
        ringInner,
        haloMesh,
        worldPos: new THREE.Vector3(
          node.position[0],
          lvl.elevation + node.position[1] + 1.24,
          node.position[2],
        ),
        activated: Boolean(node.activated),
        toneHz: node.toneHz ?? 392.0,
      });
    }

    // Tag all child meshes with parent nodeId for raycasting
    g.traverse((ch) => {
      if (ch instanceof THREE.Mesh && !ch.userData.nodeId) {
        ch.userData = { nodeId: node.id, nodeType: 'item', nodeName: node.name };
      }
    });

    return usedLight;
  }

  private applyLevelCutaway(): void {
    const filter = this.state.levelFilter;
    if (filter === 'all') {
      for (const entry of this.levelGroups.values()) {
        entry.group.visible = true;
      }
      return;
    }
    const target = this.levelGroups.get(filter);
    const maxIdx = target ? target.index : 99;
    for (const entry of this.levelGroups.values()) {
      entry.group.visible = entry.index <= maxIdx;
    }
  }

  private applyAtmosphere(): void {
    const t = ((this.state.timeOfDay % 24) + 24) % 24;
    // Sun elevation angle (-PI/2 at midnight, +PI/2 at noon)
    const dayPhase = ((t - 6) / 12) * Math.PI;
    const sunElev = Math.sin(dayPhase);
    const sunAzim = 0.65 + (t / 24) * Math.PI * 1.4;
    const clampedElev = Math.max(0.14, Math.abs(sunElev));

    const sx = Math.cos(sunAzim) * Math.cos(clampedElev) * 38;
    const sy = Math.max(8, Math.sin(clampedElev) * 42);
    const sz = Math.sin(sunAzim) * Math.cos(clampedElev) * 38;
    this.sunLight.position.set(sx, sy, sz);
    this.skyUniforms.uSunDir.value.set(sx, sy, sz).normalize();

    const isNight = sunElev < -0.05;
    const duskFactor = 1 - Math.min(1, Math.abs(sunElev) / 0.38);
    const nightAmt = isNight ? Math.min(1, (-sunElev - 0.05) * 3.5) : 0;

    // Palette-harmonized sky & light grading
    const pal = this.state.palette;
    if (isNight) {
      this._cZenith.set('#0b1326');
      this._cHorizon.set('#1f2d47');
      this._cGround.set('#141922');
      this._cSun.set('#9ec2ff');
      this.sunLight.intensity = 0.68;
      this.hemiLight.intensity = 0.42;
      this.fillLight.intensity = 0.35;
    } else if (duskFactor > 0.35) {
      this._cZenith.set('#37578c').lerp(new THREE.Color('#28345e'), duskFactor * 0.5);
      this._cHorizon.set('#e8a374').lerp(new THREE.Color('#f0c28c'), 0.4);
      this._cGround.set('#75665a');
      this._cSun.set('#ffd096');
      this.sunLight.intensity = 1.95;
      this.hemiLight.intensity = 0.68;
      this.fillLight.intensity = 0.5;
    } else {
      this._cZenith.set('#3f79ba');
      this._cHorizon.set('#d2e2ee');
      this._cGround.set('#868374');
      this._cSun.set('#fff5e2');
      this.sunLight.intensity = 2.25;
      this.hemiLight.intensity = 0.76;
      this.fillLight.intensity = 0.56;
    }

    // Subtle palette tint harmonization without crushing physical realism
    if (pal === 'gold' || pal === 'thermal') {
      this._cHorizon.lerp(new THREE.Color('#e8d2ae'), 0.25);
      this._cSun.lerp(new THREE.Color('#ffda9e'), 0.28);
    } else if (pal === 'cobalt' || pal === 'cyanotype') {
      this._cZenith.lerp(new THREE.Color('#20487a'), 0.3);
      this._cHorizon.lerp(new THREE.Color('#a8d0e8'), 0.24);
    } else if (pal === 'riso' || pal === 'pico8') {
      this._cHorizon.lerp(new THREE.Color('#f2cdd8'), 0.24);
    } else if (pal === 'dmg01') {
      this._cHorizon.lerp(new THREE.Color('#c2dec8'), 0.26);
    } else if (pal === 'mono' || pal === 'mac1bit') {
      const lumH = this._cHorizon.r * 0.3 + this._cHorizon.g * 0.59 + this._cHorizon.b * 0.11;
      this._cHorizon.setRGB(lumH, lumH, lumH);
      const lumZ = this._cZenith.r * 0.3 + this._cZenith.g * 0.59 + this._cZenith.b * 0.11;
      this._cZenith.setRGB(lumZ, lumZ, lumZ);
    }

    if (this.state.weather === 'mist') {
      this._cHorizon.lerp(new THREE.Color('#d8e2e6'), 0.45);
      this._cZenith.lerp(this._cHorizon, 0.35);
    } else if (this.state.weather === 'rain') {
      this._cHorizon.lerp(new THREE.Color('#7f92a3'), 0.5);
      this._cZenith.lerp(new THREE.Color('#4a5b6c'), 0.5);
      this.sunLight.intensity *= 0.65;
    } else if (this.state.weather === 'snow') {
      this._cHorizon.lerp(new THREE.Color('#dde7f0'), 0.55);
      this._cZenith.lerp(new THREE.Color('#95afc4'), 0.45);
    }

    this.skyUniforms.uZenith.value.copy(this._cZenith);
    this.skyUniforms.uHorizon.value.copy(this._cHorizon);
    this.skyUniforms.uGround.value.copy(this._cGround);
    this.skyUniforms.uNight.value = nightAmt;
    this.skyUniforms.uStipple.value = this.state.stippleMode ? 1 : 0;
    this.skyUniforms.uInvert.value = this.state.invert ? 1 : 0;

    if (this.state.stippleMode) {
      this._cHorizon.set(this.state.invert ? '#13141a' : '#f3f0e8');
      this.sunLight.intensity = this.state.invert ? 1.45 : 2.35;
      this.hemiLight.intensity = this.state.invert ? 0.65 : 0.95;
    }

    this.sunLight.color.copy(this._cSun);
    this.hemiLight.color.copy(this._cHorizon);
    this.hemiLight.groundColor.copy(this._cGround);

    const fog = this.scene.fog as THREE.FogExp2;
    fog.color.copy(this._cHorizon);
    fog.density = this.state.stippleMode
      ? 0.0115
      : this.state.weather === 'mist'
        ? 0.022
        : this.state.weather === 'rain'
          ? 0.015
          : this.state.weather === 'snow'
            ? 0.014
            : 0.0078;

    const pMat = this.weatherPoints.material as THREE.PointsMaterial;
    if (this.state.weather === 'rain') {
      pMat.color.set('#c4ddf5');
      pMat.size = 0.11;
      pMat.opacity = 0.55;
    } else if (this.state.weather === 'snow') {
      pMat.color.set('#ffffff');
      pMat.size = 0.18;
      pMat.opacity = 0.78;
    } else if (this.state.weather === 'mist') {
      pMat.color.set('#e8f2f6');
      pMat.size = 0.24;
      pMat.opacity = 0.24;
    } else {
      pMat.opacity = 0;
    }

    this.mats.lanternGlow.emissiveIntensity = isNight ? 2.6 : duskFactor > 0.35 ? 1.8 : 0.9;
  }

  public updateDocument(nextDoc: PascalSceneDocument): void {
    const presetChanged = nextDoc.id !== this.doc.id;
    this.doc = nextDoc;
    this.rebuildTerrainIfNeeded();
    this.rebuildBuildingFromDocument();
    if (presetChanged) {
      this.resetSpawn();
    }
  }

  public updateState(nextState: PascalEngineState): void {
    const prevMode = this.state.cameraMode;
    const prevFilter = this.state.levelFilter;
    const prevTool = this.state.tool;
    const prevStipple = Boolean(this.state.stippleMode);
    const prevInvert = Boolean(this.state.invert);
    this.state = { ...nextState };

    if (prevFilter !== nextState.levelFilter) {
      this.applyLevelCutaway();
    }
    if (prevTool !== nextState.tool) {
      this.wallDraftStart = null;
      this.clearGhost();
    }
    this.gridHelper.visible = nextState.tool !== 'explore';

    if (prevMode !== nextState.cameraMode) {
      if (nextState.cameraMode === 'orbit' || nextState.cameraMode === 'plan') {
        this.orbitTarget.set(this.playerPos.x * 0.4, Math.max(1.4, this.playerPos.y + 1.2), this.playerPos.z * 0.4);
      } else if (nextState.cameraMode === 'third') {
        this.camPitch = THREE.MathUtils.clamp(this.camPitch, -0.18, 1.12);
      }
    }

    if (prevStipple !== Boolean(nextState.stippleMode) || prevInvert !== Boolean(nextState.invert)) {
      this.rebuildTerrainIfNeeded();
    }

    this.applyAtmosphere();
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
    if (paused) {
      this.keys.clear();
      this.dragging = false;
      this.dragMoved = false;
    }
  }

  public setInputPaused(paused: boolean): void {
    this.inputPaused = paused;
    if (paused) {
      this.keys.clear();
      this.dragging = false;
      this.dragMoved = false;
    }
  }

  public resetSpawn(): void {
    this.playerPos.set(this.doc.spawn[0], this.doc.spawn[1], this.doc.spawn[2]);
    const floorY = this.floorElevationAt(this.playerPos.x, this.playerPos.z, this.playerPos.y + 0.4);
    this.playerPos.y = Math.max(this.doc.spawn[1], floorY);
    this.playerVel.set(0, 0, 0);
    this.playerYaw = Math.PI;
    this.camYaw = Math.PI;
    this.camPitch = 0.22;
    this.thirdPersonDist = 6.2;
    this.orbitTarget.set(0, 1.8, 0);
    this.orbitDist = 24;
    this.grounded = true;
    this.jumpsUsed = 0;
    this.avatarGroup.position.copy(this.playerPos);
    this.avatarGroup.rotation.y = this.playerYaw;
    this.avatarLimbs.shadow.position.y = 0.028;
    this.snapCameraToPlayer();
  }

  private snapCameraToPlayer(): void {
    const mode = this.state.cameraMode;
    if (mode === 'fps') {
      this.camera.position.set(this.playerPos.x, this.playerPos.y + 1.66, this.playerPos.z);
      this._v2.set(
        this.camera.position.x + Math.sin(this.camYaw) * Math.cos(this.camPitch) * 6,
        this.camera.position.y - Math.sin(this.camPitch) * 6,
        this.camera.position.z + Math.cos(this.camYaw) * Math.cos(this.camPitch) * 6,
      );
      this.camera.lookAt(this._v2);
    } else if (mode === 'third') {
      const dist = this.thirdPersonDist;
      const ox = -Math.sin(this.camYaw) * Math.cos(this.camPitch) * dist;
      const oy = 1.95 + Math.sin(this.camPitch) * dist;
      const oz = -Math.cos(this.camYaw) * Math.cos(this.camPitch) * dist;
      this.camera.position.set(this.playerPos.x + ox, this.playerPos.y + oy, this.playerPos.z + oz);
      this._v2.set(this.playerPos.x, this.playerPos.y + 1.45, this.playerPos.z);
      this.camera.lookAt(this._v2);
    } else if (mode === 'orbit') {
      const ox = this.orbitTarget.x + Math.sin(this.orbitYaw) * Math.cos(this.orbitPitch) * this.orbitDist;
      const oy = this.orbitTarget.y + Math.sin(this.orbitPitch) * this.orbitDist;
      const oz = this.orbitTarget.z + Math.cos(this.orbitYaw) * Math.cos(this.orbitPitch) * this.orbitDist;
      this.camera.position.set(ox, Math.max(1.2, oy), oz);
      this.camera.lookAt(this.orbitTarget);
    } else {
      const targetY = this.orbitTarget.y + Math.max(24, this.orbitDist * 1.45);
      this.camera.position.set(this.orbitTarget.x, targetY, this.orbitTarget.z + 0.25);
      this.camera.lookAt(this.orbitTarget);
    }
  }

  public focusNode(nodeId: string): void {
    const node = this.doc.nodes[nodeId];
    if (!node) return;
    const lvl = getParentLevel(this.doc, node);
    const elev = lvl ? lvl.elevation : 0;
    if (node.type === 'wall') {
      this.orbitTarget.set(
        (node.start[0] + node.end[0]) * 0.5,
        elev + node.height * 0.5,
        (node.start[1] + node.end[1]) * 0.5,
      );
      this.orbitDist = 14;
    } else if (node.type === 'item') {
      this.orbitTarget.set(node.position[0], elev + node.position[1] + 1.0, node.position[2]);
      this.orbitDist = 11;
    } else if (node.type === 'stair') {
      this.orbitTarget.set(
        (node.start[0] + node.end[0]) * 0.5,
        elev + node.rise * 0.5,
        (node.start[1] + node.end[1]) * 0.5,
      );
      this.orbitDist = 13;
    } else if (node.type === 'level') {
      this.orbitTarget.set(0, node.elevation + 1.5, 0);
      this.orbitDist = 22;
    }
  }

  public getCanvas(): HTMLCanvasElement {
    return this.renderer.domElement;
  }

  private playTone(freq: number, duration = 0.45, type: OscillatorType = 'sine', gainPeak = 0.1): void {
    if (!this.state.soundEnabled) return;
    try {
      if (!this.audioCtx) {
        this.audioCtx = new AudioContext();
      }
      if (this.audioCtx.state === 'suspended') {
        void this.audioCtx.resume();
      }
      const now = this.audioCtx.currentTime;
      const osc = this.audioCtx.createOscillator();
      const osc2 = this.audioCtx.createOscillator();
      const gain = this.audioCtx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(freq * 1.5, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      osc2.connect(gain);
      gain.connect(this.audioCtx.destination);
      osc.start(now);
      osc2.start(now);
      osc.stop(now + duration + 0.04);
      osc2.stop(now + duration + 0.04);
    } catch {
      // AudioContext blocked until gesture
    }
  }

  private floorElevationAt(x: number, z: number, currentY: number): number {
    let bestY = this.terrainHeightAt(x, z);
    const stepUpMax = currentY + 0.92;

    // Check walkable slabs (respecting rectangular stair/courtyard cutouts!)
    for (const slab of this.slabSurfaces) {
      if (slab.topY > stepUpMax) continue;
      if (!pointInPolygon2D(x, z, slab.polygon)) continue;
      let inCutout = false;
      if (slab.cutouts) {
        for (const [minX, minZ, maxX, maxZ] of slab.cutouts) {
          if (x > minX && x < maxX && z > minZ && z < maxZ) {
            inCutout = true;
            break;
          }
        }
      }
      if (!inCutout && slab.topY > bestY) {
        bestY = slab.topY;
      }
    }

    // Check walkable staircase ramps (with generous top landing lip so upper-slab transitions are seamless)
    for (const st of this.stairRamps) {
      const rx = x - st.sx;
      const rz = z - st.sz;
      const along = rx * st.dirX + rz * st.dirZ;
      const perp = Math.abs(-rx * st.dirZ + rz * st.dirX);
      if (along >= -0.45 && along <= st.length + 0.68 && perp <= st.halfWidth) {
        const t = THREE.MathUtils.clamp(along / st.length, 0, 1);
        const stairY = st.baseY + t * st.rise;
        if (stairY <= stepUpMax && stairY > bestY) {
          bestY = stairY;
        }
      }
    }

    return bestY;
  }

  private ceilingElevationAt(x: number, z: number, currentFeetY: number): number | null {
    const headBase = currentFeetY + 1.55;
    let lowestCeil: number | null = null;

    for (const slab of this.slabSurfaces) {
      if (slab.minY < headBase - 0.15) continue;
      if (!pointInPolygon2D(x, z, slab.polygon)) continue;
      let inCutout = false;
      if (slab.cutouts) {
        for (const [minX, minZ, maxX, maxZ] of slab.cutouts) {
          if (x > minX && x < maxX && z > minZ && z < maxZ) {
            inCutout = true;
            break;
          }
        }
      }
      if (!inCutout && (lowestCeil === null || slab.minY < lowestCeil)) {
        lowestCeil = slab.minY;
      }
    }

    return lowestCeil;
  }

  private resolveHorizontalCollisions(pos: THREE.Vector3): void {
    const radius = 0.36;
    const feetY = pos.y + 0.35;
    const headY = pos.y + 1.65;

    // Two solver passes ensure crisp sliding at 90-degree inside wall corners
    for (let pass = 0; pass < 2; pass++) {
      for (const seg of this.wallColliders) {
        if (headY < seg.minY || feetY > seg.maxY) continue;
        const hit = closestPointOnSegment2D(pos.x, pos.z, seg.ax, seg.az, seg.bx, seg.bz);
        const minDist = radius + seg.halfThick;
        if (hit.distSq < minDist * minDist) {
          const dist = Math.sqrt(hit.distSq);
          if (dist > 1e-5) {
            const push = minDist - dist;
            pos.x += ((pos.x - hit.x) / dist) * push;
            pos.z += ((pos.z - hit.z) / dist) * push;
          } else {
            const dx = seg.bx - seg.ax;
            const dz = seg.bz - seg.az;
            const l = Math.hypot(dx, dz) || 1;
            pos.x += (-dz / l) * minDist;
            pos.z += (dx / l) * minDist;
          }
        }
      }
    }

    // Keep within extended rolling landscape
    const r = Math.hypot(pos.x, pos.z);
    if (r > 62) {
      pos.x = (pos.x / r) * 62;
      pos.z = (pos.z / r) * 62;
    }
  }

  private resolveThirdPersonCameraOcclusion(
    pivotX: number,
    pivotY: number,
    pivotZ: number,
    desiredX: number,
    desiredY: number,
    desiredZ: number,
  ): void {
    this._v1.set(pivotX, pivotY, pivotZ);
    this._v3.set(desiredX - pivotX, desiredY - pivotY, desiredZ - pivotZ);
    const fullDist = this._v3.length();
    if (fullDist < 0.2 || this.solidCameraMeshes.length === 0) {
      this._v3.set(desiredX, desiredY, desiredZ);
      return;
    }
    this._v3.divideScalar(fullDist);
    this.camRaycaster.set(this._v1, this._v3);
    this.camRaycaster.near = 0.15;
    this.camRaycaster.far = fullDist;

    const hits = this.camRaycaster.intersectObjects(this.solidCameraMeshes, false);
    for (const h of hits) {
      if (!this.isVisibleInHierarchy(h.object)) continue;
      const safeDist = Math.max(0.75, h.distance - 0.35);
      this._v3.multiplyScalar(safeDist).add(this._v1);
      return;
    }
    this._v3.set(desiredX, desiredY, desiredZ);
  }

  private updatePlayerAndCamera(dt: number): void {
    const mode = this.state.cameraMode;

    if (mode === 'third' || mode === 'fps') {
      // Keyboard directional input relative to camera yaw
      let moveFwd = 0;
      let moveRight = 0;
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveFwd += 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveFwd -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveRight += 1;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveRight -= 1;

      const sprint = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
      const maxSpeed = sprint ? 7.6 : 4.6;

      // Forward vector in XZ plane from camYaw (0 = +Z, PI = -Z)
      const fwdX = Math.sin(this.camYaw);
      const fwdZ = Math.cos(this.camYaw);
      const rightX = -fwdZ;
      const rightZ = fwdX;

      let wishX = fwdX * moveFwd + rightX * moveRight;
      let wishZ = fwdZ * moveFwd + rightZ * moveRight;
      const wishLen = Math.hypot(wishX, wishZ);
      if (wishLen > 1e-4) {
        wishX = (wishX / wishLen) * maxSpeed;
        wishZ = (wishZ / wishLen) * maxSpeed;
      }

      const accelLambda = this.grounded ? 12 : 4.5;
      this.playerVel.x = THREE.MathUtils.damp(this.playerVel.x, wishX, accelLambda, dt);
      this.playerVel.z = THREE.MathUtils.damp(this.playerVel.z, wishZ, accelLambda, dt);

      // Gravity + gentle double-jump glide feel
      const wasGrounded = this.grounded;
      const gliding = !wasGrounded && this.playerVel.y < 0 && this.keys.has('Space');
      const grav = gliding ? 5.2 : 18.5;
      this.playerVel.y -= grav * dt;
      if (gliding && this.playerVel.y < -2.4) this.playerVel.y = -2.4;

      // Substep horizontal motion when moving fast to prevent tunneling through thin walls
      const stepX = this.playerVel.x * dt;
      const stepZ = this.playerVel.z * dt;
      const moveDist = Math.hypot(stepX, stepZ);
      const substeps = moveDist > 0.22 ? Math.min(4, Math.ceil(moveDist / 0.2)) : 1;
      for (let s = 0; s < substeps; s++) {
        this.playerPos.x += stepX / substeps;
        this.playerPos.z += stepZ / substeps;
        this.resolveHorizontalCollisions(this.playerPos);
      }

      const prevY = this.playerPos.y;
      this.playerPos.y += this.playerVel.y * dt;

      // Ceiling head-bump check so jumping indoors never phases upward through upper floor slabs
      if (this.playerVel.y > 0) {
        const ceilY = this.ceilingElevationAt(this.playerPos.x, this.playerPos.z, prevY);
        if (ceilY !== null && this.playerPos.y + 1.72 > ceilY) {
          this.playerPos.y = Math.max(prevY, ceilY - 1.72);
          this.playerVel.y = 0;
        }
      }

      const floorY = this.floorElevationAt(this.playerPos.x, this.playerPos.z, prevY);
      // Generous snap-down tolerance when walking/sprinting down stairs so avatar never bounces
      const snapTol = wasGrounded && this.playerVel.y <= 0 ? 0.36 : 0.05;
      if (this.playerPos.y <= floorY + snapTol && this.playerVel.y <= 0.1) {
        this.playerPos.y = floorY;
        this.playerVel.y = 0;
        this.grounded = true;
        this.jumpsUsed = 0;
      } else if (this.playerPos.y <= floorY) {
        this.playerPos.y = floorY;
        this.playerVel.y = 0;
        this.grounded = true;
        this.jumpsUsed = 0;
      } else {
        this.grounded = false;
      }

      // Smoothly rotate avatar toward movement vector (or camera yaw in FPS)
      const horizSpeed = Math.hypot(this.playerVel.x, this.playerVel.z);
      if (mode === 'fps') {
        this.playerYaw = this.camYaw;
      } else if (horizSpeed > 0.25) {
        const targetYaw = Math.atan2(this.playerVel.x, this.playerVel.z);
        let diff = targetYaw - this.playerYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.playerYaw += diff * Math.min(1, dt * 11);
      }

      // Animate articulated avatar stride, footsteps & floor-projected contact shadow
      this.avatarGroup.visible = mode !== 'fps';
      this.avatarGroup.position.copy(this.playerPos);
      this.avatarGroup.rotation.y = this.playerYaw;

      const altitude = Math.max(0, this.playerPos.y - floorY);
      this.avatarLimbs.shadow.position.y = floorY - this.playerPos.y + 0.028;
      const shScale = Math.max(0.45, 1 - altitude * 0.14);
      this.avatarLimbs.shadow.scale.set(shScale, shScale, 1);
      const shMat = this.avatarLimbs.shadow.material as THREE.MeshBasicMaterial;
      shMat.opacity = Math.max(0.1, 0.34 - altitude * 0.06);

      if (horizSpeed > 0.3 && this.grounded) {
        this.stridePhase += dt * horizSpeed * 2.1;
        const swing = Math.sin(this.stridePhase) * 0.55;
        this.avatarLimbs.leftLeg.rotation.x = swing;
        this.avatarLimbs.rightLeg.rotation.x = -swing;
        this.avatarLimbs.leftArm.rotation.x = -swing * 0.7;
        this.avatarLimbs.rightArm.rotation.x = swing * 0.7;
        this.avatarLimbs.cloak.position.y = 1.0 + Math.abs(Math.sin(this.stridePhase)) * 0.04;

        this.footstepTimer -= dt;
        if (this.footstepTimer <= 0) {
          this.footstepTimer = sprint ? 0.3 : 0.44;
          this.playTone(125 + Math.random() * 22, 0.07, 'triangle', 0.025);
        }
      } else {
        this.avatarLimbs.leftLeg.rotation.x = THREE.MathUtils.damp(this.avatarLimbs.leftLeg.rotation.x, 0, 10, dt);
        this.avatarLimbs.rightLeg.rotation.x = THREE.MathUtils.damp(this.avatarLimbs.rightLeg.rotation.x, 0, 10, dt);
        this.avatarLimbs.leftArm.rotation.x = THREE.MathUtils.damp(this.avatarLimbs.leftArm.rotation.x, 0, 10, dt);
        this.avatarLimbs.rightArm.rotation.x = THREE.MathUtils.damp(this.avatarLimbs.rightArm.rotation.x, 0, 10, dt);
      }

      // Smooth damped camera positioning
      if (mode === 'fps') {
        this._v1.set(this.playerPos.x, this.playerPos.y + 1.66, this.playerPos.z);
        this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, this._v1.x, 22, dt);
        this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, this._v1.y, 22, dt);
        this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, this._v1.z, 22, dt);

        const lookDist = 6;
        this._v2.set(
          this.camera.position.x + Math.sin(this.camYaw) * Math.cos(this.camPitch) * lookDist,
          this.camera.position.y - Math.sin(this.camPitch) * lookDist,
          this.camera.position.z + Math.cos(this.camYaw) * Math.cos(this.camPitch) * lookDist,
        );
        this.camera.lookAt(this._v2);
      } else {
        // Third-person architectural chase camera with indoor wall/ceiling occlusion spring-arm
        const followDist = this.thirdPersonDist;
        const pivotX = this.playerPos.x;
        const pivotY = this.playerPos.y + 1.48;
        const pivotZ = this.playerPos.z;

        const camOffX = -Math.sin(this.camYaw) * Math.cos(this.camPitch) * followDist;
        const camOffY = 0.52 + Math.sin(this.camPitch) * followDist;
        const camOffZ = -Math.cos(this.camYaw) * Math.cos(this.camPitch) * followDist;

        const rawX = pivotX + camOffX;
        const rawZ = pivotZ + camOffZ;
        const rawY = Math.max(this.terrainHeightAt(rawX, rawZ) + 0.65, pivotY + camOffY);

        this.resolveThirdPersonCameraOcclusion(pivotX, pivotY, pivotZ, rawX, rawY, rawZ);

        this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, this._v3.x, 11, dt);
        this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, this._v3.y, 11, dt);
        this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, this._v3.z, 11, dt);

        this._v2.set(pivotX, pivotY, pivotZ);
        this.camera.lookAt(this._v2);
      }
    } else if (mode === 'orbit') {
      this.avatarGroup.visible = true;
      // Pan orbit target with WASD
      let panFwd = 0;
      let panRight = 0;
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) panFwd += 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) panFwd -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) panRight += 1;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) panRight -= 1;
      if (panFwd !== 0 || panRight !== 0) {
        const sp = 11 * dt;
        const fx = -Math.sin(this.orbitYaw);
        const fz = -Math.cos(this.orbitYaw);
        const rx = Math.cos(this.orbitYaw);
        const rz = -Math.sin(this.orbitYaw);
        this.orbitTarget.x += (fx * panFwd + rx * panRight) * sp;
        this.orbitTarget.z += (fz * panFwd + rz * panRight) * sp;
      }

      const ox = this.orbitTarget.x + Math.sin(this.orbitYaw) * Math.cos(this.orbitPitch) * this.orbitDist;
      const oy = this.orbitTarget.y + Math.sin(this.orbitPitch) * this.orbitDist;
      const oz = this.orbitTarget.z + Math.cos(this.orbitYaw) * Math.cos(this.orbitPitch) * this.orbitDist;

      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, ox, 9, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, Math.max(1.2, oy), 9, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, oz, 9, dt);
      this.camera.lookAt(this.orbitTarget);
    } else {
      // Architectural Top-Down Plan Mode (WASD + drag pan)
      this.avatarGroup.visible = true;
      let panFwd = 0;
      let panRight = 0;
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) panFwd += 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) panFwd -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) panRight += 1;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) panRight -= 1;
      if (panFwd !== 0 || panRight !== 0) {
        const sp = Math.max(8, this.orbitDist * 0.55) * dt;
        this.orbitTarget.x += panRight * sp;
        this.orbitTarget.z -= panFwd * sp;
      }
      const targetY = this.orbitTarget.y + Math.max(24, this.orbitDist * 1.45);
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, this.orbitTarget.x, 8, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, targetY, 8, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, this.orbitTarget.z + 0.25, 8, dt);
      this.camera.lookAt(this.orbitTarget);
    }

    // Smooth Camera-Rig Inspect & Portal Leap FOV/Dolly overrides when Kinetic Card Vortex is active
    const vortexBlend = sharedVortexMenuHub.vortexBlend;
    const leapSurge = Math.sin(sharedVortexMenuHub.leapBlend * Math.PI);
    const rig = sharedVortexMenuHub.inspectRig;
    const targetFov =
      54 +
      ((rig === 'fabric-closeup'
        ? 44
        : rig === 'zenith'
          ? 52
          : rig === 'sky-aperture'
            ? 74
            : 68) -
        54) *
        vortexBlend +
      leapSurge * 20;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 7, dt);
      this.camera.updateProjectionMatrix();
    }

    if (sharedVortexMenuHub.phase === 'inspect') {
      if (rig === 'fabric-closeup') {
        this.avatarGroup.visible = true;
        const cx = this.playerPos.x - Math.sin(this.camYaw) * 2.15;
        const cy = this.playerPos.y + 1.38;
        const cz = this.playerPos.z - Math.cos(this.camYaw) * 2.15;
        this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, cx, 8, dt);
        this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, cy, 8, dt);
        this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, cz, 8, dt);
        this._v2.set(this.playerPos.x, this.playerPos.y + 1.15, this.playerPos.z);
        this.camera.lookAt(this._v2);
      } else if (rig === 'zenith') {
        this.avatarGroup.visible = true;
        this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, this.playerPos.x, 7, dt);
        this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, this.playerPos.y + 24, 7, dt);
        this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, this.playerPos.z + 0.4, 7, dt);
        this._v2.set(this.playerPos.x, this.playerPos.y, this.playerPos.z);
        this.camera.lookAt(this._v2);
      } else if (rig === 'sky-aperture') {
        this.camera.position.x = THREE.MathUtils.damp(
          this.camera.position.x,
          this.playerPos.x - Math.sin(this.camYaw) * 3.8,
          7,
          dt,
        );
        this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, this.playerPos.y + 1.1, 7, dt);
        this.camera.position.z = THREE.MathUtils.damp(
          this.camera.position.z,
          this.playerPos.z - Math.cos(this.camYaw) * 3.8,
          7,
          dt,
        );
        this._v2.set(
          this.playerPos.x + Math.sin(this.camYaw) * 4.5,
          this.playerPos.y + 8.5,
          this.playerPos.z + Math.cos(this.camYaw) * 4.5,
        );
        this.camera.lookAt(this._v2);
      }
    }

    // Step and update the 32 spiraling 3D vortex cards anchored to camera basis
    this.vortexRig.update(dt, this.camera, this.elapsed);
  }

  private updateLivingWorld(dt: number): void {
    const motionScale = this.state.reducedMotion ? 0.15 : 1;
    this.elapsed += dt * motionScale;

    // 1. Water ripple shader uniform
    this.mats.waterUniforms.uTime.value = this.elapsed;

    // 1b. Closed-Loop Adaptive Stack Genome & Embedded Fabric sync (Architectural surfaces + Avatar)
    const audioP3 = sharedHorizonAudioHub.sampleUniforms(this.elapsed);
    let p3Audio = 0;
    for (let i = 0; i < audioP3.activeCount; i++) {
      p3Audio = Math.max(p3Audio, audioP3.posData[i * 4 + 3] || 0);
    }
    const p3Speed = Math.hypot(this.playerVel.x, this.playerVel.z);
    const solarAngle = ((this.state.timeOfDay - 6) / 12) * Math.PI;
    const p3SkyLight = Math.max(0.15, Math.min(1.0, 0.25 + Math.max(0, Math.sin(solarAngle)) * 0.75));
    let activatedBeacons = 0;
    for (const b of this.beaconAnims) {
      if (b.activated) activatedBeacons++;
    }
    const beaconRatio = this.beaconAnims.length > 0 ? activatedBeacons / this.beaconAnims.length : 0;
    const afP3 = sharedAdaptiveStackHub.stepRealm(
      'pascal3d',
      dt,
      {
        proximitySpeed: Math.min(1, p3Speed / 7.2 + this.state.wind * 0.25),
        skyLight: p3SkyLight,
        audioResonance: Math.min(1, Math.max(p3Audio * 1.1, beaconRatio * 0.55)),
      },
      this.state.reducedMotion,
    );

    this.mats.fabricUniforms.uFabricAnim.value.set(
      afP3.reliefScale,
      afP3.shearWave,
      afP3.phase,
      afP3.weaveEnergy,
    );
    this.mats.fabricUniforms.uFabricStyle.value.set(
      afP3.fabricIndex,
      afP3.weaveScale,
      afP3.sheenIntensity,
      afP3.ditherShift,
    );
    this.mats.fabricUniforms.uFabricSheen.value.setRGB(
      afP3.sheenRgb[0],
      afP3.sheenRgb[1],
      afP3.sheenRgb[2],
    );
    this.mats.fabricUniforms.uPlayerPos.value.copy(this.playerPos);

    // Sync playable Pascal 3D avatar proportions & garment pigments directly from 128-bit Genome
    this.avatarGroup.scale.set(afP3.taperRatio, afP3.heightScale, afP3.taperRatio);
    this.avatarLimbs.cloak.scale.set(
      afP3.flareRatio,
      0.88 + afP3.reliefScale * 0.14,
      afP3.flareRatio,
    );
    this.mats.avatarCloak.color.setRGB(afP3.primaryRgb[0], afP3.primaryRgb[1], afP3.primaryRgb[2]);
    this.mats.avatarCloak.roughness = afP3.fabricIndex === 4 ? 0.34 : afP3.fabricIndex === 3 ? 0.92 : 0.62;
    this.mats.avatarCloak.metalness = afP3.fabricIndex === 4 ? 0.62 : afP3.fabricIndex === 5 ? 0.45 : 0.1;
    this.mats.avatarAccent.color.setRGB(afP3.accentRgb[0], afP3.accentRgb[1], afP3.accentRgb[2]);

    // 2. Smoothly swing hinged doors
    for (const d of this.doorAnims) {
      d.currentRatio = THREE.MathUtils.damp(d.currentRatio, d.targetRatio, 7.5, dt);
      d.hingeGroup.rotation.y = d.currentRatio * 1.48 * d.hingeSign;
    }

    // 3. Animate resonance beacons & detect walk-up auto-activation
    let activatedCount = 0;
    for (const b of this.beaconAnims) {
      if (b.activated) activatedCount++;
      const bob = Math.sin(this.elapsed * 2.2 + b.worldPos.x) * 0.08;
      b.coreMesh.position.y = 1.24 + bob;
      b.coreMesh.rotation.y += dt * (b.activated ? 1.8 : 0.7) * motionScale;
      b.ringOuter.rotation.x = this.elapsed * (b.activated ? 1.1 : 0.45);
      b.ringOuter.rotation.y = this.elapsed * 0.65;
      b.ringInner.rotation.z = -this.elapsed * (b.activated ? 1.6 : 0.7);
      const pulse = 1 + Math.sin(this.elapsed * 3.0) * (b.activated ? 0.14 : 0.05);
      b.haloMesh.scale.set(pulse, pulse, 1);

      // Auto-resonate when walking directly beside an unactivated beacon in Play mode!
      if (!b.activated && (this.state.cameraMode === 'third' || this.state.cameraMode === 'fps')) {
        const horizDist = Math.hypot(b.worldPos.x - this.playerPos.x, b.worldPos.z - this.playerPos.z);
        const vertDist = Math.abs(b.worldPos.y - 1.24 - this.playerPos.y);
        if (horizDist < 1.55 && vertDist < 1.5) {
          b.activated = true;
          b.coreMesh.material = this.mats.beaconActive;
          b.ringInner.material = this.mats.beaconActive;
          const hm = b.haloMesh.material as THREE.MeshBasicMaterial;
          hm.color.set('#8ee6a8');
          hm.opacity = 0.58;
          this.playTone(b.toneHz, 0.85, 'sine', 0.13);
          this.callbacks.onCommand({ op: 'activate-beacon', nodeId: b.nodeId, activated: true });
          this.callbacks.onNotice?.(`Resonated ${b.name}`);
        }
      }
    }

    // 4. Wind sway on courtyard trees (modulated by closed-loop fabric shear)
    const windAmt = 0.015 + this.state.wind * 0.06 + afP3.shearWave * 0.035;
    for (const tr of this.swayTrees) {
      tr.crownGroup.rotation.z = Math.sin(this.elapsed * 1.6 + tr.phase + afP3.phase * 0.2) * windAmt;
      tr.crownGroup.rotation.x = Math.cos(this.elapsed * 1.3 + tr.phase) * windAmt * 0.7;
    }

    // 5. Weather particles
    if (this.state.weather !== 'clear') {
      const arr = this.weatherPosAttr.array as Float32Array;
      const fallSpeed =
        this.state.weather === 'rain' ? 14 : this.state.weather === 'snow' ? 1.8 : 0.35;
      const driftX = (0.4 + this.state.wind * 2.2) * dt;
      for (let i = 0; i < arr.length; i += 3) {
        arr[i] += driftX;
        arr[i + 1] -= fallSpeed * dt;
        if (arr[i + 1] < 0) arr[i + 1] = 17.5;
        if (arr[i] > 23) arr[i] = -23;
      }
      this.weatherPosAttr.needsUpdate = true;
    }

    // 6. Keep sky dome centered on camera
    this.skyMesh.position.copy(this.camera.position);

    // 7. Throttled telemetry update (every 220ms)
    const now = performance.now();
    if (now - this.lastTelemetrySync > 220) {
      this.lastTelemetrySync = now;
      const levels = getLevels(this.doc);
      let curLevel = levels[0]?.name ?? 'Ground';
      for (const l of levels) {
        if (this.playerPos.y >= l.elevation - 0.5) {
          curLevel = l.name;
        }
      }

      // Find nearest visible same-floor interactable door or beacon
      let nearbyPrompt: string | null = null;
      const nearest = this.findNearestInteractable(3.1);
      if (nearest) {
        if (nearest.kind === 'door') {
          nearbyPrompt = nearest.entry.targetRatio > 0.3 ? 'E · Close Door' : 'E · Open Door';
        } else {
          nearbyPrompt = nearest.entry.activated
            ? `E · Chime ${nearest.entry.name}`
            : `E · Resonate ${nearest.entry.name}`;
        }
      }

      const px = Math.round(this.playerPos.x * 10) / 10;
      const py = Math.round(this.playerPos.y * 10) / 10;
      const pz = Math.round(this.playerPos.z * 10) / 10;
      const telKey = `${px},${py},${pz}|${curLevel}|${nearbyPrompt ?? ''}|${activatedCount}/${this.beaconAnims.length}|${this.hoveredNodeName ?? ''}`;
      if (telKey !== this.lastTelemetryKey) {
        this.lastTelemetryKey = telKey;
        this.callbacks.onTelemetry({
          playerPos: [px, py, pz],
          currentLevelName: curLevel,
          nearbyPrompt,
          beaconsActivated: activatedCount,
          beaconsTotal: this.beaconAnims.length,
          hoveredNodeName: this.hoveredNodeName,
        });
      }
    }
  }

  private clearGhost(): void {
    this.disposeGroupChildren(this.ghostGroup);
  }

  private getActiveLevelElevation(): number {
    const active = this.doc.nodes[this.doc.activeLevelId];
    if (active && active.type === 'level') return active.elevation;
    return 0;
  }

  private snapToHalfMeter(v: number): number {
    return Math.round(v * 2) / 2;
  }

  private updateGhostPreview(): void {
    if (this.state.tool === 'explore') {
      this.clearGhost();
      return;
    }

    const elev = this.getActiveLevelElevation();
    this._plane.set(this._v1.set(0, 1, 0), -elev);
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);

    if (this.state.tool === 'place-wall') {
      if (!this.raycaster.ray.intersectPlane(this._plane, this._hitPt)) return;
      const sx = this.snapToHalfMeter(this._hitPt.x);
      const sz = this.snapToHalfMeter(this._hitPt.z);
      this.clearGhost();

      const mat = new THREE.MeshBasicMaterial({
        color: '#8ee6a8',
        transparent: true,
        opacity: 0.42,
        wireframe: false,
      });

      if (!this.wallDraftStart) {
        const marker = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 3.4, 12), mat);
        marker.position.set(sx, elev + 1.7, sz);
        this.ghostGroup.add(marker);
      } else {
        const [x0, z0] = this.wallDraftStart;
        const len = Math.hypot(sx - x0, sz - z0);
        if (len >= 0.4) {
          const box = new THREE.Mesh(new THREE.BoxGeometry(len, 3.4, 0.3), mat);
          box.position.set((x0 + sx) * 0.5, elev + 1.7, (z0 + sz) * 0.5);
          box.rotation.y = Math.atan2(-(sz - z0), sx - x0);
          this.ghostGroup.add(box);
        }
      }
    } else if (this.state.tool === 'place-item') {
      if (!this.raycaster.ray.intersectPlane(this._plane, this._hitPt)) return;
      const sx = this.snapToHalfMeter(this._hitPt.x);
      const sz = this.snapToHalfMeter(this._hitPt.z);
      this.clearGhost();
      const mat = new THREE.MeshBasicMaterial({
        color: '#f3c978',
        transparent: true,
        opacity: 0.45,
        wireframe: true,
      });
      const marker = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.4, 1.1), mat);
      marker.position.set(sx, elev + 0.7, sz);
      this.ghostGroup.add(marker);
    }
  }

  private findNearestInteractable(maxDist = 3.0): { kind: 'door'; entry: DoorAnimEntry } | { kind: 'beacon'; entry: BeaconAnimEntry } | null {
    let bestDist = maxDist;
    let best:
      | { kind: 'door'; entry: DoorAnimEntry }
      | { kind: 'beacon'; entry: BeaconAnimEntry }
      | null = null;

    for (const d of this.doorAnims) {
      if (!this.isVisibleInHierarchy(d.hingeGroup)) continue;
      if (Math.abs(d.worldPos.y - 1.2 - this.playerPos.y) > 1.8) continue;
      const dist = Math.hypot(d.worldPos.x - this.playerPos.x, d.worldPos.z - this.playerPos.z);
      if (dist < bestDist) {
        bestDist = dist;
        best = { kind: 'door', entry: d };
      }
    }

    for (const b of this.beaconAnims) {
      if (!this.isVisibleInHierarchy(b.coreMesh)) continue;
      if (Math.abs(b.worldPos.y - 1.24 - this.playerPos.y) > 1.8) continue;
      const dist = Math.hypot(b.worldPos.x - this.playerPos.x, b.worldPos.z - this.playerPos.z);
      if (dist < bestDist) {
        bestDist = dist;
        best = { kind: 'beacon', entry: b };
      }
    }

    return best;
  }

  private interactNearby(): void {
    const nearest = this.findNearestInteractable(3.1);
    if (!nearest) return;
    if (nearest.kind === 'door') {
      const d = nearest.entry;
      this.playTone(d.targetRatio > 0.3 ? 190 : 250, 0.16, 'triangle', 0.08);
      this.callbacks.onCommand({
        op: 'toggle-door',
        wallId: d.wallId,
        openingId: d.openingId,
      });
      return;
    }
    const b = nearest.entry;
    this.playTone(b.toneHz, 0.9, 'sine', 0.14);
    this.callbacks.onCommand({
      op: 'activate-beacon',
      nodeId: b.nodeId,
      activated: true,
    });
    this.callbacks.onNotice?.(`Resonated ${b.name}`);
  }

  private raycastVisiblePickables(): THREE.Intersection[] {
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const raw = this.raycaster.intersectObjects(this.pickableMeshes, false);
    return raw.filter((h) => this.isVisibleInHierarchy(h.object));
  }

  private handleCanvasClick(): void {
    const hits = this.raycastVisiblePickables();
    const tool = this.state.tool;

    if (tool === 'explore') {
      if (hits.length > 0) {
        const ud = hits[0].object.userData;
        if (ud.nodeType === 'door' && ud.nodeId && ud.openingId) {
          this.playTone(230, 0.15, 'triangle', 0.08);
          this.callbacks.onCommand({
            op: 'toggle-door',
            wallId: ud.nodeId,
            openingId: ud.openingId,
          });
          return;
        }
        if (ud.nodeType === 'beacon' && ud.nodeId) {
          const b = this.beaconAnims.find((e) => e.nodeId === ud.nodeId);
          this.playTone(b?.toneHz ?? 392, 0.85, 'sine', 0.14);
          this.callbacks.onCommand({
            op: 'activate-beacon',
            nodeId: ud.nodeId,
            activated: true,
          });
          this.callbacks.onNotice?.(`Resonated ${ud.nodeName}`);
          return;
        }
        if (ud.nodeId) {
          this.callbacks.onSelectNode(ud.nodeId);
        }
      }
      return;
    }

    const elev = this.getActiveLevelElevation();
    this._plane.set(this._v1.set(0, 1, 0), -elev);

    if (tool === 'place-wall') {
      if (!this.raycaster.ray.intersectPlane(this._plane, this._hitPt)) return;
      const sx = this.snapToHalfMeter(this._hitPt.x);
      const sz = this.snapToHalfMeter(this._hitPt.z);
      if (!this.wallDraftStart) {
        this.wallDraftStart = [sx, sz];
        this.callbacks.onNotice?.(`Wall start (${sx}, ${sz}) — click end point`);
      } else {
        const start = this.wallDraftStart;
        this.wallDraftStart = null;
        this.clearGhost();
        this.playTone(280, 0.12, 'triangle', 0.07);
        this.callbacks.onCommand({
          op: 'add-wall',
          levelId: this.doc.activeLevelId,
          start,
          end: [sx, sz],
          material: this.state.activeMaterial,
        });
      }
      return;
    }

    if (tool === 'place-item') {
      if (!this.raycaster.ray.intersectPlane(this._plane, this._hitPt)) return;
      const sx = this.snapToHalfMeter(this._hitPt.x);
      const sz = this.snapToHalfMeter(this._hitPt.z);
      this.playTone(340, 0.14, 'sine', 0.08);
      this.callbacks.onCommand({
        op: 'add-item',
        levelId: this.doc.activeLevelId,
        kind: this.state.activeItemKind,
        position: [sx, 0, sz],
        material: this.state.activeMaterial,
      });
      return;
    }

    if ((tool === 'place-door' || tool === 'place-window') && hits.length > 0) {
      const wallHit = hits.find((h) => h.object.userData.nodeType === 'wall');
      if (!wallHit) return;
      const wallId = wallHit.object.userData.nodeId as string;
      const wall = this.doc.nodes[wallId];
      if (!wall || wall.type !== 'wall') return;
      const wx = wallHit.point.x;
      const wz = wallHit.point.z;
      const dx = wall.end[0] - wall.start[0];
      const dz = wall.end[1] - wall.start[1];
      const len = Math.hypot(dx, dz) || 1;
      const offset = ((wx - wall.start[0]) * dx + (wz - wall.start[1]) * dz) / len;
      this.playTone(310, 0.14, 'triangle', 0.08);
      this.callbacks.onCommand({
        op: 'add-opening',
        wallId,
        kind: tool === 'place-door' ? 'door' : 'window',
        offset,
      });
      return;
    }

    if (tool === 'paint-material' && hits.length > 0) {
      const nodeId = hits[0].object.userData.nodeId as string | undefined;
      if (nodeId) {
        this.playTone(420, 0.1, 'sine', 0.06);
        this.callbacks.onCommand({
          op: 'set-material',
          nodeId,
          material: this.state.activeMaterial,
        });
      }
      return;
    }

    if (tool === 'delete' && hits.length > 0) {
      const nodeId = hits[0].object.userData.nodeId as string | undefined;
      if (nodeId) {
        this.playTone(170, 0.14, 'triangle', 0.07);
        this.callbacks.onCommand({ op: 'remove-node', nodeId });
      }
    }
  }

  private onKeyDown = (e: KeyboardEvent) => {
    if (this.paused || this.inputPaused) return;
    if (
      e.target instanceof HTMLInputElement ||
      e.target instanceof HTMLTextAreaElement ||
      e.target instanceof HTMLSelectElement
    ) {
      return;
    }

    this.keys.add(e.code);

    // Live Kinetic Card Vortex key coupling (WASD locomotion remains active!)
    if (sharedVortexMenuHub.isOpen()) {
      if (e.code === 'Space' && !e.repeat) {
        e.preventDefault();
        sharedVortexMenuHub.triggerPortalLeap();
        return;
      }
      if (e.code === 'KeyC' && !e.shiftKey && !e.ctrlKey && !e.metaKey && !e.repeat) {
        e.preventDefault();
        sharedVortexMenuHub.cycleInspectRig();
        return;
      }
      if ((e.code === 'ArrowLeft' || e.code === 'BracketLeft') && !e.repeat) {
        e.preventDefault();
        sharedVortexMenuHub.stepDomain(-1);
        return;
      }
      if ((e.code === 'ArrowRight' || e.code === 'BracketRight') && !e.repeat) {
        e.preventDefault();
        sharedVortexMenuHub.stepDomain(1);
        return;
      }
    }

    if (e.code === 'Space' && (this.state.cameraMode === 'third' || this.state.cameraMode === 'fps')) {
      e.preventDefault();
      if (!e.repeat && (this.grounded || this.jumpsUsed < 2)) {
        this.playerVel.y = this.jumpsUsed === 0 ? 7.6 : 6.4;
        this.grounded = false;
        this.jumpsUsed += 1;
        this.playTone(this.jumpsUsed === 1 ? 220 : 330, 0.14, 'sine', 0.06);
      }
    } else if (e.code === 'KeyE' && !e.repeat) {
      this.interactNearby();
    } else if (e.code === 'KeyV' && !e.shiftKey && !e.repeat) {
      const order: PascalCameraMode[] = ['third', 'fps', 'orbit', 'plan'];
      const next = order[(order.indexOf(this.state.cameraMode) + 1) % order.length];
      this.callbacks.onCameraModeChange?.(next);
    } else if (e.code === 'KeyR' && !e.repeat && !e.ctrlKey && !e.metaKey) {
      this.resetSpawn();
      this.callbacks.onNotice?.('Returned to arrival terrace');
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private onWindowBlur = () => {
    this.keys.clear();
    this.dragging = false;
    this.dragMoved = false;
  };

  private updatePointerNdc(e: PointerEvent): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  }

  private onPointerDown = (e: PointerEvent) => {
    if (this.paused || this.inputPaused) return;
    if (e.button === 2) {
      if (this.wallDraftStart) {
        this.wallDraftStart = null;
        this.clearGhost();
        this.callbacks.onNotice?.('Cancelled wall draft');
      }
      return;
    }
    this.updatePointerNdc(e);

    if (sharedVortexMenuHub.isOpen() && e.button === 0) {
      const pick = this.vortexRig.pickNdc(this.pointerNdc.x, this.pointerNdc.y, this.camera);
      const res = sharedVortexMenuHub.handlePointerDown(
        pick.slotIndex,
        pick.apertureHit,
        e.clientX,
        e.clientY,
        pick.localU,
      );
      if (res === 'dial-grabbed') {
        this.vortexGrabbing = true;
        return;
      }
      if (res === 'card-clicked' || res === 'aperture-leap') {
        return;
      }
    }

    this.dragging = true;
    this.dragMoved = false;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
  };

  private onPointerMove = (e: PointerEvent) => {
    if (this.paused || this.inputPaused) return;
    this.updatePointerNdc(e);

    if (this.vortexGrabbing) {
      sharedVortexMenuHub.handlePointerDrag(e.clientX, e.clientY);
      this.renderer.domElement.style.cursor = 'ew-resize';
      return;
    }

    if (this.dragging) {
      const dx = e.clientX - this.lastPointerX;
      const dy = e.clientY - this.lastPointerY;
      if (Math.abs(dx) + Math.abs(dy) > 3) {
        this.dragMoved = true;
      }
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;

      if (this.state.cameraMode === 'fps') {
        this.camYaw -= dx * 0.0055;
        this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * 0.0045, -1.25, 1.25);
      } else if (this.state.cameraMode === 'third') {
        this.camYaw -= dx * 0.0055;
        this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * 0.0045, -0.18, 1.12);
      } else if (this.state.cameraMode === 'orbit') {
        this.orbitYaw -= dx * 0.006;
        this.orbitPitch = THREE.MathUtils.clamp(this.orbitPitch + dy * 0.005, 0.08, 1.48);
      } else if (this.state.cameraMode === 'plan') {
        const panScale = Math.max(0.02, this.orbitDist * 0.0022);
        this.orbitTarget.x -= dx * panScale;
        this.orbitTarget.z -= dy * panScale;
      }
      return;
    }

    if (sharedVortexMenuHub.isOpen()) {
      const pick = this.vortexRig.pickNdc(this.pointerNdc.x, this.pointerNdc.y, this.camera);
      sharedVortexMenuHub.handleHover(pick.slotIndex);
      if (pick.hit) {
        const card = sharedVortexMenuHub.cards[pick.slotIndex];
        this.renderer.domElement.style.cursor = card?.kind === 'dial' ? 'ew-resize' : 'pointer';
        return;
      }
      if (pick.apertureHit) {
        this.renderer.domElement.style.cursor = 'zoom-in';
        return;
      }
    }

    if (this.state.tool !== 'explore') {
      this.updateGhostPreview();
    } else {
      // Lightweight hover detection for cursor feedback (respecting level cutaway visibility)
      const hits = this.raycastVisiblePickables();
      if (hits.length > 0 && hits[0].object.userData.nodeName) {
        const ud = hits[0].object.userData;
        this.hoveredNodeId = ud.nodeId ?? null;
        this.hoveredNodeName = ud.nodeName ?? null;
        this.renderer.domElement.style.cursor =
          ud.nodeType === 'door' || ud.nodeType === 'beacon' ? 'pointer' : 'grab';
      } else {
        this.hoveredNodeId = null;
        this.hoveredNodeName = null;
        this.renderer.domElement.style.cursor = 'grab';
      }
    }
  };

  private onPointerUp = (e: PointerEvent) => {
    if (this.vortexGrabbing) {
      this.vortexGrabbing = false;
      sharedVortexMenuHub.handlePointerUp();
      return;
    }
    if (!this.dragging) return;
    this.dragging = false;
    this.updatePointerNdc(e);
    if (!this.dragMoved && !this.paused && !this.inputPaused && e.button === 0) {
      this.handleCanvasClick();
    }
  };

  private onPointerCancel = () => {
    this.vortexGrabbing = false;
    sharedVortexMenuHub.handlePointerUp();
    this.dragging = false;
    this.dragMoved = false;
  };

  private onContextMenu = (e: MouseEvent) => {
    if (this.state.tool !== 'explore') {
      e.preventDefault();
    }
  };

  private onWheel = (e: WheelEvent) => {
    if (this.paused || this.inputPaused) return;
    if (sharedVortexMenuHub.isOpen()) {
      e.preventDefault();
      sharedVortexMenuHub.nudgeSpiral(e.deltaY * 0.004);
      this.vortexWheelAccum += e.deltaY;
      if (Math.abs(this.vortexWheelAccum) >= 140) {
        sharedVortexMenuHub.stepDomain(this.vortexWheelAccum > 0 ? 1 : -1);
        this.vortexWheelAccum = 0;
      }
      return;
    }
    if (this.state.cameraMode === 'orbit' || this.state.cameraMode === 'plan') {
      e.preventDefault();
      this.orbitDist = THREE.MathUtils.clamp(this.orbitDist + e.deltaY * 0.025, 6, 62);
    } else if (this.state.cameraMode === 'third') {
      e.preventDefault();
      this.thirdPersonDist = THREE.MathUtils.clamp(this.thirdPersonDist + e.deltaY * 0.008, 2.6, 11.5);
    }
  };

  private onContextLost = (e: Event) => {
    e.preventDefault();
    this.paused = true;
  };

  private onContextRestored = () => {
    this.paused = false;
  };

  private bindEvents(): void {
    const dom = this.renderer.domElement;
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onWindowBlur);
    dom.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.onPointerCancel);
    dom.addEventListener('contextmenu', this.onContextMenu);
    dom.addEventListener('wheel', this.onWheel, { passive: false });
    dom.addEventListener('webglcontextlost', this.onContextLost);
    dom.addEventListener('webglcontextrestored', this.onContextRestored);
  }

  private handleResize(): void {
    if (this.disposed) return;
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  }

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(() => {
        if (!this.disposed) this.tick();
      });
    } else {
      this.rafId = requestAnimationFrame(() => this.tick());
    }
  }

  // Software-WebGL pacing helper (gl.fenceSync + poll + 80ms gap) per Three.js skill spec
  private afterDraw(fn: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      if (sync) {
        gl.flush();
        const poll = () => {
          if (this.disposed) {
            gl.deleteSync(sync);
            return;
          }
          if (gl.getSyncParameter(sync, gl.SYNC_STATUS) === gl.SIGNALED) {
            gl.deleteSync(sync);
            this.softwareTimer = window.setTimeout(fn, 80);
          } else {
            this.softwareTimer = window.setTimeout(poll, 16);
          }
        };
        this.softwareTimer = window.setTimeout(poll, 16);
        return;
      }
    }
    this.softwareTimer = window.setTimeout(fn, 80);
  }

  private tick(): void {
    if (this.disposed) return;
    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;

    if (!this.paused) {
      this.updatePlayerAndCamera(dt);
      this.updateLivingWorld(dt);
      this.renderer.render(this.scene, this.camera);
    }

    this.scheduleNextFrame();
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    window.clearTimeout(this.softwareTimer);
    this.resizeObserver.disconnect();

    const dom = this.renderer.domElement;
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onWindowBlur);
    dom.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointercancel', this.onPointerCancel);
    dom.removeEventListener('contextmenu', this.onContextMenu);
    dom.removeEventListener('wheel', this.onWheel);
    dom.removeEventListener('webglcontextlost', this.onContextLost);
    dom.removeEventListener('webglcontextrestored', this.onContextRestored);

    this.disposeGroupChildren(this.terrainGroup);
    this.disposeGroupChildren(this.buildingGroup);
    this.disposeGroupChildren(this.ghostGroup);
    this.disposeGroupChildren(this.avatarGroup);
    this.skyMesh.geometry.dispose();
    (this.skyMesh.material as THREE.Material).dispose();
    this.weatherPoints.geometry.dispose();
    (this.weatherPoints.material as THREE.Material).dispose();
    this.gridHelper.geometry.dispose();
    (this.gridHelper.material as THREE.Material).dispose();
    this.mats.dispose();
    this.vortexRig.dispose();
    this.envRT.dispose();
    this.pmrem.dispose();
    this.renderer.dispose();
    if (dom.parentElement === this.container) {
      this.container.removeChild(dom);
    }
    if (this.audioCtx) {
      void this.audioCtx.close().catch(() => undefined);
    }
  }
}
