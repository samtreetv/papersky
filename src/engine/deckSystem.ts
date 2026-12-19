// Unified Deck Recipe System:
// Clean 3-Layer Visual Architecture (Structural Engine × Detached Color Palette × Live Optical Lens)
// + 4 Video-Game World Maps (Virginia, Masada, Nest, Rock-It)
// + Compact 56-bit Binary / URL / Deck Code Serialization for Shareable Rooms & Persian Rug Cards.

import type { WeatherMode } from '../data/virginiaTrees';
import type { PaperSkyVisualStyle } from './paperSky/CardAtlasShader';
import type { PhysicsProfileId } from './paperSky/physicsProfiles';
import type {
  AsciiGlyphSetId,
  MotionFxMode,
  VisualFilterSettings,
  VisualFilterStyle,
} from './visualFilters';

export type StructuralEngineId =
  | 'pixel'
  | 'ink'
  | 'oil'
  | 'halftone'
  | 'risograph'
  | 'ukiyoe'
  | 'mondrian'
  | 'blueprint';

export type ColorPaletteId =
  | 'natural'
  | 'dmg01'
  | 'mac1bit'
  | 'pico8'
  | 'cyanotype'
  | 'thermal'
  | 'mono'
  | 'gold'
  | 'cobalt'
  | 'riso';

export type OpticalLensId = 'natural' | 'ascii' | 'dots' | 'grain' | 'scan' | 'stipple';

export type WorldMapId = 'virginia' | 'masada' | 'nest' | 'rock-it';

export type DeckPathwaySlot = 0 | 1 | 2 | 3 | 4 | 5;

export interface StructuralEngineMeta {
  id: StructuralEngineId;
  code: string;
  label: string;
  shortLabel: string;
  note: string;
  swatch: string;
  ink: string;
  rugMedallion: 'diamond' | 'octagon' | 'floral' | 'rosette' | 'lozenge' | 'crest' | 'lattice' | 'compass';
}

export const STRUCTURAL_ENGINES: StructuralEngineMeta[] = [
  {
    id: 'pixel',
    code: '01',
    label: 'Pixel Stack',
    shortLabel: 'Pixel',
    note: 'Sprite-stacked slices with ordered Bayer dithering',
    swatch: '#7bb5dd',
    ink: '#122030',
    rugMedallion: 'diamond',
  },
  {
    id: 'ink',
    code: '02',
    label: 'Ink Vellum',
    shortLabel: 'Ink',
    note: 'Archival diagonal hatching with crisp ink contours',
    swatch: '#e8e3d7',
    ink: '#181a1f',
    rugMedallion: 'octagon',
  },
  {
    id: 'oil',
    code: '03',
    label: '3D Oil Impasto',
    shortLabel: 'Oil',
    note: 'Directional painterly strokes and gilded glaze',
    swatch: '#e4a74b',
    ink: '#1f160c',
    rugMedallion: 'floral',
  },
  {
    id: 'halftone',
    code: '04',
    label: 'Halftone Print',
    shortLabel: 'Halftone',
    note: '30-degree rotated dot screen with ink edge lift',
    swatch: '#ef6b57',
    ink: '#1a1414',
    rugMedallion: 'rosette',
  },
  {
    id: 'risograph',
    code: '05',
    label: 'Risograph 2-Drum',
    shortLabel: 'Riso',
    note: 'Dual-drum offset soy screens with split angles',
    swatch: '#ff5d63',
    ink: '#0f2d30',
    rugMedallion: 'lozenge',
  },
  {
    id: 'ukiyoe',
    code: '06',
    label: 'Ukiyo-e Woodblock',
    shortLabel: 'Woodblock',
    note: 'Flat mineral banding, sumi outlines, and cedar grain',
    swatch: '#2d527c',
    ink: '#f1e7cf',
    rugMedallion: 'crest',
  },
  {
    id: 'mondrian',
    code: '07',
    label: 'Mondrian Lattice',
    shortLabel: 'Lattice',
    note: 'Rectilinear grid subdivision with black mullions',
    swatch: '#d62b2b',
    ink: '#f7f4ec',
    rugMedallion: 'lattice',
  },
  {
    id: 'blueprint',
    code: '08',
    label: 'Architectural Plate',
    shortLabel: 'Drafting',
    note: 'Drafting grid and precision contour linework',
    swatch: '#2f65b8',
    ink: '#eef6ff',
    rugMedallion: 'compass',
  },
];

export interface ColorPaletteMeta {
  id: ColorPaletteId;
  index: number;
  code: string;
  label: string;
  shortLabel: string;
  note: string;
  /** Four thread colors woven into the Persian Rug Deck Card: [deep, mid, accent, ivory] */
  threads: [string, string, string, string];
  dark: boolean;
}

export const COLOR_PALETTES: ColorPaletteMeta[] = [
  {
    id: 'natural',
    index: 0,
    code: 'P0',
    label: 'Natural Sky',
    shortLabel: 'Natural',
    note: 'Unaltered sunlit scene pigments',
    threads: ['#18344c', '#5d9ec9', '#c92a2a', '#f5efe2'],
    dark: false,
  },
  {
    id: 'dmg01',
    index: 1,
    code: 'P1',
    label: 'DMG-01 Olive',
    shortLabel: 'DMG-01',
    note: '4-tone olive handheld LCD matrix',
    threads: ['#0f380f', '#306230', '#8bac0f', '#cadc9f'],
    dark: false,
  },
  {
    id: 'mac1bit',
    index: 2,
    code: 'P2',
    label: '1-Bit Ivory',
    shortLabel: '1-Bit',
    note: 'Pure 2-value ink and parchment dither',
    threads: ['#121316', '#3d4048', '#8d9096', '#f6f2e7'],
    dark: false,
  },
  {
    id: 'pico8',
    index: 3,
    code: 'P3',
    label: 'PICO-8 Fantasy',
    shortLabel: 'PICO-8',
    note: '16-color indexed fantasy console gamut',
    threads: ['#1d2b53', '#29adff', '#ff004d', '#fff1e8'],
    dark: true,
  },
  {
    id: 'cyanotype',
    index: 4,
    code: 'P4',
    label: 'Cyanotype Blue',
    shortLabel: 'Cyanotype',
    note: 'Prussian cobalt wash with white drafting lines',
    threads: ['#0c2052', '#1f53a4', '#69b4ff', '#eef7ff'],
    dark: true,
  },
  {
    id: 'thermal',
    index: 5,
    code: 'P5',
    label: 'Thermal Spectrum',
    shortLabel: 'Thermal',
    note: '5-stop scientific infrared luminance map',
    threads: ['#120e38', '#7c1c85', '#ff5a26', '#fff4cc'],
    dark: true,
  },
  {
    id: 'mono',
    index: 6,
    code: 'P6',
    label: 'Silver Mono',
    shortLabel: 'Mono',
    note: 'Archival silver-gelatin tonal scale',
    threads: ['#14161a', '#555b66', '#a7aeb8', '#f3f4f6'],
    dark: true,
  },
  {
    id: 'gold',
    index: 7,
    code: 'P7',
    label: 'Gilded Gold',
    shortLabel: 'Gold',
    note: 'Warm sunlit ochre and bronze illumination',
    threads: ['#2a1b0b', '#9e6821', '#eab34b', '#fff2cc'],
    dark: true,
  },
  {
    id: 'cobalt',
    index: 8,
    code: 'P8',
    label: 'Cobalt Wash',
    shortLabel: 'Cobalt',
    note: 'Deep twilight sapphire phosphor tone',
    threads: ['#0c1a3c', '#2458b8', '#73b3ff', '#e5f2ff'],
    dark: true,
  },
  {
    id: 'riso',
    index: 9,
    code: 'P9',
    label: 'Coral & Teal',
    shortLabel: 'Riso Duo',
    note: 'Fluorescent coral and deep teal overprint',
    threads: ['#0e383d', '#1d6f73', '#ff5a5f', '#f7f0e2'],
    dark: false,
  },
];

export function paletteToIndex(id: ColorPaletteId | undefined): number {
  const found = COLOR_PALETTES.find((p) => p.id === id);
  return found ? found.index : 0;
}

export function getColorPaletteMeta(id: ColorPaletteId | undefined): ColorPaletteMeta {
  return COLOR_PALETTES.find((p) => p.id === id) ?? COLOR_PALETTES[0];
}

export function getStructuralEngineMeta(id: PaperSkyVisualStyle | StructuralEngineId): StructuralEngineMeta {
  return STRUCTURAL_ENGINES.find((e) => e.id === id) ?? STRUCTURAL_ENGINES[0];
}

export interface OpticalLensMeta {
  id: OpticalLensId;
  shortLabel: string;
  label: string;
  note: string;
}

export const OPTICAL_LENSES: OpticalLensMeta[] = [
  { id: 'natural', shortLabel: 'Raw', label: 'Raw Camera', note: 'Clean optical pass with live tone & bloom' },
  { id: 'ascii', shortLabel: 'ASCII', label: 'ASCII Glyph', note: 'Luminous character ramp over live 3D depth' },
  { id: 'dots', shortLabel: 'Dots', label: 'Bayer Dots', note: 'Ordered 4×4 halftone dot screen' },
  { id: 'grain', shortLabel: 'Grain', label: 'Film Grain', note: 'Stochastic silver-halide film specks' },
  { id: 'scan', shortLabel: 'CRT', label: 'CRT Scanlines', note: 'Phosphor scanline & aperture shimmer' },
];

export interface WorldMapMeta {
  id: WorldMapId;
  code: string;
  name: string;
  element: 'Land' | 'Water' | 'Sky' | 'Space';
  subtitle: string;
  defaultTime: number;
  defaultWeather: WeatherMode;
  defaultWind: number;
  accentHex: string;
  skyHex: string;
  rugMotif: 'trees' | 'waves' | 'wings' | 'orbits';
}

export const WORLD_MAPS: WorldMapMeta[] = [
  {
    id: 'virginia',
    code: 'M1',
    name: 'Virginia',
    element: 'Land',
    subtitle: 'Blue Ridge botanical clearing with sunlit canopy and gentle wind',
    defaultTime: 11.4,
    defaultWeather: 'clear',
    defaultWind: 0.34,
    accentHex: '#6cb882',
    skyHex: '#82bce0',
    rugMotif: 'trees',
  },
  {
    id: 'masada',
    code: 'M2',
    name: 'Masada',
    element: 'Water',
    subtitle: 'Sun-baked stone plateau overlooking a shimmering reflective basin',
    defaultTime: 16.8,
    defaultWeather: 'mist',
    defaultWind: 0.42,
    accentHex: '#d98a5b',
    skyHex: '#7cb5c9',
    rugMotif: 'waves',
  },
  {
    id: 'nest',
    code: 'M3',
    name: 'Nest',
    element: 'Sky',
    subtitle: 'High-altitude woven timber eyrie with sweeping bird-POV cloud currents',
    defaultTime: 9.2,
    defaultWeather: 'clear',
    defaultWind: 0.62,
    accentHex: '#d8b46a',
    skyHex: '#a3cde6',
    rugMotif: 'wings',
  },
  {
    id: 'rock-it',
    code: 'M4',
    name: 'Rock-It',
    element: 'Space',
    subtitle: 'Suspended monolith platform in deep starfield orbit above a turning horizon',
    defaultTime: 22.8,
    defaultWeather: 'clear',
    defaultWind: 0.18,
    accentHex: '#8b9cff',
    skyHex: '#101528',
    rugMotif: 'orbits',
  },
];

export function getWorldMapMeta(id: WorldMapId): WorldMapMeta {
  return WORLD_MAPS.find((m) => m.id === id) ?? WORLD_MAPS[0];
}

export interface DeckPathwayStationMeta {
  slot: DeckPathwaySlot;
  rank: string;
  suit: '♠' | '♥' | '♦' | '♣';
  title: string;
  shortTitle: string;
  prompt: string;
}

export const DECK_PATHWAY_STATIONS: DeckPathwayStationMeta[] = [
  {
    slot: 0,
    rank: 'A',
    suit: '♠',
    title: 'Visual Engine',
    shortTitle: 'Engine',
    prompt: 'Choose how surfaces, strokes, and geometry are drawn',
  },
  {
    slot: 1,
    rank: '2',
    suit: '♥',
    title: 'Color Palette',
    shortTitle: 'Palette',
    prompt: 'Detach pigment & color gamut independently from engine',
  },
  {
    slot: 2,
    rank: '3',
    suit: '♣',
    title: 'Optical Lens',
    shortTitle: 'Lens',
    prompt: 'Sculpt live ASCII, grain, scanlines, tone, and bloom',
  },
  {
    slot: 3,
    rank: '4',
    suit: '♦',
    title: 'World Map',
    shortTitle: 'Map',
    prompt: 'Pick the destination world: Virginia, Masada, Nest, or Rock-It',
  },
  {
    slot: 4,
    rank: '5',
    suit: '♠',
    title: 'Weather & Sky',
    shortTitle: 'Sky',
    prompt: 'Dial daylight hour, weather particles, and wind drift',
  },
  {
    slot: 5,
    rank: '6',
    suit: '♥',
    title: 'Physics & Sound',
    shortTitle: 'Feel',
    prompt: 'Tune glide feel, angelic wake, and spatial soundscape',
  },
];

export interface DeckRecipe {
  engine: StructuralEngineId;
  palette: ColorPaletteId;
  lens: OpticalLensId;
  glyphSet: AsciiGlyphSetId;
  density: number; // 0..1
  glow: number; // 0..1
  exposure: number; // -2..2
  contrast: number; // 0.5..2.5
  invert: boolean;
  motion: MotionFxMode;
  worldMap: WorldMapId;
  timeOfDay: number; // 0..24
  weather: WeatherMode;
  wind: number; // 0..1
  physicsProfile: PhysicsProfileId;
  soundEnabled: boolean;
}

export const DEFAULT_DECK_RECIPE: DeckRecipe = {
  engine: 'pixel',
  palette: 'natural',
  lens: 'natural',
  glyphSet: 'classic',
  density: 0.58,
  glow: 0.35,
  exposure: 0,
  contrast: 1.0,
  invert: false,
  motion: 'none',
  worldMap: 'virginia',
  timeOfDay: 11.4,
  weather: 'clear',
  wind: 0.34,
  physicsProfile: 'glide',
  soundEnabled: false,
};

const ENGINE_IDS: StructuralEngineId[] = STRUCTURAL_ENGINES.map((e) => e.id);
const PALETTE_IDS: ColorPaletteId[] = COLOR_PALETTES.map((p) => p.id);
const LENS_IDS: OpticalLensId[] = ['natural', 'ascii', 'dots', 'grain', 'scan', 'stipple'];
const GLYPH_IDS: AsciiGlyphSetId[] = ['classic', 'fine', 'blocks', 'binary', 'katakana', 'kanji'];
const MOTION_IDS: MotionFxMode[] = ['none', 'pulse', 'shimmer', 'reveal', 'push'];
const MAP_IDS: WorldMapId[] = ['virginia', 'masada', 'nest', 'rock-it'];
const WEATHER_IDS: WeatherMode[] = ['clear', 'mist', 'rain', 'snow'];
const PHYSICS_IDS: PhysicsProfileId[] = ['glide', 'arcade', 'moon', 'skate'];

export function normalizeStructuralEngine(style: PaperSkyVisualStyle): StructuralEngineId {
  if ((ENGINE_IDS as string[]).includes(style)) {
    return style as StructuralEngineId;
  }
  return 'pixel';
}

export function normalizeOpticalLens(style: VisualFilterStyle): OpticalLensId {
  if ((LENS_IDS as string[]).includes(style)) {
    return style as OpticalLensId;
  }
  return 'natural';
}

/**
 * Packs a DeckRecipe into a deterministic 56-bit (7-byte) binary payload:
 * Bytes 0..5 = settings, Byte 6 = 8-bit CRC/checksum for screenshot decoding verification.
 */
export function packDeckBytes(recipe: DeckRecipe): Uint8Array {
  const bytes = new Uint8Array(7);
  const eng = Math.max(0, ENGINE_IDS.indexOf(recipe.engine)) & 0x07; // 3 bits
  const pal = Math.max(0, PALETTE_IDS.indexOf(recipe.palette)) & 0x0f; // 4 bits
  const inv = recipe.invert ? 1 : 0; // 1 bit
  bytes[0] = (eng << 5) | (pal << 1) | inv;

  const lens = Math.max(0, LENS_IDS.indexOf(recipe.lens)) & 0x07; // 3 bits
  const glyph = Math.max(0, GLYPH_IDS.indexOf(recipe.glyphSet)) & 0x07; // 3 bits
  const map = Math.max(0, MAP_IDS.indexOf(recipe.worldMap)) & 0x03; // 2 bits
  bytes[1] = (lens << 5) | (glyph << 2) | map;

  const mot = Math.max(0, MOTION_IDS.indexOf(recipe.motion)) & 0x07; // 3 bits
  const wea = Math.max(0, WEATHER_IDS.indexOf(recipe.weather)) & 0x03; // 2 bits
  const phy = Math.max(0, PHYSICS_IDS.indexOf(recipe.physicsProfile)) & 0x03; // 2 bits
  const snd = recipe.soundEnabled ? 1 : 0; // 1 bit
  bytes[2] = (mot << 5) | (wea << 3) | (phy << 1) | snd;

  const densQ = Math.max(0, Math.min(15, Math.round(recipe.density * 15))) & 0x0f;
  const glowQ = Math.max(0, Math.min(15, Math.round(recipe.glow * 15))) & 0x0f;
  bytes[3] = (densQ << 4) | glowQ;

  const expQ = Math.max(0, Math.min(15, Math.round(((recipe.exposure + 2) / 4) * 15))) & 0x0f;
  const conQ = Math.max(0, Math.min(15, Math.round(((recipe.contrast - 0.5) / 2) * 15))) & 0x0f;
  bytes[4] = (expQ << 4) | conQ;

  const timeQ = Math.max(0, Math.min(15, Math.round((((recipe.timeOfDay % 24) + 24) % 24) / 24 * 15))) & 0x0f;
  const windQ = Math.max(0, Math.min(15, Math.round(recipe.wind * 15))) & 0x0f;
  bytes[5] = (timeQ << 4) | windQ;

  // Deterministic checksum mixing position + magic salt (0xA5)
  let crc = 0xa5;
  for (let i = 0; i < 6; i++) {
    crc = ((crc * 31) ^ (bytes[i] + i * 17)) & 0xff;
  }
  bytes[6] = crc;
  return bytes;
}

export function unpackDeckBytes(bytes: Uint8Array): DeckRecipe | null {
  if (bytes.length !== 7) return null;
  let crc = 0xa5;
  for (let i = 0; i < 6; i++) {
    crc = ((crc * 31) ^ (bytes[i] + i * 17)) & 0xff;
  }
  if (bytes[6] !== crc) return null;

  const engIdx = (bytes[0] >> 5) & 0x07;
  const palIdx = (bytes[0] >> 1) & 0x0f;
  const invert = (bytes[0] & 0x01) === 1;

  const lensIdx = (bytes[1] >> 5) & 0x07;
  const glyphIdx = (bytes[1] >> 2) & 0x07;
  const mapIdx = bytes[1] & 0x03;

  const motIdx = (bytes[2] >> 5) & 0x07;
  const weaIdx = (bytes[2] >> 3) & 0x03;
  const phyIdx = (bytes[2] >> 1) & 0x03;
  const soundEnabled = (bytes[2] & 0x01) === 1;

  const densQ = (bytes[3] >> 4) & 0x0f;
  const glowQ = bytes[3] & 0x0f;
  const expQ = (bytes[4] >> 4) & 0x0f;
  const conQ = bytes[4] & 0x0f;
  const timeQ = (bytes[5] >> 4) & 0x0f;
  const windQ = bytes[5] & 0x0f;

  return {
    engine: ENGINE_IDS[engIdx] ?? 'pixel',
    palette: PALETTE_IDS[palIdx] ?? 'natural',
    lens: LENS_IDS[lensIdx] ?? 'natural',
    glyphSet: GLYPH_IDS[glyphIdx] ?? 'classic',
    density: Number((densQ / 15).toFixed(2)),
    glow: Number((glowQ / 15).toFixed(2)),
    exposure: Number(((expQ / 15) * 4 - 2).toFixed(2)),
    contrast: Number((0.5 + (conQ / 15) * 2).toFixed(2)),
    invert,
    motion: MOTION_IDS[motIdx] ?? 'none',
    worldMap: MAP_IDS[mapIdx] ?? 'virginia',
    timeOfDay: Number(((timeQ / 15) * 24).toFixed(1)),
    weather: WEATHER_IDS[weaIdx] ?? 'clear',
    wind: Number((windQ / 15).toFixed(2)),
    physicsProfile: PHYSICS_IDS[phyIdx] ?? 'glide',
    soundEnabled,
  };
}

// Crockford-like readable base32 alphabet (no confusing I/L/O/U)
const B32 = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

/**
 * Produces a crisp 12-character grouped Deck Code (e.g. `4K8Q-9M2P-X7VT`)
 * representing the full 56-bit checksum-protected DeckRecipe.
 */
export function encodeDeckCode(recipe: DeckRecipe): string {
  const bytes = packDeckBytes(recipe);
  // 56 bits -> 12 base32 chars (60 bits capacity, 4 trailing zero bits)
  let bitBuf = 0;
  let bitLen = 0;
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    bitBuf = (bitBuf << 8) | bytes[i];
    bitLen += 8;
    while (bitLen >= 5) {
      bitLen -= 5;
      out += B32[(bitBuf >> bitLen) & 31];
    }
  }
  if (bitLen > 0) {
    out += B32[(bitBuf << (5 - bitLen)) & 31];
  }
  return `${out.slice(0, 4)}-${out.slice(4, 8)}-${out.slice(8, 12)}`;
}

export function decodeDeckCode(raw: string): DeckRecipe | null {
  const clean = raw
    .toUpperCase()
    .replace(/[^0-9A-Z]/g, '')
    .replace(/O/g, '0')
    .replace(/[IL]/g, '1');
  if (clean.length !== 12) return null;

  const bytes = new Uint8Array(7);
  let bitBuf = 0;
  let bitLen = 0;
  let byteIdx = 0;
  for (let i = 0; i < clean.length; i++) {
    const val = B32.indexOf(clean[i]);
    if (val < 0) return null;
    bitBuf = (bitBuf << 5) | val;
    bitLen += 5;
    if (bitLen >= 8 && byteIdx < 7) {
      bitLen -= 8;
      bytes[byteIdx++] = (bitBuf >> bitLen) & 0xff;
    }
  }
  return unpackDeckBytes(bytes);
}

export function buildRoomShareUrl(recipe: DeckRecipe, roomCode?: string | null): string {
  if (typeof window === 'undefined') return '';
  const url = new URL(window.location.href);
  url.search = '';
  url.hash = '';
  url.searchParams.set('deck', encodeDeckCode(recipe));
  if (roomCode && roomCode.trim()) {
    url.searchParams.set('room', roomCode.trim().toUpperCase());
  }
  return url.toString();
}

export function parseInitialRoomUrl(): { recipe: DeckRecipe; roomCode: string | null } | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  const deckParam = params.get('deck');
  if (!deckParam) return null;
  const decoded = decodeDeckCode(deckParam);
  if (!decoded) return null;
  const room = params.get('room')?.trim().toUpperCase() || null;
  return { recipe: decoded, roomCode: room };
}

export function extractDeckRecipeFromState(params: {
  paperSkyStyle: PaperSkyVisualStyle;
  visualFilter: VisualFilterSettings;
  worldMap: WorldMapId;
  timeOfDay: number;
  weather: WeatherMode;
  wind: number;
  physicsProfile: PhysicsProfileId;
  soundEnabled: boolean;
}): DeckRecipe {
  return {
    engine: normalizeStructuralEngine(params.paperSkyStyle),
    palette: params.visualFilter.palette ?? 'natural',
    lens: normalizeOpticalLens(params.visualFilter.style),
    glyphSet: params.visualFilter.glyphSet,
    density: params.visualFilter.density,
    glow: params.visualFilter.glow,
    exposure: params.visualFilter.exposure,
    contrast: params.visualFilter.contrast,
    invert: params.visualFilter.invert,
    motion: params.visualFilter.motion,
    worldMap: params.worldMap,
    timeOfDay: params.timeOfDay,
    weather: params.weather,
    wind: params.wind,
    physicsProfile: params.physicsProfile,
    soundEnabled: params.soundEnabled,
  };
}
