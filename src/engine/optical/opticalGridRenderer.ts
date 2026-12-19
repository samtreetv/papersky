// Module 3: Closed-System Optical Grid & Receipt Renderer (First-Principles Shannon/Nyquist)
// - Pure 2-bit Monochrome Luminance Cells (0% / 33% / 66% / 100%) -> immune to 4:2:0 JPEG chroma bleed & P3/sRGB drift
// - >= 8x8 physical pixels per cell (default 12..14 px) -> survives bilinear scaling & messaging recompression
// - 4 Asymmetric 3x3 Corner Registration Fiducials (3 dark-ring + 1 inverted bottom-right orientation target)
//   + 1-cell bright quiet frame -> enables 3x3 Homography deskew & live dynamic black/white luminance calibration.

import {
  DeckRecipe,
  encodeDeckCode,
  getColorPaletteMeta,
  getStructuralEngineMeta,
  getWorldMapMeta,
} from '../deckSystem';
import { encodeOpticalPayload } from './opticalCodec';
import {
  DEFAULT_ONAROOM_SCHEMA,
  DEFAULT_PHYSICS_TUNING,
  OpticalSchema,
  PhysicsSolverTuning,
  computeSchemaFingerprint,
  formatSchemaFingerprint,
  measureSchemaBudget,
} from './opticalSchema';

// Exact 4 luminance steps: 0%, 33%, 66%, 100% (maximally separated in Y-channel)
export const LUMINANCE_LEVELS = ['#08090c', '#585b62', '#a8abb2', '#f7f6f0'] as const;

export interface OpticalGridLayout {
  gridN: number;
  dataPositions: Array<[number, number]>; // [col, row] excluding the four 3x3 corner fiducials
}

export function buildOpticalGridLayout(gridN: number): OpticalGridLayout {
  const dataPositions: Array<[number, number]> = [];
  for (let r = 0; r < gridN; r++) {
    for (let c = 0; c < gridN; c++) {
      const inTop = r < 3;
      const inBottom = r >= gridN - 3;
      const inLeft = c < 3;
      const inRight = c >= gridN - 3;
      if ((inTop || inBottom) && (inLeft || inRight)) continue; // reserved for 4 asymmetric fiducials
      dataPositions.push([c, r]);
    }
  }
  return { gridN, dataPositions };
}

/**
 * Packs the 2-byte framing header [totalBytes, parityBytes] + RS codeword into 2-bit symbols (0..3).
 */
export function codewordTo2BitSymbols(codeword: Uint8Array, parityBytes: number): Uint8Array {
  const framed = new Uint8Array(2 + codeword.length);
  framed[0] = codeword.length & 0xff;
  framed[1] = parityBytes & 0xff;
  framed.set(codeword, 2);

  const symbols = new Uint8Array(framed.length * 4);
  for (let i = 0; i < framed.length; i++) {
    const b = framed[i];
    symbols[i * 4 + 0] = (b >>> 6) & 3;
    symbols[i * 4 + 1] = (b >>> 4) & 3;
    symbols[i * 4 + 2] = (b >>> 2) & 3;
    symbols[i * 4 + 3] = b & 3;
  }
  return symbols;
}

function drawCornerFiducial(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  cellPx: number,
  inverted: boolean,
) {
  const outer = inverted ? LUMINANCE_LEVELS[3] : LUMINANCE_LEVELS[0];
  const inner = inverted ? LUMINANCE_LEVELS[0] : LUMINANCE_LEVELS[3];
  ctx.fillStyle = outer;
  ctx.fillRect(x0, y0, cellPx * 3, cellPx * 3);
  ctx.fillStyle = inner;
  ctx.fillRect(x0 + cellPx, y0 + cellPx, cellPx, cellPx);
}

/**
 * Draws the self-contained 2-bit luminance optical grid (including 1-cell quiet margin
 * and 4 asymmetric corner registration anchors) cleanly onto any CanvasRenderingContext2D.
 */
export function drawOpticalGridOnContext(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  sizePx: number,
  recipe: DeckRecipe,
  tuning: PhysicsSolverTuning = DEFAULT_PHYSICS_TUNING,
  schema: OpticalSchema = DEFAULT_ONAROOM_SCHEMA,
): { gridN: number; cellPx: number; totalBytes: number; parityBytes: number } {
  const encoded = encodeOpticalPayload(recipe, tuning, schema);
  const budget = measureSchemaBudget(schema);
  const gridN = budget.recommendedGridN;
  const layout = buildOpticalGridLayout(gridN);
  const symbols = codewordTo2BitSymbols(encoded.codeword, encoded.parityBytes);

  // Outer 1-cell bright quiet margin around the N×N matrix
  const totalUnits = gridN + 2;
  const cellPx = sizePx / totalUnits;

  ctx.save();
  ctx.fillStyle = LUMINANCE_LEVELS[3];
  ctx.fillRect(x, y, sizePx, sizePx);

  // Crisp 1px architectural hairline frame outside the quiet zone
  ctx.strokeStyle = LUMINANCE_LEVELS[0];
  ctx.lineWidth = Math.max(1, Math.round(cellPx * 0.14));
  ctx.strokeRect(x + 0.5, y + 0.5, sizePx - 1, sizePx - 1);

  const gx = x + cellPx;
  const gy = y + cellPx;

  // 4 Asymmetric Corner Fiducials: TL, TR, BL = dark ring / white center; BR = inverted orientation anchor
  drawCornerFiducial(ctx, gx, gy, cellPx, false);
  drawCornerFiducial(ctx, gx + (gridN - 3) * cellPx, gy, cellPx, false);
  drawCornerFiducial(ctx, gx, gy + (gridN - 3) * cellPx, cellPx, false);
  drawCornerFiducial(ctx, gx + (gridN - 3) * cellPx, gy + (gridN - 3) * cellPx, cellPx, true);

  // Fill 2-bit luminance cells; unused trailing cells receive deterministic alternating checker
  for (let i = 0; i < layout.dataPositions.length; i++) {
    const [c, r] = layout.dataPositions[i];
    const sym = i < symbols.length ? symbols[i] : ((c + r) % 2 === 0 ? 1 : 2);
    ctx.fillStyle = LUMINANCE_LEVELS[sym];
    ctx.fillRect(
      gx + c * cellPx - 0.15,
      gy + r * cellPx - 0.15,
      cellPx + 0.3,
      cellPx + 0.3,
    );
  }
  ctx.restore();

  return {
    gridN,
    cellPx,
    totalBytes: encoded.codeword.length,
    parityBytes: encoded.parityBytes,
  };
}

/**
 * Renders a compact architectural Optical Receipt Strip (.png) pairing a live 3D canvas
 * thumbnail frame with the closed-system 2-bit luminance optical card and schema metadata.
 */
export function renderOpticalReceiptStrip(
  recipe: DeckRecipe,
  tuning: PhysicsSolverTuning = DEFAULT_PHYSICS_TUNING,
  schema: OpticalSchema = DEFAULT_ONAROOM_SCHEMA,
  sourceCanvas?: HTMLCanvasElement | null,
  roomCode?: string | null,
): HTMLCanvasElement {
  const W = 760;
  const H = 312;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  const pal = getColorPaletteMeta(recipe.palette);
  const eng = getStructuralEngineMeta(recipe.engine);
  const map = getWorldMapMeta(recipe.worldMap);
  const deckCode = encodeDeckCode(recipe);
  const fp = formatSchemaFingerprint(computeSchemaFingerprint(schema));
  const budget = measureSchemaBudget(schema);

  // Archival paper substrate
  ctx.fillStyle = '#f6f3eb';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#14171f';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, W - 2, H - 2);

  // Left: Live 3D viewport thumbnail (or woven color gradient fallback)
  const thumbX = 20;
  const thumbY = 20;
  const thumbW = 428;
  const thumbH = 216;
  ctx.fillStyle = pal.threads[0];
  ctx.fillRect(thumbX, thumbY, thumbW, thumbH);
  if (sourceCanvas && sourceCanvas.width > 16 && sourceCanvas.height > 16) {
    try {
      const sAsp = sourceCanvas.width / sourceCanvas.height;
      const dAsp = thumbW / thumbH;
      let sx = 0;
      let sy = 0;
      let sw = sourceCanvas.width;
      let sh = sourceCanvas.height;
      if (sAsp > dAsp) {
        sw = sourceCanvas.height * dAsp;
        sx = (sourceCanvas.width - sw) * 0.5;
      } else {
        sh = sourceCanvas.width / dAsp;
        sy = (sourceCanvas.height - sh) * 0.5;
      }
      ctx.drawImage(sourceCanvas, sx, sy, sw, sh, thumbX, thumbY, thumbW, thumbH);
    } catch {
      // Fallback gradient if tainted
    }
  } else {
    const grad = ctx.createLinearGradient(thumbX, thumbY, thumbX + thumbW, thumbY + thumbH);
    grad.addColorStop(0, pal.threads[0]);
    grad.addColorStop(0.5, pal.threads[1]);
    grad.addColorStop(1, pal.threads[2]);
    ctx.fillStyle = grad;
    ctx.fillRect(thumbX, thumbY, thumbW, thumbH);
  }
  ctx.strokeStyle = '#14171f';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(thumbX, thumbY, thumbW, thumbH);

  // Bottom-left archival specification footer
  ctx.fillStyle = '#14171f';
  ctx.font = '600 18px "Fraunces", Georgia, serif';
  ctx.textBaseline = 'top';
  ctx.fillText(`${map.name} · ${eng.shortLabel} × ${pal.shortLabel}`, thumbX, 248);

  ctx.fillStyle = '#4c525f';
  ctx.font = '500 11px "IBM Plex Mono", monospace';
  ctx.fillText(
    `LENS ${recipe.lens.toUpperCase()} · ${recipe.physicsProfile.toUpperCase()} · SCHEMA ${fp} · RS-${budget.parityBytes}B · ${deckCode}${roomCode ? ` · #${roomCode}` : ''}`,
    thumbX,
    276,
  );

  // Right: High-Contrast 2-Bit Luminance Optical Matrix (>= 16 px/cell at 272×272px!)
  const gridSize = 272;
  const gridX = W - gridSize - 20;
  const gridY = 20;
  drawOpticalGridOnContext(ctx, gridX, gridY, gridSize, recipe, tuning, schema);

  return canvas;
}

export function downloadOpticalReceiptPng(
  recipe: DeckRecipe,
  tuning: PhysicsSolverTuning = DEFAULT_PHYSICS_TUNING,
  schema: OpticalSchema = DEFAULT_ONAROOM_SCHEMA,
  sourceCanvas?: HTMLCanvasElement | null,
  roomCode?: string | null,
) {
  const canvas = renderOpticalReceiptStrip(recipe, tuning, schema, sourceCanvas, roomCode);
  const url = canvas.toDataURL('image/png');
  const a = document.createElement('a');
  a.href = url;
  a.download = `onaroom-receipt-${recipe.worldMap}-${encodeDeckCode(recipe).toLowerCase()}.png`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}
