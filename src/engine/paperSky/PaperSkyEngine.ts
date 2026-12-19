// PaperSkyEngine: Complete WebGL2 runtime for PAPER SKY.
// Features Alice-inspired Cardbridge platforming: triple-jump + hover-glide, butterfly-paper dash,
// sloped card slides, domino-unfolding crimson bridges, Dream-Sight phantom bridges,
// vertical updraft wind columns, walkable House-of-Cards Castle, and cloud-parting descent to Virginia Sylva.

import {
  AMBIENT_CARD_FS,
  AMBIENT_CARD_VS,
  CARD_ATLAS_FS,
  CARD_ATLAS_VS,
  CARD_SUMMIT_INDEX,
  CONTACT_SHADOW_FS,
  CONTACT_SHADOW_VS,
  FX_PARTICLE_FS,
  FX_PARTICLE_VS,
  PAPER_GIRL_FS,
  PAPER_GIRL_VS,
  PAPER_SKY_DOME_FS,
  PAPER_SKY_DOME_VS,
  PAPER_SKY_FILTER_FS,
  PAPER_SKY_FILTER_VS,
  PAPER_SKY_STYLE_INDEX,
  PaperSkyVisualStyle,
  createCardAtlasTexture,
  getPaperSkyStyleMeta,
} from './CardAtlasShader';
import {
  CardChoreographySettings,
  DEFAULT_CARD_CHOREOGRAPHY,
  PaperGirlPartGeometry,
  UpdraftZone,
  WorldCardRecord,
  buildArticulatedGirlGeometry,
  buildPaperSkyWorld,
  createBeveledCardGeometry,
} from './InstancedWorldBuilder';
import {
  CLOUD_BREAK_Y,
  ControllerCallbacks,
  PaperGirlState,
  computeContactShadow,
  createInitialPlayerState,
  resetPlayerToCentralDeck,
  resetPlayerToCheckpoint,
  stepForgivingController,
  stepKinematicPlatforms,
  triggerIntentionalDescent,
} from './KinematicController';
import {
  DEFAULT_PHYSICS_TUNING,
  PhysicsProfileId,
  PhysicsSolverTuning,
  getPhysicsProfile,
} from './physicsProfiles';

import { hexToRgbNorm, sharedHorizonAudioHub } from '../horizonAudioHub';
import { sharedCustomBackdropHub } from '../customBackdropHub';
import {
  AdaptiveRuntimeFrame,
  EnvironmentalSensors,
  sharedAdaptiveStackHub,
} from '../adaptiveStackGenome';
import { paletteToIndex } from '../deckSystem';
import {
  AsciiGlyphSetId,
  DEFAULT_VISUAL_FILTER,
  VisualFilterSettings,
  buildGlyphRampAtlas,
  colorTintToIndex,
  filterStyleToIndex,
  getGlyphAtlasKey,
  hasActiveOpticalAdjustments,
  motionFxToIndex,
} from '../visualFilters';
import {
  VORTEX_CARD_COUNT,
  VORTEX_CARD_FS,
  VORTEX_CARD_VS,
  createUprightVortexCardGeometry,
  sharedVortexMenuHub,
} from '../vortexMenuKernel';

export interface PaperSkyDropZone {
  presetId: string;
  presetName: string;
  compass: string;
  accentHex: string;
}

export interface PaperSkyTelemetry {
  altitudeFt: number;
  cardsVisited: number;
  totalWalkable: number;
  jumpsRemaining: number;
  maxJumps: number;
  physicsProfile: PhysicsProfileId;
  isDiving: boolean;
  isGliding: boolean;
  isSliding: boolean;
  inUpdraft: boolean;
  dreamSightActive: boolean;
  zoneLabel: string;
  dropZone: PaperSkyDropZone;
  descending: boolean;
  descentProgress: number;
  hasMoved: boolean;
  activePathwaySlot: number | null;
  solidifiedSlots: number[];
  onGlowingDeck: boolean;
  facingFrontPov: boolean;
  speedKt: number;
  solverStateLabel: string;
  thrusterCharge: number;
  carveCharge: number;
}

export interface PaperSkyEngineCallbacks extends ControllerCallbacks {
  onTelemetry?: (t: PaperSkyTelemetry) => void;
  onContextLost?: () => void;
  onPathwaySlotLand?: (slot: number, solidifiedSlots: number[]) => void;
  onGlowingDeckLand?: () => void;
}

const AMBIENT_CARD_COUNT = 320;
const INSTANCE_STRIDE_FLOATS = 20; // mat4 (16) + cardMeta vec4 (4)
const MAX_FX_PARTICLES = 260;

interface FxParticle {
  alive: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  r: number;
  g: number;
  b: number;
  size: number;
  life: number;
  maxLife: number;
}

// ─── Minimal Zero-Alloc Float32 Mat4 Helpers ──────────────────────────────────
function mat4Perspective(out: Float32Array, fovy: number, aspect: number, near: number, far: number) {
  const f = 1.0 / Math.tan(fovy * 0.5);
  const nf = 1.0 / (near - far);
  out.fill(0);
  out[0] = f / Math.max(0.01, aspect);
  out[5] = f;
  out[10] = (far + near) * nf;
  out[11] = -1;
  out[14] = 2 * far * near * nf;
}

function mat4LookAt(
  out: Float32Array,
  ex: number,
  ey: number,
  ez: number,
  tx: number,
  ty: number,
  tz: number,
) {
  let zx = ex - tx;
  let zy = ey - ty;
  let zz = ez - tz;
  let len = Math.hypot(zx, zy, zz) || 1;
  zx /= len;
  zy /= len;
  zz /= len;

  let xx = zz;
  let xy = 0;
  let xz = -zx;
  len = Math.hypot(xx, xy, xz);
  if (len < 1e-5) {
    xx = 1;
    xy = 0;
    xz = 0;
  } else {
    xx /= len;
    xy /= len;
    xz /= len;
  }

  const yx = zy * xz - zz * xy;
  const yy = zz * xx - zx * xz;
  const yz = zx * xy - zy * xx;

  out[0] = xx;
  out[1] = yx;
  out[2] = zx;
  out[3] = 0;
  out[4] = xy;
  out[5] = yy;
  out[6] = zy;
  out[7] = 0;
  out[8] = xz;
  out[9] = yz;
  out[10] = zz;
  out[11] = 0;
  out[12] = -(xx * ex + xy * ey + xz * ez);
  out[13] = -(yx * ex + yy * ey + yz * ez);
  out[14] = -(zx * ex + zy * ey + zz * ez);
  out[15] = 1;
}

function mat4Mul(out: Float32Array, a: Float32Array, b: Float32Array) {
  for (let c = 0; c < 4; c++) {
    const b0 = b[c * 4 + 0];
    const b1 = b[c * 4 + 1];
    const b2 = b[c * 4 + 2];
    const b3 = b[c * 4 + 3];
    out[c * 4 + 0] = a[0] * b0 + a[4] * b1 + a[8] * b2 + a[12] * b3;
    out[c * 4 + 1] = a[1] * b0 + a[5] * b1 + a[9] * b2 + a[13] * b3;
    out[c * 4 + 2] = a[2] * b0 + a[6] * b1 + a[10] * b2 + a[14] * b3;
    out[c * 4 + 3] = a[3] * b0 + a[7] * b1 + a[11] * b2 + a[15] * b3;
  }
}

function writeTrsMatrix(
  target: Float32Array,
  offset: number,
  px: number,
  py: number,
  pz: number,
  rx: number,
  ry: number,
  rz: number,
  sx: number,
  sy: number,
  sz: number,
) {
  const cx = Math.cos(rx);
  const sinX = Math.sin(rx);
  const cy = Math.cos(ry);
  const sinY = Math.sin(ry);
  const cz = Math.cos(rz);
  const sinZ = Math.sin(rz);

  const m00 = cy * cz + sinY * sinX * sinZ;
  const m01 = cx * sinZ;
  const m02 = -sinY * cz + cy * sinX * sinZ;

  const m10 = -cy * sinZ + sinY * sinX * cz;
  const m11 = cx * cz;
  const m12 = sinY * sinZ + cy * sinX * cz;

  const m20 = sinY * cx;
  const m21 = -sinX;
  const m22 = cy * cx;

  target[offset + 0] = m00 * sx;
  target[offset + 1] = m01 * sx;
  target[offset + 2] = m02 * sx;
  target[offset + 3] = 0;

  target[offset + 4] = m10 * sy;
  target[offset + 5] = m11 * sy;
  target[offset + 6] = m12 * sy;
  target[offset + 7] = 0;

  target[offset + 8] = m20 * sz;
  target[offset + 9] = m21 * sz;
  target[offset + 10] = m22 * sz;
  target[offset + 11] = 0;

  target[offset + 12] = px;
  target[offset + 13] = py;
  target[offset + 14] = pz;
  target[offset + 15] = 1;
}

function compileShader(gl: WebGL2RenderingContext, type: number, src: string): WebGLShader {
  const shader = gl.createShader(type)!;
  gl.shaderSource(shader, src);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const info = gl.getShaderInfoLog(shader) ?? 'PaperSky shader compile error';
    gl.deleteShader(shader);
    throw new Error(info);
  }
  return shader;
}

function linkProgram(gl: WebGL2RenderingContext, vsSrc: string, fsSrc: string): WebGLProgram {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
  const prog = gl.createProgram()!;
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    const info = gl.getProgramInfoLog(prog) ?? 'PaperSky program link error';
    gl.deleteProgram(prog);
    throw new Error(info);
  }
  return prog;
}

interface GirlGpuPart {
  id: PaperGirlPartGeometry['id'];
  vao: WebGLVertexArrayObject;
  vbo: WebGLBuffer;
  ibo: WebGLBuffer;
  indexCount: number;
  color: [number, number, number];
}

function resolveZoneLabel(z: number, y: number): string {
  if (z > -32) return 'XD Leap';
  if (z > -58) return 'Emote Highway';
  if (z > -75) return 'Phantom Bridge';
  if (z > -95) return 'Updraft Terrace';
  if (z > -113) return 'Emote Slide';
  if (z > -140) return 'Crimson Bridge';
  if (y > 17.5) return 'Golden Summit';
  return 'Card Castle';
}

function resolveDropZone(x: number, z: number, y: number): PaperSkyDropZone {
  if (z > -38) {
    return {
      presetId: 'courtyard-circle',
      presetName: 'Blue Ridge Courtyard',
      compass: x < -4 ? 'WNW' : x > 4 ? 'ENE' : 'Center',
      accentHex: '#8ee6a8',
    };
  }
  if (z > -76) {
    return {
      presetId: 'cherry-walk',
      presetName: 'Potomac Cherry Walk',
      compass: x < -4 ? 'NW' : x > 4 ? 'NE' : 'North',
      accentHex: '#f7b6cc',
    };
  }
  if (z > -114) {
    return {
      presetId: 'shenandoah-autumn',
      presetName: 'Shenandoah Autumn',
      compass: x < -4 ? 'West Ridge' : x > 4 ? 'East Ridge' : 'High Pass',
      accentHex: '#f7be6d',
    };
  }
  if (z > -145 && y <= 17.5) {
    return {
      presetId: 'conservatory-estate',
      presetName: 'Conservatory Terrace',
      compass: 'Far North',
      accentHex: '#9ed6f8',
    };
  }
  return {
    presetId: 'single-specimen',
    presetName: 'Open Clearing',
    compass: 'Summit',
    accentHex: '#f4dc82',
  };
}

export class PaperSkyEngine {
  private canvas: HTMLCanvasElement;
  private gl: WebGL2RenderingContext;
  private callbacks: PaperSkyEngineCallbacks;

  private skyProg!: WebGLProgram;
  private cardProg!: WebGLProgram;
  private girlProg!: WebGLProgram;
  private shadowProg!: WebGLProgram;
  private particleProg!: WebGLProgram;
  private fxProg!: WebGLProgram;
  private filterProg!: WebGLProgram;

  private cardAtlasTex!: WebGLTexture;
  private emptyVao!: WebGLVertexArrayObject;
  private customBackdropTex: WebGLTexture | null = null;
  private customBackdropVersion = -1;

  // Offscreen FBO + ASCII Glyph Atlas for live 2D Screen Filters (OIL / ASCII / DOTS / GRAIN / SCAN)
  private sceneFbo: WebGLFramebuffer | null = null;
  private sceneColorTex: WebGLTexture | null = null;
  private sceneDepthRb: WebGLRenderbuffer | null = null;
  private sceneFboW = 0;
  private sceneFboH = 0;
  private glyphAtlasTex: WebGLTexture | null = null;
  private glyphAtlasCount = 10;
  private loadedGlyphAtlasKey: string | null = null;

  // Instanced Playing Cards GPU buffers
  private cardVao!: WebGLVertexArrayObject;
  private cardGeomVbo!: WebGLBuffer;
  private cardGeomIbo!: WebGLBuffer;
  private cardInstanceVbo!: WebGLBuffer;
  private cardIndexCount = 0;
  private cardInstanceData: Float32Array;

  // Native 3D Kinetic Card Vortex GPU Pass (Zero-Container Spatial Menu)
  private vortexProg!: WebGLProgram;
  private vortexVao!: WebGLVertexArrayObject;
  private vortexGeomVbo!: WebGLBuffer;
  private vortexGeomIbo!: WebGLBuffer;
  private vortexInstVbo!: WebGLBuffer;
  private vortexMetaVbo!: WebGLBuffer;
  private vortexAtlasTex: WebGLTexture | null = null;
  private vortexAtlasVersion = -1;
  private vortexIndexCount = 0;
  private vortexGrabbing = false;
  private vortexWheelAccum = 0;
  private vortexCamBasis = {
    rx: 1,
    ry: 0,
    rz: 0,
    ux: 0,
    uy: 1,
    uz: 0,
    fx: 0,
    fy: 0,
    fz: -1,
    aspect: 1.77,
    tanHalfFov: 0.55,
  };

  // Articulated Paper Girl GPU meshes
  private girlParts: GirlGpuPart[] = [];

  // Ambient Swirling Card Particles
  private particleVao!: WebGLVertexArrayObject;
  private particleQuadVbo!: WebGLBuffer;
  private particleInstanceVbo!: WebGLBuffer;

  // Dynamic Interactive FX Particles (jump feathers, butterfly dash, updrafts)
  private fxVao!: WebGLVertexArrayObject;
  private fxVbo!: WebGLBuffer;
  private fxParticles: FxParticle[] = [];
  private fxBufferData = new Float32Array(MAX_FX_PARTICLES * 8); // pos(3), color(4), size(1)
  private fxSpawnTimer = 0;

  // World & Player State
  private cards: WorldCardRecord[];
  private updrafts: UpdraftZone[];
  private player: PaperGirlState;

  // Input & Camera State
  private keys = new Set<string>();
  private jumpQueued = false;
  private dashQueued = false;
  private dreamSightActive = false;
  private virtualSteerX = 0;
  private virtualSteerZ = 0;
  private virtualDive = false;
  private virtualGlideHeld = false;
  private hasMoved = false;

  // Opposite-facing serene landing POV (camYaw = Math.PI frames the girl facing the viewer against open sky)
  private camYaw = Math.PI;
  private targetCamYaw = Math.PI;
  private camPitch = 0.08;
  private targetCamPitch = 0.08;
  private curFovDeg = 54;
  private camPos = new Float32Array([0, 4.4, -3.6]);
  private camTarget = new Float32Array([0, 3.6, 3.8]);
  private autoSwungToForward = false;
  private visualStyle: PaperSkyVisualStyle = 'pixel';
  private physicsTuning: PhysicsSolverTuning = { ...DEFAULT_PHYSICS_TUNING };
  private physicsProfileId: PhysicsProfileId = 'glide';
  private visualFilter: VisualFilterSettings = { ...DEFAULT_VISUAL_FILTER };
  private choreography: CardChoreographySettings = { ...DEFAULT_CARD_CHOREOGRAPHY };

  private pointerActive = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private pointerMoved = false;

  // Reusable Matrix Buffers
  private projMat = new Float32Array(16);
  private viewMat = new Float32Array(16);
  private vpMat = new Float32Array(16);
  private girlRootMat = new Float32Array(16);
  private partLocalMat = new Float32Array(16);
  private partWorldMat = new Float32Array(16);

  // Lifecycle
  private rafId = 0;
  private lastTs = 0;
  private lastDt = 0.016;
  private elapsed = 0;
  private telemetryTimer = 0;
  private paused = false;
  private inputPaused = false;
  private disposed = false;
  private contextLost = false;
  private adaptiveSensors: EnvironmentalSensors = {
    proximitySpeed: 0.2,
    skyLight: 0.72,
    audioResonance: 0.1,
  };
  private adaptiveFrame: AdaptiveRuntimeFrame = sharedAdaptiveStackHub.getRealmFrame('paper-sky');
  private tempPartColor = new Float32Array(3);

  constructor(canvas: HTMLCanvasElement, callbacks: PaperSkyEngineCallbacks = {}) {
    this.canvas = canvas;
    this.callbacks = callbacks;

    const gl = canvas.getContext('webgl2', {
      alpha: true,
      antialias: false,
      depth: true,
      premultipliedAlpha: false,
      powerPreference: 'high-performance',
    });
    if (!gl) {
      throw new Error('WebGL2 context unavailable for Paper Sky');
    }
    this.gl = gl;

    const world = buildPaperSkyWorld();
    this.cards = world.cards;
    this.updrafts = world.updrafts;
    this.player = createInitialPlayerState(this.cards);
    // Start camera in opposite-facing portrait view (z < player.z looking toward +Z)
    this.camPos[0] = this.player.x;
    this.camPos[1] = this.player.y + 2.55;
    this.camPos[2] = this.player.z - 6.8;
    this.camTarget[0] = this.player.x;
    this.camTarget[1] = this.player.y + 1.55;
    this.camTarget[2] = this.player.z + 1.4;
    this.cardInstanceData = new Float32Array(this.cards.length * INSTANCE_STRIDE_FLOATS);

    for (let i = 0; i < MAX_FX_PARTICLES; i++) {
      this.fxParticles.push({
        alive: false,
        x: 0,
        y: 0,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        r: 1,
        g: 1,
        b: 1,
        size: 0.3,
        life: 0,
        maxLife: 1,
      });
    }

    this.initGL();
    this.attachEvents();
    this.resize();

    this.lastTs = performance.now();
    this.rafId = requestAnimationFrame(this.frame);
  }

  private initGL() {
    const gl = this.gl;

    this.skyProg = linkProgram(gl, PAPER_SKY_DOME_VS, PAPER_SKY_DOME_FS);
    this.cardProg = linkProgram(gl, CARD_ATLAS_VS, CARD_ATLAS_FS);
    this.girlProg = linkProgram(gl, PAPER_GIRL_VS, PAPER_GIRL_FS);
    this.shadowProg = linkProgram(gl, CONTACT_SHADOW_VS, CONTACT_SHADOW_FS);
    this.particleProg = linkProgram(gl, AMBIENT_CARD_VS, AMBIENT_CARD_FS);
    this.fxProg = linkProgram(gl, FX_PARTICLE_VS, FX_PARTICLE_FS);
    this.filterProg = linkProgram(gl, PAPER_SKY_FILTER_VS, PAPER_SKY_FILTER_FS);
    this.vortexProg = linkProgram(gl, VORTEX_CARD_VS, VORTEX_CARD_FS);

    this.cardAtlasTex = createCardAtlasTexture(gl);
    this.emptyVao = gl.createVertexArray()!;
    this.sceneFbo = null;
    this.sceneColorTex = null;
    this.sceneDepthRb = null;
    this.sceneFboW = 0;
    this.sceneFboH = 0;
    this.glyphAtlasTex = null;
    this.loadedGlyphAtlasKey = null;
    this.ensureGlyphAtlas(this.visualFilter.glyphSet, this.visualFilter.customGlyphs);

    // 1. Single Reusable Beveled Card Mesh + Instanced Buffer
    const cardGeom = createBeveledCardGeometry();
    this.cardIndexCount = cardGeom.indices.length;

    this.cardVao = gl.createVertexArray()!;
    gl.bindVertexArray(this.cardVao);

    this.cardGeomVbo = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.cardGeomVbo);
    gl.bufferData(gl.ARRAY_BUFFER, cardGeom.vertices, gl.STATIC_DRAW);

    const vStride = 9 * 4;
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, vStride, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, vStride, 3 * 4);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 2, gl.FLOAT, false, vStride, 6 * 4);
    gl.enableVertexAttribArray(3);
    gl.vertexAttribPointer(3, 1, gl.FLOAT, false, vStride, 8 * 4);

    this.cardGeomIbo = gl.createBuffer()!;
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.cardGeomIbo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, cardGeom.indices, gl.STATIC_DRAW);

    this.cardInstanceVbo = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.cardInstanceVbo);
    gl.bufferData(gl.ARRAY_BUFFER, this.cardInstanceData.byteLength, gl.DYNAMIC_DRAW);

    const iStride = INSTANCE_STRIDE_FLOATS * 4;
    for (let col = 0; col < 4; col++) {
      const loc = 4 + col;
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 4, gl.FLOAT, false, iStride, col * 16);
      gl.vertexAttribDivisor(loc, 1);
    }
    // aCardMeta vec4: cardIndex, glow, alpha, backOnTop
    gl.enableVertexAttribArray(8);
    gl.vertexAttribPointer(8, 4, gl.FLOAT, false, iStride, 64);
    gl.vertexAttribDivisor(8, 1);

    // 2. Articulated Paper-Cut Girl Parts
    this.girlParts = [];
    const parts = buildArticulatedGirlGeometry();
    for (const p of parts) {
      const vao = gl.createVertexArray()!;
      gl.bindVertexArray(vao);
      const vbo = gl.createBuffer()!;
      gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
      gl.bufferData(gl.ARRAY_BUFFER, p.vertices, gl.STATIC_DRAW);

      const stride = 7 * 4;
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, stride, 0);
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 3, gl.FLOAT, false, stride, 3 * 4);
      gl.enableVertexAttribArray(2);
      gl.vertexAttribPointer(2, 1, gl.FLOAT, false, stride, 6 * 4);

      const ibo = gl.createBuffer()!;
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, p.indices, gl.STATIC_DRAW);

      this.girlParts.push({
        id: p.id,
        vao,
        vbo,
        ibo,
        indexCount: p.indices.length,
        color: p.color,
      });
    }

    // 3. Swirling Ribbon & Curl-Noise Ambient Playing Cards
    this.particleVao = gl.createVertexArray()!;
    gl.bindVertexArray(this.particleVao);

    const quad = new Float32Array([-0.5, -0.5, 0.5, -0.5, -0.5, 0.5, 0.5, 0.5]);
    this.particleQuadVbo = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.particleQuadVbo);
    gl.bufferData(gl.ARRAY_BUFFER, quad, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    // aOrigin(4) + aParam(4) = 8 floats per ambient card
    const pData = new Float32Array(AMBIENT_CARD_COUNT * 8);
    let seed = 918273;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let i = 0; i < AMBIENT_CARD_COUNT; i++) {
      const off = i * 8;
      const isRibbon = i < 140;
      if (isRibbon) {
        // Swirling aerial card vortexes along left & right sides of the Cardbridge!
        const side = i % 2 === 0 ? -1 : 1;
        pData[off + 0] = side * (12 + rand() * 14);
        pData[off + 1] = 6 + rand() * 16;
        pData[off + 2] = -rand() * 180;
        pData[off + 3] = (i / 140) + rand() * 0.02;
        pData[off + 4] = 0.72 + rand() * 0.65;
        pData[off + 5] = 1.4 + rand() * 2.2;
        pData[off + 6] = rand() < 0.62 ? 2.0 : rand() < 0.5 ? 1.0 : 0.0; // rich crimson backs + faces!
        pData[off + 7] = 1.0; // ribbon mode
      } else {
        pData[off + 0] = (rand() - 0.5) * 90;
        pData[off + 1] = -2 + rand() * 44;
        pData[off + 2] = -rand() * 200;
        pData[off + 3] = rand();
        pData[off + 4] = 0.45 + rand() * 0.72;
        pData[off + 5] = 0.8 + rand() * 2.4;
        pData[off + 6] = rand() < 0.35 ? 2.0 : rand() < 0.5 ? 1.0 : 0.0;
        pData[off + 7] = 0.0; // curl mode
      }
    }

    this.particleInstanceVbo = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.particleInstanceVbo);
    gl.bufferData(gl.ARRAY_BUFFER, pData, gl.STATIC_DRAW);

    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 8 * 4, 0);
    gl.vertexAttribDivisor(1, 1);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 8 * 4, 4 * 4);
    gl.vertexAttribDivisor(2, 1);

    // 4. Dynamic FX Particle VAO
    this.fxVao = gl.createVertexArray()!;
    gl.bindVertexArray(this.fxVao);
    this.fxVbo = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.fxVbo);
    gl.bufferData(gl.ARRAY_BUFFER, this.fxBufferData.byteLength, gl.DYNAMIC_DRAW);
    const fxStride = 8 * 4;
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, fxStride, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, fxStride, 3 * 4);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 1, gl.FLOAT, false, fxStride, 7 * 4);

    // 5. Native 3D Kinetic Card Vortex VAO (32 spiraling beveled cards around center aperture)
    const vGeom = createUprightVortexCardGeometry();
    this.vortexIndexCount = vGeom.indices.length;
    this.vortexVao = gl.createVertexArray()!;
    gl.bindVertexArray(this.vortexVao);

    this.vortexGeomVbo = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vortexGeomVbo);
    gl.bufferData(gl.ARRAY_BUFFER, vGeom.vertices, gl.STATIC_DRAW);
    const vvStride = 9 * 4;
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, vvStride, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, vvStride, 3 * 4);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 2, gl.FLOAT, false, vvStride, 6 * 4);
    gl.enableVertexAttribArray(3);
    gl.vertexAttribPointer(3, 1, gl.FLOAT, false, vvStride, 8 * 4);

    this.vortexGeomIbo = gl.createBuffer()!;
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.vortexGeomIbo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, vGeom.indices, gl.STATIC_DRAW);

    this.vortexInstVbo = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vortexInstVbo);
    gl.bufferData(gl.ARRAY_BUFFER, VORTEX_CARD_COUNT * 16 * 4, gl.DYNAMIC_DRAW);
    for (let col = 0; col < 4; col++) {
      const loc = 4 + col;
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 4, gl.FLOAT, false, 64, col * 16);
      gl.vertexAttribDivisor(loc, 1);
    }

    this.vortexMetaVbo = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vortexMetaVbo);
    gl.bufferData(gl.ARRAY_BUFFER, VORTEX_CARD_COUNT * 4 * 4, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(8);
    gl.vertexAttribPointer(8, 4, gl.FLOAT, false, 16, 0);
    gl.vertexAttribDivisor(8, 1);

    this.vortexAtlasTex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, this.vortexAtlasTex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    this.vortexAtlasVersion = -1;

    gl.bindVertexArray(null);
  }

  private spawnFxParticle(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    r: number,
    g: number,
    b: number,
    size: number,
    maxLife: number,
  ) {
    for (let i = 0; i < MAX_FX_PARTICLES; i++) {
      const p = this.fxParticles[i];
      if (!p.alive) {
        p.alive = true;
        p.x = x;
        p.y = y;
        p.z = z;
        p.vx = vx;
        p.vy = vy;
        p.vz = vz;
        p.r = r;
        p.g = g;
        p.b = b;
        p.size = size;
        p.life = 0;
        p.maxLife = maxLife;
        return;
      }
    }
  }

  private spawnJumpBurst(jumpNum: number, x: number, y: number, z: number) {
    const count = jumpNum === 1 ? 10 : 18;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + Math.random() * 0.25;
      const spd = 2.0 + Math.random() * 2.8;
      // Air jumps burst luminous azure/teal feathers & pearl petals!
      const isFeather = jumpNum >= 2;
      this.spawnFxParticle(
        x + Math.cos(a) * 0.3,
        y + 0.08,
        z + Math.sin(a) * 0.3,
        Math.cos(a) * spd,
        (isFeather ? 1.8 : 0.8) + Math.random() * 1.4,
        Math.sin(a) * spd,
        isFeather ? 0.56 : 0.98,
        isFeather ? 0.92 : 0.95,
        isFeather ? 0.99 : 0.88,
        isFeather ? 0.42 : 0.28,
        0.55 + Math.random() * 0.35,
      );
    }
  }

  private spawnDashBurst(x: number, y: number, z: number, dirX: number, dirZ: number) {
    for (let i = 0; i < 28; i++) {
      const spread = (Math.random() - 0.5) * 1.4;
      const a = Math.random() * Math.PI * 2;
      this.spawnFxParticle(
        x + (Math.random() - 0.5) * 0.6,
        y + (Math.random() - 0.5) * 0.9,
        z + (Math.random() - 0.5) * 0.6,
        -dirX * (2.5 + Math.random() * 4.5) + Math.cos(a) * 2.2,
        spread * 2.4,
        -dirZ * (2.5 + Math.random() * 4.5) + Math.sin(a) * 2.2,
        0.38 + Math.random() * 0.25,
        0.88 + Math.random() * 0.1,
        0.99,
        0.46 + Math.random() * 0.26,
        0.45 + Math.random() * 0.35,
      );
    }
  }

  private spawnCardSnapBurst(card: WorldCardRecord) {
    const isPhantom = card.isHidden;
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      this.spawnFxParticle(
        card.baseX + Math.cos(a) * card.scaleX * 0.42,
        card.curY + 0.15,
        card.baseZ + Math.sin(a) * card.scaleZ * 0.38,
        Math.cos(a) * 1.6,
        1.5 + Math.random() * 1.8,
        Math.sin(a) * 1.6,
        isPhantom ? 0.72 : 0.96,
        isPhantom ? 0.62 : 0.32,
        isPhantom ? 1.0 : 0.34,
        0.38,
        0.55 + Math.random() * 0.3,
      );
    }
  }

  private stepFxParticles(dt: number) {
    // Emit continuous rising luminous wind plumes at every Updraft Chimney!
    this.fxSpawnTimer += dt;
    if (this.fxSpawnTimer >= 0.045) {
      this.fxSpawnTimer = 0;
      for (const u of this.updrafts) {
        const a = this.elapsed * 3.8 + Math.random() * Math.PI * 2;
        const r = u.radius * (0.28 + Math.random() * 0.58);
        this.spawnFxParticle(
          u.x + Math.cos(a) * r,
          u.baseY + Math.random() * 2.5,
          u.z + Math.sin(a) * r,
          -Math.sin(a) * 1.8,
          6.8 + Math.random() * 3.8,
          Math.cos(a) * 1.8,
          0.92,
          0.97,
          1.0,
          0.42 + Math.random() * 0.22,
          1.45 + Math.random() * 0.5,
        );
      }

      // Emit fluttering blue butterflies while dashing or gliding!
      if (this.player.dashTimer > 0) {
        this.spawnFxParticle(
          this.player.x + (Math.random() - 0.5) * 0.5,
          this.player.y + 0.7 + (Math.random() - 0.5) * 0.5,
          this.player.z + (Math.random() - 0.5) * 0.5,
          (Math.random() - 0.5) * 2.0,
          1.2 + Math.random() * 1.2,
          (Math.random() - 0.5) * 2.0,
          0.42,
          0.92,
          1.0,
          0.52,
          0.42,
        );
      } else if (!this.player.onGround && this.player.glideSpread > 0.78 && Math.random() < 0.55) {
        this.spawnFxParticle(
          this.player.x + (Math.random() - 0.5) * 0.7,
          this.player.y + 0.35,
          this.player.z + (Math.random() - 0.5) * 0.7,
          (Math.random() - 0.5) * 0.9,
          -0.4,
          (Math.random() - 0.5) * 0.9,
          0.94,
          0.96,
          1.0,
          0.26,
          0.55,
        );
      }
    }

    for (let i = 0; i < MAX_FX_PARTICLES; i++) {
      const p = this.fxParticles[i];
      if (!p.alive) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.alive = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.vx *= Math.pow(0.45, dt);
      p.vz *= Math.pow(0.45, dt);
    }
  }

  public setPaused(p: boolean) {
    this.paused = p;
    if (!p) {
      this.lastTs = performance.now();
    }
  }

  public setInputPaused(p: boolean) {
    this.inputPaused = p;
    if (p) {
      this.keys.clear();
      this.pointerActive = false;
      this.virtualSteerX = 0;
      this.virtualSteerZ = 0;
      this.virtualGlideHeld = false;
      this.virtualDive = false;
      this.jumpQueued = false;
      this.dashQueued = false;
    }
  }

  public setVisualStyle(style: PaperSkyVisualStyle) {
    if (this.visualStyle === style) return;
    this.visualStyle = style;
    this.resize();
    if (this.paused && !this.disposed && !this.contextLost) {
      this.renderScene();
    }
  }

  public setChoreography(next: CardChoreographySettings) {
    this.choreography = { ...next };
    if (this.paused && !this.disposed && !this.contextLost) {
      this.renderScene();
    }
  }

  public setVisualFilter(vf: VisualFilterSettings) {
    const prevUseFbo = hasActiveOpticalAdjustments(this.visualFilter);
    const nextUseFbo = hasActiveOpticalAdjustments(vf);
    const nextGlyphKey = getGlyphAtlasKey(vf.glyphSet, vf.customGlyphs);
    const glyphChanged = this.loadedGlyphAtlasKey !== nextGlyphKey;
    this.visualFilter = { ...vf };
    if (glyphChanged) {
      this.ensureGlyphAtlas(vf.glyphSet, vf.customGlyphs);
    }
    if (prevUseFbo !== nextUseFbo) {
      this.resize();
    }
    if (this.paused && !this.disposed && !this.contextLost) {
      this.renderScene();
    }
  }

  private ensureGlyphAtlas(glyphSetId: AsciiGlyphSetId, customGlyphs = '') {
    const key = getGlyphAtlasKey(glyphSetId, customGlyphs);
    if (this.loadedGlyphAtlasKey === key && this.glyphAtlasTex) return;
    const gl = this.gl;
    const atlas = buildGlyphRampAtlas(glyphSetId, 32, customGlyphs);
    this.glyphAtlasCount = atlas.count;
    this.loadedGlyphAtlasKey = key;
    if (!this.glyphAtlasTex) {
      this.glyphAtlasTex = gl.createTexture()!;
    }
    gl.bindTexture(gl.TEXTURE_2D, this.glyphAtlasTex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, atlas.canvas);
    gl.bindTexture(gl.TEXTURE_2D, null);
  }

  private ensureSceneFbo(w: number, h: number) {
    const gl = this.gl;
    if (this.sceneFbo && this.sceneFboW === w && this.sceneFboH === h) return;
    if (this.sceneFbo) gl.deleteFramebuffer(this.sceneFbo);
    if (this.sceneColorTex) gl.deleteTexture(this.sceneColorTex);
    if (this.sceneDepthRb) gl.deleteRenderbuffer(this.sceneDepthRb);

    this.sceneFboW = w;
    this.sceneFboH = h;

    this.sceneColorTex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, this.sceneColorTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    this.sceneDepthRb = gl.createRenderbuffer()!;
    gl.bindRenderbuffer(gl.RENDERBUFFER, this.sceneDepthRb);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, w, h);

    this.sceneFbo = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.sceneFbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.sceneColorTex, 0);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, this.sceneDepthRb);

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.bindRenderbuffer(gl.RENDERBUFFER, null);
  }

  public setPhysicsProfile(profileId: PhysicsProfileId) {
    if (this.physicsProfileId === profileId) return;
    this.physicsProfileId = profileId;
    const profile = getPhysicsProfile(profileId);
    // Clamp remaining air jumps cleanly if switching to a profile with fewer jumps mid-air
    this.player.jumpsUsed = Math.min(this.player.jumpsUsed, profile.maxJumps);
  }

  public setPhysicsTuning(tuning: PhysicsSolverTuning) {
    this.physicsTuning = { ...tuning };
  }

  public captureCanvas(): HTMLCanvasElement {
    if (!this.disposed && !this.contextLost) {
      this.renderScene();
    }
    return this.canvas;
  }

  public relaunchAtCheckpoint() {
    resetPlayerToCheckpoint(this.player, this.cards);
    this.targetCamYaw = this.player.yaw;
    this.camYaw = this.player.yaw;
    this.targetCamPitch = 0.13;
    this.camPitch = 0.13;
    this.curFovDeg = 55;
    this.keys.clear();
    this.virtualDive = false;
    this.virtualGlideHeld = false;
    this.virtualSteerX = 0;
    this.virtualSteerZ = 0;
    this.paused = false;
    this.lastTs = performance.now();
  }

  public respawnAtCentralDeck() {
    resetPlayerToCentralDeck(this.player, this.cards);
    this.targetCamYaw = 0;
    this.targetCamPitch = 0.13;
    this.autoSwungToForward = true;
    this.keys.clear();
    this.virtualDive = false;
    this.virtualGlideHeld = false;
    this.virtualSteerX = 0;
    this.virtualSteerZ = 0;
    this.paused = false;
    this.lastTs = performance.now();
    this.callbacks.onGlowingDeckLand?.();
  }

  public flipCameraPov() {
    const normalized = Math.atan2(Math.sin(this.targetCamYaw), Math.cos(this.targetCamYaw));
    const isFront = Math.abs(normalized) > Math.PI * 0.5;
    this.targetCamYaw = isFront ? 0 : Math.PI;
    this.targetCamPitch = isFront ? 0.13 : 0.08;
    this.autoSwungToForward = isFront;
  }

  public getSolidifiedPathwaySlots(): number[] {
    const slots: number[] = [];
    for (const c of this.cards) {
      if (c.pathwaySlot !== undefined && c.pathwaySolidified) {
        slots.push(c.pathwaySlot);
      }
    }
    return slots.sort((a, b) => a - b);
  }

  public focusPathwaySlot(slot: number) {
    const card = this.cards.find((c) => c.pathwaySlot === slot);
    if (!card) return;
    card.pathwaySolidified = true;
    card.revealProgress = 1.0;
    card.visited = true;
    this.player.x = card.baseX;
    this.player.y = card.curY + card.scaleY * 0.5 + 0.18;
    this.player.z = card.baseZ + 0.5;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.vz = 0;
    this.player.yaw = 0;
    this.player.onGround = true;
    this.player.groundedCardId = card.id;
    this.player.checkpointCardId = card.id;
    this.targetCamYaw = 0;
    this.targetCamPitch = 0.14;
    this.autoSwungToForward = true;
    this.hasMoved = true;
    this.spawnCardSnapBurst(card);
    this.callbacks.onPathwaySlotLand?.(slot, this.getSolidifiedPathwaySlots());
  }

  public jumpForwardToNextPathwayCard(): number | null {
    // Find current pathway card or launch cleanly onto the next unvisited/next slot
    const currentCard =
      this.player.groundedCardId !== null
        ? this.cards.find((c) => c.id === this.player.groundedCardId)
        : null;
    let nextSlot = 0;
    if (currentCard?.pathwaySlot !== undefined) {
      nextSlot = Math.min(5, currentCard.pathwaySlot + 1);
    } else if (currentCard?.isGlowingDeck) {
      nextSlot = 0;
    } else {
      const solid = this.getSolidifiedPathwaySlots();
      const highest = solid.length > 0 ? solid[solid.length - 1] : -1;
      nextSlot = Math.min(5, highest + 1);
    }
    const targetCard = this.cards.find((c) => c.pathwaySlot === nextSlot);
    if (!targetCard) return null;

    targetCard.pathwaySolidified = true;
    targetCard.revealProgress = 0.52;
    this.autoSwungToForward = true;
    this.targetCamYaw = 0;
    this.targetCamPitch = 0.14;
    this.hasMoved = true;

    // Expressive ballistic hop arc toward the summoned card so it catches the player mid-air!
    const dx = targetCard.baseX - this.player.x;
    const dz = targetCard.baseZ - this.player.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 15.5) {
      this.focusPathwaySlot(nextSlot);
      return nextSlot;
    }
    const flightTime = Math.max(0.55, Math.min(0.95, dist / 12.5));
    this.player.onGround = false;
    this.player.groundedCardId = null;
    this.player.vx = dx / flightTime;
    this.player.vz = dz / flightTime;
    this.player.vy = Math.max(8.4, (targetCard.curY + 0.6 - this.player.y) / flightTime + 7.2 * flightTime);
    this.player.yaw = Math.atan2(-dx, -dz);
    this.spawnJumpBurst(2, this.player.x, this.player.y + 0.1, this.player.z);
    this.spawnCardSnapBurst(targetCard);
    return nextSlot;
  }

  public triggerCloudDescent() {
    triggerIntentionalDescent(this.player, this.callbacks);
  }

  public triggerLaunchInput() {
    this.jumpQueued = true;
    this.hasMoved = true;
  }

  public setVirtualGlideHeld(held: boolean) {
    this.virtualGlideHeld = held;
    if (held) this.hasMoved = true;
  }

  public triggerDashInput() {
    this.dashQueued = true;
    this.hasMoved = true;
  }

  public toggleDreamSight() {
    this.dreamSightActive = !this.dreamSightActive;
    this.hasMoved = true;
  }

  public setVirtualDive(diving: boolean) {
    this.virtualDive = diving;
    if (diving) this.hasMoved = true;
  }

  private updateInstanceBuffer() {
    for (let i = 0; i < this.cards.length; i++) {
      const c = this.cards[i];
      const off = i * INSTANCE_STRIDE_FLOATS;

      if (c.kind === 'catch' && c.catchState === 'orbit') {
        writeTrsMatrix(this.cardInstanceData, off, 0, -90, 0, 0, 0, 0, 0.001, 0.001, 0.001);
        this.cardInstanceData[off + 16] = c.cardIndex;
        this.cardInstanceData[off + 17] = 0.0;
        this.cardInstanceData[off + 18] = 0.0;
        this.cardInstanceData[off + 19] = c.backOnTop ? 1.0 : 0.0;
        continue;
      }

      let rx = c.rotX + c.tiltX;
      let ry = c.rotY;
      let rz = c.rotZ + c.tiltZ;
      let py = c.curY + c.dipY + c.wakeLift;
      let sx = c.scaleX;
      let sy = c.scaleY;
      let sz = c.scaleZ;
      let alpha = 1.0;
      let glow = c.wakeGlow;

      // Dynamic angelic catch-card peeling out of the vortex and feathering level under the player!
      if (c.kind === 'catch') {
        const t = c.revealProgress;
        const rem = 1.0 - t;
        rx += rem * 0.72;
        rz += rem * 0.58 * (c.id % 2 === 0 ? 1 : -1);
        ry += rem * c.catchSpinY;
        const scalePop = 0.55 + 0.45 * t;
        sx *= scalePop;
        sz *= scalePop;
        alpha = Math.min(1.0, Math.max(0.0, t * 1.15));
        glow = Math.max(glow, 0.42 + rem * 0.55);
      }

      // Domino-unfolding crimson bridge flips smoothly from vertical (-90°) to flat (0°)!
      if (c.isUnfolding) {
        const t = c.revealProgress;
        // Spring ease-out feel
        const flipAngle = -(1.0 - t) * (Math.PI * 0.56);
        rx += flipAngle;
        py -= (1.0 - t) * 1.4;
        alpha = Math.min(1.0, 0.15 + t * 0.95);
        if (t > 0.15 && t < 0.96) glow = Math.max(glow, 0.48 * (1.0 - t));
      }

      // Dream-Sight phantom cards shimmer subtly as ghostly outlines until materialized!
      if (c.isHidden) {
        const t = c.revealProgress;
        alpha = 0.16 + t * 0.84;
        // > 1.2 tells shader to emit luminous Dream-Sight violet border shimmer!
        glow = 1.0 + (0.38 + t * 0.52);
        py -= (1.0 - t) * 0.35;
      }

      // Pathway station cards glow softly as floating targets until caught, then lock in with a golden edge!
      if (c.pathwaySlot !== undefined) {
        const t = c.revealProgress;
        if (!c.pathwaySolidified) {
          alpha = 0.36 + t * 0.54;
          py += Math.sin(this.elapsed * 2.1 + c.pathwaySlot) * 0.24;
          glow = Math.max(glow, 0.55 + 0.25 * Math.sin(this.elapsed * 2.8 + c.pathwaySlot));
        } else {
          glow = Math.max(glow, c.id === this.player.groundedCardId ? 0.96 : 0.42);
        }
      }

      if (c.isGlowingDeck) {
        glow = 0.92 + 0.12 * Math.sin(this.elapsed * 2.4);
      } else if (c.cardIndex === CARD_SUMMIT_INDEX) {
        glow = 1.0;
      } else if (c.isCheckpoint && !c.isHidden) {
        glow = Math.max(glow, c.id === this.player.checkpointCardId ? 0.68 : 0.34);
      }

      writeTrsMatrix(
        this.cardInstanceData,
        off,
        c.baseX,
        py,
        c.baseZ,
        rx,
        ry,
        rz,
        sx,
        sy,
        sz,
      );
      this.cardInstanceData[off + 16] = c.cardIndex;
      this.cardInstanceData[off + 17] = glow;
      this.cardInstanceData[off + 18] = alpha;
      this.cardInstanceData[off + 19] = c.backOnTop ? 1.0 : 0.0;
    }

    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.cardInstanceVbo);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.cardInstanceData);
  }

  private renderArticulatedGirl(airSpeed: number, opacity: number) {
    const gl = this.gl;
    gl.useProgram(this.girlProg);
    gl.uniformMatrix4fv(gl.getUniformLocation(this.girlProg, 'uViewProj'), false, this.vpMat);
    gl.uniform3fv(gl.getUniformLocation(this.girlProg, 'uCamPos'), this.camPos);
    gl.uniform1f(gl.getUniformLocation(this.girlProg, 'uTime'), this.elapsed);
    gl.uniform1f(gl.getUniformLocation(this.girlProg, 'uAirspeed'), airSpeed);
    gl.uniform1f(gl.getUniformLocation(this.girlProg, 'uGlideSpread'), this.player.glideSpread);

    const activePhysics = getPhysicsProfile(this.physicsProfileId);
    const dashRatio =
      this.player.dashTimer > 0
        ? Math.min(1, this.player.dashTimer / Math.max(0.05, activePhysics.dashDuration))
        : 0;
    gl.uniform1f(gl.getUniformLocation(this.girlProg, 'uDashShimmer'), dashRatio);
    gl.uniform1i(
      gl.getUniformLocation(this.girlProg, 'uVisualStyle'),
      PAPER_SKY_STYLE_INDEX[this.visualStyle],
    );
    gl.uniform1f(
      gl.getUniformLocation(this.girlProg, 'uOpacity'),
      opacity * (1.0 - dashRatio * 0.42),
    );

    const af = this.adaptiveFrame;
    gl.uniform4f(
      gl.getUniformLocation(this.girlProg, 'uFabricAnim'),
      af.reliefScale,
      af.shearWave,
      af.phase,
      af.weaveEnergy,
    );
    gl.uniform4f(
      gl.getUniformLocation(this.girlProg, 'uFabricStyle'),
      af.fabricIndex,
      af.weaveScale,
      af.sheenIntensity,
      af.ditherShift,
    );
    gl.uniform3f(
      gl.getUniformLocation(this.girlProg, 'uFabricSheen'),
      af.sheenRgb[0],
      af.sheenRgb[1],
      af.sheenRgb[2],
    );
    gl.uniform1f(gl.getUniformLocation(this.girlProg, 'uSliceDensity'), af.sliceCount);

    const crouchOffset = this.player.isSliding ? -0.18 : 0;
    writeTrsMatrix(
      this.girlRootMat,
      0,
      this.player.x,
      this.player.y + 0.56 * af.heightScale + crouchOffset,
      this.player.z,
      -this.player.bodyPitch,
      this.player.yaw,
      this.player.bankRoll,
      af.taperRatio,
      af.heightScale,
      af.taperRatio,
    );

    const spread = this.player.glideSpread;
    const isDiving = this.player.wasDiving || this.player.descending;
    const runSwing =
      this.player.onGround && !this.player.isSliding ? Math.sin(this.player.runCycle) * 0.52 : 0;
    const airKick = this.player.onGround ? 0 : Math.sin(this.elapsed * 4.8) * 0.16;

    const uModelLoc = gl.getUniformLocation(this.girlProg, 'uModel');
    const uColorLoc = gl.getUniformLocation(this.girlProg, 'uBaseColor');

    for (const part of this.girlParts) {
      let lx = 0;
      let ly = 0;
      let lz = 0;
      let rx = 0;
      let ry = 0;
      let rz = 0;
      let sx = 1;
      let sy = 1;
      let sz = 1;

      switch (part.id) {
        case 'torso':
          ly = 0.28;
          break;
        case 'apron':
          ly = 0.26;
          lz = -0.01;
          break;
        case 'skirt':
          ly = 0.34;
          // Dress blooms wide into a floating bell modulated by genome flare & closed-loop relief
          sx = (1.0 + spread * 0.52) * af.flareRatio;
          sz = (1.0 + spread * 0.45) * af.flareRatio;
          sy = 1.0 - spread * 0.1;
          rx = this.player.isSliding ? 0.32 : spread * 0.14;
          break;
        case 'bow':
          ly = 0.36;
          lz = 0.15;
          rx = 0.32 + Math.min(0.7, airSpeed * 0.05);
          break;
        case 'head':
          ly = 0.74;
          rx = this.player.bodyPitch * 0.32;
          break;
        case 'hairL':
          lx = -0.14;
          ly = 0.94;
          lz = 0.09;
          rx = 0.26 + Math.min(0.95, airSpeed * 0.065);
          rz = -0.18 - spread * 0.25;
          break;
        case 'hairR':
          lx = 0.14;
          ly = 0.94;
          lz = 0.09;
          rx = 0.26 + Math.min(0.95, airSpeed * 0.065);
          rz = 0.18 + spread * 0.25;
          break;
        case 'armL':
          lx = -0.17;
          ly = 0.66;
          rz = isDiving ? -0.35 : -0.24 - spread * 1.15;
          rx = this.player.onGround ? runSwing : -0.18;
          break;
        case 'armR':
          lx = 0.17;
          ly = 0.66;
          rz = isDiving ? 0.35 : 0.24 + spread * 1.15;
          rx = this.player.onGround ? -runSwing : -0.18;
          break;
        case 'legL':
          lx = -0.1;
          ly = 0.04;
          rx = this.player.isSliding ? -0.55 : this.player.onGround ? -runSwing : 0.22 + airKick;
          rz = -0.05 - spread * 0.1;
          break;
        case 'legR':
          lx = 0.1;
          ly = 0.04;
          rx = this.player.isSliding ? -0.25 : this.player.onGround ? runSwing : 0.22 - airKick;
          rz = 0.05 + spread * 0.1;
          break;
        case 'gliderCape':
          // Flying-squirrel shawl blooms visibly whenever gliding or diving!
          ly = 0.66;
          lz = 0.07;
          rx = 0.22 + spread * 0.58 + Math.min(0.42, airSpeed * 0.028);
          sx = (0.32 + spread * 1.15) * (0.72 + af.flareRatio * 0.28);
          sy = 0.72 + spread * 0.32;
          break;
        case 'scarf':
          ly = 0.66;
          lz = 0.13;
          rx = 0.45 + Math.min(1.05, airSpeed * 0.08 + af.shearWave * 0.25);
          rz = Math.sin(this.elapsed * 5.2 + af.phase * 0.3) * (0.16 + af.shearWave * 0.14);
          break;
      }

      writeTrsMatrix(this.partLocalMat, 0, lx, ly, lz, rx, ry, rz, sx, sy, sz);
      mat4Mul(this.partWorldMat, this.girlRootMat, this.partLocalMat);
      gl.uniformMatrix4fv(uModelLoc, false, this.partWorldMat);
      if (part.id === 'torso' || part.id === 'skirt' || part.id === 'gliderCape') {
        this.tempPartColor[0] = af.primaryRgb[0];
        this.tempPartColor[1] = af.primaryRgb[1];
        this.tempPartColor[2] = af.primaryRgb[2];
        gl.uniform3fv(uColorLoc, this.tempPartColor);
      } else if (part.id === 'apron' || part.id === 'bow' || part.id === 'scarf') {
        this.tempPartColor[0] = af.accentRgb[0];
        this.tempPartColor[1] = af.accentRgb[1];
        this.tempPartColor[2] = af.accentRgb[2];
        gl.uniform3fv(uColorLoc, this.tempPartColor);
      } else {
        gl.uniform3fv(uColorLoc, part.color);
      }
      gl.bindVertexArray(part.vao);
      gl.drawElements(gl.TRIANGLES, part.indexCount, gl.UNSIGNED_SHORT, 0);
    }
  }

  private renderFxParticles(opacity: number) {
    let count = 0;
    for (let i = 0; i < MAX_FX_PARTICLES; i++) {
      const p = this.fxParticles[i];
      if (!p.alive) continue;
      const t = p.life / p.maxLife;
      const alpha = Math.sin(t * Math.PI) * 0.92 * opacity;
      if (alpha <= 0.01) continue;
      const off = count * 8;
      this.fxBufferData[off + 0] = p.x;
      this.fxBufferData[off + 1] = p.y;
      this.fxBufferData[off + 2] = p.z;
      this.fxBufferData[off + 3] = p.r;
      this.fxBufferData[off + 4] = p.g;
      this.fxBufferData[off + 5] = p.b;
      this.fxBufferData[off + 6] = alpha;
      this.fxBufferData[off + 7] = p.size * (1.0 - t * 0.35);
      count++;
    }
    if (count === 0) return;

    const gl = this.gl;
    gl.depthMask(false);
    gl.useProgram(this.fxProg);
    gl.bindVertexArray(this.fxVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.fxVbo);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.fxBufferData.subarray(0, count * 8));
    gl.uniformMatrix4fv(gl.getUniformLocation(this.fxProg, 'uViewProj'), false, this.vpMat);
    gl.uniform1f(
      gl.getUniformLocation(this.fxProg, 'uPixelRatio'),
      0.62,
    );
    gl.drawArrays(gl.POINTS, 0, count);
    gl.depthMask(true);
  }

  private frame = (now: number) => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.frame);
    if (this.paused || this.contextLost) return;

    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTs) / 1000));
    this.lastTs = now;
    this.lastDt = dt;
    this.elapsed += dt;

    this.stepSimulation(dt);
    this.renderScene();
  };

  private stepSimulation(dt: number) {
    let forward = this.virtualSteerZ;
    let strafe = this.virtualSteerX;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) forward += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) forward -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) strafe += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) strafe -= 1;

    if (Math.abs(forward) > 0.05 || Math.abs(strafe) > 0.05 || this.jumpQueued || this.dashQueued) {
      this.hasMoved = true;
      // Smoothly swing from opposite-facing landing view to behind-the-back when launching forward
      if (!this.autoSwungToForward && (forward > 0.2 || this.jumpQueued)) {
        this.autoSwungToForward = true;
        this.targetCamYaw = 0;
        this.targetCamPitch = 0.13;
      }
    }

    const jumpHeld = this.virtualGlideHeld || this.keys.has('Space');
    const diveHeld =
      this.virtualDive || this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');

    // Gently steer camera behind movement when turning with A/D
    if (!this.pointerActive && Math.abs(strafe) > 0.05 && !this.player.descending) {
      this.targetCamYaw -= strafe * dt * 0.58;
    }

    this.camYaw += (this.targetCamYaw - this.camYaw) * Math.min(1, dt * 6.8);
    this.camPitch += (this.targetCamPitch - this.camPitch) * Math.min(1, dt * 6.8);

    const wrappedCallbacks: ControllerCallbacks = {
      onCardLand: (card, isNew, isCheckpoint) => {
        if (card.pathwaySlot !== undefined) {
          card.pathwaySolidified = true;
          this.callbacks.onPathwaySlotLand?.(card.pathwaySlot, this.getSolidifiedPathwaySlots());
        } else if (card.isGlowingDeck) {
          this.callbacks.onGlowingDeckLand?.();
        }
        this.callbacks.onCardLand?.(card, isNew, isCheckpoint);
      },
      onJump: (jumpNum, x, y, z) => {
        this.spawnJumpBurst(jumpNum, x, y, z);
        this.callbacks.onJump?.(jumpNum, x, y, z);
      },
      onDash: (x, y, z, dx, dz) => {
        this.spawnDashBurst(x, y, z, dx, dz);
        this.callbacks.onDash?.(x, y, z, dx, dz);
      },
      onCardUnfold: (card) => {
        this.spawnCardSnapBurst(card);
        this.callbacks.onCardUnfold?.(card);
      },
      onUpdraft: () => {
        this.callbacks.onUpdraft?.();
      },
      onDescentStart: () => {
        this.callbacks.onDescentStart?.();
      },
      onDescentComplete: () => {
        this.callbacks.onDescentComplete?.();
      },
      onRespawnDeck: () => {
        this.targetCamYaw = 0;
        this.targetCamPitch = 0.13;
        this.callbacks.onRespawnDeck?.();
        this.callbacks.onGlowingDeckLand?.();
      },
    };

    stepKinematicPlatforms(
      this.cards,
      this.player,
      this.dreamSightActive,
      this.elapsed,
      dt,
      wrappedCallbacks,
      this.choreography,
      diveHeld,
    );

    const activeProfile = getPhysicsProfile(this.physicsProfileId);
    stepForgivingController(
      this.player,
      this.cards,
      this.updrafts,
      {
        forward: Math.max(-1, Math.min(1, forward)),
        strafe: Math.max(-1, Math.min(1, strafe)),
        jumpPressed: this.jumpQueued,
        jumpHeld,
        dashPressed: this.dashQueued,
        diveHeld,
        dreamSightActive: this.dreamSightActive,
      },
      this.camYaw,
      dt,
      wrappedCallbacks,
      activeProfile,
      this.physicsTuning,
    );

    this.jumpQueued = false;
    this.dashQueued = false;

    this.stepFxParticles(dt);

    // Smooth expressive camera + dive/dash FOV widening + Vortex Camera-Rig Inspect & Portal Leap
    const speed = Math.hypot(this.player.vx, this.player.vy, this.player.vz);
    const vortexBlend = sharedVortexMenuHub.vortexBlend;
    const leapBlend = sharedVortexMenuHub.leapBlend;
    const inspectRig = sharedVortexMenuHub.inspectRig;
    const leapSurge = Math.sin(leapBlend * Math.PI);

    const baseFov = this.player.descending
      ? 69
      : this.player.dashTimer > 0
        ? 67
        : diveHeld && !this.player.onGround
          ? 66
          : this.player.isSliding
            ? 64
            : 56 + Math.min(5, speed * 0.22);
    const rigFov =
      inspectRig === 'fabric-closeup'
        ? 44
        : inspectRig === 'zenith'
          ? 52
          : inspectRig === 'sky-aperture'
            ? 74
            : 68;
    const targetFov = baseFov + (rigFov - baseFov) * vortexBlend + leapSurge * 22;
    this.curFovDeg += (targetFov - this.curFovDeg) * Math.min(1, dt * 6.5);

    let idealCamX: number;
    let idealCamY: number;
    let idealCamZ: number;
    let idealTgtX: number;
    let idealTgtY: number;
    let idealTgtZ: number;

    if (this.player.descending) {
      const dp = this.player.descentProgress;
      const craneH = 6.5 + dp * 6.5;
      const backDist = 5.2 * (1 - dp * 0.68);
      idealCamX = this.player.x + Math.sin(this.camYaw) * backDist;
      idealCamY = this.player.y + craneH;
      idealCamZ = this.player.z + Math.cos(this.camYaw) * backDist;
      idealTgtX = this.player.x;
      idealTgtY = this.player.y - 2.2 - dp * 4.0;
      idealTgtZ = this.player.z - Math.cos(this.camYaw) * (1.8 * (1 - dp));
    } else if (sharedVortexMenuHub.phase === 'inspect' && inspectRig === 'fabric-closeup') {
      // Camera-Rig Inspect: Dolly close to sprite-stacked paper girl to inspect live fabric weave
      const closeDist = 2.65;
      idealCamX = this.player.x + Math.sin(this.camYaw) * closeDist;
      idealCamY = this.player.y + 1.48;
      idealCamZ = this.player.z + Math.cos(this.camYaw) * closeDist;
      idealTgtX = this.player.x;
      idealTgtY = this.player.y + 1.24;
      idealTgtZ = this.player.z;
    } else if (sharedVortexMenuHub.phase === 'inspect' && inspectRig === 'zenith') {
      // Camera-Rig Inspect: High architectural zenith elevation over cardbridge & avatar
      idealCamX = this.player.x + Math.sin(this.camYaw) * 2.4;
      idealCamY = this.player.y + 16.5;
      idealCamZ = this.player.z + Math.cos(this.camYaw) * 2.4;
      idealTgtX = this.player.x;
      idealTgtY = this.player.y + 0.5;
      idealTgtZ = this.player.z;
    } else if (sharedVortexMenuHub.phase === 'inspect' && inspectRig === 'sky-aperture') {
      // Camera-Rig Inspect: Low gaze skyward into aperture & horizon soundfield
      idealCamX = this.player.x + Math.sin(this.camYaw) * 5.2;
      idealCamY = this.player.y + 1.05;
      idealCamZ = this.player.z + Math.cos(this.camYaw) * 5.2;
      idealTgtX = this.player.x - Math.sin(this.camYaw) * 4.0;
      idealTgtY = this.player.y + 5.6;
      idealTgtZ = this.player.z - Math.cos(this.camYaw) * 4.0;
    } else {
      const dist =
        7.2 +
        (diveHeld ? 1.1 : 0) +
        (this.player.isSliding ? 0.9 : 0) -
        leapSurge * 2.4;
      const horiz = Math.cos(this.camPitch) * dist;
      const vert = Math.sin(this.camPitch) * dist + 2.15;
      idealCamX = this.player.x + Math.sin(this.camYaw) * horiz;
      idealCamY = this.player.y + vert;
      idealCamZ = this.player.z + Math.cos(this.camYaw) * horiz;
      idealTgtX = this.player.x - Math.sin(this.camYaw) * (1.6 + leapSurge * 2.6);
      idealTgtY = this.player.y + 1.62;
      idealTgtZ = this.player.z - Math.cos(this.camYaw) * (1.6 + leapSurge * 2.6);
    }

    const camLerp = Math.min(1, dt * 7.8);
    this.camPos[0] += (idealCamX - this.camPos[0]) * camLerp;
    this.camPos[1] += (idealCamY - this.camPos[1]) * camLerp;
    this.camPos[2] += (idealCamZ - this.camPos[2]) * camLerp;
    this.camTarget[0] += (idealTgtX - this.camTarget[0]) * camLerp;
    this.camTarget[1] += (idealTgtY - this.camTarget[1]) * camLerp;
    this.camTarget[2] += (idealTgtZ - this.camTarget[2]) * camLerp;

    this.telemetryTimer += dt;
    if (this.telemetryTimer >= 0.08 || this.player.descending) {
      this.telemetryTimer = 0;
      const altitudeFt = Math.max(0, Math.round((this.player.y - CLOUD_BREAK_Y) * 12.5));
      const groundedCard =
        this.player.groundedCardId !== null
          ? this.cards.find((c) => c.id === this.player.groundedCardId)
          : null;
      const normYaw = Math.atan2(Math.sin(this.camYaw), Math.cos(this.camYaw));
      this.callbacks.onTelemetry?.({
        altitudeFt,
        cardsVisited: this.player.cardsVisited,
        totalWalkable: this.player.totalWalkable,
        jumpsRemaining: Math.max(0, activeProfile.maxJumps - this.player.jumpsUsed),
        maxJumps: activeProfile.maxJumps,
        physicsProfile: this.physicsProfileId,
        isDiving: this.player.wasDiving,
        isGliding: !this.player.onGround && !this.player.wasDiving && this.player.glideSpread > 0.65,
        isSliding: this.player.isSliding,
        inUpdraft: this.player.inUpdraft,
        dreamSightActive: this.dreamSightActive,
        zoneLabel: resolveZoneLabel(this.player.z, this.player.y),
        dropZone: resolveDropZone(this.player.x, this.player.z, this.player.y),
        descending: this.player.descending,
        descentProgress: this.player.descentProgress,
        hasMoved: this.hasMoved,
        activePathwaySlot: groundedCard?.pathwaySlot ?? null,
        solidifiedSlots: this.getSolidifiedPathwaySlots(),
        onGlowingDeck: Boolean(groundedCard?.isGlowingDeck),
        facingFrontPov: Math.abs(normYaw) > Math.PI * 0.5,
        speedKt: Math.round(Math.hypot(this.player.vx, this.player.vz) * 1.94),
        solverStateLabel: this.player.solverStateLabel,
        thrusterCharge: this.player.thrusterCharge,
        carveCharge: this.player.carveCharge,
      });
    }
  }

  private renderScene() {
    const gl = this.gl;
    const canvasW = this.canvas.width;
    const canvasH = this.canvas.height;
    if (canvasW === 0 || canvasH === 0) return;

    const filterIdx = filterStyleToIndex(this.visualFilter.style);
    const useFilterFbo = hasActiveOpticalAdjustments(this.visualFilter);

    let w = canvasW;
    let h = canvasH;
    if (useFilterFbo) {
      const rect = this.canvas.getBoundingClientRect();
      const pixelScale = getPaperSkyStyleMeta(this.visualStyle).pixelScale;
      const fboW = Math.max(240, Math.round(rect.width * pixelScale));
      const fboH = Math.max(160, Math.round(rect.height * pixelScale));
      this.ensureSceneFbo(fboW, fboH);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.sceneFbo);
      w = this.sceneFboW;
      h = this.sceneFboH;
    } else {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }

    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    const aspect = w / h;
    const fovRad = (this.curFovDeg * Math.PI) / 180;
    mat4Perspective(this.projMat, fovRad, aspect, 0.25, 420.0);
    mat4LookAt(
      this.viewMat,
      this.camPos[0],
      this.camPos[1],
      this.camPos[2],
      this.camTarget[0],
      this.camTarget[1],
      this.camTarget[2],
    );
    mat4Mul(this.vpMat, this.projMat, this.viewMat);

    const camRight: [number, number, number] = [this.viewMat[0], this.viewMat[4], this.viewMat[8]];
    const camUp: [number, number, number] = [this.viewMat[1], this.viewMat[5], this.viewMat[9]];
    const camForward: [number, number, number] = [-this.viewMat[2], -this.viewMat[6], -this.viewMat[10]];

    this.vortexCamBasis.rx = camRight[0];
    this.vortexCamBasis.ry = camRight[1];
    this.vortexCamBasis.rz = camRight[2];
    this.vortexCamBasis.ux = camUp[0];
    this.vortexCamBasis.uy = camUp[1];
    this.vortexCamBasis.uz = camUp[2];
    this.vortexCamBasis.fx = camForward[0];
    this.vortexCamBasis.fy = camForward[1];
    this.vortexCamBasis.fz = camForward[2];
    this.vortexCamBasis.aspect = aspect;
    this.vortexCamBasis.tanHalfFov = Math.tan(fovRad * 0.5);

    const styleIdx = PAPER_SKY_STYLE_INDEX[this.visualStyle];
    const styleMeta = getPaperSkyStyleMeta(this.visualStyle);
    const descentReveal = this.player.descending ? this.player.descentProgress : 0.0;
    const sceneOpacity = Math.max(0, 1 - Math.max(0, (descentReveal - 0.52) / 0.48));
    const fogColor: [number, number, number] = styleMeta.fogColor;
    const airSpeed = Math.hypot(this.player.vx, this.player.vy, this.player.vz);

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    // Pass 1: Luminous Azure Sky & Cloud Sea + Dream Sight Violet Wash
    gl.disable(gl.DEPTH_TEST);
    gl.depthMask(false);
    gl.useProgram(this.skyProg);
    gl.bindVertexArray(this.emptyVao);
    gl.uniform2f(gl.getUniformLocation(this.skyProg, 'uRes'), w, h);
    gl.uniform1f(gl.getUniformLocation(this.skyProg, 'uTime'), this.elapsed);
    gl.uniform3fv(gl.getUniformLocation(this.skyProg, 'uCamRight'), camRight);
    gl.uniform3fv(gl.getUniformLocation(this.skyProg, 'uCamUp'), camUp);
    gl.uniform3fv(gl.getUniformLocation(this.skyProg, 'uCamForward'), camForward);
    gl.uniform1f(gl.getUniformLocation(this.skyProg, 'uTanHalfFov'), Math.tan(fovRad * 0.5));
    const audioPack = sharedHorizonAudioHub.sampleUniforms(this.elapsed);
    const dropZone = resolveDropZone(this.player.x, this.player.z, this.player.y);
    const dropRgb = hexToRgbNorm(dropZone.accentHex);

    const bd = sharedCustomBackdropHub.getShaderParams(performance.now());
    if (!this.customBackdropTex) {
      this.customBackdropTex = gl.createTexture()!;
      gl.bindTexture(gl.TEXTURE_2D, this.customBackdropTex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sharedCustomBackdropHub.getCanvas());
      this.customBackdropVersion = bd.version;
    } else if (bd.version !== this.customBackdropVersion) {
      gl.bindTexture(gl.TEXTURE_2D, this.customBackdropTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sharedCustomBackdropHub.getCanvas());
      this.customBackdropVersion = bd.version;
    }
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.customBackdropTex);
    gl.uniform1i(gl.getUniformLocation(this.skyProg, 'uCustomBackdrop'), 1);
    gl.uniform1f(gl.getUniformLocation(this.skyProg, 'uCustomActive'), bd.active ? 1.0 : 0.0);
    gl.uniform1f(gl.getUniformLocation(this.skyProg, 'uCustomUnfold'), bd.unfold);
    gl.uniform1f(gl.getUniformLocation(this.skyProg, 'uCustomStylize'), bd.stylize);
    gl.uniform1f(gl.getUniformLocation(this.skyProg, 'uCustomParallax'), bd.isParallax ? 1.0 : 0.0);

    gl.uniform1f(gl.getUniformLocation(this.skyProg, 'uDescentReveal'), descentReveal);
    gl.uniform1f(gl.getUniformLocation(this.skyProg, 'uDreamSight'), this.player.dreamSight);
    gl.uniform1i(gl.getUniformLocation(this.skyProg, 'uAudioCount'), audioPack.activeCount);
    gl.uniform4fv(gl.getUniformLocation(this.skyProg, 'uAudioPos'), audioPack.posData);
    gl.uniform4fv(gl.getUniformLocation(this.skyProg, 'uAudioCol'), audioPack.colData);
    gl.uniform3f(gl.getUniformLocation(this.skyProg, 'uDropAccent'), dropRgb[0], dropRgb[1], dropRgb[2]);
    gl.uniform1i(gl.getUniformLocation(this.skyProg, 'uVisualStyle'), styleIdx);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    // Step closed-loop Adaptive Stack Kernel from live Paper Sky environment sensors
    let audioLevel = 0;
    for (let i = 0; i < audioPack.activeCount; i++) {
      audioLevel = Math.max(audioLevel, audioPack.posData[i * 4 + 3] || 0);
    }
    const speedNorm = Math.min(1, airSpeed / 16.0 + this.player.glideSpread * 0.24);
    const altLight = Math.max(0.2, Math.min(1.0, 0.52 + (this.player.y - 2.0) * 0.015 + this.player.dreamSight * 0.28 - descentReveal * 0.35));
    this.adaptiveSensors.proximitySpeed = speedNorm;
    this.adaptiveSensors.skyLight = altLight;
    this.adaptiveSensors.audioResonance = Math.min(1, audioLevel * 1.15);
    this.adaptiveFrame = sharedAdaptiveStackHub.stepRealm('paper-sky', this.lastDt, this.adaptiveSensors);

    if (sceneOpacity > 0.01) {
      // Pass 2: Single-Draw-Call GPU-Instanced Playing Cards (Bridges, Slide, Unfolding, Phantom, Castle & Monoliths)
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(true);
      gl.depthFunc(gl.LESS);

      this.updateInstanceBuffer();
      gl.useProgram(this.cardProg);
      gl.bindVertexArray(this.cardVao);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.cardAtlasTex);
      gl.uniform1i(gl.getUniformLocation(this.cardProg, 'uAtlas'), 0);
      gl.uniformMatrix4fv(gl.getUniformLocation(this.cardProg, 'uViewProj'), false, this.vpMat);
      gl.uniform3fv(gl.getUniformLocation(this.cardProg, 'uCamPos'), this.camPos);
      gl.uniform3f(gl.getUniformLocation(this.cardProg, 'uLightDir'), 0.42, 0.78, -0.46);
      gl.uniform3fv(gl.getUniformLocation(this.cardProg, 'uFogColor'), fogColor);
      gl.uniform1f(gl.getUniformLocation(this.cardProg, 'uFogDensity'), 0.0044);
      gl.uniform1f(gl.getUniformLocation(this.cardProg, 'uTime'), this.elapsed);
      gl.uniform1f(gl.getUniformLocation(this.cardProg, 'uOpacity'), sceneOpacity);
      gl.uniform1f(gl.getUniformLocation(this.cardProg, 'uDreamSight'), this.player.dreamSight);
      gl.uniform1i(gl.getUniformLocation(this.cardProg, 'uVisualStyle'), styleIdx);
      gl.uniform4f(
        gl.getUniformLocation(this.cardProg, 'uFabricAnim'),
        this.adaptiveFrame.reliefScale,
        this.adaptiveFrame.shearWave,
        this.adaptiveFrame.phase,
        this.adaptiveFrame.weaveEnergy,
      );
      gl.uniform4f(
        gl.getUniformLocation(this.cardProg, 'uFabricStyle'),
        this.adaptiveFrame.fabricIndex,
        this.adaptiveFrame.weaveScale,
        this.adaptiveFrame.sheenIntensity,
        this.adaptiveFrame.ditherShift,
      );
      gl.uniform3f(
        gl.getUniformLocation(this.cardProg, 'uFabricSheen'),
        this.adaptiveFrame.sheenRgb[0],
        this.adaptiveFrame.sheenRgb[1],
        this.adaptiveFrame.sheenRgb[2],
      );
      gl.drawElementsInstanced(gl.TRIANGLES, this.cardIndexCount, gl.UNSIGNED_SHORT, 0, this.cards.length);

      // Pass 3: Slope-Aligned ContactShadowProjector
      const shadow = computeContactShadow(this.player, this.cards);
      if (shadow.visible) {
        gl.depthMask(false);
        gl.useProgram(this.shadowProg);
        gl.bindVertexArray(this.emptyVao);
        gl.uniformMatrix4fv(gl.getUniformLocation(this.shadowProg, 'uViewProj'), false, this.vpMat);
        gl.uniform3f(gl.getUniformLocation(this.shadowProg, 'uCenter'), shadow.x, shadow.y, shadow.z);
        gl.uniform1f(gl.getUniformLocation(this.shadowProg, 'uRadius'), shadow.radius);
        gl.uniform1f(gl.getUniformLocation(this.shadowProg, 'uRotY'), shadow.rotY);
        gl.uniform1f(gl.getUniformLocation(this.shadowProg, 'uSlopeX'), shadow.slopeX);
        gl.uniform1f(gl.getUniformLocation(this.shadowProg, 'uOpacity'), shadow.opacity * sceneOpacity);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        gl.depthMask(true);
      }

      // Pass 4: Articulated Paper-Cut Girl + Flared Skirt & Flying-Squirrel Glider Shawl
      this.renderArticulatedGirl(
        airSpeed,
        Math.max(0, 1 - Math.max(0, (descentReveal - 0.68) / 0.32)),
      );

      // Pass 5: Swirling Card Ribbons & Ambient Floating Cards (with angelic helical slipstream wake)
      gl.depthMask(false);
      gl.useProgram(this.particleProg);
      gl.bindVertexArray(this.particleVao);
      gl.uniformMatrix4fv(gl.getUniformLocation(this.particleProg, 'uViewProj'), false, this.vpMat);
      gl.uniform3fv(gl.getUniformLocation(this.particleProg, 'uCamPos'), this.camPos);
      gl.uniform3f(
        gl.getUniformLocation(this.particleProg, 'uAnchorPos'),
        this.player.x,
        this.player.y,
        this.player.z,
      );
      gl.uniform3f(
        gl.getUniformLocation(this.particleProg, 'uPlayerVel'),
        this.player.vx,
        this.player.vy,
        this.player.vz,
      );
      gl.uniform1f(gl.getUniformLocation(this.particleProg, 'uGlideSpread'), this.player.glideSpread);
      gl.uniform1f(
        gl.getUniformLocation(this.particleProg, 'uSlipstream'),
        this.choreography.slipstreamOrbit,
      );
      gl.uniform1f(gl.getUniformLocation(this.particleProg, 'uTime'), this.elapsed);
      gl.uniform3fv(gl.getUniformLocation(this.particleProg, 'uFogColor'), fogColor);
      gl.uniform1f(gl.getUniformLocation(this.particleProg, 'uOpacity'), sceneOpacity * 0.94);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, AMBIENT_CARD_COUNT);

      // Pass 6: Interactive Burst & Updraft Wind Column VFX
      this.renderFxParticles(sceneOpacity);
    }

    // Pass 6b: Native 3D Kinetic Card Vortex (rendered BEFORE Pass 7 so ASCII/Oil/Dots/Invert grade it!)
    sharedVortexMenuHub.step(
      this.lastDt,
      this.camPos[0],
      this.camPos[1],
      this.camPos[2],
      camRight[0],
      camRight[1],
      camRight[2],
      camUp[0],
      camUp[1],
      camUp[2],
      camForward[0],
      camForward[1],
      camForward[2],
      this.elapsed,
    );
    if (sharedVortexMenuHub.isActiveOrAnimating() && this.vortexAtlasTex) {
      const atlasVer = sharedVortexMenuHub.ensureAtlasBaked();
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.vortexAtlasTex);
      if (atlasVer !== this.vortexAtlasVersion) {
        gl.texImage2D(
          gl.TEXTURE_2D,
          0,
          gl.RGBA,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          sharedVortexMenuHub.bakery.canvas,
        );
        this.vortexAtlasVersion = atlasVer;
      }

      gl.bindBuffer(gl.ARRAY_BUFFER, this.vortexInstVbo);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, sharedVortexMenuHub.instanceMatrices);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.vortexMetaVbo);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, sharedVortexMenuHub.instanceMeta);

      // Clear depth slightly or render with depth test so cards self-sort crisply in front of distant world
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(true);
      gl.depthFunc(gl.LEQUAL);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

      gl.useProgram(this.vortexProg);
      gl.bindVertexArray(this.vortexVao);
      gl.uniform1i(gl.getUniformLocation(this.vortexProg, 'uVortexAtlas'), 0);
      gl.uniformMatrix4fv(gl.getUniformLocation(this.vortexProg, 'uViewProj'), false, this.vpMat);
      gl.uniform3fv(gl.getUniformLocation(this.vortexProg, 'uCamPos'), this.camPos);
      gl.uniform1f(
        gl.getUniformLocation(this.vortexProg, 'uNegativePolarity'),
        sharedVortexMenuHub.isNegativePolarity() ? 1.0 : 0.0,
      );
      gl.drawElementsInstanced(
        gl.TRIANGLES,
        this.vortexIndexCount,
        gl.UNSIGNED_SHORT,
        0,
        VORTEX_CARD_COUNT,
      );
    }

    gl.depthMask(true);

    // Pass 7: Live GPU Post-Process Filter & Glyph Light Optical Grading Blit
    if (useFilterFbo && this.sceneColorTex) {
      this.ensureGlyphAtlas(this.visualFilter.glyphSet, this.visualFilter.customGlyphs);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, canvasW, canvasH);
      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.BLEND);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);

      gl.useProgram(this.filterProg);
      gl.bindVertexArray(this.emptyVao);

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.sceneColorTex);
      gl.uniform1i(gl.getUniformLocation(this.filterProg, 'uSceneTex'), 0);

      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, this.glyphAtlasTex);
      gl.uniform1i(gl.getUniformLocation(this.filterProg, 'uGlyphAtlas'), 1);

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      gl.uniform2f(gl.getUniformLocation(this.filterProg, 'uCanvasRes'), canvasW, canvasH);
      gl.uniform1f(gl.getUniformLocation(this.filterProg, 'uDpr'), dpr);
      gl.uniform1f(gl.getUniformLocation(this.filterProg, 'uTime'), this.elapsed);
      gl.uniform1i(gl.getUniformLocation(this.filterProg, 'uFilterStyle'), filterIdx);
      gl.uniform1i(
        gl.getUniformLocation(this.filterProg, 'uColorTint'),
        colorTintToIndex(this.visualFilter.colorTint),
      );
      gl.uniform1i(
        gl.getUniformLocation(this.filterProg, 'uPalette'),
        paletteToIndex(this.visualFilter.palette),
      );
      gl.uniform1f(gl.getUniformLocation(this.filterProg, 'uDensity'), this.visualFilter.density);
      gl.uniform1f(gl.getUniformLocation(this.filterProg, 'uGlow'), this.visualFilter.glow);
      gl.uniform1f(
        gl.getUniformLocation(this.filterProg, 'uGlowThreshold'),
        this.visualFilter.glowThreshold ?? 0.7,
      );
      gl.uniform1f(
        gl.getUniformLocation(this.filterProg, 'uUnderImage'),
        this.visualFilter.underImage ?? 0.16,
      );
      gl.uniform1f(gl.getUniformLocation(this.filterProg, 'uExposure'), this.visualFilter.exposure ?? 0);
      gl.uniform1f(gl.getUniformLocation(this.filterProg, 'uContrast'), this.visualFilter.contrast ?? 1.0);
      gl.uniform1f(gl.getUniformLocation(this.filterProg, 'uGamma'), this.visualFilter.gamma ?? 1.0);
      gl.uniform1f(gl.getUniformLocation(this.filterProg, 'uDetail'), this.visualFilter.detail ?? 0);
      gl.uniform1f(gl.getUniformLocation(this.filterProg, 'uInvert'), this.visualFilter.invert ? 1.0 : 0.0);
      gl.uniform1i(
        gl.getUniformLocation(this.filterProg, 'uMotion'),
        motionFxToIndex(this.visualFilter.motion ?? 'none'),
      );
      gl.uniform1f(gl.getUniformLocation(this.filterProg, 'uGlyphCount'), this.glyphAtlasCount);
      gl.uniform1f(
        gl.getUniformLocation(this.filterProg, 'uShimmer'),
        this.visualFilter.shimmer ? 1.0 : 0.0,
      );

      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.enable(gl.BLEND);
    }

    gl.bindVertexArray(null);
  }

  private handleKeyDown = (e: KeyboardEvent) => {
    if (
      this.paused ||
      this.inputPaused ||
      e.target instanceof HTMLInputElement ||
      e.target instanceof HTMLTextAreaElement
    ) {
      return;
    }
    const isFreshPress = !this.keys.has(e.code);
    this.keys.add(e.code);

    // Live Kinetic Card Vortex key coupling (locomotion WASD stays active!)
    if (sharedVortexMenuHub.isOpen()) {
      if ((e.code === 'Space' || e.code === 'KeyF') && isFreshPress) {
        e.preventDefault();
        sharedVortexMenuHub.triggerPortalLeap();
        this.jumpQueued = true;
        this.dashQueued = e.code === 'KeyF';
        this.hasMoved = true;
        return;
      }
      if (e.code === 'KeyC' && !e.shiftKey && !e.ctrlKey && !e.metaKey && isFreshPress) {
        e.preventDefault();
        sharedVortexMenuHub.cycleInspectRig();
        return;
      }
      if ((e.code === 'ArrowLeft' || e.code === 'BracketLeft') && isFreshPress) {
        e.preventDefault();
        sharedVortexMenuHub.stepDomain(-1);
        return;
      }
      if ((e.code === 'ArrowRight' || e.code === 'BracketRight') && isFreshPress) {
        e.preventDefault();
        sharedVortexMenuHub.stepDomain(1);
        return;
      }
    }

    if (e.code === 'Space') {
      e.preventDefault();
      if (isFreshPress) {
        this.jumpQueued = true;
      }
      this.hasMoved = true;
    } else if (e.code === 'KeyF' && isFreshPress) {
      this.dashQueued = true;
      this.hasMoved = true;
    } else if (e.code === 'KeyQ' && isFreshPress) {
      this.dreamSightActive = !this.dreamSightActive;
      this.hasMoved = true;
    } else if (e.code === 'KeyR' && isFreshPress) {
      this.respawnAtCentralDeck();
    } else if (e.code === 'KeyV' && isFreshPress) {
      this.flipCameraPov();
    }
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private handleContextMenu = (e: MouseEvent) => {
    e.preventDefault();
  };

  private pickVortexAtPointer(clientX: number, clientY: number) {
    const rect = this.canvas.getBoundingClientRect();
    const ndcX = ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    const ndcY = -(((clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1);
    const b = this.vortexCamBasis;
    const vx = ndcX * b.aspect * b.tanHalfFov;
    const vy = ndcY * b.tanHalfFov;
    let dx = b.fx + b.rx * vx + b.ux * vy;
    let dy = b.fy + b.ry * vx + b.uy * vy;
    let dz = b.fz + b.rz * vx + b.uz * vy;
    const invLen = 1 / (Math.hypot(dx, dy, dz) || 1);
    dx *= invLen;
    dy *= invLen;
    dz *= invLen;
    return sharedVortexMenuHub.pickRay(
      this.camPos[0],
      this.camPos[1],
      this.camPos[2],
      dx,
      dy,
      dz,
      ndcX,
      ndcY,
    );
  }

  private handleWheel = (e: WheelEvent) => {
    if (this.paused || this.inputPaused) return;
    if (!sharedVortexMenuHub.isOpen()) return;
    e.preventDefault();
    sharedVortexMenuHub.nudgeSpiral(e.deltaY * 0.004);
    this.vortexWheelAccum += e.deltaY;
    if (Math.abs(this.vortexWheelAccum) >= 140) {
      sharedVortexMenuHub.stepDomain(this.vortexWheelAccum > 0 ? 1 : -1);
      this.vortexWheelAccum = 0;
    }
  };

  private handlePointerDown = (e: PointerEvent) => {
    if (this.paused || this.inputPaused) return;
    // Right-click triggers butterfly-paper dash!
    if (e.button === 2) {
      this.dashQueued = true;
      this.hasMoved = true;
      return;
    }

    // 3D Raycast Grab/Click against live Kinetic Card Vortex cards & center aperture
    if (sharedVortexMenuHub.isOpen() && e.button === 0) {
      const pick = this.pickVortexAtPointer(e.clientX, e.clientY);
      const res = sharedVortexMenuHub.handlePointerDown(
        pick.slotIndex,
        pick.apertureHit,
        e.clientX,
        e.clientY,
        pick.localU,
      );
      if (res === 'dial-grabbed') {
        this.vortexGrabbing = true;
        this.canvas.setPointerCapture(e.pointerId);
        return;
      }
      if (res === 'card-clicked' || res === 'aperture-leap') {
        return;
      }
    }

    this.pointerActive = true;
    this.pointerMoved = false;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.canvas.setPointerCapture(e.pointerId);
  };

  private handlePointerMove = (e: PointerEvent) => {
    if (this.paused || this.inputPaused) return;

    if (this.vortexGrabbing) {
      sharedVortexMenuHub.handlePointerDrag(e.clientX, e.clientY);
      this.canvas.style.cursor = 'ew-resize';
      return;
    }

    if (!this.pointerActive) {
      if (sharedVortexMenuHub.isOpen()) {
        const pick = this.pickVortexAtPointer(e.clientX, e.clientY);
        sharedVortexMenuHub.handleHover(pick.slotIndex);
        if (pick.hit) {
          const card = sharedVortexMenuHub.cards[pick.slotIndex];
          this.canvas.style.cursor = card?.kind === 'dial' ? 'ew-resize' : 'pointer';
        } else if (pick.apertureHit) {
          this.canvas.style.cursor = 'zoom-in';
        } else {
          this.canvas.style.cursor = 'grab';
        }
      } else {
        this.canvas.style.cursor = 'grab';
      }
      return;
    }

    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    if (Math.abs(dx) + Math.abs(dy) > 5) {
      this.pointerMoved = true;
      this.hasMoved = true;
    }
    this.targetCamYaw -= dx * 0.0052;
    this.targetCamPitch = Math.max(-0.16, Math.min(0.66, this.targetCamPitch + dy * 0.0038));

    if (e.pointerType === 'touch') {
      this.virtualSteerZ = Math.max(-1, Math.min(1, this.virtualSteerZ - dy * 0.015));
      this.virtualSteerX = Math.max(-1, Math.min(1, dx * 0.04));
    }

    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
  };

  private handlePointerUp = (e: PointerEvent) => {
    if (this.vortexGrabbing) {
      this.vortexGrabbing = false;
      sharedVortexMenuHub.handlePointerUp();
      if (this.canvas.hasPointerCapture(e.pointerId)) {
        this.canvas.releasePointerCapture(e.pointerId);
      }
      return;
    }
    if (!this.pointerActive) return;
    if (!this.pointerMoved && e.pointerType === 'touch') {
      this.jumpQueued = true;
      this.hasMoved = true;
    }
    this.pointerActive = false;
    this.virtualSteerX = 0;
    this.virtualSteerZ = 0;
    if (this.canvas.hasPointerCapture(e.pointerId)) {
      this.canvas.releasePointerCapture(e.pointerId);
    }
  };

  private handleContextLost = (e: Event) => {
    e.preventDefault();
    this.contextLost = true;
    this.callbacks.onContextLost?.();
  };

  private handleContextRestored = () => {
    this.contextLost = false;
    this.initGL();
    this.resize();
  };

  public resize = () => {
    // Dynamic resolution: full crisp DPR when a 2D filter (ASCII/Dots/Oil/Grain/Scan) is active;
    // otherwise driven directly by the active visual style's pixelScale.
    const rect = this.canvas.getBoundingClientRect();
    const useFilterFbo = hasActiveOpticalAdjustments(this.visualFilter);
    const scale = useFilterFbo
      ? Math.min(window.devicePixelRatio || 1, 2)
      : getPaperSkyStyleMeta(this.visualStyle).pixelScale;
    const cw = Math.max(240, Math.round(rect.width * scale));
    const ch = Math.max(160, Math.round(rect.height * scale));
    if (this.canvas.width !== cw || this.canvas.height !== ch) {
      this.canvas.width = cw;
      this.canvas.height = ch;
    }
  };

  private attachEvents() {
    window.addEventListener('resize', this.resize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    this.canvas.addEventListener('contextmenu', this.handleContextMenu);
    this.canvas.addEventListener('pointerdown', this.handlePointerDown);
    this.canvas.addEventListener('pointermove', this.handlePointerMove);
    this.canvas.addEventListener('pointerup', this.handlePointerUp);
    this.canvas.addEventListener('pointercancel', this.handlePointerUp);
    this.canvas.addEventListener('wheel', this.handleWheel, { passive: false });
    this.canvas.addEventListener('webglcontextlost', this.handleContextLost);
    this.canvas.addEventListener('webglcontextrestored', this.handleContextRestored);
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.resize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    this.canvas.removeEventListener('contextmenu', this.handleContextMenu);
    this.canvas.removeEventListener('pointerdown', this.handlePointerDown);
    this.canvas.removeEventListener('pointermove', this.handlePointerMove);
    this.canvas.removeEventListener('pointerup', this.handlePointerUp);
    this.canvas.removeEventListener('pointercancel', this.handlePointerUp);
    this.canvas.removeEventListener('wheel', this.handleWheel);
    this.canvas.removeEventListener('webglcontextlost', this.handleContextLost);
    this.canvas.removeEventListener('webglcontextrestored', this.handleContextRestored);

    const gl = this.gl;
    gl.deleteTexture(this.cardAtlasTex);
    if (this.vortexAtlasTex) gl.deleteTexture(this.vortexAtlasTex);
    if (this.customBackdropTex) gl.deleteTexture(this.customBackdropTex);
    if (this.glyphAtlasTex) gl.deleteTexture(this.glyphAtlasTex);
    if (this.sceneColorTex) gl.deleteTexture(this.sceneColorTex);
    if (this.sceneDepthRb) gl.deleteRenderbuffer(this.sceneDepthRb);
    if (this.sceneFbo) gl.deleteFramebuffer(this.sceneFbo);
    gl.deleteVertexArray(this.emptyVao);
    gl.deleteVertexArray(this.cardVao);
    gl.deleteBuffer(this.cardGeomVbo);
    gl.deleteBuffer(this.cardGeomIbo);
    gl.deleteBuffer(this.cardInstanceVbo);
    gl.deleteVertexArray(this.vortexVao);
    gl.deleteBuffer(this.vortexGeomVbo);
    gl.deleteBuffer(this.vortexGeomIbo);
    gl.deleteBuffer(this.vortexInstVbo);
    gl.deleteBuffer(this.vortexMetaVbo);
    for (const part of this.girlParts) {
      gl.deleteVertexArray(part.vao);
      gl.deleteBuffer(part.vbo);
      gl.deleteBuffer(part.ibo);
    }
    gl.deleteVertexArray(this.particleVao);
    gl.deleteBuffer(this.particleQuadVbo);
    gl.deleteBuffer(this.particleInstanceVbo);
    gl.deleteVertexArray(this.fxVao);
    gl.deleteBuffer(this.fxVbo);
    gl.deleteProgram(this.skyProg);
    gl.deleteProgram(this.cardProg);
    gl.deleteProgram(this.girlProg);
    gl.deleteProgram(this.shadowProg);
    gl.deleteProgram(this.particleProg);
    gl.deleteProgram(this.fxProg);
    gl.deleteProgram(this.filterProg);
    gl.deleteProgram(this.vortexProg);
  }
}

export { CLOUD_BREAK_Y };
