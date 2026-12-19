// Lumen Engine: Stateless, pure-function visual synthesizer (voice -> form -> language -> code).
// Zero frame-to-frame state and zero Math.random(): any frame t renders bit-identically
// in any order, guaranteeing preview/export parity and deterministic psychophysics testing.

export type LumenPresetId = 'dawn' | 'skyspace' | 'aura' | 'fields';

export interface LumenPresetMeta {
  id: LumenPresetId;
  label: string;
  bg: string;
  fields: [string, string, string, string];
  orb: [string, string, string];
  orbKind: 'aura' | 'disc';
  ink: string;
  haloColor: string;
  block: boolean;
  horizon?: boolean;
}

export interface LumenStyle {
  preset: LumenPresetId;
  font: string;
  weight: number;
  mono: string;
  textY: number;
  textSize: number;
  orbX: number;
  orbY: number;
  orbSize: number;
  react: number;
  drift: number;
  haze: number;
  grain: number;
  glitch: number;
  halo: number;
  invert?: boolean;
}

export interface LumenResolvedStyle extends LumenStyle, Omit<LumenPresetMeta, 'id' | 'label'> {}

export interface LumenWordTiming {
  t: number;
}

export interface LumenCue {
  kind: 'orb' | 'morph' | 'line' | 'code';
  t0: number;
  t1: number;
  m0?: number;
  m1?: number;
  y?: number;
  cps?: number;
  text?: string;
  words?: LumenWordTiming[];
}

export interface LumenFeatures {
  level: number; // 0..1 smoothed loudness
  onset: number; // 0..1 sharp transient rise
}

export interface LumenAudioAnalysis {
  env: Float32Array;
  rate: number;
  max: number;
  duration: number;
}

export const LUMEN_PRESETS: Record<LumenPresetId, LumenPresetMeta> = {
  dawn: {
    id: 'dawn',
    label: 'Dawn',
    bg: '#f1e6de',
    fields: ['#f6b8a8', '#c9b6e4', '#fbd9a0', '#a9d4e4'],
    orb: ['#ece35a', '#f0964a', '#e8528a'],
    orbKind: 'aura',
    ink: '#2a2230',
    haloColor: '#fff4ee',
    block: false,
  },
  skyspace: {
    id: 'skyspace',
    label: 'Skyspace',
    bg: '#b0508a',
    fields: ['#c95d97', '#e79bc4', '#9c4a7c', '#d97aae'],
    orb: ['#8696dc', '#6c7ac2', '#5c68ad'],
    orbKind: 'disc',
    ink: '#6a79c0',
    haloColor: '#ffe9f0',
    block: false,
    horizon: true,
  },
  aura: {
    id: 'aura',
    label: 'Aura',
    bg: '#e8e7e4',
    fields: ['#efede8', '#e2e0dc', '#ece6df', '#e4e4e8'],
    orb: ['#e8e65a', '#f0964a', '#e8528a'],
    orbKind: 'aura',
    ink: '#262626',
    haloColor: '#ffffff',
    block: false,
  },
  fields: {
    id: 'fields',
    label: 'Fields',
    bg: '#c9a98f',
    fields: ['#8fb3c4', '#d89aa8', '#b4a6d6', '#c9b03a'],
    orb: ['#a9d6e4', '#82aedc', '#c49ad0'],
    orbKind: 'aura',
    ink: '#1d1d24',
    haloColor: '#fff6e4',
    block: true,
  },
};

export const DEFAULT_LUMEN_STYLE: LumenStyle = {
  preset: 'dawn',
  font: 'Archivo',
  weight: 600,
  mono: 'IBM Plex Mono',
  textY: 0.5,
  textSize: 1,
  orbX: 0.5,
  orbY: 0.5,
  orbSize: 0.3,
  react: 1,
  drift: 1,
  haze: 0.8,
  grain: 0.22,
  glitch: 0.6,
  halo: 1,
  invert: false,
};

export const DEFAULT_LUMEN_CUES: LumenCue[] = [
  { kind: 'orb', t0: 0, t1: 11 },
  { kind: 'morph', t0: 9.5, t1: 17, m0: 11, m1: 15, text: 'A sound becomes a shape.' },
  { kind: 'line', t0: 16.4, t1: 24, text: 'And the shape learns to speak.' },
  {
    kind: 'code',
    t0: 22.5,
    t1: 30,
    y: 0.34,
    cps: 26,
    text: 'voice    → form\nform     → language\nlanguage → world\n\nrender(t, features, cues, style)',
  },
];

export function buildRoomThresholdCues(
  worldName: string,
  element: string,
  deckCode: string,
): LumenCue[] {
  return [
    { kind: 'orb', t0: 0, t1: 1.0 },
    { kind: 'morph', t0: 0.45, t1: 2.3, m0: 0.65, m1: 1.45, text: worldName },
    { kind: 'code', t0: 1.35, t1: 2.8, y: 0.66, cps: 44, text: `${element.toUpperCase()} · DECK ${deckCode}` },
  ];
}

const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const smooth = (a: number, b: number, x: number) => {
  const u = clamp((x - a) / (b - a || 1e-6), 0, 1);
  return u * u * (3 - 2 * u);
};

function hash(i: number, j: number): number {
  let h = (i * 374761393 + j * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function noise(x: number, y: number): number {
  const i = Math.floor(x);
  const j = Math.floor(y);
  const fx = x - i;
  const fy = y - j;
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  return lerp(lerp(hash(i, j), hash(i + 1, j), u), lerp(hash(i, j + 1), hash(i + 1, j + 1), u), v);
}

function parseHex(h: string): [number, number, number] {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function invertHex(h: string): string {
  const [r, g, b] = parseHex(h);
  const toH = (v: number) => clamp(255 - v, 0, 255).toString(16).padStart(2, '0');
  return `#${toH(r)}${toH(g)}${toH(b)}`;
}

function rgba(h: string, a: number): string {
  const [r, g, b] = parseHex(h);
  return `rgba(${r},${g},${b},${clamp(a, 0, 1).toFixed(3)})`;
}

function lum(h: string): number {
  const [r, g, b] = parseHex(h);
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
}

function mkCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.max(1, w | 0);
  c.height = Math.max(1, h | 0);
  return c;
}

export function resolveLumenStyle(style?: Partial<LumenStyle>): LumenResolvedStyle {
  const presetKey: LumenPresetId = style?.preset && LUMEN_PRESETS[style.preset] ? style.preset : 'dawn';
  const preset = LUMEN_PRESETS[presetKey];
  const merged: LumenResolvedStyle = {
    ...DEFAULT_LUMEN_STYLE,
    ...preset,
    ...style,
    preset: presetKey,
    textY: style?.textY ?? (presetKey === 'skyspace' ? 0.34 : 0.5),
    orbY: style?.orbY ?? (presetKey === 'skyspace' ? 0.34 : 0.5),
    orbSize: style?.orbSize ?? (presetKey === 'skyspace' ? 0.17 : 0.3),
  };
  if (merged.invert) {
    return {
      ...merged,
      bg: invertHex(merged.bg),
      ink: invertHex(merged.ink),
      haloColor: invertHex(merged.haloColor),
      fields: merged.fields.map(invertHex) as [string, string, string, string],
      orb: merged.orb.map(invertHex) as [string, string, string],
    };
  }
  return merged;
}

// ── Audio Feature Extraction (Pure Functions of Time) ─────────────────────────
function rawVoice(t: number): number {
  const ph = ((t % 3.4) + 3.4) % 3.4;
  const gate = smooth(0, 0.12, ph) * (1 - smooth(2.5, 2.75, ph));
  const syl = Math.max(0, Math.sin(t * Math.PI * 2 * (3.6 + noise(t * 0.4, 1) * 1.4)));
  return gate * (0.25 + 0.75 * syl * syl * (0.55 + 0.45 * noise(t * 1.7, 4)));
}

export function synthLumenFeatures(t: number): LumenFeatures {
  let s = 0;
  let w = 0;
  for (let k = 0; k < 10; k++) {
    const q = 1 - k / 10;
    s += rawVoice(t - k * 0.025) * q;
    w += q;
  }
  return {
    level: Math.sqrt(clamp(s / (w || 1), 0, 1)),
    onset: clamp((rawVoice(t) - rawVoice(t - 0.075)) * 2, 0, 1),
  };
}

export function analyseAudioBuffer(buf: AudioBuffer, rate = 40): LumenAudioAnalysis {
  const sr = buf.sampleRate;
  const hop = Math.max(1, Math.floor(sr / rate));
  const chs = Array.from({ length: buf.numberOfChannels }, (_, i) => buf.getChannelData(i));
  const n = Math.max(1, Math.floor(buf.length / hop));
  const env = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let s = 0;
    let c = 0;
    for (const ch of chs) {
      for (let j = i * hop, J = Math.min(ch.length, j + hop); j < J; j += 4) {
        s += ch[j] * ch[j];
        c++;
      }
    }
    env[i] = c > 0 ? Math.sqrt(s / c) : 0;
  }
  const sorted = Array.from(env).sort((x, y) => x - y);
  return {
    env,
    rate,
    max: Math.max(1e-6, sorted[Math.floor(n * 0.97)] ?? 1e-6),
    duration: buf.duration,
  };
}

export function featuresAt(A: LumenAudioAnalysis | null, t: number): LumenFeatures {
  if (!A || !A.env || A.env.length === 0) return synthLumenFeatures(t);
  const R = A.rate;
  const n = A.env.length;
  let s = 0;
  let w = 0;
  for (let k = 0; k < 10; k++) {
    const i = Math.floor((t - k * 0.025) * R);
    if (i < 0 || i >= n) continue;
    const q = 1 - k / 10;
    s += A.env[i] * q;
    w += q;
  }
  const level = w ? clamp(s / w / A.max, 0, 1) : 0;
  const idx = Math.floor(t * R);
  const a = A.env[clamp(idx, 0, n - 1)] || 0;
  const b = A.env[clamp(idx - 3, 0, n - 1)] || 0;
  return {
    level: Math.sqrt(level),
    onset: clamp((Math.log(1e-4 + a) - Math.log(1e-4 + b)) * 0.6, 0, 1),
  };
}

// ── Analytical Sampler for 1-Byte 2D Spatial-Glyph & 16-Ink Oklab Projection ──
export function sampleLumenFieldAt(
  u: number,
  v: number,
  t: number,
  features?: LumenFeatures,
  preset: LumenPresetId = 'dawn',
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
  const f = features ?? synthLumenFeatures(t);
  const cx = 0.5 + Math.sin(t * 0.35) * 0.04;
  const cy = preset === 'skyspace' ? 0.38 : 0.5;
  const dx = (u - cx) * 1.6;
  const dy = v - cy;
  const dist = Math.hypot(dx, dy);
  const orbR = (preset === 'skyspace' ? 0.22 : 0.3) * (1 + 0.05 * Math.sin(t * 0.9) + 0.16 * f.level);

  // Inner orb / disc core
  if (dist < orbR) {
    const norm = 1 - dist / Math.max(0.01, orbR);
    const swirl = Math.sin(t * 1.4 + dist * 16) * 0.5 + 0.5;
    return {
      density: clamp(0.45 + norm * 0.55, 0, 1),
      gx: -dy / Math.max(0.01, dist),
      gy: dx / Math.max(0.01, dist),
      velocity: clamp(0.35 + f.level * 0.65, 0, 1),
      material: norm > 0.65 ? 1 : 3,
      certainty: 'documented',
      hue: preset === 'skyspace' ? 232 : preset === 'fields' ? 196 : 32 + swirl * 28,
      isEntity: norm > 0.88,
      entityGlyph: '◊',
    };
  }

  // Halo ring
  if (dist < orbR * 1.55) {
    const ring = 1 - (dist - orbR) / (orbR * 0.55);
    return {
      density: clamp(ring * (0.35 + f.level * 0.45), 0, 1),
      gx: dx / Math.max(0.01, dist),
      gy: dy / Math.max(0.01, dist),
      velocity: clamp(f.onset * 0.8 + f.level * 0.3, 0, 1),
      material: 3,
      certainty: 'reconstructed',
      hue: preset === 'skyspace' ? 328 : 18 + f.level * 30,
    };
  }

  // Skyspace horizon band
  if (preset === 'skyspace' && Math.abs(v - 0.74) < 0.06) {
    return {
      density: 0.72 - Math.abs(v - 0.74) * 7,
      gx: 1,
      gy: 0,
      velocity: 0.25 + f.level * 0.3,
      material: 2,
      certainty: 'documented',
      hue: 325,
    };
  }

  // Soft drifting vertical atmospheric bands
  const band = noise(u * 4.2 + t * 0.05, v * 2.1 + t * 0.03);
  const density = clamp(band * 0.42 + f.level * 0.14 - 0.14, 0, 1);
  return {
    density,
    gx: Math.cos(band * Math.PI * 2),
    gy: Math.sin(band * Math.PI * 2),
    velocity: clamp(band * 0.3 + f.onset * 0.4, 0, 1),
    material: density > 0.16 ? 2 : 0,
    certainty: density > 0.24 ? 'reconstructed' : 'unknown',
    hue: preset === 'fields' ? 205 + band * 60 : preset === 'skyspace' ? 320 : 25 + band * 180,
  };
}

// ── Pure-Function Stateless Canvas Renderer ───────────────────────────────────
interface LayoutCacheEntry {
  lines: string[];
  F: number;
  lh: number;
  widths: number[];
}

export interface LumenRenderer {
  canvas: HTMLCanvasElement;
  render: (
    t: number,
    features: LumenFeatures | null,
    cues: LumenCue[],
    style?: Partial<LumenStyle>,
  ) => void;
}

export function createLumenRenderer(canvas: HTMLCanvasElement): LumenRenderer {
  const g = canvas.getContext('2d')!;
  const F1 = mkCanvas(8, 8);
  const f1 = F1.getContext('2d')!;
  const F2 = mkCanvas(8, 8);
  const f2 = F2.getContext('2d')!;
  const O = mkCanvas(8, 8);
  const og = O.getContext('2d')!;
  const M = mkCanvas(8, 8);
  const mg = M.getContext('2d')!;
  const T = mkCanvas(8, 8);
  const tg = T.getContext('2d')!;
  const B2 = mkCanvas(8, 8);
  const b2 = B2.getContext('2d')!;
  const HL = mkCanvas(8, 8);
  const hl = HL.getContext('2d')!;

  let GR: HTMLCanvasElement | null = null;
  const LAY = new Map<string, LayoutCacheEntry>();
  const POOL = new Map<string, HTMLCanvasElement>();
  let W = 0;
  let H = 0;

  function ensureSize() {
    if (canvas.width === W && canvas.height === H) return;
    W = Math.max(1, canvas.width);
    H = Math.max(1, canvas.height);
    const fw = 72;
    const fh = Math.max(4, Math.round((fw * H) / W));
    F1.width = fw;
    F1.height = fh;
    F2.width = fw * 4;
    F2.height = fh * 4;
    for (const c of [O, M, T, B2, HL]) {
      c.width = Math.max(1, Math.ceil(W / 4));
      c.height = Math.max(1, Math.ceil(H / 4));
    }
    LAY.clear();
  }

  function tiny(w: number, h: number): HTMLCanvasElement {
    const k = `${w}x${h}`;
    let c = POOL.get(k);
    if (!c) {
      c = mkCanvas(w, h);
      POOL.set(k, c);
    }
    return c;
  }

  function soften(src: HTMLCanvasElement, px: number): HTMLCanvasElement {
    const w = src.width;
    const h = src.height;
    if (px < 0.8) return src;
    const k = clamp(Math.round(px * 0.6), 1, 40);
    const sw = Math.max(2, Math.round(w / k));
    const sh = Math.max(2, Math.round(h / k));
    const S = tiny(sw, sh);
    const sg = S.getContext('2d')!;
    sg.imageSmoothingQuality = 'high';
    sg.clearRect(0, 0, sw, sh);
    sg.drawImage(src, 0, 0, sw, sh);
    b2.clearRect(0, 0, w, h);
    b2.imageSmoothingQuality = 'high';
    b2.drawImage(S, 0, 0, w, h);
    return B2;
  }

  function drawField(t: number, f: LumenFeatures, s: LumenResolvedStyle) {
    const w = F1.width;
    const h = F1.height;
    const dr = s.drift;
    f1.globalAlpha = 1;
    f1.fillStyle = s.bg;
    f1.fillRect(0, 0, w, h);

    for (let i = 0; i < 4; i++) {
      const cx = w * (0.5 + (i - 1.5) * 0.26 + (noise(i * 7.3, t * 0.025 * dr) - 0.5) * 0.16);
      const bw = w * (0.2 + 0.08 * noise(i * 3.1 + 9, t * 0.03 * dr));
      const gr = f1.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, rgba(s.fields[i], 0.15));
      gr.addColorStop(0.35 + 0.2 * noise(i, t * 0.02 * dr), rgba(s.fields[i], 0.85));
      gr.addColorStop(1, rgba(s.fields[(i + 1) % 4], 0.6));
      f1.fillStyle = gr;
      f1.fillRect(cx - bw / 2, 0, bw, h);
    }

    for (let i = 0; i < 3; i++) {
      const x = w * noise(i * 11.7, t * 0.018 * dr + i);
      const y = h * noise(i * 5.3 + 40, t * 0.016 * dr);
      const r = w * (0.35 + 0.15 * noise(i, t * 0.02));
      const gr = f1.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, rgba(s.fields[(i + 2) % 4], 0.55));
      gr.addColorStop(1, rgba(s.fields[(i + 2) % 4], 0));
      f1.fillStyle = gr;
      f1.fillRect(0, 0, w, h);
    }

    if (s.block) {
      f1.fillStyle = rgba(s.fields[3], 0.9);
      f1.fillRect(w * 0.17, h * 0.78, w * 0.66, h * 0.18);
    }

    if (s.horizon) {
      const y = h * 0.74;
      const hiTop = s.invert ? invertHex('#ffd6ec') : '#ffd6ec';
      const hiMid = s.invert ? invertHex('#ffe4f3') : '#ffe4f3';
      const hiBot = s.invert ? invertHex('#5a2c4c') : '#5a2c4c';
      const gr = f1.createLinearGradient(0, y - h * 0.12, 0, y + 1);
      gr.addColorStop(0, rgba(hiTop, 0));
      gr.addColorStop(1, rgba(hiMid, 0.8 + f.level * 0.2));
      f1.fillStyle = gr;
      f1.fillRect(0, y - h * 0.12, w, h * 0.12);
      f1.fillStyle = rgba(hiBot, 0.75);
      f1.fillRect(0, y + 1, w, h - y);
    }

    const gl = f1.createRadialGradient(w * s.orbX, h * s.orbY, 0, w * s.orbX, h * s.orbY, w * 0.6);
    gl.addColorStop(0, rgba(s.haloColor, 0.18 * f.level * s.react));
    gl.addColorStop(1, rgba(s.haloColor, 0));
    f1.fillStyle = gl;
    f1.fillRect(0, 0, w, h);

    f2.globalAlpha = 1;
    f2.fillStyle = s.bg;
    f2.fillRect(0, 0, F2.width, F2.height);
    f2.imageSmoothingEnabled = true;
    f2.imageSmoothingQuality = 'high';
    f2.drawImage(F1, -2, -2, F2.width + 4, F2.height + 4);

    for (let x = 0; x < F2.width; x += 1) {
      const v = hash(x, 17) - 0.5;
      if (Math.abs(v) < 0.38) continue;
      f2.fillStyle = v > 0 ? 'rgba(255,255,255,.016)' : 'rgba(0,0,0,.012)';
      f2.fillRect(x, 0, 1 + ((hash(x, 5) * 3) | 0), F2.height);
    }

    g.fillStyle = s.bg;
    g.fillRect(0, 0, W, H);
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = 'high';
    g.drawImage(F2, -W / F2.width, -H / F2.height, W + (2 * W) / F2.width, H + (2 * H) / F2.height);
  }

  function drawOrb(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    R: number,
    t: number,
    f: LumenFeatures,
    s: LumenResolvedStyle,
  ) {
    if (s.orbKind === 'disc') {
      const gl = ctx.createRadialGradient(cx, cy, R * 0.92, cx, cy, R * (1.55 + 0.25 * f.level));
      gl.addColorStop(0, rgba(s.haloColor, 0.95));
      gl.addColorStop(0.35, rgba(s.haloColor, 0.35));
      gl.addColorStop(1, rgba(s.haloColor, 0));
      ctx.fillStyle = gl;
      ctx.fillRect(cx - R * 2, cy - R * 2, R * 4, R * 4);
      const d = ctx.createLinearGradient(cx, cy - R, cx, cy + R);
      d.addColorStop(0, s.orb[2]);
      d.addColorStop(0.6, s.orb[1]);
      d.addColorStop(1, s.orb[0]);
      ctx.fillStyle = d;
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.fill();
      return;
    }

    for (let k = 0; k < 4; k++) {
      const a = t * 0.45 + k * 1.6;
      const sp = R * 0.06 * (1 + f.level * 1.5 * s.react);
      const ox = Math.cos(a) * sp;
      const oy = Math.sin(a * 1.3) * sp;
      const gr = ctx.createRadialGradient(
        cx + ox + R * 0.18,
        cy + oy + R * 0.28,
        R * 0.04,
        cx + ox,
        cy + oy,
        R * (1 + k * 0.035),
      );
      gr.addColorStop(0, rgba(s.orb[0], 0.6 - k * 0.09));
      gr.addColorStop(0.45, rgba(s.orb[1], 0.55 - k * 0.08));
      gr.addColorStop(0.8, rgba(s.orb[2], 0.6 - k * 0.09));
      gr.addColorStop(1, rgba(s.orb[2], 0));
      ctx.fillStyle = gr;
      ctx.fillRect(cx - R * 1.2, cy - R * 1.2, R * 2.4, R * 2.4);
    }
  }

  const orbR = (t: number, f: LumenFeatures, s: LumenResolvedStyle) =>
    Math.min(W, H) * s.orbSize * (1 + 0.035 * Math.sin(t * 0.9) + 0.12 * f.level * s.react);

  const fontOf = (s: LumenResolvedStyle, F: number, mono: boolean) =>
    `${mono ? '500 ' : `${s.weight} `}${F}px "${mono ? s.mono : s.font}",${
      mono ? 'ui-monospace,Menlo,monospace' : '"Helvetica Neue",Arial,sans-serif'
    }`;

  function layout(text: string, s: LumenResolvedStyle, mono: boolean, F: number): LayoutCacheEntry {
    const key = `${text}|${F}|${mono}|${s.font}|${s.weight}|${W}`;
    let L = LAY.get(key);
    if (L) return L;
    g.font = fontOf(s, F, mono);
    const maxW = W * (mono ? 0.76 : 0.8);
    const lines: string[] = [];
    text.split('\n').forEach((par) => {
      let cur = '';
      par.split(' ').forEach((wd) => {
        const tr = cur ? `${cur} ${wd}` : wd;
        if (!mono && cur && g.measureText(tr).width > maxW) {
          lines.push(cur);
          cur = wd;
        } else {
          cur = tr;
        }
      });
      lines.push(cur);
    });
    L = {
      lines,
      F,
      lh: F * (mono ? 1.55 : 1.08),
      widths: lines.map((l) => g.measureText(l).width),
    };
    LAY.set(key, L);
    return L;
  }

  function textPath(
    ctx: CanvasRenderingContext2D,
    L: LayoutCacheEntry,
    cy: number,
    scale: number,
    alphaFor?: (lineIdx: number, wordIdx: number) => number,
  ) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const top = cy - ((L.lines.length - 1) * L.lh) / 2;
    L.lines.forEach((ln, i) => {
      if (!alphaFor) {
        ctx.fillText(ln, (W / 2) * scale, (top + i * L.lh) * scale);
        return;
      }
      const ws = ln.split(' ');
      let x = (W / 2 - L.widths[i] / 2) * scale;
      ctx.textAlign = 'left';
      ws.forEach((w, j) => {
        const a = alphaFor(i, j);
        if (a > 0) {
          ctx.globalAlpha = a;
          ctx.fillText(w, x, (top + i * L.lh) * scale);
        }
        x += ctx.measureText(`${w} `).width;
      });
      ctx.textAlign = 'center';
    });
  }

  function sharpText(
    L: LayoutCacheEntry,
    s: LumenResolvedStyle,
    cy: number,
    a: number,
    halo: number,
    alphaFor?: (lineIdx: number, wordIdx: number) => number,
  ) {
    if (a <= 0) return;
    const q = HL.width / W;
    if (halo > 0) {
      hl.globalCompositeOperation = 'source-over';
      hl.clearRect(0, 0, HL.width, HL.height);
      hl.fillStyle = '#fff';
      hl.globalAlpha = 1;
      hl.font = fontOf(s, L.F * q, false);
      textPath(hl, L, cy, q, alphaFor);
      hl.globalAlpha = 1;
      const soft = soften(HL, L.F * q * 0.5 * halo);
      tg.globalCompositeOperation = 'source-over';
      tg.clearRect(0, 0, T.width, T.height);
      tg.drawImage(soft, 0, 0);
      tg.drawImage(soft, 0, 0);
      tg.globalCompositeOperation = 'source-in';
      tg.fillStyle = s.haloColor;
      tg.fillRect(0, 0, T.width, T.height);
      tg.globalCompositeOperation = 'source-over';
      g.globalAlpha = a * Math.min(1, 0.8 * halo);
      g.drawImage(T, 0, 0, W, H);
      g.globalAlpha = 1;
    }
    g.save();
    g.font = fontOf(s, L.F, false);
    g.fillStyle = s.ink;
    g.globalAlpha = a;
    textPath(g, L, cy, 1, alphaFor ? (i, j) => a * alphaFor(i, j) : undefined);
    g.restore();
  }

  const cueEnv = (c: LumenCue, t: number, fi = 0.7, fo = 0.7) =>
    smooth(c.t0, c.t0 + fi, t) * (1 - smooth(c.t1 - fo, c.t1, t));
  const textF = (s: LumenResolvedStyle) => Math.min(W, H) * 0.1 * s.textSize;

  function drawMorph(c: LumenCue, t: number, f: LumenFeatures, s: LumenResolvedStyle) {
    const m = smooth(c.m0 ?? c.t0 + 1, c.m1 ?? c.t1 - 2, t);
    const a = cueEnv(c, t, 0.01, 0.8);
    if (a <= 0) return;
    const cx = W * s.orbX;
    const cy = H * s.orbY;
    const R = orbR(t, f, s) * (1 - 0.3 * m);
    const L = layout(c.text || '', s, false, textF(s));
    const hw = O.width / W;

    og.clearRect(0, 0, O.width, O.height);
    og.save();
    og.scale(hw, hw);
    drawOrb(og, cx, cy, R, t, f, s);
    og.restore();

    if (m <= 0.001) {
      g.globalAlpha = a;
      g.drawImage(O, 0, 0, W, H);
      g.globalAlpha = 1;
      return;
    }

    mg.clearRect(0, 0, M.width, M.height);
    mg.fillStyle = '#fff';
    mg.globalAlpha = Math.pow(1 - m, 1.5);
    mg.beginPath();
    mg.arc(cx * hw, cy * hw, R * hw * (s.orbKind === 'disc' ? 1 : 0.85), 0, Math.PI * 2);
    mg.fill();
    mg.globalAlpha = smooth(0, 0.6, m);
    mg.font = fontOf(s, L.F * hw, false);
    textPath(mg, L, H * s.textY, hw);
    mg.globalAlpha = 1;

    const soft = soften(M, (1 - m) * R * hw * 0.55 + 1.2);
    tg.globalCompositeOperation = 'source-over';
    tg.fillStyle = s.orbKind === 'disc' ? s.orb[1] : s.orb[2];
    tg.fillRect(0, 0, T.width, T.height);
    if (s.orbKind !== 'disc') tg.drawImage(O, 0, 0);
    tg.globalCompositeOperation = 'destination-in';
    tg.drawImage(soft, 0, 0);
    tg.globalCompositeOperation = 'source-over';
    g.globalAlpha = a;
    g.drawImage(T, 0, 0, W, H);
    g.globalAlpha = 1;

    sharpText(L, s, H * s.textY, a * smooth(0.62, 1, m), s.halo > 0 ? s.halo * (0.6 + 0.4 * (1 - m)) : 0);
  }

  function drawLine(c: LumenCue, t: number, s: LumenResolvedStyle) {
    const a = cueEnv(c, t, 0.5, 0.8);
    if (a <= 0) return;
    const text = c.text || '';
    const L = layout(text, s, false, textF(s));
    const ws = c.words || null;
    const wordTotal = Math.max(1, text.split(/\s+/).length);
    let idx = 0;
    const times: number[] = [];
    L.lines.forEach((ln) =>
      ln.split(' ').forEach(() => {
        times.push(
          ws && ws[idx] ? ws[idx].t : c.t0 + 0.3 + idx * (((c.t1 - c.t0) * 0.55) / wordTotal),
        );
        idx++;
      }),
    );
    let k = 0;
    const map: number[][] = [];
    L.lines.forEach((ln, i) => {
      map[i] = [];
      ln.split(' ').forEach((_, j) => {
        map[i][j] = times[k++];
      });
    });
    sharpText(L, s, H * s.textY, a, s.halo * 0.8, (i, j) => 0.12 + 0.88 * smooth(map[i][j] - 0.12, map[i][j] + 0.18, t));
  }

  function drawCode(c: LumenCue, t: number, f: LumenFeatures, s: LumenResolvedStyle) {
    const a = cueEnv(c, t, 0.4, 0.8);
    if (a <= 0) return;
    const F = Math.min(W, H) * 0.044 * s.textSize;
    const L = layout(c.text || '', s, true, F);
    const x0 = W * 0.12;
    const y0 = H * (c.y ?? 0.32);
    const cps = c.cps || 26;
    let left = Math.floor(Math.max(0, t - c.t0) * cps);
    let last: { i: number; n: number; ln: string } | null = null;
    const gl = s.glitch * clamp(f.onset * 1.6, 0, 1);
    const dark = lum(s.bg) < 0.45;
    const ink = dark ? '#f2f0ff' : s.ink;
    const rows = L.lines.map((ln, i) => {
      const n = clamp(left, 0, ln.length);
      left -= ln.length + 4;
      if (n > 0) last = { i, n, ln };
      return ln.slice(0, n);
    });

    g.save();
    g.font = fontOf(s, F, true);
    g.textAlign = 'left';
    g.textBaseline = 'alphabetic';
    const d = F * (0.04 + gl * 0.14);
    const passes = (dx: number) => {
      const chs: [string, number, number][] = [
        [dark ? '#ff5fb4' : '#e0409a', -d, 0.5],
        [dark ? '#5fe0d0' : '#1aa39a', d, 0.5],
        [ink, 0, 0.85],
      ];
      chs.forEach(([col, o, al]) => {
        g.fillStyle = col;
        g.globalAlpha = a * al;
        rows.forEach((r, i) => {
          if (r) g.fillText(r, x0 + dx + o, y0 + i * L.lh);
        });
      });
    };

    passes(0);
    if (last && Math.floor(t * 2) % 2 === 0) {
      const lastObj = last as { i: number; n: number; ln: string };
      const w = g.measureText(lastObj.ln.slice(0, lastObj.n)).width;
      g.globalAlpha = a;
      g.fillStyle = ink;
      g.fillRect(x0 + w + F * 0.12, y0 + lastObj.i * L.lh - F * 0.78, F * 0.55, F * 0.95);
    }

    if (gl > 0.12) {
      const k = Math.floor(t * 14);
      for (let q = 0; q < 3; q++) {
        const y = y0 - F + hash(k, q) * (L.lines.length * L.lh);
        const hh = F * (0.35 + hash(k, q + 9) * 0.9);
        const dx = (hash(k, q + 20) - 0.5) * F * 4 * gl;
        g.save();
        g.beginPath();
        g.rect(0, y, W, hh);
        g.clip();
        passes(dx);
        g.restore();
      }
      const by = y0 + hash(k, 40) * L.lines.length * L.lh;
      const band = g.createLinearGradient(0, by - F, 0, by + F);
      band.addColorStop(0, 'rgba(255,105,190,0)');
      band.addColorStop(0.5, `rgba(255,105,190,${(0.22 * gl).toFixed(3)})`);
      band.addColorStop(1, 'rgba(120,170,255,0)');
      g.globalAlpha = a;
      g.fillStyle = band;
      g.fillRect(0, by - F, W, F * 2);
    }

    g.globalAlpha = a * 0.022;
    g.fillStyle = dark ? '#fff' : '#000';
    for (let y = Math.floor(y0 - F * 1.5); y < y0 + L.lines.length * L.lh; y += 3) {
      g.fillRect(x0 - F, y, W * 0.8, 1);
    }
    g.restore();
  }

  function drawGrain(t: number, s: LumenResolvedStyle) {
    if (s.grain <= 0) return;
    if (!GR) {
      GR = mkCanvas(160, 160);
      const x = GR.getContext('2d')!;
      const im = x.createImageData(160, 160);
      for (let i = 0; i < im.data.length; i += 4) {
        const v = hash(i >> 2, 3);
        im.data[i] = im.data[i + 1] = im.data[i + 2] = v > 0.5 ? 255 : 0;
        im.data[i + 3] = Math.abs(v - 0.5) * 80;
      }
      x.putImageData(im, 0, 0);
    }
    const k = Math.floor(t * 24);
    const ox = (hash(k, 1) * 160) | 0;
    const oy = (hash(k, 2) * 160) | 0;
    const pat = g.createPattern(GR, 'repeat');
    if (!pat) return;
    g.save();
    g.globalAlpha = s.grain * 0.55;
    g.translate(-ox, -oy);
    g.fillStyle = pat;
    g.fillRect(ox, oy, W, H);
    g.restore();
  }

  function render(
    t: number,
    features: LumenFeatures | null,
    cues: LumenCue[],
    style?: Partial<LumenStyle>,
  ) {
    ensureSize();
    const s = resolveLumenStyle(style);
    const f = features ?? synthLumenFeatures(t);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
    g.shadowBlur = 0;

    drawField(t, f, s);

    for (const c of cues || []) {
      if (t < c.t0 - 0.01 || t > c.t1 + 0.01) continue;
      if (c.kind === 'orb') {
        const a = cueEnv(c, t, 1.2, 0.01);
        if (a <= 0) continue;
        const hw = O.width / W;
        og.clearRect(0, 0, O.width, O.height);
        og.save();
        og.scale(hw, hw);
        drawOrb(og, W * s.orbX, H * s.orbY, orbR(t, f, s), t, f, s);
        og.restore();
        g.globalAlpha = a;
        g.drawImage(O, 0, 0, W, H);
        g.globalAlpha = 1;
      } else if (c.kind === 'morph') {
        drawMorph(c, t, f, s);
      } else if (c.kind === 'line') {
        drawLine(c, t, s);
      } else if (c.kind === 'code') {
        drawCode(c, t, f, s);
      }
    }
    drawGrain(t, s);
  }

  return { render, canvas };
}

export async function readyLumenFonts(style?: Partial<LumenStyle>): Promise<void> {
  const s = resolveLumenStyle(style);
  if (typeof document === 'undefined' || !('fonts' in document)) return;
  await Promise.all(
    [`${s.weight} 64px "${s.font}"`, `500 32px "${s.mono}"`].map((f) =>
      document.fonts.load(f).catch(() => undefined),
    ),
  );
}

// Bit-exact FNV-1a pixel digest for Visual-Cortex Psychophysics determinism checks
export function computeCanvasDigest(c: HTMLCanvasElement): string {
  const ctx = c.getContext('2d');
  if (!ctx) return '00000000';
  const d = ctx.getImageData(0, 0, c.width, c.height).data;
  let h = 2166136261;
  for (let i = 0; i < d.length; i += 7) {
    h ^= d[i];
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

export function runLumenDeterminismAudit(
  t = 13.7,
  cues: LumenCue[] = DEFAULT_LUMEN_CUES,
  style?: Partial<LumenStyle>,
): { ok: boolean; digestA: string; digestB: string; digestFresh: string } {
  const c1 = mkCanvas(480, 270);
  const c2 = mkCanvas(480, 270);
  const r1 = createLumenRenderer(c1);
  const r2 = createLumenRenderer(c2);

  r1.render(t, synthLumenFeatures(t), cues, style);
  const digestA = computeCanvasDigest(c1);

  for (let i = 0; i < 8; i++) {
    const x = (i * 7.31) % 30;
    r1.render(x, synthLumenFeatures(x), cues, style);
  }
  r1.render(t, synthLumenFeatures(t), cues, style);
  const digestB = computeCanvasDigest(c1);

  r2.render(t, synthLumenFeatures(t), cues, style);
  const digestFresh = computeCanvasDigest(c2);

  return {
    ok: digestA === digestB && digestB === digestFresh,
    digestA,
    digestB,
    digestFresh,
  };
}
