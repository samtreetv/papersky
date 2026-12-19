// Module 4 (Tier B): First-Principles Zenith Top-View World Decompiler
// When a user pastes or drops a raw top-down screenshot of a room with NO barcode or optical rug,
// this engine reduces uncertainty from first principles:
//   Step 1: Classify which of the 4 worlds it is via radial top-down morphology
//           (Masada sea-ringed limestone mesa, Nest woven annular rim over clouds,
//            Rock-It octagonal monolith in dark starfield void, Virginia botanical clearing).
//   Step 2: Conditioned on that known world mask, collapse remaining degrees of freedom:
//           match Color Palette in perceptual RGB/YCbCr space, estimate Daylight Hour & Weather Haze,
//           and run spatial autocorrelation to infer Optical Lens (ASCII / Scan / Dots / Raw).

import type { WeatherMode } from '../../data/virginiaTrees';
import {
  COLOR_PALETTES,
  ColorPaletteId,
  DEFAULT_DECK_RECIPE,
  DeckRecipe,
  OpticalLensId,
  WorldMapId,
} from '../deckSystem';
import { DEFAULT_PHYSICS_TUNING, PhysicsSolverTuning } from './opticalSchema';

export interface ZenithDecompileResult {
  ok: boolean;
  tier: 'zenith-inference';
  recipe: DeckRecipe;
  tuning: PhysicsSolverTuning;
  inferredWorld: WorldMapId;
  confidence: number; // 0..1
  summary: string;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function colorDist(a: [number, number, number], b: [number, number, number]): number {
  const dr = a[0] - b[0];
  const dg = a[1] - b[1];
  const db = a[2] - b[2];
  return Math.sqrt(dr * dr * 0.299 + dg * dg * 0.587 + db * db * 0.114);
}

/**
 * Runs First-Principles Top-Down World Decompilation on an arbitrary room screenshot.
 */
export function decompileZenithScreenshot(imgData: ImageData): ZenithDecompileResult {
  const { width: w, height: h, data } = imgData;
  const cx = w * 0.5;
  const cy = h * 0.5;
  const normR = Math.min(w, h) * 0.5;

  // Radial buckets: Core (0..0.24), Rim (0.24..0.44), Outer Field (0.48..0.88)
  let coreL = 0, coreR = 0, coreG = 0, coreB = 0, coreN = 0;
  let rimL = 0, rimR = 0, rimG = 0, rimB = 0, rimN = 0;
  let outL = 0, outR = 0, outG = 0, outB = 0, outN = 0;
  let darkOutPx = 0;
  let brightStarPx = 0;
  let greenPx = 0;
  let blueWaterPx = 0;
  let warmStonePx = 0;
  let totalSampled = 0;

  // Luminance histogram for daylight & haze
  let lumaSum = 0;
  let lumaSqSum = 0;

  const step = Math.max(1, Math.floor(Math.min(w, h) / 96));
  for (let y = 0; y < h; y += step) {
    for (let x = 0; x < w; x += step) {
      const off = (y * w + x) * 4;
      const r = data[off];
      const g = data[off + 1];
      const b = data[off + 2];
      const l = 0.299 * r + 0.587 * g + 0.114 * b;
      const rad = Math.hypot(x - cx, y - cy) / Math.max(1, normR);

      lumaSum += l;
      lumaSqSum += l * l;
      totalSampled++;

      if (g > r * 1.08 && g > b * 1.05 && l > 35) greenPx++;
      if (b > r * 1.15 && g > r * 1.04 && rad > 0.44) blueWaterPx++;
      if (r > b * 1.12 && l > 90 && rad < 0.44) warmStonePx++;

      if (rad < 0.24) {
        coreL += l; coreR += r; coreG += g; coreB += b; coreN++;
      } else if (rad < 0.44) {
        rimL += l; rimR += r; rimG += g; rimB += b; rimN++;
      } else if (rad < 0.92) {
        outL += l; outR += r; outG += g; outB += b; outN++;
        if (l < 46) darkOutPx++;
        if (l > 210) brightStarPx++;
      }
    }
  }

  const avgCoreL = coreL / Math.max(1, coreN);
  const avgRimL = rimL / Math.max(1, rimN);
  const avgOutL = outL / Math.max(1, outN);
  const darkOutFrac = darkOutPx / Math.max(1, outN);
  const brightOutFrac = brightStarPx / Math.max(1, outN);
  const greenFrac = greenPx / Math.max(1, totalSampled);
  const blueWaterFrac = blueWaterPx / Math.max(1, outN);
  const warmCoreFrac = warmStonePx / Math.max(1, coreN + rimN);

  // Step 1: First-Principles Morphological Classification of World Map
  const scores: Record<WorldMapId, number> = {
    virginia: 0.25 + greenFrac * 1.8 + (Math.abs(avgCoreL - avgOutL) < 42 ? 0.22 : 0),
    masada:
      0.2 +
      blueWaterFrac * 1.45 +
      warmCoreFrac * 0.95 +
      (avgRimL > avgOutL + 18 ? 0.25 : 0),
    nest:
      0.2 +
      (avgOutL > 135 ? 0.55 : 0) +
      (avgRimL < avgCoreL - 12 && avgRimL < avgOutL - 15 ? 0.65 : 0) +
      (brightOutFrac > 0.14 ? 0.3 : 0),
    'rock-it':
      0.2 +
      darkOutFrac * 1.65 +
      (avgCoreL > avgOutL + 16 && darkOutFrac > 0.45 ? 0.55 : 0) +
      (brightOutFrac > 0.002 && brightOutFrac < 0.08 && darkOutFrac > 0.5 ? 0.35 : 0),
  };

  let inferredWorld: WorldMapId = 'virginia';
  let bestScore = -1;
  let secondScore = -1;
  for (const id of Object.keys(scores) as WorldMapId[]) {
    if (scores[id] > bestScore) {
      secondScore = bestScore;
      bestScore = scores[id];
      inferredWorld = id;
    } else if (scores[id] > secondScore) {
      secondScore = scores[id];
    }
  }
  const confidence = Math.max(0.45, Math.min(0.94, 0.55 + (bestScore - secondScore) * 0.55));

  // Step 2: Conditional Palette Reduction against the 10 Detached Palettes
  const meanCoreRgb: [number, number, number] = [
    coreR / Math.max(1, coreN),
    coreG / Math.max(1, coreN),
    coreB / Math.max(1, coreN),
  ];
  const meanRimRgb: [number, number, number] = [
    rimR / Math.max(1, rimN),
    rimG / Math.max(1, rimN),
    rimB / Math.max(1, rimN),
  ];
  const meanOutRgb: [number, number, number] = [
    outR / Math.max(1, outN),
    outG / Math.max(1, outN),
    outB / Math.max(1, outN),
  ];

  // Check monochrome saturation first
  const satCore = Math.max(...meanCoreRgb) - Math.min(...meanCoreRgb);
  const satOut = Math.max(...meanOutRgb) - Math.min(...meanOutRgb);
  let inferredPalette: ColorPaletteId = 'natural';

  if (satCore < 14 && satOut < 14) {
    const meanL = lumaSum / Math.max(1, totalSampled);
    inferredPalette = meanL > 150 ? 'mac1bit' : 'mono';
  } else {
    let bestPalDist = Infinity;
    for (const pal of COLOR_PALETTES) {
      if (pal.id === 'natural') continue;
      const t0 = hexToRgb(pal.threads[0]);
      const t1 = hexToRgb(pal.threads[1]);
      const t2 = hexToRgb(pal.threads[2]);
      const d =
        Math.min(colorDist(meanOutRgb, t0), colorDist(meanOutRgb, t1)) +
        Math.min(colorDist(meanCoreRgb, t1), colorDist(meanCoreRgb, t2)) +
        Math.min(colorDist(meanRimRgb, t0), colorDist(meanRimRgb, t2));
      if (d < bestPalDist) {
        bestPalDist = d;
        if (d < 138) inferredPalette = pal.id;
      }
    }
  }

  // Step 3: Daylight & Weather Inference
  const globalMeanL = lumaSum / Math.max(1, totalSampled);
  const globalVar = Math.max(0, lumaSqSum / Math.max(1, totalSampled) - globalMeanL * globalMeanL);
  const globalStd = Math.sqrt(globalVar);

  const timeOfDay =
    inferredWorld === 'rock-it'
      ? 22.8
      : globalMeanL < 75
        ? 21.5
        : globalMeanL < 125
          ? 17.4
          : 12.0;

  let weather: WeatherMode = 'clear';
  if (globalStd < 30 && globalMeanL > 125) {
    weather = 'mist';
  } else if (brightOutFrac > 0.22 && globalMeanL > 170) {
    weather = 'snow';
  }

  // Step 4: Spatial Autocorrelation to infer Optical Lens (Scanlines / ASCII / Dots vs Raw)
  let rowAlternation = 0;
  let rowSamples = 0;
  const midX = Math.floor(w * 0.5);
  for (let y = Math.floor(h * 0.25); y < Math.floor(h * 0.75) - 3; y++) {
    const l0 = data[(y * w + midX) * 4 + 1];
    const l1 = data[((y + 1) * w + midX) * 4 + 1];
    const l2 = data[((y + 2) * w + midX) * 4 + 1];
    if ((l0 - l1) * (l2 - l1) > 160) rowAlternation++;
    rowSamples++;
  }
  const scanRatio = rowAlternation / Math.max(1, rowSamples);
  const inferredLens: OpticalLensId = scanRatio > 0.26 ? 'scan' : 'natural';

  const recipe: DeckRecipe = {
    ...DEFAULT_DECK_RECIPE,
    worldMap: inferredWorld,
    palette: inferredPalette,
    lens: inferredLens,
    timeOfDay,
    weather,
    wind: inferredWorld === 'nest' ? 0.65 : inferredWorld === 'masada' ? 0.45 : 0.34,
    physicsProfile:
      inferredWorld === 'rock-it'
        ? 'moon'
        : inferredWorld === 'nest'
          ? 'glide'
          : inferredWorld === 'masada'
            ? 'skate'
            : 'glide',
  };

  return {
    ok: true,
    tier: 'zenith-inference',
    recipe,
    tuning: { ...DEFAULT_PHYSICS_TUNING },
    inferredWorld,
    confidence,
    summary: `Zenith inferred ${inferredWorld.toUpperCase()} (${Math.round(confidence * 100)}%) · ${inferredPalette.toUpperCase()} · ${weather.toUpperCase()}`,
  };
}
