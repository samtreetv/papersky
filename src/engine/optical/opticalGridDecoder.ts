// Module 4 (Tier A): Client-Side Computer-Vision Optical Grid Reader
// Recovers our closed-system 2-bit luminance optical card from ANY full, cropped, resized,
// rotated, or JPEG-compressed screenshot:
//   1. Grayscale luminance extraction
//   2. Multi-scale 4-Corner Asymmetric Fiducial Finder (3 dark-ring + 1 inverted orientation anchor)
//   3. ~60-line 3x3 Gaussian-Elimination Homography perspective deskew
//   4. Dynamic white/black fiducial calibration + center 3x3 pixel bucket sampling
//   5. Reed-Solomon GF(2^8) symbol repair + 16-bit Schema Fingerprint verification

import type { DeckRecipe } from '../deckSystem';
import { decodeOpticalPayload } from './opticalCodec';
import { buildOpticalGridLayout } from './opticalGridRenderer';
import {
  DEFAULT_ONAROOM_SCHEMA,
  OpticalSchema,
  PhysicsSolverTuning,
  formatSchemaFingerprint,
} from './opticalSchema';

export interface OpticalGridDecodeDiagnostics {
  ok: boolean;
  tier: 'optical-codec';
  recipe: DeckRecipe | null;
  tuning: PhysicsSolverTuning | null;
  anchorsLocked: number;
  correctedErrors: number;
  schemaFingerprint: string | null;
  schemaMatched: boolean;
  rotationDeg: number;
  gridN: number;
  error?: string;
}

interface Pt {
  x: number;
  y: number;
}

// ── ~55-Line Pure TypeScript 3x3 Homography Solver (Gaussian Elimination with Partial Pivoting) ──
function solveLinear8(A: number[][], b: number[]): number[] | null {
  const n = 8;
  const M = A.map((row, i) => [...row, b[i]]);
  for (let col = 0; col < n; col++) {
    let pivot = col;
    for (let r = col + 1; r < n; r++) {
      if (Math.abs(M[r][col]) > Math.abs(M[pivot][col])) pivot = r;
    }
    if (Math.abs(M[pivot][col]) < 1e-9) return null;
    if (pivot !== col) {
      const tmp = M[col];
      M[col] = M[pivot];
      M[pivot] = tmp;
    }
    const diag = M[col][col];
    for (let c = col; c <= n; c++) M[col][c] /= diag;
    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const factor = M[r][col];
      for (let c = col; c <= n; c++) M[r][c] -= factor * M[col][c];
    }
  }
  return M.map((row) => row[n]);
}

/**
 * Solves 3x3 Homography matrix H mapping destination normalized coordinates (u, v) in [0,1]^2
 * onto source image pixel coordinates (x, y).
 */
function computeHomography(dst: [Pt, Pt, Pt, Pt], src: [Pt, Pt, Pt, Pt]): number[] | null {
  const A: number[][] = [];
  const b: number[] = [];
  for (let i = 0; i < 4; i++) {
    const u = dst[i].x;
    const v = dst[i].y;
    const x = src[i].x;
    const y = src[i].y;
    A.push([u, v, 1, 0, 0, 0, -u * x, -v * x]);
    b.push(x);
    A.push([0, 0, 0, u, v, 1, -u * y, -v * y]);
    b.push(y);
  }
  const h = solveLinear8(A, b);
  if (!h) return null;
  return [...h, 1];
}

function applyHomography(H: number[], u: number, v: number): Pt {
  const denom = H[6] * u + H[7] * v + H[8];
  const inv = Math.abs(denom) > 1e-9 ? 1 / denom : 1;
  return {
    x: (H[0] * u + H[1] * v + H[2]) * inv,
    y: (H[3] * u + H[4] * v + H[5]) * inv,
  };
}

function sample3x3Luma(luma: Float32Array, w: number, h: number, cx: number, cy: number): number {
  const ix = Math.round(cx);
  const iy = Math.round(cy);
  let sum = 0;
  let count = 0;
  for (let dy = -1; dy <= 1; dy++) {
    const y = iy + dy;
    if (y < 0 || y >= h) continue;
    const rowOff = y * w;
    for (let dx = -1; dx <= 1; dx++) {
      const x = ix + dx;
      if (x < 0 || x >= w) continue;
      sum += luma[rowOff + x];
      count++;
    }
  }
  return count > 0 ? sum / count : 128;
}

interface AnchorCandidate {
  cx: number;
  cy: number;
  cellPx: number;
  inverted: boolean;
  contrast: number;
}

/**
 * Evaluates whether a square region centered at (cx, cy) with module size `cellPx`
 * matches a 3x3 asymmetric corner fiducial (dark outer ring + white center, or inverted).
 */
function scoreFiducialAt(
  luma: Float32Array,
  w: number,
  h: number,
  cx: number,
  cy: number,
  cellPx: number,
): { matched: boolean; inverted: boolean; contrast: number; blackRef: number; whiteRef: number } {
  const centerL = sample3x3Luma(luma, w, h, cx, cy);
  let ringSum = 0;
  let ringCount = 0;
  const offsets: Array<[number, number]> = [
    [-1, -1],
    [0, -1],
    [1, -1],
    [-1, 0],
    [1, 0],
    [-1, 1],
    [0, 1],
    [1, 1],
  ];
  for (const [ox, oy] of offsets) {
    const px = cx + ox * cellPx;
    const py = cy + oy * cellPx;
    if (px < 1 || px >= w - 1 || py < 1 || py >= h - 1) {
      return { matched: false, inverted: false, contrast: 0, blackRef: 0, whiteRef: 255 };
    }
    ringSum += sample3x3Luma(luma, w, h, px, py);
    ringCount++;
  }
  const ringAvg = ringSum / Math.max(1, ringCount);
  const diff = centerL - ringAvg;
  if (Math.abs(diff) < 75) {
    return { matched: false, inverted: false, contrast: 0, blackRef: 0, whiteRef: 255 };
  }
  // Normal anchor: bright center (>160), dark ring (<95) -> diff > +75
  // Inverted orientation anchor: dark center (<95), bright ring (>160) -> diff < -75
  const inverted = diff < 0;
  return {
    matched: true,
    inverted,
    contrast: Math.abs(diff),
    blackRef: inverted ? centerL : ringAvg,
    whiteRef: inverted ? ringAvg : centerL,
  };
}

/**
 * Attempts to read & Reed-Solomon decode a grid from a candidate outer-grid quad [TL, TR, BR, BL]
 * (where TL..BL are the outer corners of the N×N optical matrix, excluding quiet margin).
 */
function tryDecodeQuad(
  luma: Float32Array,
  w: number,
  h: number,
  quad: [Pt, Pt, Pt, Pt],
  schema: OpticalSchema,
): OpticalGridDecodeDiagnostics | null {
  const candidateNs = [12, 14, 16, 18];
  const rotations: Array<[number, [Pt, Pt, Pt, Pt]]> = [
    [0, [quad[0], quad[1], quad[2], quad[3]]],
    [90, [quad[3], quad[0], quad[1], quad[2]]],
    [180, [quad[2], quad[3], quad[0], quad[1]]],
    [270, [quad[1], quad[2], quad[3], quad[0]]],
  ];

  for (const gridN of candidateNs) {
    const layout = buildOpticalGridLayout(gridN);
    for (const [rotDeg, rQuad] of rotations) {
      const H = computeHomography(
        [
          { x: 0, y: 0 },
          { x: 1, y: 0 },
          { x: 1, y: 1 },
          { x: 0, y: 1 },
        ],
        rQuad,
      );
      if (!H) continue;

      // Verify all 4 asymmetric fiducials at normalized grid centers:
      // TL = (1.5/N, 1.5/N), TR = ((N-1.5)/N, 1.5/N), BL = (1.5/N, (N-1.5)/N), BR = ((N-1.5)/N, (N-1.5)/N)
      const cA = 1.5 / gridN;
      const cB = (gridN - 1.5) / gridN;
      const anchorUVs: Array<[number, number, boolean]> = [
        [cA, cA, false],
        [cB, cA, false],
        [cA, cB, false],
        [cB, cB, true],
      ];

      let anchorsOk = 0;
      let blackSum = 0;
      let whiteSum = 0;
      const topSpan = Math.hypot(rQuad[1].x - rQuad[0].x, rQuad[1].y - rQuad[0].y);
      const cellPx = topSpan / gridN;
      if (cellPx < 2.2) continue;

      for (const [u, v, expectInv] of anchorUVs) {
        const pt = applyHomography(H, u, v);
        const sc = scoreFiducialAt(luma, w, h, pt.x, pt.y, cellPx);
        if (sc.matched && sc.inverted === expectInv) {
          anchorsOk++;
          blackSum += sc.blackRef;
          whiteSum += sc.whiteRef;
        }
      }
      if (anchorsOk < 4) continue;

      // Dynamic black/white calibration from the 4 locked fiducials!
      const blackRef = blackSum / 4;
      const whiteRef = whiteSum / 4;
      const dynSpan = Math.max(40, whiteRef - blackRef);

      // Sample center 3x3 pixel average of every data cell and quantize to 2-bit level (0..3)
      const symbols = new Uint8Array(layout.dataPositions.length);
      for (let i = 0; i < layout.dataPositions.length; i++) {
        const [col, row] = layout.dataPositions[i];
        const pt = applyHomography(H, (col + 0.5) / gridN, (row + 0.5) / gridN);
        const rawL = sample3x3Luma(luma, w, h, pt.x, pt.y);
        const norm = (rawL - blackRef) / dynSpan;
        // 4 maximally separated luminance thresholds at 1/6, 3/6, 5/6
        const level = norm < 0.167 ? 0 : norm < 0.5 ? 1 : norm < 0.833 ? 2 : 3;
        symbols[i] = level;
      }

      // Reassemble framed bytes [totalBytes, parityBytes, ...codeword]
      const byteCount = Math.floor(symbols.length / 4);
      const allBytes = new Uint8Array(byteCount);
      for (let i = 0; i < byteCount; i++) {
        allBytes[i] =
          ((symbols[i * 4 + 0] & 3) << 6) |
          ((symbols[i * 4 + 1] & 3) << 4) |
          ((symbols[i * 4 + 2] & 3) << 2) |
          (symbols[i * 4 + 3] & 3);
      }

      const cwLen = allBytes[0];
      const parityBytes = allBytes[1];
      if (cwLen < 8 || cwLen > byteCount - 2 || parityBytes < 2 || parityBytes >= cwLen) {
        continue;
      }

      const codeword = allBytes.slice(2, 2 + cwLen);
      const decoded = decodeOpticalPayload(codeword, parityBytes, schema);
      if (decoded) {
        return {
          ok: decoded.schemaMatched,
          tier: 'optical-codec',
          recipe: decoded.schemaMatched ? decoded.recipe : null,
          tuning: decoded.schemaMatched ? decoded.tuning : null,
          anchorsLocked: 4,
          correctedErrors: decoded.correctedErrors,
          schemaFingerprint: formatSchemaFingerprint(decoded.schemaFingerprint),
          schemaMatched: decoded.schemaMatched,
          rotationDeg: rotDeg,
          gridN,
          error: decoded.schemaMatched
            ? undefined
            : `Schema fingerprint ${formatSchemaFingerprint(decoded.schemaFingerprint)} does not match active rulebook.`,
        };
      }
    }
  }
  return null;
}

/**
 * Finds candidate dark-ring 3x3 finder patterns across the image using horizontal
 * 1:1:1 dark-bright-dark run-length scanning (fast, rotation & scale tolerant).
 */
function findDarkRingAnchors(luma: Float32Array, w: number, h: number): AnchorCandidate[] {
  const raw: AnchorCandidate[] = [];
  const stepY = Math.max(1, Math.floor(h / 260));

  for (let y = 3; y < h - 3; y += stepY) {
    const rowOff = y * w;
    // Compute local row min/max
    let rMin = 255;
    let rMax = 0;
    for (let x = 0; x < w; x += 2) {
      const v = luma[rowOff + x];
      if (v < rMin) rMin = v;
      if (v > rMax) rMax = v;
    }
    if (rMax - rMin < 70) continue;
    const thresh = (rMin + rMax) * 0.5;

    // Scan horizontal runs: dark(r1) - light(r2) - dark(r3) where r1 ≈ r2 ≈ r3
    let x = 0;
    while (x < w - 6) {
      // Skip light
      while (x < w && luma[rowOff + x] >= thresh) x++;
      const d1Start = x;
      while (x < w && luma[rowOff + x] < thresh) x++;
      const d1 = x - d1Start;
      if (d1 < 2 || d1 > w * 0.14) continue;

      const lStart = x;
      while (x < w && luma[rowOff + x] >= thresh) x++;
      const lLen = x - lStart;
      if (lLen < 2 || lLen > d1 * 2.1 || lLen < d1 * 0.45) {
        x = lStart;
        continue;
      }

      const d2Start = x;
      while (x < w && luma[rowOff + x] < thresh) x++;
      const d2 = x - d2Start;
      if (d2 < 2 || d2 > lLen * 2.1 || d2 < lLen * 0.45) {
        x = d2Start;
        continue;
      }

      const cellPx = (d1 + lLen + d2) / 3;
      const cx = lStart + lLen * 0.5;
      // Verify vertical 1:1:1 dark-light-dark symmetry around (cx, y)
      const topL = sample3x3Luma(luma, w, h, cx, y - cellPx);
      const midL = sample3x3Luma(luma, w, h, cx, y);
      const botL = sample3x3Luma(luma, w, h, cx, y + cellPx);
      if (midL - topL > 65 && midL - botL > 65) {
        const sc = scoreFiducialAt(luma, w, h, cx, y, cellPx);
        if (sc.matched && !sc.inverted) {
          raw.push({ cx, cy: y, cellPx, inverted: false, contrast: sc.contrast });
        }
      }
      x = d2Start;
    }
  }

  // Cluster nearby detections into clean unique centers
  const merged: AnchorCandidate[] = [];
  for (const cand of raw) {
    let found = false;
    for (const m of merged) {
      if (Math.hypot(cand.cx - m.cx, cand.cy - m.cy) < Math.max(8, m.cellPx * 1.6)) {
        // Weighted running average favoring higher contrast
        if (cand.contrast > m.contrast) {
          m.cx = (m.cx + cand.cx * 2) / 3;
          m.cy = (m.cy + cand.cy * 2) / 3;
          m.cellPx = (m.cellPx + cand.cellPx * 2) / 3;
          m.contrast = cand.contrast;
        }
        found = true;
        break;
      }
    }
    if (!found) merged.push({ ...cand });
  }

  // Sort strongest contrast first, cap to 28 candidates for fast triangle matching
  merged.sort((a, b) => b.contrast - a.contrast);
  return merged.slice(0, 28);
}

/**
 * Main Tier-A Computer-Vision Decoder entry point.
 * Accepts an ImageData (already normalized to <= 1100px) and locates any closed-system
 * 2-bit luminance optical grid embedded anywhere inside the screenshot.
 */
export function decodeOpticalGridFromImageData(
  imgData: ImageData,
  schema: OpticalSchema = DEFAULT_ONAROOM_SCHEMA,
): OpticalGridDecodeDiagnostics {
  const { width: w, height: h, data } = imgData;
  const luma = new Float32Array(w * h);
  for (let i = 0, p = 0; i < luma.length; i++, p += 4) {
    luma[i] = 0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2];
  }

  // Fast Path 1: Direct known-frame check (for clean cropped Receipt Strips or standalone cards)
  const anchors = findDarkRingAnchors(luma, w, h);

  // Try matching triples of dark-ring anchors (TL, TR, BL) forming a ~right-angled isosceles corner
  const candidateNs = [12, 14, 16, 18, 20];
  for (let i = 0; i < anchors.length; i++) {
    for (let j = i + 1; j < anchors.length; j++) {
      for (let k = j + 1; k < anchors.length; k++) {
        const pts = [anchors[i], anchors[j], anchors[k]];
        // Test each of the 3 as the corner vertex (TL)
        for (let pivot = 0; pivot < 3; pivot++) {
          const A = pts[pivot];
          const B = pts[(pivot + 1) % 3];
          const C = pts[(pivot + 2) % 3];
          const v1x = B.cx - A.cx;
          const v1y = B.cy - A.cy;
          const v2x = C.cx - A.cx;
          const v2y = C.cy - A.cy;
          const len1 = Math.hypot(v1x, v1y);
          const len2 = Math.hypot(v2x, v2y);
          if (len1 < 24 || len2 < 24) continue;
          const ratio = len1 / len2;
          if (ratio < 0.78 || ratio > 1.28) continue;

          // Angle near 90 deg (allow moderate perspective skew)
          const cosAng = (v1x * v2x + v1y * v2y) / (len1 * len2);
          if (Math.abs(cosAng) > 0.26) continue;

          // Ensure clockwise ordering: cross(AB, AC) > 0 means B is TR and C is BL
          const cross = v1x * v2y - v1y * v2x;
          const TR = cross > 0 ? B : C;
          const BL = cross > 0 ? C : B;
          const TL = A;

          // Predict 4th corner (BR = TR + BL - TL) and verify it is the inverted anchor
          const BR: Pt = { x: TR.cx + BL.cx - TL.cx, y: TR.cy + BL.cy - TL.cy };
          const avgCell = (TL.cellPx + TR.cellPx + BL.cellPx) / 3;
          const brScore = scoreFiducialAt(luma, w, h, BR.x, BR.y, avgCell);
          if (!brScore.matched || !brScore.inverted) continue;

          // Extrapolate from anchor centers [1.5 .. N-1.5] outward to full grid corners [0 .. N]
          for (const gridN of candidateNs) {
            const spanUnits = gridN - 3;
            const estSpanPx = spanUnits * avgCell;
            const actualSpanPx = (len1 + len2) * 0.5;
            if (Math.abs(estSpanPx - actualSpanPx) / actualSpanPx > 0.24) continue;

            const pad = 1.5 / spanUnits;
            const ux = TR.cx - TL.cx;
            const uy = TR.cy - TL.cy;
            const vx = BL.cx - TL.cx;
            const vy = BL.cy - TL.cy;

            const outerTL: Pt = { x: TL.cx - ux * pad - vx * pad, y: TL.cy - uy * pad - vy * pad };
            const outerTR: Pt = { x: TR.cx + ux * pad - vx * pad, y: TR.cy + uy * pad - vy * pad };
            const outerBL: Pt = { x: BL.cx - ux * pad + vx * pad, y: BL.cy - uy * pad + vy * pad };
            const outerBR: Pt = { x: BR.x + ux * pad + vx * pad, y: BR.y + uy * pad + vy * pad };

            const res = tryDecodeQuad(luma, w, h, [outerTL, outerTR, outerBR, outerBL], schema);
            if (res) return res;
          }
        }
      }
    }
  }

  return {
    ok: false,
    tier: 'optical-codec',
    recipe: null,
    tuning: null,
    anchorsLocked: Math.min(3, anchors.length),
    correctedErrors: 0,
    schemaFingerprint: null,
    schemaMatched: false,
    rotationDeg: 0,
    gridN: 0,
    error: 'No closed-system optical fiducials found in image.',
  };
}

export async function loadImageToImageData(
  source: File | Blob | HTMLImageElement | HTMLCanvasElement,
  maxDim = 1100,
): Promise<ImageData> {
  if (source instanceof HTMLCanvasElement) {
    const scale = Math.min(1, maxDim / Math.max(source.width, source.height));
    const w = Math.max(32, Math.round(source.width * scale));
    const h = Math.max(32, Math.round(source.height * scale));
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d', { willReadFrequently: true })!;
    ctx.drawImage(source, 0, 0, w, h);
    return ctx.getImageData(0, 0, w, h);
  }

  let img: HTMLImageElement;
  let revokeUrl: string | null = null;
  if (source instanceof HTMLImageElement) {
    img = source;
  } else {
    revokeUrl = URL.createObjectURL(source);
    img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not decode image file.'));
      el.src = revokeUrl!;
    });
  }

  try {
    const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.max(32, Math.round(img.naturalWidth * scale));
    const h = Math.max(32, Math.round(img.naturalHeight * scale));
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d', { willReadFrequently: true })!;
    ctx.drawImage(img, 0, 0, w, h);
    return ctx.getImageData(0, 0, w, h);
  } finally {
    if (revokeUrl) URL.revokeObjectURL(revokeUrl);
  }
}
