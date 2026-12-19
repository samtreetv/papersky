// Hand Kit Engine & Deterministic Offline Exporter:
// Procedural 2.5D smooth-min tapered capsule heightfield with center-locked pinch pivot,
// Clean / OpenDoc 32-color IGN dither / Pointillism Dots finishing passes,
// live height+normal field sampler for 1-Byte 2D & 16-Ink Oklab cross-projection,
// plus zero-dependency stored .ZIP packer & WebCodecs H.264 MP4 muxer.

import * as Mp4Muxer from 'mp4-muxer';

export type HandPoseId = 'open' | 'pinch' | 'point' | 'fist' | 'flat';
export type HandStyleId = 'clean' | 'opendoc' | 'dots';
export type HandSkinId = 'warm' | 'light' | 'deep' | 'tan';
export type HandSleeveId = 'none' | 'navy' | 'white' | 'black' | 'red';
export type HandBackdropId = 'clear' | 'green' | 'table' | 'white' | 'black';

export interface HandKitConfig {
  style: HandStyleId;
  skin: HandSkinId;
  sleeve: HandSleeveId;
  dot: number; // 3..14
  pose: HandPoseId;
  ang: number; // 0..359 deg (0 = arm from right)
  size: number; // 0.12..0.30
  shadow: boolean;
  bg: HandBackdropId;
  px: 1024 | 2048 | 4096;
  gA: HandPoseId;
  gB: HandPoseId;
  gFps: 15 | 30;
  gBack: boolean;
}

export const DEFAULT_HAND_KIT_CONFIG: HandKitConfig = {
  style: 'clean',
  skin: 'warm',
  sleeve: 'navy',
  dot: 6,
  pose: 'pinch',
  ang: 0,
  size: 0.2,
  shadow: true,
  bg: 'clear',
  px: 1024,
  gA: 'open',
  gB: 'pinch',
  gFps: 15,
  gBack: true,
};

export const HAND_SLEEVES: Record<Exclude<HandSleeveId, 'none'>, string> = {
  navy: '#1f2b4d',
  white: '#eeeeea',
  black: '#18181a',
  red: '#b3262d',
};

export const HAND_SKINS: Record<HandSkinId, [string, string, string]> = {
  warm: ['#e9b88d', '#b9774a', '#ffe0c4'],
  light: ['#f1cdb0', '#c99a7a', '#fff0e2'],
  deep: ['#9a6340', '#5e3a22', '#c8946a'],
  tan: ['#d39a6a', '#9c6338', '#f4c9a0'],
};

export const HAND_BACKDROPS: Record<HandBackdropId, string | null> = {
  clear: null,
  green: '#00b140',
  table: '#dfe6e3',
  white: '#ffffff',
  black: '#000000',
};

export const HAND_POSE_NAMES: HandPoseId[] = ['open', 'pinch', 'point', 'fist', 'flat'];

type Vec3 = [number, number, number];
type FingerKey = 'thumb' | 'index' | 'middle' | 'ring' | 'pinky';
type HandPoseDef = Record<FingerKey, [Vec3, Vec3, Vec3, Vec3]>;

const FINGER_RADII: Record<FingerKey, [number, number, number, number]> = {
  thumb: [0.15, 0.12, 0.1, 0.085],
  index: [0.1, 0.09, 0.08, 0.068],
  middle: [0.105, 0.094, 0.083, 0.072],
  ring: [0.098, 0.088, 0.078, 0.066],
  pinky: [0.084, 0.075, 0.067, 0.058],
};

const HOPEN: HandPoseDef = {
  thumb: [[-0.1, 1.12, 0.24], [-0.33, 0.78, 0.22], [-0.4, 0.46, 0.17], [-0.39, 0.25, 0.11]],
  index: [[-0.12, 0.58, 0.34], [-0.16, 0.22, 0.31], [-0.18, 0, 0.23], [-0.19, -0.15, 0.15]],
  middle: [[0.1, 0.54, 0.36], [0.08, 0.15, 0.33], [0.07, -0.08, 0.25], [0.06, -0.24, 0.17]],
  ring: [[0.3, 0.6, 0.34], [0.32, 0.25, 0.31], [0.33, 0.04, 0.23], [0.34, -0.1, 0.15]],
  pinky: [[0.47, 0.72, 0.3], [0.53, 0.47, 0.27], [0.56, 0.31, 0.2], [0.58, 0.19, 0.13]],
};

const HPINCH: HandPoseDef = {
  thumb: [[-0.1, 1.12, 0.24], [-0.3, 0.74, 0.22], [-0.22, 0.3, 0.15], [-0.07, 0.07, 0.07]],
  index: [[-0.12, 0.58, 0.34], [-0.08, 0.25, 0.37], [-0.02, 0.05, 0.21], [0.02, -0.02, 0.07]],
  middle: [[0.1, 0.54, 0.36], [0.14, 0.21, 0.35], [0.17, 0.07, 0.17], [0.17, 0.11, 0.05]],
  ring: [[0.3, 0.6, 0.34], [0.34, 0.31, 0.31], [0.36, 0.2, 0.14], [0.35, 0.26, 0.04]],
  pinky: [[0.47, 0.72, 0.3], [0.52, 0.51, 0.25], [0.53, 0.43, 0.11], [0.51, 0.48, 0.04]],
};

const CURL: Pick<HandPoseDef, 'index' | 'middle' | 'ring' | 'pinky'> = {
  index: [[-0.12, 0.58, 0.34], [-0.1, 0.3, 0.34], [-0.06, 0.22, 0.18], [-0.04, 0.32, 0.07]],
  middle: [[0.1, 0.54, 0.36], [0.12, 0.26, 0.35], [0.14, 0.18, 0.18], [0.14, 0.28, 0.07]],
  ring: [[0.3, 0.6, 0.34], [0.32, 0.32, 0.31], [0.33, 0.24, 0.16], [0.32, 0.33, 0.06]],
  pinky: [[0.47, 0.72, 0.3], [0.5, 0.5, 0.27], [0.5, 0.42, 0.14], [0.48, 0.5, 0.06]],
};

const POSES: Record<HandPoseId, HandPoseDef> = {
  open: HOPEN,
  pinch: HPINCH,
  point: {
    thumb: [[-0.1, 1.12, 0.24], [-0.28, 0.8, 0.22], [-0.2, 0.5, 0.21], [-0.04, 0.4, 0.2]],
    index: [[-0.12, 0.58, 0.34], [-0.14, 0.2, 0.33], [-0.15, -0.02, 0.29], [-0.16, -0.2, 0.25]],
    middle: CURL.middle,
    ring: CURL.ring,
    pinky: CURL.pinky,
  },
  fist: {
    thumb: [[-0.1, 1.12, 0.24], [-0.3, 0.8, 0.26], [-0.22, 0.48, 0.3], [0.0, 0.4, 0.36]],
    ...CURL,
  },
  flat: {
    thumb: [[-0.1, 1.12, 0.22], [-0.32, 0.82, 0.2], [-0.4, 0.55, 0.16], [-0.42, 0.36, 0.12]],
    index: [[-0.12, 0.58, 0.3], [-0.14, 0.22, 0.26], [-0.15, 0, 0.2], [-0.155, -0.16, 0.14]],
    middle: [[0.1, 0.54, 0.3], [0.09, 0.14, 0.26], [0.085, -0.1, 0.2], [0.08, -0.27, 0.14]],
    ring: [[0.3, 0.6, 0.3], [0.3, 0.24, 0.26], [0.3, 0.02, 0.2], [0.3, -0.13, 0.14]],
    pinky: [[0.47, 0.72, 0.28], [0.49, 0.46, 0.24], [0.5, 0.3, 0.18], [0.51, 0.17, 0.12]],
  },
};

const OPENDOC_PALETTE: [number, number, number][] = [
  '#21170b', '#3a4fd0', '#020101', '#332512', '#5777c5', '#c77631', '#e08f3e', '#e78b23',
  '#1d2fb0', '#606df2', '#7e8dd8', '#0f0a05', '#a85a1f', '#785240', '#e19f5e', '#da6a10',
  '#3a4af5', '#8c330e', '#9c93a8', '#0d1b95', '#d5af8f', '#8a7275', '#4f4961', '#acb2e0',
  '#e5e4ee', '#4c3725', '#4c5690', '#111ee5', '#120f15', '#111d78', '#0a1053', '#145534',
].map((h) => {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
});

let ODQ: Uint8Array | null = null;
function getOpenDocLut(): Uint8Array {
  if (ODQ) return ODQ;
  ODQ = new Uint8Array(32768 * 3);
  for (let r = 0; r < 32; r++) {
    for (let gg = 0; gg < 32; gg++) {
      for (let b = 0; b < 32; b++) {
        const R = r * 8 + 4;
        const G = gg * 8 + 4;
        const B = b * 8 + 4;
        let best = 0;
        let bestD = 1e9;
        for (let c = 0; c < OPENDOC_PALETTE.length; c++) {
          const f = OPENDOC_PALETTE[c];
          const d = 2 * (R - f[0]) ** 2 + 4 * (G - f[1]) ** 2 + 3 * (B - f[2]) ** 2;
          if (d < bestD) {
            bestD = d;
            best = c;
          }
        }
        const m = ((r << 10) | (gg << 5) | b) * 3;
        ODQ[m] = OPENDOC_PALETTE[best][0];
        ODQ[m + 1] = OPENDOC_PALETTE[best][1];
        ODQ[m + 2] = OPENDOC_PALETTE[best][2];
      }
    }
  }
  return ODQ;
}

const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
const smooth = (a: number, b: number, x: number) => {
  const u = clamp((x - a) / (b - a || 1e-6), 0, 1);
  return u * u * (3 - 2 * u);
};
const ease = (u: number) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);

function hash(i: number, j: number): number {
  let h = (i * 374761393 + j * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function ign(x: number, y: number): number {
  const v = 52.9829189 * ((0.06711056 * x + 0.00583715 * y) % 1);
  return v - Math.floor(v);
}

function parseRgb(h: string): [number, number, number] {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function mixHex(a: string, b: string, k: number): string {
  const A = parseRgb(a);
  const B = parseRgb(b);
  return (
    '#' +
    A.map((v, i) => Math.round(v + (B[i] - v) * k).toString(16).padStart(2, '0')).join('')
  );
}

export function gestureBlendAt(t: number, fps: 15 | 30, andBack: boolean): number {
  const step = fps < 30 ? Math.floor(t * fps) / fps : t;
  return andBack
    ? ease(smooth(0.15, 0.95, step)) * (1 - ease(smooth(1.25, 2.05, step)))
    : ease(smooth(0.1, 1.1, step));
}

export function gestureDuration(andBack: boolean): number {
  return andBack ? 2.2 : 1.2;
}

type CapsuleDef = [number, number, number, number, number, number, number, number, number, number];

function buildHandCapsules(p: number, PA: HandPoseDef, PB: HandPoseDef, hasSleeve: boolean): CapsuleDef[] {
  const caps: CapsuleDef[] = [];
  const L = (a: Vec3, b: Vec3): Vec3 => [
    a[0] + (b[0] - a[0]) * p,
    a[1] + (b[1] - a[1]) * p,
    a[2] + (b[2] - a[2]) * p,
  ];
  caps.push([0.15, 1.25, 0.24, 0.28, 0.19, 9, 0.4, 0.36, 0, 0.5]);
  caps.push(
    [-0.04, 1.16, 0.3, 0.26, -0.06, 0.62, 0.32, 0.2, 0, 0.4],
    [0.16, 1.18, 0.31, 0.27, 0.13, 0.57, 0.33, 0.21, 0, 0.4],
    [0.35, 1.18, 0.3, 0.25, 0.4, 0.73, 0.3, 0.17, 0, 0.4],
  );
  const fingers: FingerKey[] = ['thumb', 'index', 'middle', 'ring', 'pinky'];
  for (const f of fingers) {
    const J = PA[f].map((j, i) => L(j, PB[f][i]));
    const r = FINGER_RADII[f];
    for (let i = 0; i < 3; i++) {
      caps.push([J[i][0], J[i][1], J[i][2], r[i], J[i + 1][0], J[i + 1][1], J[i + 1][2], r[i + 1], i === 2 ? 2 : 1, 1]);
    }
  }
  if (hasSleeve) {
    caps.push([0.16, 2.45, 0.36, 0.42, 0.21, 9, 0.48, 0.48, 3, 0.7]);
  }
  return caps;
}

// Reusable scratch buffers for fast CPU heightfield evaluation
let scratchHL: HTMLCanvasElement | null = null;
let scratchHB: HTMLCanvasElement | null = null;
let scratchSHD: HTMLCanvasElement | null = null;
let scratchImg: ImageData | null = null;
let scratchHH: Float32Array | null = null;
let scratchHE: Float32Array | null = null;
let scratchHK: Uint8Array | null = null;

function ensureScratch(lo: number) {
  if (!scratchHL) {
    scratchHL = document.createElement('canvas');
    scratchHB = document.createElement('canvas');
    scratchSHD = document.createElement('canvas');
  }
  if (scratchHL.width !== lo || scratchHL.height !== lo) {
    scratchHL.width = scratchHL.height = lo;
    scratchHB!.width = scratchHB!.height = Math.max(1, lo >> 1);
    scratchSHD!.width = scratchSHD!.height = Math.max(1, lo >> 2);
  }
}

function evaluateHeightfield(
  w: number,
  h: number,
  cx: number,
  cy: number,
  angRad: number,
  u: number,
  pinch: number,
  PA: HandPoseDef,
  PB: HandPoseDef,
  hasSleeve: boolean,
  HH: Float32Array,
  HE: Float32Array,
  HK: Uint8Array,
): { X0: number; Y0: number; X1: number; Y1: number } {
  HH.fill(-1e9);
  HE.fill(-9);
  HK.fill(0);

  const th = angRad - Math.PI / 2;
  const c = Math.cos(th);
  const s = Math.sin(th);
  const S = (x: number, y: number): [number, number] => [
    cx + c * (x + 0.2) * u - s * (y - 0.04) * u,
    cy + s * (x + 0.2) * u + c * (y - 0.04) * u,
  ];
  let X0 = w;
  let Y0 = h;
  let X1 = 0;
  let Y1 = 0;
  const K = 0.05 * u;

  for (const q of buildHandCapsules(pinch, PA, PB, hasSleeve)) {
    const [ax, ay] = S(q[0], q[1]);
    const [bx, by] = S(q[4], q[5]);
    const az = q[2] * u;
    const ar = q[3] * u;
    const bz = q[6] * u;
    const br = q[7] * u;
    const kind = q[8];
    const fl = q[9];

    const x0 = Math.max(0, Math.floor(Math.min(ax - ar, bx - br)) - 1);
    const x1 = Math.min(w - 1, Math.ceil(Math.max(ax + ar, bx + br)) + 1);
    const y0 = Math.max(0, Math.floor(Math.min(ay - ar, by - br)) - 1);
    const y1 = Math.min(h - 1, Math.ceil(Math.max(ay + ar, by + br)) + 1);
    if (x0 > x1 || y0 > y1) continue;
    X0 = Math.min(X0, x0);
    Y0 = Math.min(Y0, y0);
    X1 = Math.max(X1, x1);
    Y1 = Math.max(Y1, y1);

    const ex = bx - ax;
    const ey = by - ay;
    const ll = ex * ex + ey * ey || 1;
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const px = x + 0.5 - ax;
        const py = y + 0.5 - ay;
        let t = (px * ex + py * ey) / ll;
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        const dx = px - ex * t;
        const dy = py - ey * t;
        const d = Math.sqrt(dx * dx + dy * dy);
        const r = ar + (br - ar) * t;
        const e = r - d;
        if (e < -1) continue;
        const hv = az + (bz - az) * t + fl * Math.sqrt(Math.max(0, r * r - d * d));
        const i = y * w + x;
        const H0 = HH[i];
        if (kind === 3 || HK[i] === 3) {
          if (hv > H0) {
            HH[i] = hv;
            HK[i] = kind === 2 && t > 0.45 && d < 0.62 * r ? 4 : kind;
          }
        } else {
          const KK = kind === 0 && HK[i] === 0 ? K * 3.2 : kind !== HK[i] ? K * 1.4 : K;
          const k = Math.max(KK - Math.abs(hv - H0), 0) / KK;
          HH[i] = Math.max(hv, H0) + k * k * KK * 0.25;
          if (hv > H0) {
            HK[i] = kind === 2 && t > 0.45 && d < 0.62 * r ? 4 : kind;
          }
        }
        if (e > HE[i]) HE[i] = e;
      }
    }
  }

  if (X1 >= X0) {
    const bw = X1 - X0 + 1;
    const bh = Y1 - Y0 + 1;
    const B = new Float32Array(bw * bh);
    const T = new Float32Array(Math.max(bw, bh));
    const rad = Math.max(1, Math.round(0.035 * u));
    for (let y = 0; y < bh; y++) {
      for (let x = 0; x < bw; x++) {
        const i = (y + Y0) * w + x + X0;
        B[y * bw + x] = HE[i] > -0.5 && HH[i] > -1e8 ? HH[i] : 0;
      }
    }
    const pass = (n: number, m: number, st: number) => {
      for (let j = 0; j < m; j++) {
        const o = j * (st === 1 ? bw : 1);
        let acc = 0;
        for (let k = -rad; k <= rad; k++) acc += B[o + clamp(k, 0, n - 1) * st];
        for (let k = 0; k < n; k++) {
          T[k] = acc / (2 * rad + 1);
          acc += B[o + Math.min(n - 1, k + rad + 1) * st] - B[o + Math.max(0, k - rad) * st];
        }
        for (let k = 0; k < n; k++) B[o + k * st] = T[k];
      }
    };
    for (let r2 = 0; r2 < 2; r2++) {
      pass(bw, bh, 1);
      pass(bh, bw, bw);
    }
    for (let y = 0; y < bh; y++) {
      for (let x = 0; x < bw; x++) {
        HH[(y + Y0) * w + x + X0] = B[y * bw + x];
      }
    }
  }

  return { X0, Y0, X1, Y1 };
}

export function drawHandAsset(
  out: HTMLCanvasElement,
  S: number,
  poseA: HandPoseId,
  poseB: HandPoseId,
  blend: number,
  angleDeg: number,
  cfg: Pick<HandKitConfig, 'style' | 'skin' | 'sleeve' | 'dot' | 'size' | 'shadow'>,
  backdropHex: string | null = null,
) {
  if (out.width !== S || out.height !== S) {
    out.width = S;
    out.height = S;
  }
  const g = out.getContext('2d')!;
  g.clearRect(0, 0, S, S);
  if (backdropHex) {
    g.fillStyle = backdropHex;
    g.fillRect(0, 0, S, S);
  }

  const lo = cfg.style === 'clean' ? Math.min(S, 900) : Math.min(S, 540);
  ensureScratch(lo);
  const hl = scratchHL!.getContext('2d', { willReadFrequently: true })!;
  const N = lo * lo;
  if (!scratchImg || scratchImg.width !== lo || scratchImg.height !== lo) {
    scratchImg = hl.createImageData(lo, lo);
    scratchHH = new Float32Array(N);
    scratchHE = new Float32Array(N);
    scratchHK = new Uint8Array(N);
  }

  const D = scratchImg.data;
  D.fill(0);
  const u = lo * cfg.size;
  const { X0, Y0, X1, Y1 } = evaluateHeightfield(
    lo,
    lo,
    lo / 2,
    lo / 2,
    (angleDeg * Math.PI) / 180,
    u,
    blend,
    POSES[poseA],
    POSES[poseB],
    cfg.sleeve !== 'none',
    scratchHH!,
    scratchHE!,
    scratchHK!,
  );

  if (X1 >= X0) {
    const Lx = -0.45;
    const Ly = -0.55;
    const Lz = 0.7;
    const ln = Math.hypot(Lx, Ly, Lz);
    const lx = Lx / ln;
    const ly = Ly / ln;
    const lz = Lz / ln;
    const hx = lx;
    const hy = ly;
    const hz = lz + 1;
    const hn = Math.hypot(hx, hy, hz);
    const sk = HAND_SKINS[cfg.skin];
    const SKIN = parseRgb(sk[0]);
    const WARM = parseRgb(sk[1]);
    const HI = parseRgb(sk[2]);
    const NAIL = parseRgb(mixHex(sk[0], '#fbe6e0', 0.55));
    const SL = cfg.sleeve !== 'none' ? parseRgb(HAND_SLEEVES[cfg.sleeve]) : SKIN;

    for (let y = Y0; y <= Y1; y++) {
      for (let x = X0; x <= X1; x++) {
        const i = y * lo + x;
        const e = scratchHE![i];
        if (e <= -0.5) continue;
        const H0 = scratchHH![i];
        const hl_ = x > X0 ? scratchHH![i - 1] : H0;
        const hr = x < X1 ? scratchHH![i + 1] : H0;
        const hu = y > Y0 ? scratchHH![i - lo] : H0;
        const hd = y < Y1 ? scratchHH![i + lo] : H0;
        let nx = -(hr - hl_) * 0.5;
        let ny = -(hd - hu) * 0.5;
        let nz = 1;
        const nn = Math.hypot(nx, ny, nz);
        nx /= nn;
        ny /= nn;
        nz /= nn;
        const dif = Math.max(0, nx * lx + ny * ly + nz * lz);
        const sp = Math.pow(Math.max(0, (nx * hx + ny * hy + nz * hz) / hn), 28);
        const sss = (1 - nz) * (1 - nz);
        const ao = 0.72 + 0.28 * clamp(H0 / (0.45 * u), 0, 1);
        const kd = scratchHK![i];
        const A = kd === 3 ? SL : kd === 4 ? NAIL : SKIN;
        const gl = kd === 3 ? 0.03 : kd === 4 ? 0.35 : 0.14;
        const lit = (0.38 + 0.7 * dif) * ao;
        const o = i * 4;
        for (let ch = 0; ch < 3; ch++) {
          let v = A[ch] * lit;
          if (kd !== 3) {
            v = v * (1 - 0.4 * sss) + WARM[ch] * 0.4 * sss * ao;
            v += (HI[ch] - v) * Math.max(0, dif - 0.75) * 1.2;
          } else {
            v *= 0.94 + 0.12 * hash(x, y);
          }
          D[o + ch] = clamp(v + 255 * gl * sp, 0, 255);
        }
        D[o + 3] = clamp(e + 0.5, 0, 1) * 255;
      }
    }
  }
  hl.putImageData(scratchImg, 0, 0);

  if (cfg.shadow) {
    const s4 = scratchSHD!.width;
    const sd = scratchSHD!.getContext('2d')!;
    sd.clearRect(0, 0, s4, s4);
    sd.drawImage(scratchHL!, (u * 0.1) / 4, (u * 0.16) / 4, s4, s4);
    sd.globalCompositeOperation = 'source-in';
    sd.fillStyle = '#0d1a16';
    sd.fillRect(0, 0, s4, s4);
    sd.globalCompositeOperation = 'source-over';
    g.save();
    g.globalAlpha = backdropHex ? 0.2 : 0.28;
    g.imageSmoothingEnabled = true;
    g.drawImage(scratchSHD!, 0, 0, S, S);
    g.restore();
  }

  if (cfg.style === 'dots') {
    const k = S / lo;
    const cell = Math.max(2, Math.round((cfg.dot * lo) / 480));
    const d = hl.getImageData(0, 0, lo, lo).data;
    for (let y = 0; y < lo; y += cell) {
      for (let x = 0; x < lo; x += cell) {
        const jx = x + (hash(x, y) - 0.5) * cell * 0.6 + cell / 2;
        const jy = y + (hash(y, x) - 0.5) * cell * 0.6 + cell / 2;
        const ix = clamp(jx | 0, 0, lo - 1);
        const iy = clamp(jy | 0, 0, lo - 1);
        const i = (iy * lo + ix) * 4;
        if (d[i + 3] < 60) continue;
        const r = d[i];
        const g2 = d[i + 1];
        const b = d[i + 2];
        const l = (r * 0.3 + g2 * 0.59 + b * 0.11) / 255;
        const rad = cell * (0.5 + 0.3 * (1 - l)) * (d[i + 3] / 255);
        g.fillStyle = `rgb(${r},${g2},${b})`;
        g.beginPath();
        g.arc(jx * k, jy * k, rad * k, 0, Math.PI * 2);
        g.fill();
      }
    }
    return;
  }

  if (cfg.style === 'opendoc') {
    const hb = scratchHB!.getContext('2d')!;
    hb.clearRect(0, 0, scratchHB!.width, scratchHB!.height);
    hb.drawImage(scratchHL!, 0, 0, scratchHB!.width, scratchHB!.height);
    hl.clearRect(0, 0, lo, lo);
    hl.imageSmoothingQuality = 'high';
    hl.drawImage(scratchHB!, 0, 0, lo, lo);
    const lut = getOpenDocLut();
    const im = hl.getImageData(0, 0, lo, lo);
    const d = im.data;
    const sp = 9 * 3.46;
    for (let y = 0, i = 0; y < lo; y++) {
      for (let x = 0; x < lo; x++, i += 4) {
        if (d[i + 3] < 8) {
          d[i + 3] = 0;
          continue;
        }
        const k = (ign(x, y) - 0.5) * sp;
        const r = clamp(d[i] + k, 0, 255) >> 3;
        const g2 = clamp(d[i + 1] + k, 0, 255) >> 3;
        const b = clamp(d[i + 2] + k, 0, 255) >> 3;
        const m = ((r << 10) | (g2 << 5) | b) * 3;
        d[i] = lut[m];
        d[i + 1] = lut[m + 1];
        d[i + 2] = lut[m + 2];
        d[i + 3] = d[i + 3] > 110 ? 255 : d[i + 3] > 40 ? (ign(x + 9, y + 3) < d[i + 3] / 110 ? 255 : 0) : 0;
      }
    }
    hl.putImageData(im, 0, 0);
  }

  g.save();
  g.imageSmoothingEnabled = cfg.style === 'clean';
  g.drawImage(scratchHL!, 0, 0, S, S);
  g.restore();
}

// ── Cached 64×64 Heightfield Sampler for 1-Byte 2D & 16-Ink Oklab Projection ──
const FIELD_N = 64;
const fieldHH = new Float32Array(FIELD_N * FIELD_N);
const fieldHE = new Float32Array(FIELD_N * FIELD_N);
const fieldHK = new Uint8Array(FIELD_N * FIELD_N);
let lastFieldKey = '';

export function sampleHandSpatialField(
  u: number,
  v: number,
  time: number,
  steer = 0,
): {
  density: number;
  gx: number;
  gy: number;
  velocity: number;
  material: 0 | 1 | 2 | 3;
  certainty: 'documented' | 'reconstructed' | 'unknown';
  hue: number;
  isEntity?: boolean;
  entityGlyph?: string;
} {
  const blend = 0.5 + 0.5 * Math.sin(time * 1.45);
  const angDeg = ((time * 24 + steer * 90) % 360 + 360) % 360;
  const qKey = `${Math.round(blend * 24)}|${Math.round(angDeg / 4)}`;
  if (qKey !== lastFieldKey) {
    lastFieldKey = qKey;
    evaluateHeightfield(
      FIELD_N,
      FIELD_N,
      FIELD_N * 0.5,
      FIELD_N * 0.5,
      (angDeg * Math.PI) / 180,
      FIELD_N * 0.24,
      blend,
      POSES.open,
      POSES.pinch,
      true,
      fieldHH,
      fieldHE,
      fieldHK,
    );
  }

  // Aspect-correct center framing inside wide 64x24 viewport
  const su = (u - 0.5) * 1.55 + 0.5;
  const sv = v;
  if (su < 0 || su >= 1 || sv < 0 || sv >= 1) {
    return { density: 0, gx: 0, gy: 0, velocity: 0, material: 0, certainty: 'unknown', hue: 220 };
  }
  const ix = clamp(Math.floor(su * FIELD_N), 1, FIELD_N - 2);
  const iy = clamp(Math.floor(sv * FIELD_N), 1, FIELD_N - 2);
  const idx = iy * FIELD_N + ix;
  const e = fieldHE[idx];
  if (e <= -0.2) {
    // Subtle pinch-origin crosshair indicator in void space
    const d0 = Math.hypot(su - 0.5, sv - 0.5);
    if (d0 < 0.032) {
      return {
        density: 0.9,
        gx: 1,
        gy: 0,
        velocity: 0.4,
        material: 3,
        certainty: 'documented',
        hue: 45,
        isEntity: true,
        entityGlyph: '◊',
      };
    }
    return { density: 0, gx: 0, gy: 0, velocity: 0, material: 0, certainty: 'unknown', hue: 220 };
  }

  const h0 = fieldHH[idx];
  const gx = (fieldHH[idx + 1] - fieldHH[idx - 1]) * 0.35;
  const gy = (fieldHH[idx + FIELD_N] - fieldHH[idx - FIELD_N]) * 0.35;
  const kd = fieldHK[idx];
  const density = clamp(h0 / (FIELD_N * 0.18), 0.18, 1);
  return {
    density,
    gx,
    gy,
    velocity: clamp(Math.abs(Math.cos(time * 1.45)) * 0.7, 0, 1),
    material: kd === 3 ? 2 : 1,
    certainty: kd === 4 || kd === 2 ? 'documented' : 'reconstructed',
    hue: kd === 3 ? 225 : kd === 4 ? 12 : 28,
  };
}

// ── Zero-Dependency Stored .ZIP Packer (CRC32) ────────────────────────────────
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(u: Uint8Array): number {
  let c = ~0;
  for (let i = 0; i < u.length; i++) c = CRC_TABLE[(c ^ u[i]) & 255] ^ (c >>> 8);
  return ~c >>> 0;
}

export interface ZipEntry {
  name: string;
  data: Uint8Array;
}

export function packStoredZip(files: ZipEntry[]): Blob {
  const parts: BlobPart[] = [];
  const cent: BlobPart[] = [];
  let off = 0;
  const enc = new TextEncoder();

  for (const f of files) {
    const nm = enc.encode(f.name);
    const crc = crc32(f.data);
    const n = f.data.length;
    const h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true);
    h.setUint16(4, 20, true);
    h.setUint32(14, crc, true);
    h.setUint32(18, n, true);
    h.setUint32(22, n, true);
    h.setUint16(26, nm.length, true);
    parts.push(h.buffer, nm, f.data.buffer as ArrayBuffer);

    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true);
    c.setUint16(4, 20, true);
    c.setUint16(6, 20, true);
    c.setUint32(16, crc, true);
    c.setUint32(20, n, true);
    c.setUint32(24, n, true);
    c.setUint16(28, nm.length, true);
    c.setUint32(42, off, true);
    cent.push(c.buffer, nm);

    off += 30 + nm.length + n;
  }

  const centSize = cent.reduce((acc, item) => acc + (item instanceof ArrayBuffer ? item.byteLength : (item as Uint8Array).byteLength), 0);
  const e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true);
  e.setUint16(8, files.length, true);
  e.setUint16(10, files.length, true);
  e.setUint32(12, centSize, true);
  e.setUint32(16, off, true);

  return new Blob([...parts, ...cent, e.buffer], { type: 'application/zip' });
}

export function triggerBlobDownload(filename: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  window.setTimeout(() => {
    URL.revokeObjectURL(url);
    a.remove();
  }, 3000);
}

export function canvasToPngBytes(c: HTMLCanvasElement): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    c.toBlob((blob) => {
      if (!blob) {
        reject(new Error('Canvas toBlob returned null'));
        return;
      }
      blob.arrayBuffer().then((buf) => resolve(new Uint8Array(buf)), reject);
    }, 'image/png');
  });
}

// ── Deterministic WebCodecs H.264 MP4 Exporter (with automatic PNG-ZIP fallback) ──
export interface DeterministicVideoExportOptions {
  width: number;
  height: number;
  fps: number;
  totalFrames: number;
  filenameBase: string;
  drawFrame: (frameIndex: number, timeSec: number, canvas: HTMLCanvasElement) => void;
  onProgress?: (pct: number, label: string) => void;
}

export async function exportDeterministicMp4OrZip(
  opts: DeterministicVideoExportOptions,
): Promise<{ format: 'mp4' | 'zip'; filename: string; bytes: number }> {
  const { width, height, fps, totalFrames, filenameBase, drawFrame, onProgress } = opts;
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;

  const canMp4 = typeof window !== 'undefined' && 'VideoEncoder' in window && 'VideoFrame' in window;
  if (canMp4) {
    try {
      const vcfg: VideoEncoderConfig = {
        codec: 'avc1.640028',
        width,
        height,
        bitrate: Math.round(width * height * fps * 0.14),
        framerate: fps,
      };
      const support = await VideoEncoder.isConfigSupported(vcfg);
      if (support.supported) {
        const target = new Mp4Muxer.ArrayBufferTarget();
        const muxer = new Mp4Muxer.Muxer({
          target,
          video: { codec: 'avc', width, height, frameRate: fps },
          fastStart: 'in-memory',
          firstTimestampBehavior: 'offset',
        });
        let encErr: Error | null = null;
        const enc = new VideoEncoder({
          output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
          error: (e) => {
            encErr = e instanceof Error ? e : new Error(String(e));
          },
        });
        enc.configure(vcfg);

        for (let f = 0; f < totalFrames; f++) {
          if (encErr) throw encErr;
          drawFrame(f, f / fps, c);
          const vf = new VideoFrame(c, {
            timestamp: Math.round((f * 1e6) / fps),
            duration: Math.round(1e6 / fps),
          });
          enc.encode(vf, { keyFrame: f % 60 === 0 });
          vf.close();
          while (enc.encodeQueueSize > 6) {
            await new Promise((r) => window.setTimeout(r, 2));
          }
          if (f % 2 === 0 || f === totalFrames - 1) {
            onProgress?.((f + 1) / totalFrames, `Encoding MP4 frame ${f + 1}/${totalFrames}`);
            await new Promise((r) => window.setTimeout(r, 0));
          }
        }
        await enc.flush();
        muxer.finalize();
        const blob = new Blob([target.buffer], { type: 'video/mp4' });
        const filename = `${filenameBase}.mp4`;
        triggerBlobDownload(filename, blob);
        return { format: 'mp4', filename, bytes: blob.size };
      }
    } catch {
      // Fall through cleanly to lossless PNG-sequence .zip
    }
  }

  // Fallback: Lossless PNG sequence in a stored .zip
  const entries: ZipEntry[] = [];
  for (let f = 0; f < totalFrames; f++) {
    drawFrame(f, f / fps, c);
    const data = await canvasToPngBytes(c);
    entries.push({ name: `frame-${String(f).padStart(4, '0')}.png`, data });
    onProgress?.((f + 1) / totalFrames, `Packing PNG frame ${f + 1}/${totalFrames}`);
    await new Promise((r) => window.setTimeout(r, 0));
  }
  const blob = packStoredZip(entries);
  const filename = `${filenameBase}-frames.zip`;
  triggerBlobDownload(filename, blob);
  return { format: 'zip', filename, bytes: blob.size };
}
