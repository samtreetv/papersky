// Persian Rug Deck Card Weaver & Two-Tier Optical Screenshot Decoder
// Deterministically weaves every Deck setting into a ceremonial Persian rug design
// AND embeds our closed-system 2-bit luminance Reed-Solomon Optical Matrix inside the
// lower weaver's cartouche so screenshots, crops, or phone captures reconstruct the exact Room.

import {
  DeckRecipe,
  encodeDeckCode,
  getColorPaletteMeta,
  getStructuralEngineMeta,
  getWorldMapMeta,
  unpackDeckBytes,
} from './deckSystem';
import { encodeOpticalPayload } from './optical/opticalCodec';
import {
  decodeOpticalGridFromImageData,
  loadImageToImageData,
} from './optical/opticalGridDecoder';
import { drawOpticalGridOnContext } from './optical/opticalGridRenderer';
import {
  DEFAULT_ONAROOM_SCHEMA,
  DEFAULT_PHYSICS_TUNING,
  OpticalSchema,
  PhysicsSolverTuning,
  computeSchemaFingerprint,
  formatSchemaFingerprint,
} from './optical/opticalSchema';
import { decompileZenithScreenshot } from './optical/zenithWorldDecompiler';

const CARD_W = 720;
const CARD_H = 1140;
// Legacy 1D calibration hem width (retained for backwards-compatible decoding of older rugs)
const TOTAL_HEM_CELLS = 62;

function bitsToBytes(bits: number[]): Uint8Array {
  const bytes = new Uint8Array(7);
  for (let i = 0; i < 7; i++) {
    let v = 0;
    for (let b = 0; b < 8; b++) {
      v = (v << 1) | (bits[i * 8 + b] ? 1 : 0);
    }
    bytes[i] = v;
  }
  return bytes;
}

function drawDiamond(ctx: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number) {
  ctx.beginPath();
  ctx.moveTo(cx, cy - ry);
  ctx.lineTo(cx + rx, cy);
  ctx.lineTo(cx, cy + ry);
  ctx.lineTo(cx - rx, cy);
  ctx.closePath();
}

function drawStarPolygon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  points: number,
  outerR: number,
  innerR: number,
  rotOffset = -Math.PI / 2,
) {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = rotOffset + (i * Math.PI) / points;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function drawFringe(ctx: CanvasRenderingContext2D, yStart: number, height: number, x0: number, x1: number, ivory: string, deep: string) {
  const step = 9;
  for (let x = x0 + 6; x <= x1 - 6; x += step) {
    ctx.strokeStyle = ivory;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(x, yStart);
    ctx.lineTo(x + Math.sin(x * 0.21) * 1.4, yStart + height);
    ctx.stroke();

    // Knotted tassel tie at the rug hem
    ctx.fillStyle = deep;
    ctx.fillRect(x - 1.5, yStart > 500 ? yStart - 2 : yStart + height - 2, 3, 4);
  }
}

function drawFieldMotif(
  ctx: CanvasRenderingContext2D,
  motif: 'trees' | 'waves' | 'wings' | 'orbits',
  x: number,
  y: number,
  w: number,
  h: number,
  cMid: string,
  cAccent: string,
  cIvory: string,
) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();

  const cols = 6;
  const rows = 8;
  const cw = w / cols;
  const ch = h / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const cx = x + (c + 0.5) * cw;
      const cy = y + (r + 0.5) * ch;
      const alt = (r + c) % 2 === 0;

      if (motif === 'trees') {
        ctx.strokeStyle = alt ? cMid : cAccent;
        ctx.lineWidth = 1.6;
        drawDiamond(ctx, cx, cy, cw * 0.36, ch * 0.36);
        ctx.stroke();
        ctx.fillStyle = alt ? cAccent : cIvory;
        ctx.globalAlpha = 0.55;
        drawDiamond(ctx, cx, cy - 6, 7, 14);
        ctx.fill();
        ctx.fillRect(cx - 1.5, cy + 7, 3, 9);
        ctx.globalAlpha = 1;
      } else if (motif === 'waves') {
        ctx.strokeStyle = alt ? cIvory : cAccent;
        ctx.globalAlpha = 0.48;
        ctx.lineWidth = 2;
        for (let k = -1; k <= 1; k++) {
          ctx.beginPath();
          ctx.arc(cx, cy + k * 10, cw * 0.32, Math.PI * 0.15, Math.PI * 0.85);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      } else if (motif === 'wings') {
        ctx.strokeStyle = alt ? cIvory : cAccent;
        ctx.globalAlpha = 0.52;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(cx - cw * 0.36, cy + 8);
        ctx.quadraticCurveTo(cx - cw * 0.14, cy - 12, cx, cy + 4);
        ctx.quadraticCurveTo(cx + cw * 0.14, cy - 12, cx + cw * 0.36, cy + 8);
        ctx.stroke();
        ctx.globalAlpha = 1;
      } else {
        ctx.strokeStyle = alt ? cMid : cIvory;
        ctx.globalAlpha = 0.44;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.ellipse(cx, cy, cw * 0.34, ch * 0.18, alt ? 0.4 : -0.4, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = cAccent;
        ctx.globalAlpha = 0.72;
        drawStarPolygon(ctx, cx, cy, 4, 5, 1.8);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    }
  }
  ctx.restore();
}

function drawEngineMedallion(
  ctx: CanvasRenderingContext2D,
  medallion: ReturnType<typeof getStructuralEngineMeta>['rugMedallion'],
  cx: number,
  cy: number,
  deep: string,
  mid: string,
  accent: string,
  ivory: string,
) {
  ctx.save();

  ctx.fillStyle = deep;
  drawDiamond(ctx, cx, cy, 134, 174);
  ctx.fill();
  ctx.strokeStyle = ivory;
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = accent;
  drawDiamond(ctx, cx, cy, 114, 150);
  ctx.fill();
  ctx.strokeStyle = deep;
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = ivory;
  drawDiamond(ctx, cx, cy, 88, 116);
  ctx.fill();

  ctx.fillStyle = deep;
  ctx.strokeStyle = deep;
  if (medallion === 'diamond') {
    for (let s = 3; s >= 1; s--) {
      ctx.fillStyle = s === 2 ? mid : s === 1 ? accent : deep;
      ctx.fillRect(cx - s * 18, cy - s * 22, s * 36, s * 44);
    }
  } else if (medallion === 'octagon') {
    drawStarPolygon(ctx, cx, cy, 8, 62, 54, Math.PI / 8);
    ctx.strokeStyle = deep;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    for (let d = -48; d <= 48; d += 9) {
      ctx.beginPath();
      ctx.moveTo(cx + d - 20, cy - 34);
      ctx.lineTo(cx + d + 20, cy + 34);
      ctx.stroke();
    }
  } else if (medallion === 'floral') {
    drawStarPolygon(ctx, cx, cy, 12, 66, 32);
    ctx.fillStyle = mid;
    ctx.fill();
    ctx.strokeStyle = deep;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, 20, 0, Math.PI * 2);
    ctx.fillStyle = accent;
    ctx.fill();
  } else if (medallion === 'rosette') {
    for (let ry = -44; ry <= 44; ry += 14) {
      for (let rx = -44; rx <= 44; rx += 14) {
        const dist = Math.hypot(rx, ry);
        if (dist > 54) continue;
        const r = Math.max(2, 6.2 - dist * 0.08);
        ctx.beginPath();
        ctx.arc(cx + rx, cy + ry, r, 0, Math.PI * 2);
        ctx.fillStyle = dist < 24 ? accent : deep;
        ctx.fill();
      }
    }
  } else if (medallion === 'lozenge') {
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = accent;
    drawDiamond(ctx, cx - 10, cy - 4, 52, 68);
    ctx.fill();
    ctx.fillStyle = mid;
    drawDiamond(ctx, cx + 10, cy + 4, 52, 68);
    ctx.fill();
    ctx.globalAlpha = 1;
  } else if (medallion === 'crest') {
    for (let k = 0; k < 4; k++) {
      ctx.beginPath();
      ctx.arc(cx, cy + 28 - k * 14, 50 - k * 8, Math.PI, 0);
      ctx.strokeStyle = k % 2 === 0 ? deep : mid;
      ctx.lineWidth = 4;
      ctx.stroke();
    }
  } else if (medallion === 'lattice') {
    ctx.fillStyle = accent;
    ctx.fillRect(cx - 46, cy - 52, 52, 54);
    ctx.fillStyle = mid;
    ctx.fillRect(cx + 6, cy + 2, 40, 50);
    ctx.strokeStyle = deep;
    ctx.lineWidth = 4;
    ctx.strokeRect(cx - 46, cy - 52, 92, 104);
    ctx.beginPath();
    ctx.moveTo(cx + 6, cy - 52);
    ctx.lineTo(cx + 6, cy + 52);
    ctx.moveTo(cx - 46, cy + 2);
    ctx.lineTo(cx + 46, cy + 2);
    ctx.stroke();
  } else {
    drawStarPolygon(ctx, cx, cy, 16, 66, 26);
    ctx.fillStyle = mid;
    ctx.fill();
    ctx.strokeStyle = deep;
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, 18, 0, Math.PI * 2);
    ctx.fillStyle = ivory;
    ctx.fill();
    ctx.stroke();
  }

  ctx.fillStyle = accent;
  ctx.strokeStyle = ivory;
  ctx.lineWidth = 2;
  drawDiamond(ctx, cx, cy - 196, 20, 26);
  ctx.fill();
  ctx.stroke();
  drawDiamond(ctx, cx, cy + 196, 20, 26);
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

function drawOpticalStitchOverlay(
  ctx: CanvasRenderingContext2D,
  lens: DeckRecipe['lens'],
  x: number,
  y: number,
  w: number,
  h: number,
  ivory: string,
  deep: string,
) {
  ctx.save();
  if (lens === 'ascii') {
    ctx.fillStyle = ivory;
    ctx.globalAlpha = 0.24;
    ctx.font = '600 11px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const ramp = ['.', ':', '+', '*', '#', '@'];
    for (let gx = x + 16; gx < x + w - 12; gx += 22) {
      const ch = ramp[Math.floor((gx * 0.13) % ramp.length)];
      ctx.fillText(ch, gx, y + 14);
      ctx.fillText(ch, gx, y + h - 14);
    }
  } else if (lens === 'dots') {
    ctx.fillStyle = ivory;
    ctx.globalAlpha = 0.26;
    for (let gx = x + 10; gx < x + w - 8; gx += 14) {
      ctx.beginPath();
      ctx.arc(gx, y + 14, 2.6, 0, Math.PI * 2);
      ctx.arc(gx, y + h - 14, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (lens === 'scan') {
    ctx.fillStyle = deep;
    ctx.globalAlpha = 0.14;
    for (let gy = y; gy < y + h; gy += 6) {
      ctx.fillRect(x, gy, w, 1.5);
    }
  } else if (lens === 'grain') {
    ctx.fillStyle = ivory;
    ctx.globalAlpha = 0.12;
    for (let i = 0; i < 420; i++) {
      const sx = x + ((i * 197) % w);
      const sy = y + ((i * 353) % h);
      ctx.fillRect(sx, sy, 2, 2);
    }
  }
  ctx.restore();
}

/**
 * Renders the complete ceremonial Persian Rug Deck Card onto an HTMLCanvasElement,
 * weaving Module 3's 2-bit luminance Reed-Solomon Optical Matrix into the lower cartouche.
 */
export function renderPersianRugCard(
  recipe: DeckRecipe,
  roomCode?: string | null,
  tuning: PhysicsSolverTuning = DEFAULT_PHYSICS_TUNING,
  schema: OpticalSchema = DEFAULT_ONAROOM_SCHEMA,
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = CARD_W;
  canvas.height = CARD_H;
  const ctx = canvas.getContext('2d')!;

  const pal = getColorPaletteMeta(recipe.palette);
  const eng = getStructuralEngineMeta(recipe.engine);
  const map = getWorldMapMeta(recipe.worldMap);
  const [cDeep, cMid, cAccent, cIvory] = pal.threads;
  const deckCode = encodeDeckCode(recipe);
  const encoded = encodeOpticalPayload(recipe, tuning, schema);
  const fingerprint = formatSchemaFingerprint(computeSchemaFingerprint(schema));

  // 1. Archival gallery mat background
  ctx.fillStyle = '#0b0c10';
  ctx.fillRect(0, 0, CARD_W, CARD_H);

  ctx.fillStyle = 'rgba(255,255,255,0.025)';
  for (let y = 0; y < CARD_H; y += 4) {
    ctx.fillRect(0, y, CARD_W, 1);
  }

  const rugX = 44;
  const rugY = 54;
  const rugW = CARD_W - 88;
  const rugH = CARD_H - 108;

  // 2. Top & bottom hand-knotted fringe
  drawFringe(ctx, rugY - 28, 28, rugX + 10, rugX + rugW - 10, cIvory, cDeep);
  drawFringe(ctx, rugY + rugH, 28, rugX + 10, rugX + rugW - 10, cIvory, cDeep);

  // 3. Rug base selvedge & outer guard frame
  ctx.fillStyle = cDeep;
  ctx.fillRect(rugX, rugY, rugW, rugH);
  ctx.strokeStyle = cIvory;
  ctx.lineWidth = 4;
  ctx.strokeRect(rugX + 2, rugY + 2, rugW - 4, rugH - 4);

  // 4. Outer Border Band
  const b1 = 22;
  ctx.fillStyle = cMid;
  ctx.fillRect(rugX + b1, rugY + b1, rugW - b1 * 2, rugH - b1 * 2);

  const perimStep = 28;
  ctx.fillStyle = cIvory;
  ctx.strokeStyle = cAccent;
  ctx.lineWidth = 1.6;
  for (let px = rugX + 38; px <= rugX + rugW - 38; px += perimStep) {
    drawDiamond(ctx, px, rugY + 11, 6, 6);
    ctx.fill();
    drawDiamond(ctx, px, rugY + rugH - 11, 6, 6);
    ctx.fill();
  }
  for (let py = rugY + 38; py <= rugY + rugH - 38; py += perimStep) {
    drawDiamond(ctx, rugX + 11, py, 6, 6);
    ctx.fill();
    drawDiamond(ctx, rugX + rugW - 11, py, 6, 6);
    ctx.fill();
  }

  // 5. Inner Field Frame (World Map Motif + Central Engine Medallion)
  const fieldX = rugX + 52;
  const fieldY = rugY + 50;
  const fieldW = rugW - 104;
  const fieldH = rugH - 278; // Reserves generous lower weaver cartouche for optical matrix

  ctx.fillStyle = cDeep;
  ctx.fillRect(fieldX, fieldY, fieldW, fieldH);
  ctx.strokeStyle = cIvory;
  ctx.lineWidth = 2.5;
  ctx.strokeRect(fieldX, fieldY, fieldW, fieldH);
  ctx.strokeStyle = cAccent;
  ctx.lineWidth = 1.2;
  ctx.strokeRect(fieldX + 7, fieldY + 7, fieldW - 14, fieldH - 14);

  drawFieldMotif(ctx, map.rugMotif, fieldX + 10, fieldY + 10, fieldW - 20, fieldH - 20, cMid, cAccent, cIvory);

  const corners: [number, number][] = [
    [fieldX + 10, fieldY + 10],
    [fieldX + fieldW - 10, fieldY + 10],
    [fieldX + 10, fieldY + fieldH - 10],
    [fieldX + fieldW - 10, fieldY + fieldH - 10],
  ];
  corners.forEach(([cx, cy], idx) => {
    const sx = idx % 2 === 0 ? 1 : -1;
    const sy = idx < 2 ? 1 : -1;
    ctx.fillStyle = cAccent;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + sx * 60, cy);
    ctx.lineTo(cx, cy + sy * 60);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = cIvory;
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.fillStyle = recipe.soundEnabled ? cIvory : cDeep;
    drawStarPolygon(ctx, cx + sx * 17, cy + sy * 17, 4, 7.5, 3.2);
    ctx.fill();
  });

  drawEngineMedallion(
    ctx,
    eng.rugMedallion,
    fieldX + fieldW * 0.5,
    fieldY + fieldH * 0.5,
    cDeep,
    cMid,
    cAccent,
    cIvory,
  );

  drawOpticalStitchOverlay(ctx, recipe.lens, rugX + b1, rugY + b1, rugW - b1 * 2, rugH - b1 * 2, cIvory, cDeep);

  // 6. LOWER WEAVER'S CARTOUCHE: Archival Legend + Module 3 2-Bit Luminance Optical Matrix
  const cartY = fieldY + fieldH + 16;
  const cartH = 198;
  ctx.fillStyle = cDeep;
  ctx.fillRect(fieldX, cartY, fieldW, cartH);
  ctx.strokeStyle = cIvory;
  ctx.lineWidth = 1.8;
  ctx.strokeRect(fieldX, cartY, fieldW, cartH);
  ctx.strokeStyle = cAccent;
  ctx.lineWidth = 1;
  ctx.strokeRect(fieldX + 5, cartY + 5, fieldW - 10, cartH - 10);

  // Right side: High-contrast 2-bit Luminance Optical Matrix (172x172 inside clean white quiet zone)
  // For a 12x12 grid, each cell is ~12.5px (> 8px Nyquist floor for JPEG/screenshot resilience!)
  const matrixSize = 172;
  const matrixX = fieldX + fieldW - matrixSize - 14;
  const matrixY = cartY + Math.floor((cartH - matrixSize) / 2);

  const gridInfo = drawOpticalGridOnContext(
    ctx,
    matrixX,
    matrixY,
    matrixSize,
    recipe,
    tuning,
    schema,
  );

  // Left side: Woven Typography & Optical Codec Manifest
  const textX = fieldX + 18;
  const textMaxW = matrixX - textX - 16;

  ctx.fillStyle = cIvory;
  ctx.font = '600 22px "Fraunces", Georgia, serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(`${map.name.toUpperCase()}`, textX, cartY + 16);

  ctx.fillStyle = cAccent;
  ctx.font = '600 11px "IBM Plex Mono", monospace';
  ctx.fillText(
    `${map.element.toUpperCase()} · ${recipe.physicsProfile.toUpperCase()} · ${recipe.weather.toUpperCase()}`,
    textX,
    cartY + 46,
  );

  // Hairline rule
  ctx.fillStyle = cIvory;
  ctx.globalAlpha = 0.25;
  ctx.fillRect(textX, cartY + 67, textMaxW, 1);
  ctx.globalAlpha = 1;

  ctx.fillStyle = cIvory;
  ctx.globalAlpha = 0.86;
  ctx.font = '500 11px "IBM Plex Mono", monospace';
  ctx.fillText(`ENGINE   ${eng.shortLabel.toUpperCase()}`, textX, cartY + 78);
  ctx.fillText(`PALETTE  ${pal.shortLabel.toUpperCase()}`, textX, cartY + 95);
  ctx.fillText(`LENS     ${recipe.lens.toUpperCase()}`, textX, cartY + 112);
  ctx.globalAlpha = 1;

  // Deck Code & Schema Fingerprint block
  ctx.fillStyle = cAccent;
  ctx.font = '700 15px "IBM Plex Mono", monospace';
  ctx.fillText(deckCode, textX, cartY + 138);

  ctx.fillStyle = cIvory;
  ctx.globalAlpha = 0.72;
  ctx.font = '500 10px "IBM Plex Mono", monospace';
  const codecLine = `SCHEMA ${fingerprint} · RS(${encoded.codeword.length},${encoded.payloadBytes}) · ${gridInfo.gridN}×${gridInfo.gridN}`;
  ctx.fillText(codecLine, textX, cartY + 160);
  ctx.fillText(
    roomCode ? `ROOM #${roomCode} · 2-BIT OPTICAL MATRIX` : 'ONAROOM · 2-BIT OPTICAL MATRIX',
    textX,
    cartY + 175,
  );
  ctx.globalAlpha = 1;

  return canvas;
}

export interface UnifiedOpticalDecodeResult {
  recipe: DeckRecipe | null;
  tuning: PhysicsSolverTuning | null;
  tier: 'optical-codec' | 'legacy-rug-hem' | 'zenith-inference' | 'none';
  anchorsLocked: number;
  correctedErrors: number;
  schemaFingerprint: string | null;
  schemaMatched: boolean;
  rotationDeg: number;
  confidence: number;
  summary: string;
  error?: string;
}

export interface RugDecodeResult {
  recipe: DeckRecipe | null;
  tuning?: PhysicsSolverTuning | null;
  tier?: UnifiedOpticalDecodeResult['tier'];
  diagnostics?: UnifiedOpticalDecodeResult;
  error?: string;
}

function tryDecodeLegacyHemFromImageData(imgData: ImageData): DeckRecipe | null {
  const { width: w, height: h, data } = imgData;
  const getLuma = (x: number, y: number): number => {
    const ix = Math.max(0, Math.min(w - 1, Math.round(x)));
    const iy = Math.max(0, Math.min(h - 1, Math.round(y)));
    const off = (iy * w + ix) * 4;
    return 0.299 * data[off] + 0.587 * data[off + 1] + 0.114 * data[off + 2];
  };

  const yStart = Math.floor(h * 0.45);
  const yEnd = Math.floor(h * 0.97);

  for (let y = yEnd; y >= yStart; y -= 2) {
    let minL = 255;
    let maxL = 0;
    const rowL = new Float32Array(w);
    for (let x = 0; x < w; x++) {
      const l = (getLuma(x, y - 1) + getLuma(x, y) + getLuma(x, y + 1)) / 3;
      rowL[x] = l;
      if (l < minL) minL = l;
      if (l > maxL) maxL = l;
    }
    if (maxL - minL < 95) continue;

    const mid = (minL + maxL) * 0.5;
    let leftQuiet = -1;
    let rightQuiet = -1;
    for (let x = 4; x < w * 0.42; x++) {
      if (rowL[x - 2] > mid + 20 && rowL[x - 1] > mid + 20 && rowL[x] < mid - 15) {
        leftQuiet = x;
        break;
      }
    }
    for (let x = w - 5; x > w * 0.58; x--) {
      if (rowL[x + 2] > mid + 20 && rowL[x + 1] > mid + 20 && rowL[x] < mid - 15) {
        rightQuiet = x;
        break;
      }
    }
    if (leftQuiet < 0 || rightQuiet < 0) continue;

    const spanW = rightQuiet - leftQuiet + 1;
    if (spanW < TOTAL_HEM_CELLS * 2) continue;

    const cellW = spanW / TOTAL_HEM_CELLS;
    const sampled: number[] = [];
    for (let i = 0; i < TOTAL_HEM_CELLS; i++) {
      const cx = leftQuiet + (i + 0.5) * cellW;
      const l = rowL[Math.max(0, Math.min(w - 1, Math.round(cx)))];
      sampled.push(l < mid ? 1 : 0);
    }

    if (
      sampled[0] === 1 &&
      sampled[1] === 0 &&
      sampled[2] === 1 &&
      sampled[TOTAL_HEM_CELLS - 3] === 1 &&
      sampled[TOTAL_HEM_CELLS - 2] === 0 &&
      sampled[TOTAL_HEM_CELLS - 1] === 1
    ) {
      const payloadBits = sampled.slice(3, 3 + 56);
      const decoded = unpackDeckBytes(bitsToBytes(payloadBits));
      if (decoded) return decoded;
    }
  }

  return null;
}

/**
 * Unified Two-Tier Optical Screenshot Decompiler:
 *   Tier A: Locates our closed-system 4-corner 2-bit luminance optical matrix, deskews via 3x3 Homography,
 *           calibrates luminance dynamically, repairs noise via Reed-Solomon GF(2^8), and verifies Schema Fingerprint.
 *   Fallback 1: Legacy 1D woven Persian Rug hem (backwards compatibility).
 *   Tier B: First-Principles Top-View Zenith World Decompiler when a raw overhead room screenshot is uploaded.
 */
export async function decodeOpticalScreenshot(
  source: File | Blob,
  schema: OpticalSchema = DEFAULT_ONAROOM_SCHEMA,
): Promise<UnifiedOpticalDecodeResult> {
  try {
    const imgData = await loadImageToImageData(source, 1080);

    // ── Tier A: Closed-System 2-Bit Luminance Optical Codec ──
    const opt = decodeOpticalGridFromImageData(imgData, schema);
    if (opt.ok && opt.recipe) {
      const repairNote =
        opt.correctedErrors > 0
          ? `Reed-Solomon repaired ${opt.correctedErrors} byte${opt.correctedErrors === 1 ? '' : 's'}`
          : '0 errors';
      return {
        recipe: opt.recipe,
        tuning: opt.tuning ?? { ...DEFAULT_PHYSICS_TUNING },
        tier: 'optical-codec',
        anchorsLocked: opt.anchorsLocked,
        correctedErrors: opt.correctedErrors,
        schemaFingerprint: opt.schemaFingerprint,
        schemaMatched: opt.schemaMatched,
        rotationDeg: opt.rotationDeg,
        confidence: 1.0,
        summary: `Tier A Exact Optical Lock · ${opt.gridN}×${opt.gridN} Matrix · ${repairNote} · Schema ${opt.schemaFingerprint ?? ''}`,
      };
    }

    // ── Backwards-Compatible Legacy 56-Bit Woven Hem ──
    const legacy = tryDecodeLegacyHemFromImageData(imgData);
    if (legacy) {
      return {
        recipe: legacy,
        tuning: { ...DEFAULT_PHYSICS_TUNING },
        tier: 'legacy-rug-hem',
        anchorsLocked: 2,
        correctedErrors: 0,
        schemaFingerprint: null,
        schemaMatched: true,
        rotationDeg: 0,
        confidence: 0.96,
        summary: 'Legacy 56-Bit Woven Calibration Hem verified via CRC-8',
      };
    }

    // ── Tier B: First-Principles Zenith Top-View World Decompiler ──
    const zenith = decompileZenithScreenshot(imgData);
    if (zenith.confidence >= 0.42) {
      return {
        recipe: zenith.recipe,
        tuning: { ...DEFAULT_PHYSICS_TUNING },
        tier: 'zenith-inference',
        anchorsLocked: opt.anchorsLocked,
        correctedErrors: 0,
        schemaFingerprint: null,
        schemaMatched: true,
        rotationDeg: 0,
        confidence: zenith.confidence,
        summary: `Tier B First-Principles Zenith Inference · ${zenith.summary}`,
      };
    }

    return {
      recipe: null,
      tuning: null,
      tier: 'none',
      anchorsLocked: opt.anchorsLocked,
      correctedErrors: 0,
      schemaFingerprint: opt.schemaFingerprint,
      schemaMatched: opt.schemaMatched,
      rotationDeg: 0,
      confidence: zenith.confidence,
      summary: 'No optical matrix or recognizable world geometry detected.',
      error:
        opt.error ??
        'Could not locate the 4-corner optical matrix or infer a destination world. Try capturing the full Persian Rug card, Receipt Strip, or a Top View room screenshot.',
    };
  } catch (err) {
    return {
      recipe: null,
      tuning: null,
      tier: 'none',
      anchorsLocked: 0,
      correctedErrors: 0,
      schemaFingerprint: null,
      schemaMatched: false,
      rotationDeg: 0,
      confidence: 0,
      summary: 'Image decode error.',
      error: err instanceof Error ? err.message : 'Failed to decode screenshot image.',
    };
  }
}

/**
 * Backwards-compatible wrapper around decodeOpticalScreenshot.
 */
export async function decodePersianRugImage(
  file: File,
  schema: OpticalSchema = DEFAULT_ONAROOM_SCHEMA,
): Promise<RugDecodeResult> {
  const res = await decodeOpticalScreenshot(file, schema);
  return {
    recipe: res.recipe,
    tuning: res.tuning,
    tier: res.tier,
    diagnostics: res,
    error: res.error,
  };
}

export function downloadPersianRugPng(
  recipe: DeckRecipe,
  roomCode?: string | null,
  tuning: PhysicsSolverTuning = DEFAULT_PHYSICS_TUNING,
  schema: OpticalSchema = DEFAULT_ONAROOM_SCHEMA,
) {
  const canvas = renderPersianRugCard(recipe, roomCode, tuning, schema);
  const url = canvas.toDataURL('image/png');
  const a = document.createElement('a');
  a.href = url;
  a.download = `onaroom-rug-${recipe.worldMap}-${encodeDeckCode(recipe).toLowerCase()}.png`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

