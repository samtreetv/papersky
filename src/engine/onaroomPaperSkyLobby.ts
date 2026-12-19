// Shared single-source-of-truth definitions, procedural 1024x1024 card atlas,
// compact sync packet codec, and zero-FBO single-pass GLSL shaders (Three.js r128+ compatible)
// for the Route 2 ONAROOM Paper Sky Card Lobby + Live Uniform Deck Bar.

export type OnaroomStyleId =
  | 'pixel'
  | 'stipple'
  | 'blueprint'
  | 'gameboy'
  | 'mac1bit'
  | 'risograph';

export type OnaroomDeckFormation = 'ring' | 'fan' | 'carousel' | 'cascade';

export type OnaroomMoodId =
  | 'paper-noon'
  | 'apricot-mist'
  | 'dawn-rose'
  | 'blueprint-night'
  | 'moss-lcd'
  | 'coral-riso';

export interface OnaroomStyleSpec {
  id: OnaroomStyleId;
  index: number;
  label: string;
  shortLabel: string;
  pixelScale: number;
  fillSavingsPct: number;
  dark: boolean;
  defaultMood: OnaroomMoodId;
  swatch: [string, string, string];
  note: string;
}

export interface OnaroomMoodSpec {
  id: OnaroomMoodId;
  index: number;
  label: string;
  /** [zenith, mid, horizon, paperBase] */
  colors: [string, string, string, string];
}

export interface OnaroomLobbyState {
  active: boolean;
  styleIndex: number; // 0..5
  formationIndex: number; // 0..3
  moodIndex: number; // 0..5
  faceUp: boolean;
  grain: number; // 0..1 (dither/stipple/dot density)
  wave: number; // 0..1 (gentle fabric flutter amplitude)
  dealSeed: number; // 0..999 (deterministic card order / shuffle)
  version: number; // monotonic host revision
}

export const ONAROOM_STYLES: OnaroomStyleSpec[] = [
  {
    id: 'pixel',
    index: 0,
    label: 'Pixel Stack',
    shortLabel: 'Pixel',
    pixelScale: 0.5,
    fillSavingsPct: 75,
    dark: false,
    defaultMood: 'paper-noon',
    swatch: ['#2d5fc4', '#8cc2f2', '#f7f1e3'],
    note: '4x4 Bayer dither · stepped sunlit palette',
  },
  {
    id: 'stipple',
    index: 1,
    label: 'Chromatic Stipple Mist',
    shortLabel: 'Stipple',
    pixelScale: 0.85,
    fillSavingsPct: 28,
    dark: false,
    defaultMood: 'apricot-mist',
    swatch: ['#eb5b78', '#f5c762', '#f7f3ea'],
    note: 'Interleaved gradient stipple · luminous mist',
  },
  {
    id: 'blueprint',
    index: 2,
    label: 'Blueprint Cyanotype',
    shortLabel: 'Blueprint',
    pixelScale: 0.88,
    fillSavingsPct: 23,
    dark: true,
    defaultMood: 'blueprint-night',
    swatch: ['#0f294d', '#24589c', '#d6ecff'],
    note: 'Prussian cyanotype · analytic drafting grid',
  },
  {
    id: 'gameboy',
    index: 3,
    label: 'Game Boy DMG-01',
    shortLabel: 'DMG-01',
    pixelScale: 0.4,
    fillSavingsPct: 84,
    dark: false,
    defaultMood: 'moss-lcd',
    swatch: ['#0f380f', '#306230', '#9bbc0f'],
    note: '4-tone olive LCD · ultra-light mobile fill',
  },
  {
    id: 'mac1bit',
    index: 4,
    label: '1-Bit Mac Dither',
    shortLabel: '1-Bit',
    pixelScale: 0.54,
    fillSavingsPct: 71,
    dark: false,
    defaultMood: 'paper-noon',
    swatch: ['#15181f', '#8e96a3', '#f5f2e9'],
    note: 'Pure 2-value Bayer ink · sharp call clarity',
  },
  {
    id: 'risograph',
    index: 5,
    label: 'Risograph Two-Tone',
    shortLabel: 'Riso',
    pixelScale: 0.78,
    fillSavingsPct: 39,
    dark: false,
    defaultMood: 'coral-riso',
    swatch: ['#1c3c8c', '#e64c40', '#f9f2e4'],
    note: 'Dual-ink trig dot screen · print misregister',
  },
];

export const ONAROOM_FORMATIONS: { id: OnaroomDeckFormation; index: number; label: string }[] = [
  { id: 'ring', index: 0, label: 'Ring' },
  { id: 'fan', index: 1, label: 'Fan' },
  { id: 'carousel', index: 2, label: 'Carousel' },
  { id: 'cascade', index: 3, label: 'Cascade' },
];

export const ONAROOM_MOODS: OnaroomMoodSpec[] = [
  {
    id: 'paper-noon',
    index: 0,
    label: 'Paper Noon',
    colors: ['#2b63cf', '#6ba7ef', '#dcebfa', '#f6f1e6'],
  },
  {
    id: 'apricot-mist',
    index: 1,
    label: 'Apricot Mist',
    colors: ['#4b7fc9', '#f0a66e', '#f8d0d6', '#f7f3e9'],
  },
  {
    id: 'dawn-rose',
    index: 2,
    label: 'Dawn Rose',
    colors: ['#4e489c', '#cf7fa8', '#f8d9c8', '#fbf4ea'],
  },
  {
    id: 'blueprint-night',
    index: 3,
    label: 'Cyanotype',
    colors: ['#091933', '#153a6b', '#2b67a8', '#0c2242'],
  },
  {
    id: 'moss-lcd',
    index: 4,
    label: 'Olive LCD',
    colors: ['#306230', '#5f8b32', '#8bac0f', '#9bbc0f'],
  },
  {
    id: 'coral-riso',
    index: 5,
    label: 'Coral Riso',
    colors: ['#224596', '#e65a4f', '#f4c79a', '#f9f1e2'],
  },
];

export const DEFAULT_ONAROOM_LOBBY_STATE: OnaroomLobbyState = {
  active: true,
  styleIndex: 1, // Chromatic Stipple Mist
  formationIndex: 0, // Ring
  moodIndex: 1, // Apricot Mist
  faceUp: true,
  grain: 0.62,
  wave: 0.38,
  dealSeed: 1,
  version: 1,
};

/** Compact wire representation (~28-44 bytes JSON) sent via Trystero A_psky */
export interface OnaroomWirePacket {
  on: 0 | 1;
  st: number;
  fm: number;
  md: number;
  fl: 0 | 1;
  gr: number;
  wv: number;
  sd: number;
  v: number;
}

export function encodeOnaroomLobbyPacket(state: OnaroomLobbyState): OnaroomWirePacket {
  return {
    on: state.active ? 1 : 0,
    st: Math.max(0, Math.min(ONAROOM_STYLES.length - 1, Math.round(state.styleIndex))),
    fm: Math.max(0, Math.min(ONAROOM_FORMATIONS.length - 1, Math.round(state.formationIndex))),
    md: Math.max(0, Math.min(ONAROOM_MOODS.length - 1, Math.round(state.moodIndex))),
    fl: state.faceUp ? 1 : 0,
    gr: Math.round(Math.max(0, Math.min(1, state.grain)) * 100) / 100,
    wv: Math.round(Math.max(0, Math.min(1, state.wave)) * 100) / 100,
    sd: Math.max(0, Math.min(999, Math.round(state.dealSeed))),
    v: Math.max(0, Math.round(state.version)),
  };
}

export function measureOnaroomPacketBytes(state: OnaroomLobbyState): number {
  return new TextEncoder().encode(JSON.stringify(encodeOnaroomLobbyPacket(state))).length;
}

export const DECK_CARD_COUNT = 54;
export const ATLAS_COLS = 8;
export const ATLAS_ROWS = 7;

/**
 * Generates a single 1024x1024 Canvas2D atlas for all 54 playing/sky cards + 1 patterned back tile
 * (index 54). Baked ONCE on lobby entry — zero per-frame canvas work during voice/video calls.
 */
export function buildPaperSkyLobbyAtlasCanvas(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const cellW = canvas.width / ATLAS_COLS; // 128
  const cellH = canvas.height / ATLAS_ROWS; // ~146.28

  ctx.fillStyle = '#f8f4ea';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const suits = [
    { sym: '♠', ink: '#182032', accent: '#2c5bc4' },
    { sym: '♥', ink: '#cf342e', accent: '#f07167' },
    { sym: '♦', ink: '#d85c28', accent: '#f4b342' },
    { sym: '♣', ink: '#1a6b48', accent: '#4cb584' },
  ];
  const ranks = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

  const drawRoundedCard = (x: number, y: number, w: number, h: number, r: number) => {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  };

  for (let i = 0; i < 55; i++) {
    const col = i % ATLAS_COLS;
    const row = Math.floor(i / ATLAS_COLS);
    const x0 = col * cellW;
    const y0 = row * cellH;
    const pad = 5;
    const cw = cellW - pad * 2;
    const ch = cellH - pad * 2;

    ctx.save();
    drawRoundedCard(x0 + pad, y0 + pad, cw, ch, 10);
    ctx.fillStyle = i === 54 ? '#1e3564' : '#fbf8f0';
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = i === 54 ? '#f2cf78' : '#242936';
    ctx.stroke();

    if (i < 52) {
      const suit = suits[Math.floor(i / 13)];
      const rank = ranks[i % 13];

      // Subtle inner matte frame
      ctx.strokeStyle = 'rgba(30, 38, 56, 0.14)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x0 + pad + 9, y0 + pad + 9, cw - 18, ch - 18);

      // Soft geometric color band for mid-distance readability
      ctx.fillStyle = suit.accent;
      ctx.globalAlpha = 0.15;
      ctx.fillRect(x0 + pad + 11, y0 + pad + ch * 0.34, cw - 22, ch * 0.32);
      ctx.globalAlpha = 1;

      // Top-left & bottom-right rank indices
      ctx.fillStyle = suit.ink;
      ctx.font = '700 22px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(rank, x0 + pad + 12, y0 + pad + 10);
      ctx.font = '700 18px system-ui, -apple-system, sans-serif';
      ctx.fillText(suit.sym, x0 + pad + 12, y0 + pad + 33);

      // Center emblem
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = rank === 'A' || i % 13 >= 10 ? '700 48px system-ui, sans-serif' : '700 40px system-ui, sans-serif';
      ctx.fillText(suit.sym, x0 + cellW * 0.5, y0 + cellH * 0.52);

      // Subtle bottom index
      ctx.font = '700 16px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'bottom';
      ctx.fillText(rank, x0 + pad + cw - 12, y0 + pad + ch - 10);
    } else if (i === 52 || i === 53) {
      // Two Paper Sky wild cards (Sun & Horizon)
      const isSun = i === 52;
      const cx = x0 + cellW * 0.5;
      const cy = y0 + cellH * 0.5;
      ctx.fillStyle = isSun ? '#e94f37' : '#2659b8';
      ctx.beginPath();
      ctx.arc(cx, cy - 8, 28, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = isSun ? '#f5c249' : '#65c4a6';
      ctx.beginPath();
      ctx.arc(cx, cy - 8, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#182032';
      ctx.font = '700 14px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(isSun ? 'SOL' : 'SKY', cx, y0 + ch - 14);
    } else {
      // Card back (tile 54): geometric lattice + compass diamond
      ctx.strokeStyle = 'rgba(245, 224, 170, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x0 + pad + 10, y0 + pad + 10, cw - 20, ch - 20);
      const cx = x0 + cellW * 0.5;
      const cy = y0 + cellH * 0.5;
      for (let d = 14; d <= 42; d += 14) {
        ctx.beginPath();
        ctx.moveTo(cx, cy - d * 1.2);
        ctx.lineTo(cx + d * 0.82, cy);
        ctx.lineTo(cx, cy + d * 1.2);
        ctx.lineTo(cx - d * 0.82, cy);
        ctx.closePath();
        ctx.stroke();
      }
      ctx.fillStyle = '#f2cf78';
      ctx.beginPath();
      ctx.arc(cx, cy, 5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  return canvas;
}

/**
 * Shared GLSL ES 1.00 styling helper for all 6 zero-FBO single-pass visual styles.
 * Zero texture lookups inside style logic, zero multi-octave FBM loops.
 */
const GLSL_STYLE_LIB = `
float bayer4(vec2 p) {
  vec2 c = mod(floor(p), 4.0);
  int x = int(c.x);
  int y = int(c.y);
  int idx = y * 4 + x;
  if (idx == 0) return 0.0 / 16.0;
  if (idx == 1) return 8.0 / 16.0;
  if (idx == 2) return 2.0 / 16.0;
  if (idx == 3) return 10.0 / 16.0;
  if (idx == 4) return 12.0 / 16.0;
  if (idx == 5) return 4.0 / 16.0;
  if (idx == 6) return 14.0 / 16.0;
  if (idx == 7) return 6.0 / 16.0;
  if (idx == 8) return 3.0 / 16.0;
  if (idx == 9) return 11.0 / 16.0;
  if (idx == 10) return 1.0 / 16.0;
  if (idx == 11) return 9.0 / 16.0;
  if (idx == 12) return 15.0 / 16.0;
  if (idx == 13) return 7.0 / 16.0;
  if (idx == 14) return 13.0 / 16.0;
  return 5.0 / 16.0;
}

float igNoise(vec2 p) {
  return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))));
}

vec3 applyPaperSkyStyle(vec3 col, vec2 px, int styleIdx, float grain, float isSky) {
  float g = clamp(grain, 0.0, 1.0);
  float luma = dot(col, vec3(0.299, 0.587, 0.114));

  // 0: Pixel Stack (4x4 Bayer + crisp stepped palette)
  if (styleIdx == 0) {
    float b = (bayer4(px * 0.5) - 0.5) * (0.14 + g * 0.18);
    vec3 q = floor((col + b) * 6.0 + 0.5) / 6.0;
    return clamp(q, 0.0, 1.0);
  }

  // 1: Chromatic Stipple Mist (single interleaved-gradient hash, warm paper veil)
  if (styleIdx == 1) {
    float n = igNoise(px * 0.92);
    float n2 = igNoise(px * 0.92 + vec2(19.3, 41.7));
    vec3 paper = vec3(0.968, 0.949, 0.909);
    float stippleAmt = mix(0.22, 0.58, isSky) * (0.35 + g * 0.85);
    float dotMask = smoothstep(0.32, 0.72, n);
    vec3 misted = mix(col, paper, (1.0 - dotMask) * stippleAmt * 0.55);
    vec3 chroma = misted + (vec3(n - 0.5, n2 - 0.5, 0.5 - n) * (0.04 + g * 0.06) * mix(0.45, 1.0, isSky));
    return clamp(chroma, 0.0, 1.0);
  }

  // 2: Blueprint Cyanotype (Prussian blue + analytic grid lines)
  if (styleIdx == 2) {
    vec3 deepBlue = vec3(0.045, 0.125, 0.275);
    vec3 midBlue = vec3(0.115, 0.305, 0.575);
    vec3 chalk = vec3(0.84, 0.93, 1.0);
    float b = (bayer4(px * 0.5) - 0.5) * 0.08 * g;
    float t = clamp(luma + b, 0.0, 1.0);
    vec3 bp = mix(deepBlue, midBlue, smoothstep(0.08, 0.65, t));
    bp = mix(bp, chalk, smoothstep(0.62, 0.94, t));
    if (isSky > 0.5) {
      vec2 grid = abs(fract(px / 48.0 - 0.5) - 0.5) * 48.0;
      float line = 1.0 - smoothstep(0.0, 1.35, min(grid.x, grid.y));
      bp = mix(bp, chalk, line * (0.14 + g * 0.16));
    }
    return clamp(bp, 0.0, 1.0);
  }

  // 3: Game Boy DMG-01 (4-tone olive LCD + Bayer dither)
  if (styleIdx == 3) {
    float b = (bayer4(px * 0.5) - 0.5) * (0.20 + g * 0.18);
    float lv = floor(clamp(luma + b, 0.0, 0.999) * 4.0);
    if (lv < 0.5) return vec3(0.059, 0.220, 0.059);
    if (lv < 1.5) return vec3(0.188, 0.384, 0.188);
    if (lv < 2.5) return vec3(0.545, 0.675, 0.059);
    return vec3(0.608, 0.737, 0.059);
  }

  // 4: 1-Bit Mac Dither (crisp 2-value Bayer ink)
  if (styleIdx == 4) {
    float b = bayer4(px * 0.5);
    float thresh = mix(0.42, 0.56, 1.0 - g);
    float bit = step(b * 0.86 + (thresh - 0.43), luma);
    return mix(vec3(0.082, 0.094, 0.122), vec3(0.961, 0.949, 0.914), bit);
  }

  // 5: Risograph Two-Tone (pure trig dot screen, cobalt + coral on warm cream)
  vec3 paper = vec3(0.975, 0.945, 0.892);
  vec3 inkBlue = vec3(0.11, 0.25, 0.56);
  vec3 inkCoral = vec3(0.90, 0.31, 0.25);
  float freq = mix(0.45, 0.95, g);
  float s1 = 0.5 + 0.5 * sin(px.x * freq) * sin(px.y * freq);
  float s2 = 0.5 + 0.5 * sin((px.x + 1.8) * freq * 0.87 - px.y * freq * 0.5) * sin(px.x * freq * 0.5 + (px.y + 1.8) * freq * 0.87);
  float warmMask = clamp((col.r - col.b) * 1.3 + 0.32, 0.0, 1.0);
  float blueAmt = smoothstep(0.15, 0.85, (1.0 - luma) * (1.0 - warmMask * 0.55) + (s1 - 0.5) * 0.34);
  float coralAmt = smoothstep(0.24, 0.88, warmMask * (0.95 - luma * 0.45) + (s2 - 0.5) * 0.32);
  vec3 riso = mix(paper, inkBlue, blueAmt * 0.86);
  riso = mix(riso, inkCoral, coralAmt * 0.78);
  return clamp(riso, 0.0, 1.0);
}
`;

export const PAPER_SKY_LOBBY_SKY_VS = `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export const PAPER_SKY_LOBBY_SKY_FS = `
precision highp float;
uniform vec3 uTop;
uniform vec3 uMid;
uniform vec3 uHor;
uniform vec3 uPaper;
uniform int uStyle;
uniform float uGrain;
uniform float uTime;
varying vec3 vDir;
${GLSL_STYLE_LIB}
void main() {
  vec3 d = normalize(vDir);
  float h = clamp(d.y * 0.5 + 0.5, 0.0, 1.0);
  vec3 col = mix(uPaper, uHor, smoothstep(0.32, 0.50, h));
  col = mix(col, uMid, smoothstep(0.50, 0.68, h));
  col = mix(col, uTop, smoothstep(0.68, 0.96, h));

  // Soft lateral chromatic horizon swell (gives Stipple & Riso rich warmth without FBM)
  float sweep = 0.5 + 0.5 * sin(atan(d.x, d.z) * 2.0 + uTime * 0.06);
  float band = exp(-abs(d.y - 0.04) * 7.5);
  col = mix(col, mix(uHor, uMid, sweep), band * 0.28);

  // Subtle solar disc
  vec3 sunDir = normalize(vec3(-0.32, 0.42, -0.84));
  float sunAmt = pow(max(dot(d, sunDir), 0.0), 22.0);
  col += vec3(1.0, 0.96, 0.86) * sunAmt * 0.28;

  vec3 styled = applyPaperSkyStyle(col, gl_FragCoord.xy, uStyle, uGrain, 1.0);
  gl_FragColor = vec4(styled, 1.0);
}
`;

export const PAPER_SKY_LOBBY_CARD_VS = `
attribute float aCardIdx;
attribute float aPhase;
uniform float uTime;
uniform float uWave;
uniform float uFlip;
varying vec2 vUv;
varying float vCardIdx;
varying float vShade;

void main() {
  vUv = uv;
  vCardIdx = aCardIdx;

  // Smooth card flip around local Y axis (0 = back, 1 = face-up)
  float flipAngle = (1.0 - clamp(uFlip, 0.0, 1.0)) * 3.14159265;
  float cf = cos(flipAngle);
  float sf = sin(flipAngle);

  vec3 p = position;
  // Lightweight fabric wind flutter in local card space (zero CPU matrix rebuilds)
  float flutter = sin(uTime * 2.4 + aPhase * 6.2831 + p.y * 1.8) * uWave * 0.28;
  float bend = cos(uTime * 1.7 + aPhase * 4.7 + p.x * 2.1) * uWave * 0.14;
  p.z += (flutter + bend) * (0.35 + abs(uv.y - 0.5));

  vec3 flipped = vec3(p.x * cf + p.z * sf, p.y, -p.x * sf + p.z * cf);
  vec3 nLocal = vec3(normal.x * cf + normal.z * sf, normal.y, -normal.x * sf + normal.z * cf);

  #ifdef USE_INSTANCING
    vec4 worldPos = modelMatrix * instanceMatrix * vec4(flipped, 1.0);
    vec3 worldN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * nLocal);
  #else
    vec4 worldPos = modelMatrix * vec4(flipped, 1.0);
    vec3 worldN = normalize(mat3(modelMatrix) * nLocal);
  #endif

  vec3 lightDir = normalize(vec3(-0.35, 0.78, 0.52));
  vShade = 0.78 + 0.24 * abs(dot(worldN, lightDir));
  gl_Position = projectionMatrix * viewMatrix * worldPos;
}
`;

export const PAPER_SKY_LOBBY_CARD_FS = `
precision highp float;
uniform sampler2D uAtlas;
uniform int uStyle;
uniform float uGrain;
varying vec2 vUv;
varying float vCardIdx;
varying float vShade;
${GLSL_STYLE_LIB}

void main() {
  float idx = gl_FrontFacing ? vCardIdx : 54.0;
  float col = mod(idx, ${ATLAS_COLS}.0);
  float row = floor(idx / ${ATLAS_COLS}.0);
  vec2 tileUv = vec2(gl_FrontFacing ? vUv.x : (1.0 - vUv.x), vUv.y);
  // Flip V because Canvas2D y=0 is top while WebGL v=1 is top
  vec2 atlasUv = vec2(
    (col + tileUv.x) / ${ATLAS_COLS}.0,
    1.0 - (row + (1.0 - tileUv.y)) / ${ATLAS_ROWS}.0
  );

  vec4 tex = texture2D(uAtlas, atlasUv);
  vec3 lit = tex.rgb * vShade;
  vec3 styled = applyPaperSkyStyle(lit, gl_FragCoord.xy, uStyle, uGrain, 0.0);
  gl_FragColor = vec4(styled, 1.0);
}
`;

export const D4N1A_CARD_FS = `
precision highp float;
uniform sampler2D uAtlas;
uniform sampler2D uBackAtlas;
uniform int uStyle;
uniform float uGrain;
varying vec2 vUv;
varying float vCardIdx;
varying float vShade;
${GLSL_STYLE_LIB}

void main() {
  vec2 tileUv = vec2(gl_FrontFacing ? vUv.x : (1.0 - vUv.x), vUv.y);
  vec4 tex;
  if (gl_FrontFacing) {
    float col = mod(vCardIdx, ${ATLAS_COLS}.0);
    float row = floor(vCardIdx / ${ATLAS_COLS}.0);
    vec2 atlasUv = vec2(
      (col + tileUv.x) / ${ATLAS_COLS}.0,
      1.0 - (row + (1.0 - tileUv.y)) / ${ATLAS_ROWS}.0
    );
    tex = texture2D(uAtlas, atlasUv);
  } else {
    float bIdx = mod(floor(vCardIdx + 0.5), 16.0);
    float bCol = mod(bIdx, 4.0);
    float bRow = floor(bIdx / 4.0);
    vec2 backUv = vec2(
      (bCol + tileUv.x) / 4.0,
      1.0 - (bRow + (1.0 - tileUv.y)) / 4.0
    );
    tex = texture2D(uBackAtlas, backUv);
  }
  vec3 lit = tex.rgb * vShade;
  vec3 styled = applyPaperSkyStyle(lit, gl_FragCoord.xy, uStyle, uGrain, 0.0);
  gl_FragColor = vec4(styled, 1.0);
}
`;

/**
 * Deterministic layout math for the 54 instanced floating cards across all 4 formations.
 * Called only when formation or dealSeed changes (never per-frame unless animating lerp).
 */
export function computeCardFormationPose(
  cardSlot: number,
  totalCards: number,
  formationIndex: number,
  dealSeed: number,
): { x: number; y: number; z: number; rx: number; ry: number; rz: number; scale: number } {
  const frac = cardSlot / Math.max(1, totalCards);
  const seedShift = ((dealSeed * 1.6180339) % 1) * Math.PI * 2;
  const hRand = Math.sin(cardSlot * 12.9898 + dealSeed * 78.233) * 43758.5453;
  const jitter = hRand - Math.floor(hRand) - 0.5;

  if (formationIndex === 1) {
    // Fan: sweeping curved theater arc facing the central call orbs
    const spread = (frac - 0.5) * Math.PI * 1.32;
    const tier = cardSlot % 3;
    const radius = 34 + tier * 7.5;
    const x = Math.sin(spread) * radius;
    const z = -Math.cos(spread) * radius + 8;
    const y = 3.2 + tier * 3.8 + Math.cos(spread * 1.6) * 2.2;
    return {
      x,
      y,
      z,
      rx: -0.14 - tier * 0.05,
      ry: -spread,
      rz: -spread * 0.08,
      scale: 1.08,
    };
  }

  if (formationIndex === 2) {
    // Carousel: crisp double-tier gallery ring around the call arena
    const tier = cardSlot % 2;
    const idxInTier = Math.floor(cardSlot / 2);
    const countInTier = Math.ceil(totalCards / 2);
    const angle = (idxInTier / countInTier) * Math.PI * 2 + tier * 0.12 + seedShift * 0.15;
    const radius = tier === 0 ? 31 : 42;
    const y = tier === 0 ? 4.4 : 11.2;
    return {
      x: Math.sin(angle) * radius,
      y,
      z: -Math.cos(angle) * radius,
      rx: -0.06,
      ry: -angle,
      rz: 0,
      scale: tier === 0 ? 1.0 : 1.15,
    };
  }

  if (formationIndex === 3) {
    // Cascade: airy stepped horizon ribbon rising gently outward
    const col = cardSlot % 9;
    const row = Math.floor(cardSlot / 9);
    const x = (col - 4) * 9.5 + (row % 2 ? 4.2 : 0) + jitter * 1.8;
    const z = -22 - row * 9.5;
    const y = 2.6 + row * 2.4 + Math.sin(col * 0.7 + seedShift) * 1.6;
    return {
      x,
      y,
      z,
      rx: -0.22,
      ry: (col - 4) * -0.06,
      rz: jitter * 0.08,
      scale: 1.05,
    };
  }

  // 0: Ring (Default) — luminous Paper Sky amphitheater ring framing the 4 call orbs
  const angle = frac * Math.PI * 2 + seedShift * 0.25;
  const waveRing = Math.sin(angle * 3 + seedShift) * 3.2;
  const radius = 36 + (cardSlot % 3) * 3.5;
  const y = 4.2 + (cardSlot % 3) * 2.6 + waveRing * 0.45;
  return {
    x: Math.sin(angle) * radius,
    y,
    z: -Math.cos(angle) * radius,
    rx: -0.1,
    ry: -angle,
    rz: jitter * 0.06,
    scale: 1.04,
  };
}
