// D4N1A Edition — Single-Context Three.js Sky Viewport
// Renders:
//   1. Styled zero-FBO Sky Dome (6 efficient styles + ultra-light Voice-Safe Floor)
//   2. ONE Unified 36-Card Morphing Deck (Perimeter Halo default -> Spire, Rotunda, Ziggurat, Cloister, Moebius, Crown) with S/M/L scale
//   3. Articulated Paper Sky Protagonist (or Orb toggle) with genuine Paper Sky card physics:
//      triple-jump, coyote time, hold-Space airfoil hover-glide, F butterfly dash, Shift dive swoop,
//      spring-damper card dip/tilt, and trajectory-predictive Angelic Catch-Cards
//   4. Persistent Anchored Chains + clickable 3D Chain Dock Beacons
//   5. Realistic Sunlit Meadow Clearing with Virginia Trees, Instruments, and autonomous Pixel-Art Sprite Residents
//   6. Adaptive FPS + PixelScale Call Priority Governor

import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  D4N1A_CARD_FS,
  ONAROOM_MOODS,
  ONAROOM_STYLES,
  PAPER_SKY_LOBBY_CARD_VS,
  PAPER_SKY_LOBBY_SKY_FS,
  PAPER_SKY_LOBBY_SKY_VS,
} from '../engine/onaroomPaperSkyLobby';
import {
  D4N1A_CARD_INKS,
  D4N1A_CARD_SCALE_MULT,
  D4N1A_CHAIN_TOOLS,
  D4N1A_SPRITE_RESIDENTS,
  D4N1A_UNIFIED_CARD_COUNT,
  D4n1aAvatarMode,
  D4n1aCallGovernorState,
  D4n1aChain,
  D4n1aDropInAsset,
  D4n1aPlacedResident,
  D4n1aSpriteResidentId,
  D4n1aVisualNodes,
  buildD4n1aCardBackAtlasCanvas,
  buildD4n1aEmoteAtlasCanvas,
  buildResidentSpriteCanvas,
  computeD4n1aStructurePoses,
} from '../engine/d4n1a/d4n1aTypes';
import {
  buildArticulatedGirlGeometry,
  type PaperGirlPartGeometry,
} from '../engine/paperSky/InstancedWorldBuilder';
import { isInstrumentId, type PlaceableId } from '../data/virginiaTrees';
import type { D4n1aLivePeer } from '../engine/d4n1a/d4n1aLiveCallEngine';

export type D4n1aCameraFocus = 'tower' | 'clearing' | 'explorer' | { chainId: string };

export interface D4n1aExplorerTelemetry {
  x: number;
  y: number;
  z: number;
  radius: number;
  yaw: number;
  inFloatingField: boolean;
  jumpSteps: number;
  trailPoints: [number, number, number][];
  physicsState: string;
  jumpsRemaining: number;
  isGliding: boolean;
  onGround: boolean;
}

export interface D4n1aSkyCanvasProps {
  visuals: D4n1aVisualNodes;
  governor: D4n1aCallGovernorState;
  chains: D4n1aChain[];
  activeChainId: string | null;
  dropInAssets: D4n1aDropInAsset[];
  avatarMode: D4n1aAvatarMode;
  residents: D4n1aPlacedResident[];
  cardsFlipped?: boolean;
  livePeers?: D4n1aLivePeer[];
  cameraFocus: D4n1aCameraFocus;
  jumpSignal: number;
  resetExplorerSignal: number;
  onExplorerChange: (telemetry: D4n1aExplorerTelemetry) => void;
  onSelectChain: (chainId: string) => void;
  onClickDropInAsset: (asset: D4n1aDropInAsset) => void;
  onClickResident?: (residentId: D4n1aSpriteResidentId) => void;
  onStartWalking?: () => void;
  onFrameTimeSample: (ms: number) => void;
}

const MAX_STRUCTURE_CARDS = D4N1A_UNIFIED_CARD_COUNT; // Unified 36-card deck
const MAX_CATCH_CARDS = 18;
const CLEARING_RADIUS = 18.6;

// Paper Sky World Physics constants (tuned for D4N1A's 18.6u meadow + open sky)
const GRAVITY = -26.5;
const JUMP_VY_1 = 12.2;
const JUMP_VY_2 = 11.2;
const JUMP_VY_3 = 10.6;
const MAX_JUMPS = 3;
const COYOTE_TIME = 0.14;
const JUMP_BUFFER_TIME = 0.12;
const GLIDE_FALL_MAX = -2.15;
const DIVE_FALL_SPEED = -23.0;
const DASH_SPEED = 22.0;
const DASH_DURATION = 0.22;
const DASH_COOLDOWN = 0.65;
const RUN_SPEED = 11.4;
const AIR_RUN_SPEED = 12.2;

interface CatchCardSlot {
  active: boolean;
  isTrail: boolean;
  x: number;
  y: number;
  z: number;
  startX: number;
  startY: number;
  startZ: number;
  targetX: number;
  targetY: number;
  targetZ: number;
  yaw: number;
  progress: number;
  dipY: number;
  dipVel: number;
  tiltX: number;
  tiltVelX: number;
  tiltZ: number;
  tiltVelZ: number;
  visited: boolean;
  holdTimer: number;
  cardIdx: number;
}

interface ProtagonistRig {
  root: THREE.Group;
  pivots: Record<PaperGirlPartGeometry['id'], THREE.Group>;
  shadow: THREE.Mesh;
  geometries: THREE.BufferGeometry[];
  materials: THREE.Material[];
}

function shortestAngleLerp(current: number, target: number, alpha: number): number {
  let diff = target - current;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * alpha;
}

function detectSoftwareGl(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function makeContactShadowTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const x = c.getContext('2d');
  if (x) {
    const g = x.createRadialGradient(64, 64, 6, 64, 64, 60);
    g.addColorStop(0, 'rgba(34, 46, 26, 0.44)');
    g.addColorStop(0.52, 'rgba(34, 46, 26, 0.18)');
    g.addColorStop(1, 'rgba(34, 46, 26, 0)');
    x.fillStyle = g;
    x.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildProtagonistRig(shadowTex: THREE.CanvasTexture): ProtagonistRig {
  const parts = buildArticulatedGirlGeometry();
  const root = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const offsets: Record<PaperGirlPartGeometry['id'], [number, number, number]> = {
    torso: [0, 0.28, 0],
    apron: [0, 0.26, -0.01],
    skirt: [0, 0.34, 0],
    bow: [0, 0.36, 0.15],
    head: [0, 0.74, 0],
    hairL: [-0.14, 0.94, 0.09],
    hairR: [0.14, 0.94, 0.09],
    armL: [-0.17, 0.66, 0],
    armR: [0.17, 0.66, 0],
    legL: [-0.09, 0.06, 0],
    legR: [0.09, 0.06, 0],
    gliderCape: [0, 0.68, 0.06],
    scarf: [0, 0.7, 0.08],
  };

  const pivots = {} as Record<PaperGirlPartGeometry['id'], THREE.Group>;

  for (const part of parts) {
    const vertCount = Math.floor(part.vertices.length / 7);
    const positions = new Float32Array(vertCount * 3);
    const normals = new Float32Array(vertCount * 3);
    for (let i = 0; i < vertCount; i++) {
      positions[i * 3] = part.vertices[i * 7];
      positions[i * 3 + 1] = part.vertices[i * 7 + 1];
      positions[i * 3 + 2] = part.vertices[i * 7 + 2];
      normals[i * 3] = part.vertices[i * 7 + 3];
      normals[i * 3 + 1] = part.vertices[i * 7 + 4];
      normals[i * 3 + 2] = part.vertices[i * 7 + 5];
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    geo.setIndex(new THREE.BufferAttribute(part.indices, 1));
    geometries.push(geo);

    const col = new THREE.Color(part.color[0], part.color[1], part.color[2]);
    const doubleSided = part.id === 'skirt' || part.id === 'gliderCape' || part.id === 'scarf';
    const mat = new THREE.MeshStandardMaterial({
      color: col,
      roughness: 0.72,
      metalness: 0.04,
      side: doubleSided ? THREE.DoubleSide : THREE.FrontSide,
    });
    materials.push(mat);

    const mesh = new THREE.Mesh(geo, mat);
    const pivot = new THREE.Group();
    const [ox, oy, oz] = offsets[part.id];
    pivot.position.set(ox, oy, oz);
    pivot.add(mesh);
    // Offset vertically so soles of feet sit cleanly at y = 0
    pivot.position.y += 0.32;
    root.add(pivot);
    pivots[part.id] = pivot;
  }

  root.scale.setScalar(1.65);

  const shadowGeo = new THREE.PlaneGeometry(2.1, 2.1);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.65,
  });
  geometries.push(shadowGeo);
  materials.push(shadowMat);
  const shadow = new THREE.Mesh(shadowGeo, shadowMat);

  return { root, pivots, shadow, geometries, materials };
}

/** Crisp 32x32 2-frame pixel-art sprite textures for all 12 autonomous Sprite Residents */
function makePixelResidentTexture(id: D4n1aSpriteResidentId, frame: 0 | 1): THREE.CanvasTexture {
  const c = buildResidentSpriteCanvas(id, frame);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  return tex;
}

function makeClearingGroundTextures(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 1024;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  const b = document.createElement('canvas');
  b.width = size;
  b.height = size;
  const btx = b.getContext('2d')!;

  const half = size / 2;

  const bg = ctx.createRadialGradient(half, half, 24, half, half, half);
  bg.addColorStop(0, '#685942');
  bg.addColorStop(0.14, '#768859');
  bg.addColorStop(0.45, '#7e955d');
  bg.addColorStop(0.76, '#6e8651');
  bg.addColorStop(0.86, '#c7bfb0');
  bg.addColorStop(1, '#b5ac9c');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  btx.fillStyle = '#808080';
  btx.fillRect(0, 0, size, size);

  let s = 918273;
  const rnd = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };

  for (let i = 0; i < 480; i++) {
    const ang = rnd() * Math.PI * 2;
    const rad = Math.sqrt(rnd()) * half * 0.84;
    const px = half + Math.cos(ang) * rad;
    const py = half + Math.sin(ang) * rad;
    const r = 10 + rnd() * 34;
    const tones = ['#8ea369', '#647b49', '#9ab074', '#586d41', '#83915c'];
    ctx.fillStyle = tones[Math.floor(rnd() * tones.length)];
    ctx.globalAlpha = 0.14 + rnd() * 0.14;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  for (let i = 0; i < 3400; i++) {
    const ang = rnd() * Math.PI * 2;
    const rad = Math.sqrt(rnd()) * half * 0.85;
    const px = half + Math.cos(ang) * rad;
    const py = half + Math.sin(ang) * rad;
    const len = 3 + rnd() * 7;
    const tilt = (rnd() - 0.5) * 0.9;
    ctx.strokeStyle = rad < 78 ? (rnd() > 0.5 ? '#554634' : '#7c6b53') : rnd() > 0.45 ? '#9ab173' : '#53683b';
    ctx.lineWidth = 1.1;
    ctx.globalAlpha = 0.32;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px + Math.cos(tilt) * len, py + Math.sin(tilt) * len);
    ctx.stroke();

    btx.fillStyle = rnd() > 0.5 ? '#989898' : '#686868';
    btx.fillRect(px, py, 2, 2);
  }
  ctx.globalAlpha = 1;

  const blockCount = 36;
  for (let i = 0; i < blockCount; i++) {
    const a0 = (i / blockCount) * Math.PI * 2;
    const a1 = ((i + 1) / blockCount) * Math.PI * 2;
    const shade = 196 + Math.round((rnd() - 0.5) * 20);
    ctx.fillStyle = `rgb(${shade}, ${shade - 6}, ${shade - 16})`;
    ctx.beginPath();
    ctx.arc(half, half, half * 0.995, a0 + 0.005, a1 - 0.005);
    ctx.arc(half, half, half * 0.85, a1 - 0.005, a0 + 0.005, true);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(72, 68, 58, 0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();

    btx.strokeStyle = '#383838';
    btx.lineWidth = 3;
    btx.stroke();
  }

  const steppingStones: [number, number, number][] = [
    [0, 120, 26],
    [22, 178, 22],
    [-8, 238, 25],
    [16, 298, 23],
    [-4, 362, 26],
    [12, 418, 21],
  ];
  for (const [ox, oy, sr] of steppingStones) {
    ctx.fillStyle = '#cfc7b7';
    ctx.beginPath();
    ctx.ellipse(half + ox, half + oy, sr * 1.15, sr * 0.82, rnd() * 0.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(78, 72, 58, 0.32)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  for (let i = 0; i < 240; i++) {
    const ang = rnd() * Math.PI * 2;
    const rad = 26 + Math.pow(rnd(), 0.72) * 195;
    const px = half + Math.cos(ang) * rad;
    const py = half + Math.sin(ang) * rad;
    ctx.fillStyle = rnd() > 0.35 ? '#f7bfd2' : '#fde5ee';
    ctx.globalAlpha = 0.78;
    ctx.beginPath();
    ctx.ellipse(px, py, 2.2 + rnd() * 2.2, 1.3 + rnd() * 1.2, rnd() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(b);
  bumpMap.anisotropy = maxAnisotropy;

  return { map, bumpMap };
}

function makeBeaconLabelTexture(title: string, subtitle: string, inkHex: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 384;
  c.height = 112;
  const x = c.getContext('2d');
  if (x) {
    x.fillStyle = '#faf9f5';
    x.fillRect(4, 4, 376, 104);
    x.strokeStyle = inkHex;
    x.lineWidth = 3;
    x.strokeRect(4, 4, 376, 104);
    x.fillStyle = inkHex;
    x.font = '600 32px "EB Garamond", Garamond, Georgia, serif';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillText(title.slice(0, 22), 192, 42);
    x.font = '500 18px "IBM Plex Mono", monospace';
    x.globalAlpha = 0.78;
    x.fillText(subtitle.slice(0, 26), 192, 79);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeOrbTexture(inner: string, outer: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 96;
  c.height = 96;
  const x = c.getContext('2d');
  if (x) {
    const g = x.createRadialGradient(38, 34, 3, 48, 48, 44);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.32, inner);
    g.addColorStop(0.74, outer);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, 96, 96);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildDropInAssetMesh(
  assetId: PlaceableId,
  shadowTex: THREE.CanvasTexture,
  inkHex: string,
): THREE.Group {
  const group = new THREE.Group();

  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.75,
  });
  const shadowPlane = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 5.2), shadowMat);
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.03;
  group.add(shadowPlane);

  if (assetId === 'upright-piano') {
    const walnut = new THREE.MeshStandardMaterial({ color: '#3b261c', roughness: 0.42, metalness: 0.12 });
    const matteTrim = new THREE.MeshStandardMaterial({ color: '#241712', roughness: 0.75, metalness: 0.08 });
    const ivory = new THREE.MeshStandardMaterial({ color: '#f8f5ec', roughness: 0.25, metalness: 0.05 });
    const brass = new THREE.MeshStandardMaterial({ color: '#d4a64a', roughness: 0.28, metalness: 0.85 });

    const body = new THREE.Mesh(new THREE.BoxGeometry(2.8, 2.35, 0.95), walnut);
    body.position.set(0, 1.18, -0.15);
    group.add(body);

    const lid = new THREE.Mesh(new THREE.BoxGeometry(2.96, 0.14, 1.08), matteTrim);
    lid.position.set(0, 2.42, -0.14);
    group.add(lid);

    const keybed = new THREE.Mesh(new THREE.BoxGeometry(2.84, 0.24, 0.82), walnut);
    keybed.position.set(0, 1.24, 0.44);
    group.add(keybed);

    const whiteKeys = new THREE.Mesh(new THREE.BoxGeometry(2.56, 0.09, 0.46), ivory);
    whiteKeys.position.set(0, 1.4, 0.56);
    group.add(whiteKeys);
    const blackKeys = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.07, 0.24), matteTrim);
    blackKeys.position.set(0, 1.45, 0.45);
    group.add(blackKeys);

    for (const sx of [-1.2, 1.2]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.16, 0.18), matteTrim);
      leg.position.set(sx, 0.58, 0.68);
      group.add(leg);
    }

    const sheet = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.62, 0.04),
      new THREE.MeshStandardMaterial({ color: '#faf8f2', roughness: 0.85 }),
    );
    sheet.position.set(0, 1.88, 0.38);
    sheet.rotation.x = -0.22;
    group.add(sheet);

    for (const px of [-0.26, 0, 0.26]) {
      const pedal = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.06, 0.28), brass);
      pedal.position.set(px, 0.14, 0.38);
      group.add(pedal);
    }

    const benchTop = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.14, 0.65), walnut);
    benchTop.position.set(0, 0.88, 1.55);
    group.add(benchTop);
    for (const [bx, bz] of [
      [-0.64, 1.3],
      [0.64, 1.3],
      [-0.64, 1.8],
      [0.64, 1.8],
    ]) {
      const bLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.04, 0.85, 8), matteTrim);
      bLeg.position.set(bx, 0.43, bz);
      group.add(bLeg);
    }
    return group;
  }

  if (assetId === 'concert-harp') {
    const goldWood = new THREE.MeshStandardMaterial({ color: '#c89b4b', roughness: 0.34, metalness: 0.55 });
    const spruce = new THREE.MeshStandardMaterial({ color: '#e9d8b5', roughness: 0.65, metalness: 0.05 });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.78, 0.24, 12), goldWood);
    base.position.y = 0.12;
    group.add(base);
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 3.1, 10), goldWood);
    pillar.position.set(0, 1.68, 0.48);
    group.add(pillar);
    const soundbox = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.34, 2.75, 10), spruce);
    soundbox.position.set(0, 1.4, -0.35);
    soundbox.rotation.x = 0.32;
    group.add(soundbox);
    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.24, 1.45), goldWood);
    neck.position.set(0, 2.95, 0.04);
    neck.rotation.x = -0.36;
    group.add(neck);
    return group;
  }

  if (assetId === 'marimba') {
    const rosewood = new THREE.MeshStandardMaterial({ color: '#6b2f24', roughness: 0.48, metalness: 0.08 });
    const tubeMat = new THREE.MeshStandardMaterial({ color: '#9ba7b8', roughness: 0.32, metalness: 0.78 });
    const frameMat = new THREE.MeshStandardMaterial({ color: '#202632', roughness: 0.72, metalness: 0.2 });
    const rail = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.14, 0.85), frameMat);
    rail.position.y = 1.45;
    group.add(rail);
    for (let i = 0; i < 8; i++) {
      const t = i / 7;
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 0.95 - t * 0.32), rosewood);
      bar.position.set(-1.12 + i * 0.32, 1.56, 0);
      group.add(bar);
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.95 - t * 0.45, 8), tubeMat);
      tube.position.set(-1.12 + i * 0.32, 1.0 - t * 0.18, 0);
      group.add(tube);
    }
    for (const sx of [-1.35, 1.35]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.45, 0.75), frameMat);
      leg.position.set(sx, 0.72, 0);
      group.add(leg);
    }
    return group;
  }

  if (assetId === 'pergola') {
    const cedar = new THREE.MeshStandardMaterial({ color: '#8e6345', roughness: 0.78, metalness: 0.04 });
    const beam = new THREE.MeshStandardMaterial({ color: '#6e4931', roughness: 0.82, metalness: 0.04 });
    for (const [px, pz] of [
      [-1.8, -1.6],
      [1.8, -1.6],
      [-1.8, 1.6],
      [1.8, 1.6],
    ]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.22, 3.4, 0.22), cedar);
      post.position.set(px, 1.7, pz);
      group.add(post);
    }
    for (let i = -2; i <= 2; i++) {
      const rafter = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.14, 0.16), beam);
      rafter.position.set(0, 3.48, i * 0.75);
      group.add(rafter);
    }
    return group;
  }

  if (assetId === 'pond') {
    const stone = new THREE.MeshStandardMaterial({ color: '#8d96a6', roughness: 0.84, metalness: 0.05 });
    const water = new THREE.MeshStandardMaterial({ color: '#4c88d4', roughness: 0.12, metalness: 0.28 });
    const rim = new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.24, 10, 28), stone);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.14;
    group.add(rim);
    const basin = new THREE.Mesh(new THREE.CircleGeometry(2.15, 28), water);
    basin.rotation.x = -Math.PI / 2;
    basin.position.y = 0.16;
    group.add(basin);
    return group;
  }

  if (assetId === 'lantern') {
    const iron = new THREE.MeshStandardMaterial({ color: '#1c2436', roughness: 0.55, metalness: 0.65 });
    const glow = new THREE.MeshBasicMaterial({ color: '#ffe3a8' });
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 2.3, 8), iron);
    post.position.y = 1.15;
    group.add(post);
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.58, 0.46), glow);
    lamp.position.y = 2.55;
    group.add(lamp);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.44, 0.34, 4), iron);
    cap.position.y = 2.98;
    cap.rotation.y = Math.PI / 4;
    group.add(cap);
    return group;
  }

  if (assetId === 'standing-cello') {
    const spruce = new THREE.MeshStandardMaterial({ color: '#9c4b22', roughness: 0.36, metalness: 0.12 });
    const ebony = new THREE.MeshStandardMaterial({ color: '#1b1817', roughness: 0.65, metalness: 0.1 });
    const steel = new THREE.MeshStandardMaterial({ color: '#c4cdd8', roughness: 0.24, metalness: 0.85 });
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.02, 0.72, 8), steel);
    pin.position.y = 0.36;
    group.add(pin);
    const lowerBout = new THREE.Mesh(new THREE.SphereGeometry(0.56, 14, 12), spruce);
    lowerBout.scale.set(1.0, 1.05, 0.38);
    lowerBout.position.y = 1.2;
    group.add(lowerBout);
    const upperBout = new THREE.Mesh(new THREE.SphereGeometry(0.42, 14, 12), spruce);
    upperBout.scale.set(1.0, 1.05, 0.36);
    upperBout.position.y = 1.96;
    group.add(upperBout);
    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.25, 0.11), ebony);
    neck.position.set(0, 2.75, 0.08);
    group.add(neck);
    return group;
  }

  if (assetId === 'modular-synth') {
    const walnut = new THREE.MeshStandardMaterial({ color: '#5b3824', roughness: 0.55, metalness: 0.06 });
    const panel = new THREE.MeshStandardMaterial({ color: '#1d2432', roughness: 0.38, metalness: 0.45 });
    const brass = new THREE.MeshStandardMaterial({ color: '#d8b25a', roughness: 0.3, metalness: 0.78 });
    const stand = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.15, 0.8), walnut);
    stand.position.y = 0.58;
    group.add(stand);
    const rack = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.95, 0.55), panel);
    rack.position.set(0, 1.5, -0.06);
    rack.rotation.x = -0.35;
    group.add(rack);
    for (let i = -3; i <= 3; i++) {
      const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.08, 8), brass);
      knob.rotation.x = Math.PI / 2 - 0.35;
      knob.position.set(i * 0.25, 1.56, 0.22);
      group.add(knob);
    }
    return group;
  }

  if (assetId === 'singing-bowl') {
    const cedar = new THREE.MeshStandardMaterial({ color: '#704b33', roughness: 0.78, metalness: 0.04 });
    const bronze = new THREE.MeshStandardMaterial({ color: '#c9973e', roughness: 0.26, metalness: 0.82 });
    const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.52, 0.85, 12), cedar);
    stand.position.y = 0.43;
    group.add(stand);
    const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.46, 16, 12, 0, Math.PI * 2, Math.PI * 0.35, Math.PI * 0.65), bronze);
    bowl.position.y = 1.18;
    group.add(bowl);
    return group;
  }

  if (assetId === 'bench') {
    const cedar = new THREE.MeshStandardMaterial({ color: '#8f6544', roughness: 0.76, metalness: 0.04 });
    const iron = new THREE.MeshStandardMaterial({ color: '#273042', roughness: 0.52, metalness: 0.65 });
    const seat = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.14, 0.78), cedar);
    seat.position.y = 0.88;
    group.add(seat);
    const back = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.52, 0.1), cedar);
    back.position.set(0, 1.32, -0.36);
    back.rotation.x = -0.16;
    group.add(back);
    for (const sx of [-1.05, 1.05]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.86, 0.68), iron);
      leg.position.set(sx, 0.43, 0);
      group.add(leg);
    }
    return group;
  }

  if (assetId === 'stone') {
    const rockA = new THREE.MeshStandardMaterial({ color: '#9a968c', roughness: 0.92, metalness: 0.04 });
    const rockB = new THREE.MeshStandardMaterial({ color: '#7d856f', roughness: 0.88, metalness: 0.04 });
    const main = new THREE.Mesh(new THREE.DodecahedronGeometry(1.1, 1), rockA);
    main.scale.set(1.35, 0.68, 1.05);
    main.position.y = 0.52;
    group.add(main);
    const side = new THREE.Mesh(new THREE.DodecahedronGeometry(0.65, 1), rockB);
    side.scale.set(1.2, 0.62, 0.95);
    side.position.set(1.05, 0.34, 0.5);
    group.add(side);
    return group;
  }

  if (assetId === 'fire-pit') {
    const stone = new THREE.MeshStandardMaterial({ color: '#868075', roughness: 0.9, metalness: 0.05 });
    const ember = new THREE.MeshStandardMaterial({ color: '#d96426', emissive: '#c74512', emissiveIntensity: 0.9, roughness: 0.6 });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.28, 10, 20), stone);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.24;
    group.add(ring);
    const coals = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 1.0, 0.18, 16), ember);
    coals.position.y = 0.16;
    group.add(coals);
    return group;
  }

  if (assetId === 'azalea' || assetId === 'wildflower' || assetId === 'fern' || assetId === 'switchgrass') {
    const leafCol = assetId === 'switchgrass' ? '#959d65' : assetId === 'fern' ? '#467a48' : '#52804e';
    const bloomCol = assetId === 'azalea' ? '#ee7ca2' : assetId === 'wildflower' ? '#f4c762' : '#c8b279';
    const leafMat = new THREE.MeshStandardMaterial({ color: leafCol, roughness: 0.78 });
    const bloomMat = new THREE.MeshStandardMaterial({ color: bloomCol, roughness: 0.58 });
    const tuftCount = assetId === 'fern' ? 7 : 5;
    for (let i = 0; i < tuftCount; i++) {
      const a = (i / tuftCount) * Math.PI * 2;
      const r = assetId === 'switchgrass' ? 0.55 : 0.72;
      const puff = new THREE.Mesh(
        assetId === 'switchgrass' ? new THREE.ConeGeometry(0.32, 1.55, 6) : new THREE.DodecahedronGeometry(0.68, 1),
        leafMat,
      );
      puff.position.set(Math.cos(a) * r, assetId === 'switchgrass' ? 0.76 : 0.52, Math.sin(a) * r);
      if (assetId !== 'switchgrass') puff.scale.set(1.2, 0.66, 1.1);
      group.add(puff);
      if (assetId === 'azalea' || assetId === 'wildflower') {
        const bl = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 0), bloomMat);
        bl.position.set(Math.cos(a + 0.3) * 0.78, 0.92 + (i % 2) * 0.16, Math.sin(a + 0.3) * 0.78);
        group.add(bl);
      }
    }
    return group;
  }

  const paletteMap: Record<
    string,
    { bark: string; deep: string; mid: string; light: string; highlight: string; isBlossom: boolean }
  > = {
    cherry: {
      bark: '#4a3130',
      deep: '#d46b90',
      mid: '#f09eb9',
      light: '#fad0df',
      highlight: '#fff2f6',
      isBlossom: true,
    },
    redbud: {
      bark: '#483438',
      deep: '#a63a72',
      mid: '#cf6199',
      light: '#e896c0',
      highlight: '#f7cde3',
      isBlossom: true,
    },
    dogwood: {
      bark: '#513f36',
      deep: '#d689a4',
      mid: '#f2bfd0',
      light: '#fae4ec',
      highlight: '#fff9f5',
      isBlossom: true,
    },
    'white-oak': {
      bark: '#4b3e34',
      deep: '#386342',
      mid: '#4d7f54',
      light: '#6ea168',
      highlight: '#8ebb7c',
      isBlossom: false,
    },
    'red-maple': {
      bark: '#564640',
      deep: '#982c26',
      mid: '#c74832',
      light: '#e0723c',
      highlight: '#f2a154',
      isBlossom: false,
    },
    pine: {
      bark: '#523b2c',
      deep: '#1e4230',
      mid: '#2d5c42',
      light: '#3e7554',
      highlight: '#598d68',
      isBlossom: false,
    },
  };
  const pal = paletteMap[assetId] ?? paletteMap.cherry;

  const barkMat = new THREE.MeshStandardMaterial({ color: pal.bark, roughness: 0.92, metalness: 0.02 });
  const matDeep = new THREE.MeshStandardMaterial({ color: pal.deep, roughness: 0.68, metalness: 0.02 });
  const matMid = new THREE.MeshStandardMaterial({ color: pal.mid, roughness: 0.6, metalness: 0.02 });
  const matLight = new THREE.MeshStandardMaterial({ color: pal.light, roughness: 0.54, metalness: 0.02 });
  const matHi = new THREE.MeshStandardMaterial({ color: pal.highlight, roughness: 0.48, metalness: 0.02 });

  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.3;
    const root = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.28, 1.35, 7), barkMat);
    root.position.set(Math.cos(a) * 0.44, 0.35, Math.sin(a) * 0.44);
    root.rotation.z = -Math.cos(a) * 0.72;
    root.rotation.x = Math.sin(a) * 0.72;
    group.add(root);
  }

  const trunkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.18, 1.35, 0.08),
    new THREE.Vector3(-0.1, 2.75, -0.06),
    new THREE.Vector3(0.05, 4.1, 0.02),
  ]);
  const trunkMesh = new THREE.Mesh(new THREE.TubeGeometry(trunkCurve, 10, 0.34, 9, false), barkMat);
  group.add(trunkMesh);

  const boughCount = 6;
  for (let i = 0; i < boughCount; i++) {
    const a = (i / boughCount) * Math.PI * 2 + (i % 2) * 0.18;
    const reach = pal.isBlossom ? 2.55 + (i % 2) * 0.55 : 2.1;
    const lift = 4.2 + (i % 3) * 0.55;
    const bCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 3.05 + (i % 2) * 0.35, 0),
      new THREE.Vector3(Math.cos(a) * reach * 0.52, lift - 0.15, Math.sin(a) * reach * 0.52),
      new THREE.Vector3(Math.cos(a) * reach, lift + 0.35, Math.sin(a) * reach),
    ]);
    const bMesh = new THREE.Mesh(new THREE.TubeGeometry(bCurve, 6, 0.12, 7, false), barkMat);
    group.add(bMesh);
  }

  const canopyTiers: [number, number, number, number, number, number][] = [
    [0, 5.85, 0, 2.15, 0.64, 2],
    [0.35, 6.45, -0.2, 1.55, 0.62, 3],
    [-0.55, 6.25, 0.45, 1.4, 0.6, 3],
    [-2.05, 4.75, 1.15, 1.65, 0.56, 1],
    [2.15, 4.85, -0.95, 1.72, 0.58, 1],
    [0.4, 4.65, -2.1, 1.55, 0.56, 0],
    [-0.75, 4.85, 2.15, 1.6, 0.58, 1],
    [2.55, 5.15, 1.25, 1.42, 0.54, 2],
    [-2.55, 5.05, -1.25, 1.48, 0.55, 0],
    [1.25, 5.65, 1.6, 1.45, 0.58, 2],
    [-1.45, 5.75, -1.35, 1.38, 0.56, 2],
    [1.65, 5.75, -1.55, 1.32, 0.56, 3],
    [-1.65, 5.4, 1.85, 1.25, 0.54, 3],
    [0.05, 4.45, 0.25, 1.65, 0.5, 0],
    [2.95, 4.5, 0.15, 1.1, 0.5, 1],
    [-2.85, 4.45, 0.1, 1.15, 0.5, 1],
    [0.15, 4.5, 2.75, 1.1, 0.52, 2],
    [-0.25, 4.45, -2.75, 1.05, 0.52, 0],
    [0, 6.85, 0.15, 1.05, 0.58, 3],
  ];
  const mats = [matDeep, matMid, matLight, matHi];
  const puffGeo = new THREE.IcosahedronGeometry(1, 2);
  canopyTiers.forEach(([cx, cy, cz, r, ySq, toneIdx], i) => {
    const puff = new THREE.Mesh(puffGeo, mats[toneIdx]);
    puff.position.set(cx, cy, cz);
    puff.scale.set(r * 1.18, r * ySq, r * 1.12);
    puff.rotation.set(i * 0.4, i * 0.9, 0);
    group.add(puff);
  });

  if (pal.isBlossom) {
    const petalGeo = new THREE.CircleGeometry(0.16, 6);
    petalGeo.rotateX(-Math.PI / 2);
    for (let i = 0; i < 24; i++) {
      const a = i * 2.39996;
      const dist = 1.1 + (i % 7) * 0.48;
      const p = new THREE.Mesh(petalGeo, i % 2 === 0 ? matLight : matHi);
      p.position.set(Math.cos(a) * dist, 0.045, Math.sin(a) * dist);
      p.scale.set(1.2, 1, 0.7);
      p.rotation.y = a;
      group.add(p);
    }
  } else {
    const originRing = new THREE.Mesh(
      new THREE.RingGeometry(1.15, 1.26, 32),
      new THREE.MeshBasicMaterial({ color: inkHex, transparent: true, opacity: 0.25, side: THREE.DoubleSide }),
    );
    originRing.rotation.x = -Math.PI / 2;
    originRing.position.y = 0.04;
    group.add(originRing);
  }

  return group;
}

export const D4n1aSkyCanvas: React.FC<D4n1aSkyCanvasProps> = ({
  visuals,
  governor,
  chains,
  activeChainId,
  dropInAssets,
  avatarMode,
  residents,
  cardsFlipped = false,
  livePeers = [],
  cameraFocus,
  jumpSignal,
  resetExplorerSignal,
  onExplorerChange,
  onSelectChain,
  onClickDropInAsset,
  onClickResident,
  onStartWalking,
  onFrameTimeSample,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const wakeLoopRef = useRef<(() => void) | null>(null);

  const visualsRef = useRef(visuals);
  visualsRef.current = visuals;
  const governorRef = useRef(governor);
  governorRef.current = governor;
  const chainsRef = useRef(chains);
  chainsRef.current = chains;
  const activeChainIdRef = useRef(activeChainId);
  activeChainIdRef.current = activeChainId;
  const dropInAssetsRef = useRef(dropInAssets);
  dropInAssetsRef.current = dropInAssets;
  const avatarModeRef = useRef(avatarMode);
  avatarModeRef.current = avatarMode;
  const residentsRef = useRef(residents);
  residentsRef.current = residents;
  const cardsFlippedRef = useRef(cardsFlipped);
  cardsFlippedRef.current = cardsFlipped;
  const livePeersRef = useRef(livePeers);
  livePeersRef.current = livePeers;
  const cameraFocusRef = useRef(cameraFocus);
  cameraFocusRef.current = cameraFocus;

  useEffect(() => {
    if (!governor.renderPaused && !document.hidden) {
      wakeLoopRef.current?.();
    }
  }, [governor.renderPaused]);

  const onExplorerChangeRef = useRef(onExplorerChange);
  onExplorerChangeRef.current = onExplorerChange;
  const onSelectChainRef = useRef(onSelectChain);
  onSelectChainRef.current = onSelectChain;
  const onClickDropInAssetRef = useRef(onClickDropInAsset);
  onClickDropInAssetRef.current = onClickDropInAsset;
  const onClickResidentRef = useRef(onClickResident);
  onClickResidentRef.current = onClickResident;
  const onStartWalkingRef = useRef(onStartWalking);
  onStartWalkingRef.current = onStartWalking;
  const onFrameTimeSampleRef = useRef(onFrameTimeSample);
  onFrameTimeSampleRef.current = onFrameTimeSample;

  // Real Paper Sky kinematic character state
  const physRef = useRef({
    pos: new THREE.Vector3(0, 0, 11.5),
    vel: new THREE.Vector3(0, 0, 0),
    yaw: 0,
    onGround: true,
    jumpsRemaining: MAX_JUMPS,
    coyoteTimer: COYOTE_TIME,
    jumpBufferTimer: 0,
    isGliding: false,
    isDiving: false,
    diveEnergy: 0,
    dashTimer: 0,
    dashCooldown: 0,
    walkPhase: 0,
    physicsState: 'Meadow',
    jumpSteps: 0,
    trail: [] as [number, number, number][],
    pendingOutwardLeap: false,
    pendingReset: false,
  });

  useEffect(() => {
    if (jumpSignal === 0) return;
    physRef.current.pendingOutwardLeap = true;
  }, [jumpSignal]);

  useEffect(() => {
    if (resetExplorerSignal === 0) return;
    physRef.current.pendingReset = true;
  }, [resetExplorerSignal]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: isSoftwareGl ? 'low-power' : 'high-performance',
      });
    } catch (err) {
      console.warn('[D4n1aSkyCanvas] WebGLRenderer unavailable:', err);
      container.innerHTML =
        '<div style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;background:#FAF9F5;color:#183A8A;font-family:\'EB Garamond\',Georgia,serif;padding:24px;text-align:center;"><div><div style="font-size:22px;letter-spacing:0.06em;">D4N1A Sky Viewport</div><div style="font-size:15px;opacity:0.75;margin-top:6px;">WebGL context unavailable in this tab. Close extra 3D tabs or reload.</div></div></div>';
      return;
    }
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    container.innerHTML = '';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost, false);

    const scene = new THREE.Scene();
    let envTex: THREE.Texture | null = null;
    if (!isSoftwareGl) {
      try {
        const pmrem = new THREE.PMREMGenerator(renderer);
        envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
        scene.environment = envTex;
        pmrem.dispose();
      } catch {
        envTex = null;
      }
    }

    const camera = new THREE.PerspectiveCamera(52, 1, 0.5, 2200);
    camera.position.set(0, 22, 48);

    const hemi = new THREE.HemisphereLight('#d6e8ff', '#6d7c58', 1.25);
    const keyLight = new THREE.DirectionalLight('#fff2d6', 1.55);
    keyLight.position.set(24, 38, 22);
    const rimLight = new THREE.DirectionalLight('#f4c8dc', 0.58);
    rimLight.position.set(-26, 20, -24);
    scene.add(hemi, keyLight, rimLight);

    const initMood = ONAROOM_MOODS[visualsRef.current.paletteIndex] ?? ONAROOM_MOODS[0];
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        uTop: { value: new THREE.Color(initMood.colors[0]) },
        uMid: { value: new THREE.Color(initMood.colors[1]) },
        uHor: { value: new THREE.Color(initMood.colors[2]) },
        uPaper: { value: new THREE.Color(initMood.colors[3]) },
        uStyle: { value: visualsRef.current.styleIndex },
        uGrain: { value: visualsRef.current.grain },
        uTime: { value: 0 },
      },
      vertexShader: PAPER_SKY_LOBBY_SKY_VS,
      fragmentShader: PAPER_SKY_LOBBY_SKY_FS,
    });
    const voiceSafeSkyMat = new THREE.MeshBasicMaterial({
      color: '#f7f6f1',
      side: THREE.BackSide,
      depthWrite: false,
    });
    const skyMesh = new THREE.Mesh<THREE.SphereGeometry, THREE.Material>(
      new THREE.SphereGeometry(1100, 28, 16),
      skyMat,
    );
    skyMesh.renderOrder = -3;
    scene.add(skyMesh);

    const clearingGroup = new THREE.Group();
    const groundTextures = makeClearingGroundTextures(renderer.capabilities.getMaxAnisotropy());
    const plinthGeo = new THREE.CircleGeometry(18.5, 64);
    plinthGeo.rotateX(-Math.PI / 2);
    const plinthMat = new THREE.MeshStandardMaterial({
      map: groundTextures.map,
      bumpMap: groundTextures.bumpMap,
      bumpScale: 0.14,
      roughness: 0.88,
      metalness: 0.02,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
    });
    const plinth = new THREE.Mesh(plinthGeo, plinthMat);
    plinth.position.y = 0;
    clearingGroup.add(plinth);

    const stoneCurbMat = new THREE.MeshStandardMaterial({ color: '#c8bfb0', roughness: 0.84, metalness: 0.03 });
    const stoneWallMat = new THREE.MeshStandardMaterial({ color: '#9c9282', roughness: 0.9, metalness: 0.02 });
    const earthBaseMat = new THREE.MeshStandardMaterial({ color: '#5f5343', roughness: 0.96, metalness: 0.01 });

    const curbMesh = new THREE.Mesh(new THREE.CylinderGeometry(18.55, 18.85, 0.58, 64), stoneCurbMat);
    curbMesh.position.y = -0.3;
    clearingGroup.add(curbMesh);

    const wallMesh = new THREE.Mesh(new THREE.CylinderGeometry(18.72, 17.5, 1.35, 64), stoneWallMat);
    wallMesh.position.y = -1.24;
    clearingGroup.add(wallMesh);

    const earthUnderside = new THREE.Mesh(new THREE.ConeGeometry(17.45, 4.6, 32), earthBaseMat);
    earthUnderside.rotation.x = Math.PI;
    earthUnderside.position.y = -4.2;
    clearingGroup.add(earthUnderside);

    const edgeRockMat = new THREE.MeshStandardMaterial({ color: '#8f8c81', roughness: 0.9, metalness: 0.03 });
    const tuftMat = new THREE.MeshStandardMaterial({ color: '#6b844e', roughness: 0.84, metalness: 0.02 });
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + 0.25;
      const r = 14.6 + (i % 3) * 0.75;
      if (i % 2 === 0) {
        const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.45 + (i % 3) * 0.14, 1), edgeRockMat);
        rock.scale.set(1.3, 0.55, 0.95);
        rock.position.set(Math.cos(a) * r, 0.16, Math.sin(a) * r);
        rock.rotation.y = a;
        clearingGroup.add(rock);
      } else {
        const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.65, 5), tuftMat);
        tuft.position.set(Math.cos(a) * (r - 0.8), 0.28, Math.sin(a) * (r - 0.8));
        clearingGroup.add(tuft);
      }
    }

    const ringLines: THREE.Mesh[] = [];
    for (const r of [18.55, 23.2]) {
      const rg = new THREE.RingGeometry(r - 0.08, r + 0.08, 72);
      rg.rotateX(-Math.PI / 2);
      const rm = new THREE.MeshBasicMaterial({
        color: '#183A8A',
        transparent: true,
        opacity: r === 18.55 ? 0.2 : 0.14,
        side: THREE.DoubleSide,
      });
      const m = new THREE.Mesh(rg, rm);
      m.position.y = 0.035;
      clearingGroup.add(m);
      ringLines.push(m);
    }
    scene.add(clearingGroup);

    const assetsGroup = new THREE.Group();
    scene.add(assetsGroup);
    const shadowTex = makeContactShadowTex();

    // INSIDE faces (uAtlas): Pure crisp XD / XP emote cards in Monet Giverny pigment inks (zero playing-card suits)
    const atlasSize = isSoftwareGl ? 1024 : 2048;
    const atlasCanvas = buildD4n1aEmoteAtlasCanvas(atlasSize);
    const atlasTex = new THREE.CanvasTexture(atlasCanvas);
    atlasTex.colorSpace = THREE.SRGBColorSpace;
    atlasTex.minFilter = THREE.LinearMipmapLinearFilter;
    atlasTex.magFilter = THREE.LinearFilter;
    atlasTex.generateMipmaps = true;
    atlasTex.anisotropy = renderer.capabilities.getMaxAnisotropy();

    // OUTSIDE faces (uBackAtlas): 16 Monet Giverny Impressionist × Hanafuda × Oushak art backs
    const backAtlasCanvas = buildD4n1aCardBackAtlasCanvas(atlasSize);
    const backAtlasTex = new THREE.CanvasTexture(backAtlasCanvas);
    backAtlasTex.colorSpace = THREE.SRGBColorSpace;
    backAtlasTex.minFilter = THREE.LinearMipmapLinearFilter;
    backAtlasTex.magFilter = THREE.LinearFilter;
    backAtlasTex.generateMipmaps = true;
    backAtlasTex.anisotropy = renderer.capabilities.getMaxAnisotropy();

    // ONE UNIFIED 36-CARD MORPHING DECK
    const cardGeo = new THREE.PlaneGeometry(3.2, 4.5, 1, 3);
    const structIdxArr = new Float32Array(MAX_STRUCTURE_CARDS);
    const structPhaseArr = new Float32Array(MAX_STRUCTURE_CARDS);
    for (let i = 0; i < MAX_STRUCTURE_CARDS; i++) {
      structIdxArr[i] = i % 54;
      structPhaseArr[i] = (i * 0.6180339) % 1;
    }
    cardGeo.setAttribute('aCardIdx', new THREE.InstancedBufferAttribute(structIdxArr, 1));
    cardGeo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(structPhaseArr, 1));

    const cardMat = new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: {
        uAtlas: { value: atlasTex },
        uBackAtlas: { value: backAtlasTex },
        uStyle: { value: visualsRef.current.styleIndex },
        uGrain: { value: visualsRef.current.grain },
        uTime: { value: 0 },
        uWave: { value: visualsRef.current.wave },
        uFlip: { value: 1 },
      },
      vertexShader: PAPER_SKY_LOBBY_CARD_VS,
      fragmentShader: D4N1A_CARD_FS,
    });
    const voiceSafeCardMat = new THREE.MeshBasicMaterial({
      color: '#ffffff',
      side: THREE.DoubleSide,
    });

    const structureMesh = new THREE.InstancedMesh<THREE.PlaneGeometry, THREE.Material>(
      cardGeo,
      cardMat,
      MAX_STRUCTURE_CARDS,
    );
    structureMesh.frustumCulled = false;
    scene.add(structureMesh);

    // ANGELIC CATCH-CARDS POOL (Walkable horizontal XD/XP cards with spring-damper physics)
    const floatGeo = new THREE.PlaneGeometry(4.4, 5.6, 1, 2);
    floatGeo.rotateX(-Math.PI / 2);
    const floatIdxArr = new Float32Array(MAX_CATCH_CARDS);
    const floatPhaseArr = new Float32Array(MAX_CATCH_CARDS);
    for (let i = 0; i < MAX_CATCH_CARDS; i++) {
      floatIdxArr[i] = (i * 5 + 3) % 54;
      floatPhaseArr[i] = (i * 0.381966) % 1;
    }
    floatGeo.setAttribute('aCardIdx', new THREE.InstancedBufferAttribute(floatIdxArr, 1));
    floatGeo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(floatPhaseArr, 1));

    const catchCardMat = new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: {
        uAtlas: { value: atlasTex },
        uBackAtlas: { value: backAtlasTex },
        uStyle: { value: visualsRef.current.styleIndex },
        uGrain: { value: visualsRef.current.grain },
        uTime: { value: 0 },
        uWave: { value: visualsRef.current.wave },
        uFlip: { value: 1 },
      },
      vertexShader: PAPER_SKY_LOBBY_CARD_VS,
      fragmentShader: D4N1A_CARD_FS,
    });

    const floatingMesh = new THREE.InstancedMesh<THREE.PlaneGeometry, THREE.Material>(
      floatGeo,
      catchCardMat,
      MAX_CATCH_CARDS,
    );
    floatingMesh.frustumCulled = false;
    scene.add(floatingMesh);

    const catchPool: CatchCardSlot[] = Array.from({ length: MAX_CATCH_CARDS }, (_, i) => ({
      active: false,
      isTrail: false,
      x: 0,
      y: -140,
      z: 0,
      startX: 0,
      startY: -140,
      startZ: 0,
      targetX: 0,
      targetY: -140,
      targetZ: 0,
      yaw: 0,
      progress: 0,
      dipY: 0,
      dipVel: 0,
      tiltX: 0,
      tiltVelX: 0,
      tiltZ: 0,
      tiltVelZ: 0,
      visited: false,
      holdTimer: 0,
      cardIdx: i,
    }));

    const clearCatchPool = () => {
      for (const c of catchPool) {
        c.active = false;
        c.isTrail = false;
        c.visited = false;
        c.y = -140;
        c.dipY = 0;
        c.dipVel = 0;
        c.tiltX = 0;
        c.tiltVelX = 0;
        c.tiltZ = 0;
        c.tiltVelZ = 0;
      }
    };

    const spawnCatchCard = (tx: number, ty: number, tz: number, yaw: number): CatchCardSlot => {
      // Reuse oldest non-trail inactive/active slot
      let slot = catchPool.find((c) => !c.active);
      if (!slot) {
        slot = catchPool.find((c) => !c.isTrail) ?? catchPool[0];
      }
      const sideSign = (slot.cardIdx % 2 === 0 ? 1 : -1);
      slot.active = true;
      slot.isTrail = false;
      slot.visited = false;
      slot.progress = 0;
      slot.holdTimer = 9.0;
      slot.startX = tx + Math.cos(yaw) * sideSign * 7.5;
      slot.startY = ty + 5.2;
      slot.startZ = tz - Math.sin(yaw) * sideSign * 7.5;
      slot.targetX = tx;
      slot.targetY = ty;
      slot.targetZ = tz;
      slot.x = slot.startX;
      slot.y = slot.startY;
      slot.z = slot.startZ;
      slot.yaw = yaw;
      slot.dipY = 0;
      slot.dipVel = 0;
      slot.tiltX = 0;
      slot.tiltVelX = 0;
      slot.tiltZ = 0;
      slot.tiltVelZ = 0;
      return slot;
    };

    const chainsGroup = new THREE.Group();
    scene.add(chainsGroup);
    const clickableBeacons: THREE.Object3D[] = [];
    const clickableAssets: THREE.Object3D[] = [];
    const clickableResidents: THREE.Object3D[] = [];

    // ARTICULATED PAPER SKY PROTAGONIST + OPTIONAL ORB AVATAR
    const protagonistRig = buildProtagonistRig(shadowTex);
    scene.add(protagonistRig.root);
    scene.add(protagonistRig.shadow);

    const explorerOrbTex = makeOrbTexture('#80b4ff', '#183A8A');
    const explorerSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: explorerOrbTex, transparent: true, depthWrite: false }),
    );
    explorerSprite.scale.setScalar(2.8);
    scene.add(explorerSprite);

    // AUTONOMOUS PIXEL-ART SPRITE RESIDENTS
    const residentTextures = new Map<D4n1aSpriteResidentId, [THREE.CanvasTexture, THREE.CanvasTexture]>();
    for (const spec of D4N1A_SPRITE_RESIDENTS) {
      residentTextures.set(spec.id, [
        makePixelResidentTexture(spec.id, 0),
        makePixelResidentTexture(spec.id, 1),
      ]);
    }
    const residentsGroup = new THREE.Group();
    scene.add(residentsGroup);
    const residentActors: {
      uid: string;
      residentId: D4n1aSpriteResidentId;
      homeBehavior: (typeof D4N1A_SPRITE_RESIDENTS)[number]['homeBehavior'];
      seed: number;
      sprite: THREE.Sprite;
      shadow: THREE.Mesh;
      x: number;
      z: number;
      hop: number;
    }[] = [];

    const rebuildResidents = (list: D4n1aPlacedResident[]) => {
      while (residentsGroup.children.length > 0) {
        residentsGroup.remove(residentsGroup.children[0]);
      }
      residentActors.length = 0;
      clickableResidents.length = 0;

      const rShadowGeo = new THREE.PlaneGeometry(1.7, 1.7);
      rShadowGeo.rotateX(-Math.PI / 2);

      list.forEach((item, idx) => {
        const spec = D4N1A_SPRITE_RESIDENTS.find((s) => s.id === item.residentId) ?? D4N1A_SPRITE_RESIDENTS[0];
        const frames = residentTextures.get(spec.id)!;
        const mat = new THREE.SpriteMaterial({
          map: frames[0],
          transparent: true,
          alphaTest: 0.1,
        });
        const sp = new THREE.Sprite(mat);
        const sz =
          spec.id === 'ollie' || spec.id === 'kiki'
            ? 1.85
            : spec.id === 'giraffe' || spec.id === 'chrome'
              ? 3.15
              : spec.id === 'ranger' || spec.id === 'cobalt' || spec.id === 'bottles'
                ? 2.8
                : 2.45;
        sp.scale.set(sz, sz, 1);
        sp.userData.residentId = spec.id;
        sp.userData.residentUid = item.uid;

        const sh = new THREE.Mesh(
          rShadowGeo,
          new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.58 }),
        );
        sh.position.y = 0.04;

        const angle = ((item.seed % 360) * Math.PI) / 180 + idx * 1.15;
        const startR =
          spec.homeBehavior === 'rim' || spec.homeBehavior === 'patrol'
            ? 13.8
            : spec.homeBehavior === 'lounge' || spec.homeBehavior === 'tree'
              ? 4.4
              : spec.homeBehavior === 'ceremony'
                ? 10.6
                : 7.4;
        const sx = Math.cos(angle) * startR;
        const szPos = Math.sin(angle) * startR;
        sp.position.set(sx, sz * 0.5, szPos);
        sh.position.set(sx, 0.04, szPos);

        residentsGroup.add(sp, sh);
        clickableResidents.push(sp);
        residentActors.push({
          uid: item.uid,
          residentId: spec.id,
          homeBehavior: spec.homeBehavior,
          seed: item.seed,
          sprite: sp,
          shadow: sh,
          x: sx,
          z: szPos,
          hop: 0,
        });
      });
    };

    const peerColors: [string, string][] = [
      ['#ffb2a6', '#c93b2b'],
      ['#a8ebbd', '#1f7a52'],
      ['#ffeaa6', '#c88c1e'],
    ];
    const peerSprites = peerColors.map(([inn, out], idx) => {
      const tex = makeOrbTexture(inn, out);
      const sp = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }),
      );
      sp.scale.setScalar(2.6);
      scene.add(sp);
      return { sp, tex, angle: 1.4 + idx * 2.1, phase: idx * 1.9 };
    });

    // Seed initial poses directly to default formation so there's no ugly pop-in on load
    const initialPoses = computeD4n1aStructurePoses(
      visualsRef.current.towerId,
      visualsRef.current.ringPattern,
      visualsRef.current.seed,
      visualsRef.current.cardScale,
    );
    const curStruct: number[][] = Array.from({ length: MAX_STRUCTURE_CARDS }, (_, i) => {
      const p = initialPoses[i];
      return p ? [p.x, p.y, p.z, p.rx, p.ry, p.rz, p.scale] : [0, -100, 0, 0, 0, 0, 0.001];
    });
    const goalStruct: number[][] = curStruct.map((row) => row.slice());

    const _dummy = new THREE.Object3D();
    const _camGoal = new THREE.Vector3();
    const _lookGoal = new THREE.Vector3(0, 6.5, 0);
    const _lookCur = new THREE.Vector3(0, 6.5, 0);

    let lastStructKey = `${visualsRef.current.towerId}:${visualsRef.current.ringPattern}:${visualsRef.current.cardScale}:${visualsRef.current.seed}`;
    let lastAssetKey = '';
    let lastChainsKey = '';
    let lastResidentsKey = '';
    let lastStyleKey = '';

    const rebuildDropInAssets = (assets: D4n1aDropInAsset[], inkHex: string) => {
      while (assetsGroup.children.length > 0) {
        assetsGroup.remove(assetsGroup.children[0]);
      }
      clickableAssets.length = 0;

      for (const item of assets) {
        const mesh = buildDropInAssetMesh(item.assetId, shadowTex, inkHex);
        mesh.position.set(item.x, 0, item.z);
        mesh.rotation.y = item.rotation;
        mesh.scale.setScalar(item.scale);
        mesh.userData.dropInAsset = item;
        mesh.traverse((child) => {
          child.userData.dropInAsset = item;
        });
        assetsGroup.add(mesh);
        clickableAssets.push(mesh);
      }
    };

    const rebuildChains = (chainList: D4n1aChain[], activeId: string | null, inkHex: string) => {
      while (chainsGroup.children.length > 0) {
        chainsGroup.remove(chainsGroup.children[0]);
      }
      clickableBeacons.length = 0;

      const borderMat = new THREE.MeshBasicMaterial({ color: inkHex });
      const lineMat = new THREE.LineBasicMaterial({ color: inkHex, transparent: true, opacity: 0.65 });

      chainList.forEach((ch, chIdx) => {
        const isActive = ch.id === activeId;
        const pts = ch.pathPoints.length > 0 ? ch.pathPoints : [[0, 4, 34] as [number, number, number]];

        const lineVecs: THREE.Vector3[] = [
          new THREE.Vector3(
            Math.sin(ch.anchorAngle) * 18.6,
            0.4,
            Math.cos(ch.anchorAngle) * 18.6,
          ),
        ];

        pts.forEach(([px, py, pz], stepIdx) => {
          // Dual-sided anchored stepping card: pure XD/XP on top, Hanafuda/Oushak art underneath!
          const stepPlane = new THREE.PlaneGeometry(3.8, 5.0, 1, 2);
          stepPlane.rotateX(-Math.PI / 2);
          const vCount = stepPlane.attributes.position.count;
          const cIdx = (chIdx * 7 + stepIdx * 3 + 2) % 54;
          const idxBuf = new Float32Array(vCount).fill(cIdx);
          const phBuf = new Float32Array(vCount).fill(((chIdx + stepIdx) * 0.37) % 1);
          stepPlane.setAttribute('aCardIdx', new THREE.BufferAttribute(idxBuf, 1));
          stepPlane.setAttribute('aPhase', new THREE.BufferAttribute(phBuf, 1));
          const card = new THREE.Mesh(stepPlane, catchCardMat);
          card.position.set(px, py - 0.02, pz);
          card.rotation.y = ch.anchorAngle;
          chainsGroup.add(card);

          const rim = new THREE.Mesh(new THREE.BoxGeometry(3.96, 0.05, 5.16), borderMat);
          rim.position.set(px, py - 0.09, pz);
          rim.rotation.y = ch.anchorAngle;
          chainsGroup.add(rim);

          lineVecs.push(new THREE.Vector3(px, py, pz));
        });

        const pathLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints(lineVecs), lineMat);
        chainsGroup.add(pathLine);

        const tip = pts[pts.length - 1];
        const beaconGroup = new THREE.Group();
        beaconGroup.position.set(tip[0], tip[1] + 3.4, tip[2]);
        beaconGroup.rotation.y = ch.anchorAngle;

        const frame = new THREE.Mesh(
          new THREE.BoxGeometry(6.8, 4.6, 0.28),
          new THREE.MeshStandardMaterial({
            color: isActive ? '#183A8A' : '#ffffff',
            roughness: 0.5,
          }),
        );
        const inner = new THREE.Mesh(
          new THREE.PlaneGeometry(6.2, 4.0),
          new THREE.MeshBasicMaterial({
            color: isActive ? '#f7f5ef' : '#eef3fc',
            side: THREE.DoubleSide,
          }),
        );
        inner.position.z = 0.16;

        const toolMeta = D4N1A_CHAIN_TOOLS.find((t) => t.id === ch.activeTool);
        const subText = `${toolMeta?.shortLabel ?? ch.activeTool} · ${ch.images.length} img`;
        const lblTex = makeBeaconLabelTexture(ch.label, subText, isActive ? '#C93B2B' : inkHex);
        const lblSprite = new THREE.Sprite(
          new THREE.SpriteMaterial({ map: lblTex, transparent: true, depthWrite: false }),
        );
        lblSprite.position.set(0, 3.55, 0);
        lblSprite.scale.set(9.2, 2.7, 1);

        beaconGroup.add(frame, inner, lblSprite);
        beaconGroup.traverse((c) => {
          c.userData.chainId = ch.id;
        });
        chainsGroup.add(beaconGroup);
        clickableBeacons.push(beaconGroup);
      });
    };

    const syncStructureGoals = (vis: D4n1aVisualNodes) => {
      const poses = computeD4n1aStructurePoses(vis.towerId, vis.ringPattern, vis.seed, vis.cardScale);
      for (let i = 0; i < MAX_STRUCTURE_CARDS; i++) {
        if (i < poses.length) {
          const p = poses[i];
          goalStruct[i] = [p.x, p.y, p.z, p.rx, p.ry, p.rz, p.scale];
        } else {
          goalStruct[i] = [0, -120, 0, 0, 0, 0, 0.001];
        }
      }
    };

    let orbitYaw = 0.22;
    let orbitYawTarget = 0.22;
    let orbitPitch = 0.34;
    let orbitPitchTarget = 0.34;
    let orbitDist = 48;
    let orbitDistTarget = 48;
    let dragging = false;
    let dragStartX = 0;
    let dragStartY = 0;
    let movedDuringDrag = false;
    const keys = new Set<string>();
    let spaceHeld = false;
    let dashPressedEdge = false;
    let diveHeld = false;
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();

    const onDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      dragging = true;
      movedDuringDrag = false;
      dragStartX = e.clientX;
      dragStartY = e.clientY;
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = e.clientX - dragStartX;
      const dy = e.clientY - dragStartY;
      if (Math.hypot(dx, dy) > 4) movedDuringDrag = true;
      orbitYawTarget -= dx * 0.0055;
      orbitPitchTarget = Math.max(0.08, Math.min(1.05, orbitPitchTarget + dy * 0.0042));
      dragStartX = e.clientX;
      dragStartY = e.clientY;
    };
    const onUp = (e: PointerEvent) => {
      if (!dragging) return;
      dragging = false;
      if (movedDuringDrag) return;

      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);

      const beaconHits = raycaster.intersectObjects(clickableBeacons, true);
      if (beaconHits.length > 0) {
        const cid = beaconHits[0].object.userData.chainId as string | undefined;
        if (cid) {
          onSelectChainRef.current(cid);
          return;
        }
      }

      const resHits = raycaster.intersectObjects(clickableResidents, true);
      if (resHits.length > 0) {
        const rid = resHits[0].object.userData.residentId as D4n1aSpriteResidentId | undefined;
        const ruid = resHits[0].object.userData.residentUid as string | undefined;
        if (ruid) {
          const act = residentActors.find((a) => a.uid === ruid);
          if (act) act.hop = 1.0;
        }
        if (rid && onClickResidentRef.current) {
          onClickResidentRef.current(rid);
          return;
        }
      }

      const assetHits = raycaster.intersectObjects(clickableAssets, true);
      if (assetHits.length > 0) {
        const asset = assetHits[0].object.userData.dropInAsset as D4n1aDropInAsset | undefined;
        if (asset) {
          onClickDropInAssetRef.current(asset);
        }
      }
    };
    const onWheel = (e: WheelEvent) => {
      orbitDistTarget = Math.max(18, Math.min(115, orbitDistTarget + e.deltaY * 0.035));
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target && (e.target as HTMLElement).closest('input, textarea, select')) return;
      const k = e.key.toLowerCase();
      if (e.code === 'Space') {
        e.preventDefault();
        if (!spaceHeld) {
          physRef.current.jumpBufferTimer = JUMP_BUFFER_TIME;
        }
        spaceHeld = true;
        onStartWalkingRef.current?.();
        return;
      }
      if (e.code === 'KeyF') {
        if (!keys.has('f')) dashPressedEdge = true;
        onStartWalkingRef.current?.();
      }
      if (e.key === 'Shift') {
        diveHeld = true;
      }
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
        onStartWalkingRef.current?.();
      }
      keys.add(k);
    };
    const onKeyUp = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (e.code === 'Space') {
        spaceHeld = false;
      }
      if (e.key === 'Shift') {
        diveHeld = false;
      }
      keys.delete(k);
    };
    const onBlur = () => {
      keys.clear();
      spaceHeld = false;
      diveHeld = false;
    };

    renderer.domElement.addEventListener('pointerdown', onDown);
    renderer.domElement.addEventListener('wheel', onWheel, { passive: true });
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);

    const syncSizeAndPixelRatio = () => {
      const vis = visualsRef.current;
      const gov = governorRef.current;
      const styleMeta = ONAROOM_STYLES[vis.styleIndex] ?? ONAROOM_STYLES[0];
      const baseDpr = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2);
      const effectiveScale = vis.voiceSafe
        ? 0.45
        : Math.min(styleMeta.pixelScale, gov.pixelScaleCap);
      renderer.setPixelRatio(Math.max(0.35, baseDpr * effectiveScale));
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      renderer.setSize(w, h, false);
      camera.aspect = w / Math.max(1, h);
      camera.updateProjectionMatrix();
    };

    syncSizeAndPixelRatio();
    const onResize = () => syncSizeAndPixelRatio();
    window.addEventListener('resize', onResize);

    if (!isSoftwareGl) {
      try {
        renderer.compile(scene, camera);
      } catch {
        // Optional shader pre-warm
      }
    }

    let disposed = false;
    let frameId = 0;
    let lastDrawNow = performance.now();
    let prevNow = lastDrawNow;
    let elapsed = 0;
    let sampleAcc = 0;
    let telemetryAcc = 0;
    let catchCooldown = 0;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) return;
          const st = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (st === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      } else {
        frameId = window.setTimeout(cb, 80);
      }
    };

    const emitTelemetry = () => {
      const p = physRef.current;
      const r = Math.hypot(p.pos.x, p.pos.z);
      onExplorerChangeRef.current({
        x: Math.round(p.pos.x * 10) / 10,
        y: Math.round(p.pos.y * 10) / 10,
        z: Math.round(p.pos.z * 10) / 10,
        radius: Math.round(r * 10) / 10,
        yaw: p.yaw,
        inFloatingField: r > CLEARING_RADIUS + 0.5,
        jumpSteps: p.jumpSteps,
        trailPoints: p.trail,
        physicsState: p.physicsState,
        jumpsRemaining: p.jumpsRemaining,
        isGliding: p.isGliding,
        onGround: p.onGround,
      });
    };

    let loopRunning = false;

    const tick = () => {
      if (disposed) {
        loopRunning = false;
        return;
      }
      const gov = governorRef.current;
      // True 0-fps WebGL halt during Audio-Only Pause or hidden tab (zero GPU work!)
      if (gov.renderPaused || gov.targetFps <= 0 || document.hidden) {
        loopRunning = false;
        return;
      }

      const now = performance.now();
      const minIntervalMs = 1000 / Math.max(1, gov.targetFps);

      if (!isSoftwareGl && now - lastDrawNow < minIntervalMs - 1) {
        frameId = requestAnimationFrame(tick);
        return;
      }

      const dt = Math.min(0.05, Math.max(0.001, (now - prevNow) / 1000));
      prevNow = now;
      lastDrawNow = now;
      elapsed += dt;

      const vis = visualsRef.current;
      const inkMeta = D4N1A_CARD_INKS[vis.cardInkIndex] ?? D4N1A_CARD_INKS[0];
      const mood = ONAROOM_MOODS[vis.paletteIndex] ?? ONAROOM_MOODS[0];
      const cardScaleMult = D4N1A_CARD_SCALE_MULT[vis.cardScale] ?? 1.0;

      // 1. Unified 36-Card Formation Morph Sync
      const structKey = `${vis.towerId}:${vis.ringPattern}:${vis.cardScale}:${vis.seed}`;
      if (structKey !== lastStructKey) {
        lastStructKey = structKey;
        syncStructureGoals(vis);
      }

      // Fade outer guide ring when Perimeter is NOT selected
      if (ringLines[1]) {
        const mat = ringLines[1].material as THREE.MeshBasicMaterial;
        const targetOp = vis.towerId === 'perimeter' ? 0.16 : 0.0;
        mat.opacity += (targetOp - mat.opacity) * Math.min(1, dt * 6);
        ringLines[1].visible = mat.opacity > 0.01;
      }

      const styleKey = `${vis.styleIndex}:${vis.voiceSafe}:${gov.pixelScaleCap.toFixed(2)}:${vis.cardInkIndex}`;
      if (styleKey !== lastStyleKey) {
        lastStyleKey = styleKey;
        syncSizeAndPixelRatio();
        skyMesh.material = vis.voiceSafe ? voiceSafeSkyMat : skyMat;
        structureMesh.material = vis.voiceSafe ? voiceSafeCardMat : cardMat;
        floatingMesh.material = vis.voiceSafe ? voiceSafeCardMat : catchCardMat;
        ringLines.forEach((m) => {
          (m.material as THREE.MeshBasicMaterial).color.set(inkMeta.hex);
        });
      }

      const assetKey = `${dropInAssetsRef.current.map((a) => `${a.uid}:${a.assetId}:${a.x}:${a.z}`).join('|')}:${inkMeta.hex}`;
      if (assetKey !== lastAssetKey) {
        lastAssetKey = assetKey;
        rebuildDropInAssets(dropInAssetsRef.current, inkMeta.hex);
      }

      const chainsKey = `${chainsRef.current.map((c) => `${c.id}:${c.label}:${c.activeTool}:${c.images.length}`).join('|')}:${activeChainIdRef.current ?? ''}:${inkMeta.hex}`;
      if (chainsKey !== lastChainsKey) {
        lastChainsKey = chainsKey;
        rebuildChains(chainsRef.current, activeChainIdRef.current, inkMeta.hex);
      }

      const residentsKey = residentsRef.current.map((r) => `${r.uid}:${r.residentId}`).join('|');
      if (residentsKey !== lastResidentsKey) {
        lastResidentsKey = residentsKey;
        rebuildResidents(residentsRef.current);
      }

      skyMat.uniforms.uTop.value.set(mood.colors[0]);
      skyMat.uniforms.uMid.value.set(mood.colors[1]);
      skyMat.uniforms.uHor.value.set(mood.colors[2]);
      skyMat.uniforms.uPaper.value.set(mood.colors[3]);
      skyMat.uniforms.uStyle.value = vis.styleIndex;
      skyMat.uniforms.uGrain.value = vis.grain;
      skyMat.uniforms.uTime.value = elapsed;

      cardMat.uniforms.uStyle.value = vis.styleIndex;
      cardMat.uniforms.uGrain.value = vis.grain;
      cardMat.uniforms.uWave.value = vis.voiceSafe ? 0 : vis.wave;
      cardMat.uniforms.uTime.value = elapsed;
      const flipGoal = cardsFlippedRef.current ? 0 : 1;
      cardMat.uniforms.uFlip.value += (flipGoal - cardMat.uniforms.uFlip.value) * (1 - Math.exp(-dt * 6.5));

      catchCardMat.uniforms.uStyle.value = vis.styleIndex;
      catchCardMat.uniforms.uGrain.value = vis.grain;
      catchCardMat.uniforms.uWave.value = vis.voiceSafe ? 0 : vis.wave * 0.45;
      catchCardMat.uniforms.uTime.value = elapsed;

      // Smoothly morph all 36 unified cards into the chosen formation
      const poseAlpha = 1 - Math.exp(-dt * 5.8);
      for (let i = 0; i < MAX_STRUCTURE_CARDS; i++) {
        const c = curStruct[i];
        const g = goalStruct[i];
        c[0] += (g[0] - c[0]) * poseAlpha;
        c[1] += (g[1] - c[1]) * poseAlpha;
        c[2] += (g[2] - c[2]) * poseAlpha;
        c[3] += (g[3] - c[3]) * poseAlpha;
        c[4] = shortestAngleLerp(c[4], g[4], poseAlpha);
        c[5] += (g[5] - c[5]) * poseAlpha;
        c[6] += (g[6] - c[6]) * poseAlpha;
        const bob = vis.voiceSafe ? 0 : Math.sin(elapsed * 1.45 + i * 0.45) * 0.14 * vis.wave;
        _dummy.position.set(c[0], c[1] + bob, c[2]);
        _dummy.rotation.set(c[3], c[4], c[5]);
        _dummy.scale.setScalar(c[6]);
        _dummy.updateMatrix();
        structureMesh.setMatrixAt(i, _dummy.matrix);
      }
      structureMesh.instanceMatrix.needsUpdate = true;

      // 2. GENUINE PAPER SKY WORLD CARD PHYSICS
      const p = physRef.current;

      if (p.pendingReset) {
        p.pendingReset = false;
        p.pos.set(0, 0, 11.5);
        p.vel.set(0, 0, 0);
        p.yaw = 0;
        p.onGround = true;
        p.jumpsRemaining = MAX_JUMPS;
        p.coyoteTimer = COYOTE_TIME;
        p.isGliding = false;
        p.isDiving = false;
        p.diveEnergy = 0;
        p.dashTimer = 0;
        p.jumpSteps = 0;
        p.trail = [];
        p.physicsState = 'Meadow';
        clearCatchPool();
        emitTelemetry();
      }

      // Clickable "Jump Outward" button fires a real outward ballistic leap + pre-peels a catch card!
      if (p.pendingOutwardLeap) {
        p.pendingOutwardLeap = false;
        const rNow = Math.hypot(p.pos.x, p.pos.z);
        const dirAngle = rNow > 2 ? Math.atan2(p.pos.x, p.pos.z) : p.yaw;
        p.yaw = dirAngle;
        const dx = Math.sin(dirAngle);
        const dz = Math.cos(dirAngle);
        if (rNow < CLEARING_RADIUS - 3.5) {
          // Sprint-launch to the rim edge first so the leap clears the stone curb cleanly
          p.pos.x = dx * (CLEARING_RADIUS - 1.2);
          p.pos.z = dz * (CLEARING_RADIUS - 1.2);
          p.pos.y = Math.max(p.pos.y, 0.1);
        }
        p.vel.set(dx * 11.2, 11.8, dz * 11.2);
        p.onGround = false;
        p.jumpsRemaining = MAX_JUMPS - 1;
        p.coyoteTimer = 0;
        // Pre-peel an Angelic Catch-Card right at the landing zone!
        const landDist = 9.4;
        const tx = p.pos.x + dx * landDist;
        const tz = p.pos.z + dz * landDist;
        const ty = Math.max(1.2, p.pos.y + 0.85);
        spawnCatchCard(tx, ty, tz, dirAngle);
        catchCooldown = 0.55;
      }

      // Camera-relative movement input
      let inX = 0;
      let inZ = 0;
      if (keys.has('w') || keys.has('arrowup')) inZ += 1;
      if (keys.has('s') || keys.has('arrowdown')) inZ -= 1;
      if (keys.has('d') || keys.has('arrowright')) inX += 1;
      if (keys.has('a') || keys.has('arrowleft')) inX -= 1;

      // Derive camera horizontal forward/right vectors
      const camFwdX = -Math.sin(orbitYaw);
      const camFwdZ = -Math.cos(orbitYaw);
      const camRightX = Math.cos(orbitYaw);
      const camRightZ = -Math.sin(orbitYaw);

      let wishX = camFwdX * inZ + camRightX * inX;
      let wishZ = camFwdZ * inZ + camRightZ * inX;
      const wishLen = Math.hypot(wishX, wishZ);
      if (wishLen > 0.001) {
        wishX /= wishLen;
        wishZ /= wishLen;
        const targetYaw = Math.atan2(wishX, wishZ);
        p.yaw = shortestAngleLerp(p.yaw, targetYaw, 1 - Math.exp(-dt * 12));
      }

      // Dash cooldown & activation (F key)
      p.dashCooldown = Math.max(0, p.dashCooldown - dt);
      if (dashPressedEdge) {
        dashPressedEdge = false;
        if (p.dashCooldown <= 0) {
          p.dashTimer = DASH_DURATION;
          p.dashCooldown = DASH_COOLDOWN;
          const dX = wishLen > 0.01 ? wishX : Math.sin(p.yaw);
          const dZ = wishLen > 0.01 ? wishZ : Math.cos(p.yaw);
          p.vel.x = dX * DASH_SPEED;
          p.vel.z = dZ * DASH_SPEED;
          p.vel.y = Math.max(p.vel.y, 2.2);
          p.onGround = false;
        }
      }

      // Timers
      if (p.onGround) {
        p.coyoteTimer = COYOTE_TIME;
        p.jumpsRemaining = MAX_JUMPS;
      } else {
        p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);
      }
      p.jumpBufferTimer = Math.max(0, p.jumpBufferTimer - dt);

      // Triple-Jump execution (with coyote time + jump buffer)
      if (p.jumpBufferTimer > 0) {
        if (p.onGround || p.coyoteTimer > 0) {
          p.vel.y = JUMP_VY_1;
          p.onGround = false;
          p.coyoteTimer = 0;
          p.jumpsRemaining = MAX_JUMPS - 1;
          p.jumpBufferTimer = 0;
        } else if (p.jumpsRemaining > 0) {
          p.vel.y = p.jumpsRemaining === 2 ? JUMP_VY_2 : JUMP_VY_3;
          p.jumpsRemaining -= 1;
          p.jumpBufferTimer = 0;
          // Small horizontal boost on mid-air jump
          if (wishLen > 0.01) {
            p.vel.x += wishX * 2.4;
            p.vel.z += wishZ * 2.4;
          }
        }
      }

      // Airfoil Hover-Glide (Hold Space while descending) & Dive Tuck (Shift)
      const wasDiving = p.isDiving;
      p.isDiving = !p.onGround && diveHeld && p.dashTimer <= 0;
      if (p.isDiving) {
        p.diveEnergy = Math.min(1.0, p.diveEnergy + dt * 1.45);
        p.isGliding = false;
      } else {
        if (wasDiving && p.diveEnergy > 0.25 && !p.onGround) {
          // Swoop flare conversion!
          p.vel.y = Math.max(p.vel.y, 7.5 * p.diveEnergy);
          p.vel.x += Math.sin(p.yaw) * 6.5 * p.diveEnergy;
          p.vel.z += Math.cos(p.yaw) * 6.5 * p.diveEnergy;
        }
        p.diveEnergy = Math.max(0, p.diveEnergy - dt * 2.4);
        p.isGliding = !p.onGround && spaceHeld && p.vel.y < 0.8 && p.dashTimer <= 0;
      }

      // Horizontal acceleration & damping
      if (p.dashTimer > 0) {
        p.dashTimer = Math.max(0, p.dashTimer - dt);
        p.vel.y *= Math.exp(-dt * 4);
      } else {
        const targetSpeed = p.onGround ? RUN_SPEED : p.isGliding ? AIR_RUN_SPEED * 1.08 : AIR_RUN_SPEED;
        const accel = p.onGround ? 14 : p.isGliding ? 5.2 : 6.8;
        const tvx = wishX * targetSpeed;
        const tvz = wishZ * targetSpeed;
        p.vel.x += (tvx - p.vel.x) * (1 - Math.exp(-dt * accel));
        p.vel.z += (tvz - p.vel.z) * (1 - Math.exp(-dt * accel));

        // Vertical gravity / airfoil lift / dive
        if (p.isDiving) {
          p.vel.y = Math.max(DIVE_FALL_SPEED, p.vel.y + GRAVITY * 1.9 * dt);
        } else if (p.isGliding) {
          p.vel.y = Math.max(GLIDE_FALL_MAX, p.vel.y + GRAVITY * 0.34 * dt);
        } else {
          p.vel.y += GRAVITY * dt;
        }
      }

      const prevY = p.pos.y;
      p.pos.x += p.vel.x * dt;
      p.pos.y += p.vel.y * dt;
      p.pos.z += p.vel.z * dt;

      // Soft outer world boundary (110u radius)
      const worldR = Math.hypot(p.pos.x, p.pos.z);
      if (worldR > 110) {
        p.pos.x *= 110 / worldR;
        p.pos.z *= 110 / worldR;
      }

      // 3. ANGELIC CATCH-CARD TRAJECTORY PREDICTION & SPRING-DAMPER PHYSICS
      catchCooldown = Math.max(0, catchCooldown - dt);
      const cardHalfW = 2.2 * cardScaleMult;
      const cardHalfL = 2.8 * cardScaleMult;

      // Check if airborne past the meadow clearing rim without a card beneath projected trajectory
      if (!p.onGround && worldR > CLEARING_RADIUS - 0.3 && p.vel.y < 3.0 && catchCooldown <= 0) {
        const leadT = p.isGliding ? 0.55 : 0.42;
        const predX = p.pos.x + p.vel.x * leadT;
        const predZ = p.pos.z + p.vel.z * leadT;
        const predR = Math.hypot(predX, predZ);
        if (predR > CLEARING_RADIUS + 1.2) {
          let hasSupportNearby = false;
          for (const c of catchPool) {
            if (!c.active) continue;
            if (Math.hypot(c.targetX - predX, c.targetZ - predZ) < 4.8 * cardScaleMult) {
              hasSupportNearby = true;
              break;
            }
          }
          if (!hasSupportNearby) {
            const catchY = Math.max(0.8, Math.min(26, p.pos.y - 1.4));
            spawnCatchCard(predX, catchY, predZ, p.yaw);
            catchCooldown = 0.52;
          }
        }
      }

      // Update catch-card peel animations & spring-damper physics
      let groundedThisFrame = false;
      let standingCatchCard: CatchCardSlot | null = null;
      let groundShadowY = -100;

      // 3a. Solid Meadow Clearing collision (r <= CLEARING_RADIUS, y = 0)
      if (worldR <= CLEARING_RADIUS + 0.25) {
        groundShadowY = 0.04;
        if (p.vel.y <= 0 && prevY >= -0.45 && p.pos.y <= 0.02) {
          p.pos.y = 0;
          p.vel.y = 0;
          groundedThisFrame = true;
        }
      }

      // 3b. Walkable Catch-Cards collision + spring-damper
      for (const c of catchPool) {
        if (!c.active) continue;
        if (c.progress < 1) {
          c.progress = Math.min(1, c.progress + dt * 3.8);
          const ease = 1 - Math.pow(1 - c.progress, 3);
          c.x = THREE.MathUtils.lerp(c.startX, c.targetX, ease);
          c.y = THREE.MathUtils.lerp(c.startY, c.targetY, ease);
          c.z = THREE.MathUtils.lerp(c.startZ, c.targetZ, ease);
        } else {
          c.x = c.targetX;
          c.y = c.targetY;
          c.z = c.targetZ;
        }

        const bob = vis.voiceSafe ? 0 : Math.sin(elapsed * 1.9 + c.cardIdx * 0.9) * 0.16;
        const surfY = c.y + c.dipY + bob;

        // Rotate player offset into card's local XZ frame
        const dx = p.pos.x - c.x;
        const dz = p.pos.z - c.z;
        const cosY = Math.cos(-c.yaw);
        const sinY = Math.sin(-c.yaw);
        const lx = dx * cosY - dz * sinY;
        const lz = dx * sinY + dz * cosY;

        const withinCard = Math.abs(lx) <= cardHalfW + 0.35 && Math.abs(lz) <= cardHalfL + 0.35;
        if (withinCard && surfY <= p.pos.y + 0.6 && surfY > groundShadowY) {
          groundShadowY = surfY + 0.05;
        }

        if (withinCard && c.progress > 0.45 && p.vel.y <= 0.5 && prevY >= surfY - 0.65 && p.pos.y <= surfY + 0.25) {
          const impactVy = Math.abs(p.vel.y);
          p.pos.y = surfY;
          p.vel.y = 0;
          groundedThisFrame = true;
          standingCatchCard = c;
          c.holdTimer = 14.0;

          // Spring-damper landing impulse + foot-position tilt!
          if (!p.onGround && impactVy > 1.5) {
            c.dipVel -= Math.min(5.2, impactVy * 0.36);
          }
          c.tiltVelX += (lz / Math.max(1, cardHalfL)) * 1.8 * dt * 14;
          c.tiltVelZ -= (lx / Math.max(1, cardHalfW)) * 1.8 * dt * 14;

          // Record first visit outside meadow rim toward anchoring a Chain!
          if (!c.visited && Math.hypot(c.x, c.z) > CLEARING_RADIUS + 1.0) {
            c.visited = true;
            c.isTrail = true;
            p.jumpSteps += 1;
            const pt: [number, number, number] = [
              Math.round(c.x * 10) / 10,
              Math.round(c.y * 10) / 10,
              Math.round(c.z * 10) / 10,
            ];
            p.trail = [...p.trail, pt].slice(-10);
            emitTelemetry();
          }
        }

        // Paper Sky spring-damper integration (kDip = 48, cDip = 7.4, kTilt = 42, cTilt = 6.8)
        const dipTarget = standingCatchCard === c ? -0.18 : 0;
        const dipAcc = 48 * (dipTarget - c.dipY) - 7.4 * c.dipVel;
        c.dipVel += dipAcc * dt;
        c.dipY += c.dipVel * dt;

        const tiltAccX = -42 * c.tiltX - 6.8 * c.tiltVelX;
        const tiltAccZ = -42 * c.tiltZ - 6.8 * c.tiltVelZ;
        c.tiltVelX += tiltAccX * dt;
        c.tiltVelZ += tiltAccZ * dt;
        c.tiltX += c.tiltVelX * dt;
        c.tiltZ += c.tiltVelZ * dt;

        // Expire unused non-trail catch-cards far from player
        if (!c.isTrail && standingCatchCard !== c) {
          c.holdTimer -= dt;
          if (c.holdTimer <= 0 && Math.hypot(p.pos.x - c.x, p.pos.z - c.z) > 22) {
            c.active = false;
          }
        }
      }

      // 3c. Walkable Anchored Chain stepping cards collision
      if (!groundedThisFrame) {
        for (const ch of chainsRef.current) {
          for (const [cx, cy, cz] of ch.pathPoints) {
            if (Math.hypot(p.pos.x - cx, p.pos.z - cz) < 2.6) {
              if (cy <= p.pos.y + 0.5 && cy > groundShadowY) {
                groundShadowY = cy + 0.05;
              }
              if (p.vel.y <= 0.5 && prevY >= cy - 0.5 && p.pos.y <= cy + 0.25) {
                p.pos.y = cy;
                p.vel.y = 0;
                groundedThisFrame = true;
                break;
              }
            }
          }
          if (groundedThisFrame) break;
        }
      }

      p.onGround = groundedThisFrame;

      // Graceful sky-fall recovery back onto the sunlit meadow
      if (p.pos.y < -11.5) {
        p.pos.set(0, 1.5, 11.5);
        p.vel.set(0, 0, 0);
        p.jumpsRemaining = MAX_JUMPS;
        p.isGliding = false;
        p.isDiving = false;
      }

      // Determine crisp physics state readout
      const horizSpeed = Math.hypot(p.vel.x, p.vel.z);
      if (p.dashTimer > 0) p.physicsState = 'Butterfly Dash';
      else if (p.isDiving) p.physicsState = 'Dive Tuck';
      else if (p.isGliding) p.physicsState = 'Airfoil Glide';
      else if (!p.onGround) p.physicsState = `Airborne (${p.jumpsRemaining}j)`;
      else if (standingCatchCard) p.physicsState = 'Catch-Card';
      else if (horizSpeed > 1.2) p.physicsState = 'Meadow Stride';
      else p.physicsState = 'Meadow';

      // Upload Catch-Card instance matrices (scaled by S / M / L)
      for (let i = 0; i < MAX_CATCH_CARDS; i++) {
        const c = catchPool[i];
        if (c.active) {
          const bob = vis.voiceSafe ? 0 : Math.sin(elapsed * 1.9 + c.cardIdx * 0.9) * 0.16;
          const peelSpin = (1 - c.progress) * 0.85;
          _dummy.position.set(c.x, c.y + c.dipY + bob, c.z);
          _dummy.rotation.set(c.tiltX + peelSpin * 0.35, c.yaw, c.tiltZ + peelSpin * 0.22);
          _dummy.scale.setScalar((0.35 + c.progress * 0.65) * cardScaleMult);
        } else {
          _dummy.position.set(0, -140, 0);
          _dummy.scale.setScalar(0.001);
        }
        _dummy.updateMatrix();
        floatingMesh.setMatrixAt(i, _dummy.matrix);
      }
      floatingMesh.instanceMatrix.needsUpdate = true;

      // 4. ANIMATE ARTICULATED PROTAGONIST RIG & AVATAR MODE TOGGLE
      const showGirl = avatarModeRef.current === 'protagonist';
      protagonistRig.root.visible = showGirl;
      protagonistRig.shadow.visible = showGirl && groundShadowY > -50;
      explorerSprite.visible = !showGirl;

      if (showGirl) {
        if (p.onGround && horizSpeed > 0.6) {
          p.walkPhase += dt * horizSpeed * 1.05;
        }
        const stride = p.onGround ? Math.min(1, horizSpeed / RUN_SPEED) : 0;
        const swing = Math.sin(p.walkPhase) * 0.65 * stride;
        const bobY = p.onGround ? Math.abs(Math.sin(p.walkPhase)) * 0.12 * stride : 0;

        protagonistRig.root.position.set(p.pos.x, p.pos.y + bobY, p.pos.z);
        // Girl geometry faces -Z in local coordinates, so add Math.PI to match +forward yaw
        protagonistRig.root.rotation.y = p.yaw + Math.PI;
        protagonistRig.root.rotation.x = p.isDiving
          ? 0.55
          : p.dashTimer > 0
            ? 0.32
            : p.isGliding
              ? 0.14
              : stride * 0.08;

        const pv = protagonistRig.pivots;
        pv.legL.rotation.x = p.onGround ? swing : p.isGliding ? -0.25 : 0.35;
        pv.legR.rotation.x = p.onGround ? -swing : p.isGliding ? -0.15 : -0.25;
        pv.armL.rotation.x = p.onGround ? -swing * 0.85 : p.isGliding ? -0.15 : -0.8;
        pv.armR.rotation.x = p.onGround ? swing * 0.85 : p.isGliding ? -0.15 : -0.8;
        pv.armL.rotation.z = p.isGliding ? 1.15 : p.isDiving ? -0.35 : 0.14;
        pv.armR.rotation.z = p.isGliding ? -1.15 : p.isDiving ? 0.35 : -0.14;

        // Fluttering glider cape, skirt bloom, crimson scarf & twin ribbons
        const capeScale = p.isGliding ? 1.28 : !p.onGround ? 0.86 : 0.42;
        pv.gliderCape.scale.set(capeScale, 1, p.isGliding ? 1.25 : 0.72);
        pv.gliderCape.rotation.x = p.isGliding ? 0.48 + Math.sin(elapsed * 8) * 0.06 : 0.12 + stride * 0.18;

        const skirtBloom = p.isGliding ? 1.24 : 1.0 + stride * 0.04;
        pv.skirt.scale.set(skirtBloom, p.isGliding ? 0.92 : 1.0, skirtBloom);

        const windFlutter = Math.sin(elapsed * 7.5) * (0.12 + horizSpeed * 0.018);
        pv.scarf.rotation.x = 0.2 + horizSpeed * 0.045 + windFlutter;
        pv.hairL.rotation.z = 0.08 + windFlutter * 0.6;
        pv.hairR.rotation.z = -0.08 - windFlutter * 0.6;

        if (groundShadowY > -50) {
          const alt = Math.max(0, p.pos.y - groundShadowY);
          const shScale = Math.max(0.35, 1.0 - alt * 0.07);
          protagonistRig.shadow.position.set(p.pos.x, groundShadowY, p.pos.z);
          protagonistRig.shadow.scale.setScalar(shScale);
          (protagonistRig.shadow.material as THREE.MeshBasicMaterial).opacity = Math.max(0.12, 0.62 - alt * 0.06);
        }
      } else {
        explorerSprite.position.set(p.pos.x, p.pos.y + 1.5, p.pos.z);
      }

      // 5. ANIMATE AUTONOMOUS PIXEL-ART SPRITE RESIDENTS
      const instruments = dropInAssetsRef.current.filter((a) => isInstrumentId(a.assetId));
      const frameIdx: 0 | 1 = Math.floor(elapsed * 3.8) % 2 === 0 ? 0 : 1;
      for (let i = 0; i < residentActors.length; i++) {
        const act = residentActors[i];
        const frames = residentTextures.get(act.residentId);
        if (frames) {
          (act.sprite.material as THREE.SpriteMaterial).map = frames[frameIdx];
        }

        let tx = act.x;
        let tz = act.z;
        const tSlow = elapsed * 0.28 + act.seed * 0.13;

        if (act.homeBehavior === 'lounge') {
          // Silk Giraffe chills coolly near the pink cherry tree with gentle groove sway
          const baseA = (act.seed % 360) * (Math.PI / 180);
          tx = Math.cos(baseA + Math.sin(tSlow * 0.4) * 0.18) * 4.5;
          tz = Math.sin(baseA + Math.sin(tSlow * 0.4) * 0.18) * 4.5;
        } else if (act.homeBehavior === 'moonhop') {
          // Sketch Ranger moon-hops cheerfully along the sunlit stepping stones!
          tx = Math.sin(tSlow * 1.15) * 3.6;
          tz = 5.4 + Math.cos(tSlow * 0.85) * 6.8;
        } else if (act.homeBehavior === 'ceremony') {
          // Chrome Hood glides in a serene, hypnotic orbit around the clearing
          tx = Math.cos(-tSlow * 0.52) * 10.6;
          tz = Math.sin(-tSlow * 0.52) * 10.6;
        } else if (act.homeBehavior === 'patrol') {
          // Cobalt Blaster energetically patrols the limestone perimeter
          tx = Math.cos(tSlow * 1.25) * 13.4;
          tz = Math.sin(tSlow * 1.25) * 13.4;
        } else if (act.homeBehavior === 'scuttle') {
          // Crab Grump scuttles sideways back and forth beneath the blossoms
          tx = -5.8 + Math.sin(elapsed * 1.35 + act.seed) * 4.2;
          tz = 3.2 + Math.cos(tSlow * 0.6) * 2.2;
        } else if (act.homeBehavior === 'waddle') {
          // Bottle Duo waddles near any placed instrument or around the eastern lawn
          if (instruments.length > 0) {
            const inst = instruments[i % instruments.length];
            tx = inst.x + Math.cos(tSlow * 1.1) * 3.2;
            tz = inst.z + Math.sin(tSlow * 1.1) * 3.2;
          } else {
            tx = 6.2 + Math.cos(tSlow * 0.95) * 3.4;
            tz = -2.4 + Math.sin(tSlow * 0.95) * 3.4;
          }
        } else if (act.homeBehavior === 'tree') {
          tx = Math.cos(tSlow * 0.9) * 4.2;
          tz = Math.sin(tSlow * 0.9) * 4.2;
        } else if (act.homeBehavior === 'roots') {
          tx = Math.cos(-tSlow * 1.15) * 3.0 + Math.sin(tSlow * 0.4) * 1.2;
          tz = Math.sin(-tSlow * 1.15) * 3.0;
        } else if (act.homeBehavior === 'stones') {
          tx = Math.sin(tSlow * 1.1) * 2.2;
          tz = 5.5 + Math.cos(tSlow * 0.7) * 8.2;
        } else if (act.homeBehavior === 'instrument') {
          if (instruments.length > 0) {
            const inst = instruments[i % instruments.length];
            tx = inst.x + Math.cos(tSlow * 1.2) * 2.6;
            tz = inst.z + Math.sin(tSlow * 1.2) * 2.6;
          } else {
            tx = Math.cos(tSlow * 0.8 + 1.4) * 6.8;
            tz = Math.sin(tSlow * 0.8 + 1.4) * 6.8;
          }
        } else if (act.homeBehavior === 'rim') {
          tx = Math.cos(tSlow * 1.35) * 15.2;
          tz = Math.sin(tSlow * 1.35) * 15.2;
        } else {
          // lantern keeper strolling terrace
          tx = Math.cos(-tSlow * 0.65) * 12.2;
          tz = Math.sin(-tSlow * 0.65) * 12.2;
        }

        act.x += (tx - act.x) * (1 - Math.exp(-dt * 2.6));
        act.z += (tz - act.z) * (1 - Math.exp(-dt * 2.6));
        act.hop = Math.max(0, act.hop - dt * 2.8);
        const autoBounce =
          act.residentId === 'ranger'
            ? Math.abs(Math.sin(elapsed * 2.4 + act.seed)) * 1.05
            : act.residentId === 'crab'
              ? Math.abs(Math.sin(elapsed * 6.2 + act.seed)) * 0.28
              : act.residentId === 'bottles'
                ? Math.abs(Math.sin(elapsed * 4.4 + act.seed)) * 0.25
                : act.residentId === 'cobalt'
                  ? Math.pow(Math.max(0, Math.sin(elapsed * 2.2 + act.seed)), 4) * 0.75
                  : act.residentId === 'kiki'
                    ? Math.abs(Math.sin(elapsed * 5.2 + act.seed)) * 0.35
                    : 0;
        const hopLift = Math.sin(act.hop * Math.PI) * 1.65 + autoBounce;

        const baseH = act.sprite.scale.y * 0.5;
        act.sprite.position.set(act.x, baseH + hopLift, act.z);
        act.shadow.position.set(act.x, 0.04, act.z);
      }

      // 6. LIVE CALL PEERS (with offline preview fallback)
      const activeLivePeers = livePeersRef.current;
      for (let i = 0; i < peerSprites.length; i++) {
        const peer = peerSprites[i];
        if (activeLivePeers.length > 0) {
          const live = activeLivePeers[i];
          const visible = Boolean(live);
          peer.sp.visible = visible;
          if (live) {
            const hasPose = Math.abs(live.x) > 0.05 || Math.abs(live.z) > 0.05 || live.y > 0.1;
            const a = peer.angle + elapsed * 0.14;
            const tx = hasPose ? live.x : Math.sin(a) * 12.2;
            const ty = (hasPose ? live.y + 3.1 : 3.9) + Math.sin(elapsed * 2.1 + peer.phase) * 0.25;
            const tz = hasPose ? live.z : Math.cos(a) * 12.2;
            const alpha = 1 - Math.exp(-dt * 6);
            peer.sp.position.x += (tx - peer.sp.position.x) * alpha;
            peer.sp.position.y += (ty - peer.sp.position.y) * alpha;
            peer.sp.position.z += (tz - peer.sp.position.z) * alpha;
            const speakBoost = live.speaking ? 1 + Math.min(0.42, live.audioLevel * 1.4) : 1;
            peer.sp.scale.set(2.35 * speakBoost, 2.35 * speakBoost, 1);
          }
        } else {
          const visible = gov.livePeersCount === 0 && i + 2 <= gov.simulatedPeers;
          peer.sp.visible = visible;
          if (visible) {
            const a = peer.angle + elapsed * 0.15;
            peer.sp.position.set(
              Math.sin(a) * 13.5,
              4.2 + Math.sin(elapsed * 1.8 + peer.phase) * 0.45,
              Math.cos(a) * 13.5,
            );
            peer.sp.scale.set(2.35, 2.35, 1);
          }
        }
      }

      // 7. CAMERA ORBIT & FOCUS FOLLOW
      orbitYaw = THREE.MathUtils.damp(orbitYaw, orbitYawTarget, 6, dt);
      orbitPitch = THREE.MathUtils.damp(orbitPitch, orbitPitchTarget, 6, dt);
      orbitDist = THREE.MathUtils.damp(orbitDist, orbitDistTarget, 6, dt);

      const focus = cameraFocusRef.current;
      if (focus === 'clearing') {
        _lookGoal.set(0, 3.0, 0);
        const d = Math.min(orbitDist, 26);
        _camGoal.set(
          Math.sin(orbitYaw) * Math.cos(orbitPitch) * d,
          4 + Math.sin(orbitPitch) * d * 0.72,
          Math.cos(orbitYaw) * Math.cos(orbitPitch) * d,
        );
      } else if (focus === 'explorer') {
        const followDist = Math.min(34, Math.max(14, orbitDist * 0.48));
        _lookGoal.set(p.pos.x, p.pos.y + 2.1, p.pos.z);
        _camGoal.set(
          p.pos.x + Math.sin(orbitYaw) * Math.cos(orbitPitch) * followDist,
          p.pos.y + 3.6 + Math.sin(orbitPitch) * followDist * 0.85,
          p.pos.z + Math.cos(orbitYaw) * Math.cos(orbitPitch) * followDist,
        );
      } else if (typeof focus === 'object' && focus.chainId) {
        const targetChain = chainsRef.current.find((c) => c.id === focus.chainId);
        const tip = targetChain?.pathPoints[targetChain.pathPoints.length - 1];
        if (tip) {
          _lookGoal.set(tip[0], tip[1] + 2.8, tip[2]);
          _camGoal.set(
            tip[0] - Math.sin(targetChain.anchorAngle) * 22,
            tip[1] + 10.5,
            tip[2] - Math.cos(targetChain.anchorAngle) * 22,
          );
        }
      } else {
        _lookGoal.set(0, 6.2, 0);
        _camGoal.set(
          Math.sin(orbitYaw) * Math.cos(orbitPitch) * orbitDist,
          7 + Math.sin(orbitPitch) * orbitDist * 0.82,
          Math.cos(orbitYaw) * Math.cos(orbitPitch) * orbitDist,
        );
      }

      const camAlpha = 1 - Math.exp(-dt * 5.2);
      camera.position.lerp(_camGoal, camAlpha);
      _lookCur.lerp(_lookGoal, camAlpha);
      camera.lookAt(_lookCur);
      skyMesh.position.copy(camera.position);

      const drawStart = performance.now();
      renderer.render(scene, camera);
      const drawDuration = performance.now() - drawStart;

      telemetryAcc += dt;
      if (telemetryAcc >= 0.14) {
        telemetryAcc = 0;
        emitTelemetry();
      }

      sampleAcc += dt;
      if (sampleAcc >= 1.2) {
        sampleAcc = 0;
        onFrameTimeSampleRef.current(Math.round(drawDuration * 10) / 10);
      }

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    const startLoop = () => {
      if (disposed || loopRunning) return;
      const gov = governorRef.current;
      if (gov.renderPaused || gov.targetFps <= 0 || document.hidden) return;
      loopRunning = true;
      prevNow = performance.now();
      lastDrawNow = prevNow - 1000;
      tick();
    };

    const onVisibilityChange = () => {
      if (!document.hidden && !governorRef.current.renderPaused) {
        startLoop();
      }
    };

    wakeLoopRef.current = startLoop;
    document.addEventListener('visibilitychange', onVisibilityChange);
    startLoop();

    return () => {
      disposed = true;
      loopRunning = false;
      wakeLoopRef.current = null;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      renderer.domElement.removeEventListener('pointerdown', onDown);
      renderer.domElement.removeEventListener('wheel', onWheel);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      atlasTex.dispose();
      backAtlasTex.dispose();
      groundTextures.map.dispose();
      groundTextures.bumpMap.dispose();
      envTex?.dispose();
      shadowTex.dispose();
      explorerOrbTex.dispose();
      protagonistRig.geometries.forEach((g) => g.dispose());
      protagonistRig.materials.forEach((m) => m.dispose());
      residentTextures.forEach(([t0, t1]) => {
        t0.dispose();
        t1.dispose();
      });
      peerSprites.forEach((pr) => {
        pr.tex.dispose();
        (pr.sp.material as THREE.SpriteMaterial).dispose();
      });
      cardGeo.dispose();
      cardMat.dispose();
      catchCardMat.dispose();
      voiceSafeCardMat.dispose();
      floatGeo.dispose();
      skyMesh.geometry.dispose();
      skyMat.dispose();
      voiceSafeSkyMat.dispose();
      plinthGeo.dispose();
      plinthMat.dispose();
      renderer.dispose();
    };
  }, []);

  return <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />;
};
