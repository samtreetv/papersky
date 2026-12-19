// D4N1A Edition — Core Information-System Data Model, 7-Node Visual Randomizer,
// 4 Central Card Tower Architectures, Call Priority Governor, and P2P Image Compressor.

import { ATLAS_COLS, ATLAS_ROWS, ONAROOM_MOODS, ONAROOM_STYLES } from '../onaroomPaperSkyLobby';
import { EMOTE_DECK } from '../paperSky/CardAtlasShader';
import type { PlaceableId } from '../../data/virginiaTrees';

export type D4n1aTowerId =
  | 'perimeter'
  | 'spire'
  | 'rotunda'
  | 'ziggurat'
  | 'cloister'
  | 'moebius'
  | 'crown';

export type D4n1aRingPattern = 'halo' | 'double' | 'spiral' | 'staggered';

export type D4n1aCardScale = 'S' | 'M' | 'L';

export const D4N1A_CARD_SCALE_MULT: Record<D4n1aCardScale, number> = {
  S: 0.72,
  M: 1.0,
  L: 1.42,
};

export type D4n1aAvatarMode = 'protagonist' | 'orb';

export type D4n1aSpriteResidentId =
  | 'giraffe'
  | 'chrome'
  | 'ranger'
  | 'cobalt'
  | 'crab'
  | 'bottles'
  | 'mori'
  | 'ollie'
  | 'pip'
  | 'bram'
  | 'kiki'
  | 'luma';

export interface D4n1aSpriteResidentSpec {
  id: D4n1aSpriteResidentId;
  name: string;
  role: string;
  bio: string;
  homeBehavior:
    | 'tree'
    | 'roots'
    | 'stones'
    | 'instrument'
    | 'rim'
    | 'lantern'
    | 'lounge'
    | 'ceremony'
    | 'moonhop'
    | 'patrol'
    | 'scuttle'
    | 'waddle';
  accentHex: string;
  triCost: number;
  manifestBytes: number;
}

export interface D4n1aPlacedResident {
  uid: string;
  residentId: D4n1aSpriteResidentId;
  seed: number;
}

export const D4N1A_SPRITE_RESIDENTS: D4n1aSpriteResidentSpec[] = [
  {
    id: 'giraffe',
    name: 'Silk Giraffe',
    role: 'Meadow Lounge VIP',
    bio: 'Plush spotted giraffe in black shades, cream bucket hat, and blush satin robe chilling by the cherry tree.',
    homeBehavior: 'lounge',
    accentHex: '#d8a898',
    triCost: 2,
    manifestBytes: 10,
  },
  {
    id: 'ranger',
    name: 'Sketch Ranger',
    role: 'Pencil-Ink Cosmonaut',
    bio: 'Chunky graphite-and-watercolor space explorer with a giant glass bubble helmet and bouncy moon-hops.',
    homeBehavior: 'moonhop',
    accentHex: '#5e768c',
    triCost: 2,
    manifestBytes: 10,
  },
  {
    id: 'chrome',
    name: 'Chrome Hood',
    role: 'Gallery Alchemist',
    bio: 'Midnight-cloaked figure wearing a crinkled silver-foil mirror mask, gliding calmly with a glass milk bottle.',
    homeBehavior: 'ceremony',
    accentHex: '#20242c',
    triCost: 2,
    manifestBytes: 10,
  },
  {
    id: 'cobalt',
    name: 'Cobalt Blaster',
    role: 'Blue Sky Automaton',
    bio: 'Electric cobalt-and-cyan helmeted bot with oversized boots and glowing orange arm-cannon patrolling the rim.',
    homeBehavior: 'patrol',
    accentHex: '#1c56d4',
    triCost: 2,
    manifestBytes: 10,
  },
  {
    id: 'crab',
    name: 'Crab Grump',
    role: 'Sideways Scuttler',
    bio: 'Scowling yellow square face tucked inside a wide-grinning crimson crab suit with giant googly eyestalks.',
    homeBehavior: 'scuttle',
    accentHex: '#d64538',
    triCost: 2,
    manifestBytes: 10,
  },
  {
    id: 'bottles',
    name: 'Bottle Duo',
    role: 'Refreshment Mascots',
    bio: 'Oversized hibiscus-blue and sparkling-green bottle costumes waddling cheerfully beside any clearing music.',
    homeBehavior: 'waddle',
    accentHex: '#2f966a',
    triCost: 2,
    manifestBytes: 10,
  },
  {
    id: 'mori',
    name: 'Mori',
    role: 'Blossom Botanist',
    bio: 'Straw hat and linen apron; tends the center cherry tree and gathers fallen pink petals.',
    homeBehavior: 'tree',
    accentHex: '#d46b90',
    triCost: 2,
    manifestBytes: 10,
  },
  {
    id: 'ollie',
    name: 'Ollie',
    role: 'Meadow Card Cat',
    bio: 'Tuxedo cat with curled tail; patrols tree roots and naps in sunlit dappled patches.',
    homeBehavior: 'roots',
    accentHex: '#232B3A',
    triCost: 2,
    manifestBytes: 10,
  },
  {
    id: 'pip',
    name: 'Pip',
    role: 'Paper Courier',
    bio: 'Cobalt cap and folded card satchel; walks the stepping stones inspecting active Chains.',
    homeBehavior: 'stones',
    accentHex: '#183A8A',
    triCost: 2,
    manifestBytes: 10,
  },
  {
    id: 'bram',
    name: 'Bram',
    role: 'Acoustic Tuner',
    bio: 'Dark waistcoat and brass tuning fork; gravitates toward any Piano, Harp, or Marimba placed in the room.',
    homeBehavior: 'instrument',
    accentHex: '#A86E1D',
    triCost: 2,
    manifestBytes: 10,
  },
  {
    id: 'kiki',
    name: 'Kiki',
    role: 'Sky Finch',
    bio: 'Small cobalt-and-blush crested bird hopping along the dressed limestone border and boulders.',
    homeBehavior: 'rim',
    accentHex: '#4a7ed6',
    triCost: 2,
    manifestBytes: 10,
  },
  {
    id: 'luma',
    name: 'Luma',
    role: 'Lantern Keeper',
    bio: 'Archival cream cloak carrying a warm paper lantern around the outer meadow terrace.',
    homeBehavior: 'lantern',
    accentHex: '#c88c1e',
    triCost: 2,
    manifestBytes: 10,
  },
];

export const DEFAULT_D4N1A_RESIDENTS: D4n1aPlacedResident[] = [
  { uid: 'res-giraffe-1', residentId: 'giraffe', seed: 42 },
  { uid: 'res-ranger-1', residentId: 'ranger', seed: 138 },
  { uid: 'res-chrome-1', residentId: 'chrome', seed: 256 },
  { uid: 'res-cobalt-1', residentId: 'cobalt', seed: 344 },
  { uid: 'res-crab-1', residentId: 'crab', seed: 491 },
  { uid: 'res-bottles-1', residentId: 'bottles', seed: 615 },
];

export const D4N1A_UNIFIED_CARD_COUNT = 36;

export type D4n1aChainToolId =
  | 'image-sheet'
  | 'youtube'
  | 'archive'
  | 'whiteboard'
  | 'smartboard'
  | 'pinboard'
  | 'chalkboard'
  | 'projector';

export type D4n1aVisualNodeKey =
  | 'styleIndex'
  | 'paletteIndex'
  | 'towerId'
  | 'ringPattern'
  | 'cardScale'
  | 'grain'
  | 'wave'
  | 'cardInkIndex';

export interface D4n1aVisualNodes {
  styleIndex: number; // 0..5 (ONAROOM_STYLES)
  paletteIndex: number; // 0..5 (ONAROOM_MOODS)
  towerId: D4n1aTowerId; // Unified 36-card formation (Perimeter default)
  ringPattern: D4n1aRingPattern; // Modulates Perimeter cadence & morph rhythm
  cardScale: D4n1aCardScale; // S / M / L card sizing
  grain: number; // 0..1
  wave: number; // 0..1
  cardInkIndex: number; // 0..4
  voiceSafe: boolean; // Strips shader load to flat matte silhouettes for max call reliability
  seed: number;
  locks: Partial<Record<D4n1aVisualNodeKey, boolean>>;
}

export interface D4n1aUploadedImage {
  id: string;
  name: string;
  dataUrl: string;
  originalKb: number;
  compressedKb: number;
  width: number;
  height: number;
  caption: string;
  uploadedAt: number;
}

export interface D4n1aPinItem {
  id: string;
  x: number; // 0..1 normalized board coords
  y: number; // 0..1
  text: string;
  pinColor: '#183A8A' | '#C93B2B' | '#1F7A52' | '#B47B1B';
  imageDataUrl?: string;
}

export interface D4n1aPinLink {
  id: string;
  fromId: string;
  toId: string;
  color: '#C93B2B' | '#183A8A';
}

export interface D4n1aArchiveItem {
  identifier: string;
  title: string;
  creator: string;
  mediatype: string;
  year: string;
}

export interface D4n1aChain {
  id: string;
  label: string;
  anchorAngle: number; // radians around central tower
  jumpSteps: number; // how many floating cards outward (3..8)
  pathPoints: [number, number, number][]; // world coords of persistent stepping cards
  activeTool: D4n1aChainToolId;
  notes: string;
  images: D4n1aUploadedImage[];
  youtubeUrl: string;
  youtubeId: string;
  archiveItem: D4n1aArchiveItem | null;
  pins: D4n1aPinItem[];
  pinLinks: D4n1aPinLink[];
  /** Compressed PNG/WebP dataURL snapshots of the 2D drawing boards for Receipts & P2P preview */
  boardSnapshots: Partial<Record<'image-sheet' | 'whiteboard' | 'smartboard' | 'chalkboard', string>>;
  createdAt: number;
}

export interface D4n1aDropInAsset {
  uid: string;
  assetId: PlaceableId;
  x: number;
  z: number;
  rotation: number;
  scale: number;
}

export type D4n1aFpsPolicy = 'auto' | '60' | '30' | '20' | '12' | '6' | 'paused';

export interface D4n1aWebRtcClarityStats {
  audioJitterMs: number;
  packetLossPct: number;
  rttMs: number;
  activeRelays: number;
  connectedPeers: number;
}

export interface D4n1aCallGovernorState {
  policy: D4n1aFpsPolicy;
  simulatedPeers: number; // active peer count (live peers + self, or preview count when idle)
  livePeersCount: number; // real connected WebRTC remote peers
  projectorActive: boolean;
  micActive: boolean;
  tierIndex: number; // 0:60fps, 1:30fps, 2:20fps, 3:12fps, 4:6fps, 5:0fps paused
  targetFps: number;
  renderPaused: boolean;
  pixelScaleCap: number;
  videoMaxKbps: number;
  videoMaxFps: number;
  audioKbps: number;
  lastFrameMs: number;
  audioJitterMs: number;
  packetLossPct: number;
  rttMs: number;
  tabHidden: boolean;
  statusLabel: string;
  clarityReason: string;
}

export const D4N1A_TOWERS: {
  id: D4n1aTowerId;
  label: string;
  shortLabel: string;
  tagline: string;
  cardCount: number;
}[] = [
  {
    id: 'perimeter',
    label: 'Perimeter Halo',
    shortLabel: 'Perimeter',
    tagline: 'Default open clearing ring — all 36 cards orbit the meadow rim and morph into any form',
    cardCount: D4N1A_UNIFIED_CARD_COUNT,
  },
  {
    id: 'spire',
    label: 'Spire Tower',
    shortLabel: 'Spire',
    tagline: 'All 36 cards sweep inward into a stacked 5-tier tapering obelisk',
    cardCount: D4N1A_UNIFIED_CARD_COUNT,
  },
  {
    id: 'rotunda',
    label: 'Rotunda Pavilion',
    shortLabel: 'Rotunda',
    tagline: 'Open neoclassical colonnade cylinder of upright cards with airy oculus crown',
    cardCount: D4N1A_UNIFIED_CARD_COUNT,
  },
  {
    id: 'ziggurat',
    label: 'Ziggurat Step',
    shortLabel: 'Ziggurat',
    tagline: 'Terraced four-sided architectural deck pyramid tapering toward zenith',
    cardCount: D4N1A_UNIFIED_CARD_COUNT,
  },
  {
    id: 'cloister',
    label: 'Archway Cloister',
    shortLabel: 'Cloister',
    tagline: 'Monumental intersecting twin card arches vaulting over the cherry tree',
    cardCount: D4N1A_UNIFIED_CARD_COUNT,
  },
  {
    id: 'moebius',
    label: 'Moebius Ribbon',
    shortLabel: 'Moebius',
    tagline: 'Continuous twisting loop of 36 cards suspended in an orbital Möbius band',
    cardCount: D4N1A_UNIFIED_CARD_COUNT,
  },
  {
    id: 'crown',
    label: 'Origami Crown',
    shortLabel: 'Crown',
    tagline: 'Faceted radial clerestory wings rising toward a hovering lantern apex',
    cardCount: D4N1A_UNIFIED_CARD_COUNT,
  },
];

export const D4N1A_RING_PATTERNS: { id: D4n1aRingPattern; label: string }[] = [
  { id: 'halo', label: 'Halo Ring' },
  { id: 'double', label: 'Double Tier' },
  { id: 'spiral', label: 'Ascending Spiral' },
  { id: 'staggered', label: 'Staggered Cadence' },
];

export const D4N1A_CARD_INKS: { index: number; label: string; hex: string }[] = [
  { index: 0, label: 'Cobalt Garamond', hex: '#183A8A' },
  { index: 1, label: 'Vermilion Stamp', hex: '#C93B2B' },
  { index: 2, label: 'Archival Slate', hex: '#232B3A' },
  { index: 3, label: 'Botanical Pine', hex: '#1E6146' },
  { index: 4, label: 'Ochre Draft', hex: '#A86E1D' },
];

export const D4N1A_CHAIN_TOOLS: {
  id: D4n1aChainToolId;
  label: string;
  shortLabel: string;
  summary: string;
}[] = [
  {
    id: 'image-sheet',
    label: 'Image & Paint Sheet',
    shortLabel: 'Images',
    summary: 'Upload compressed images, stamp notes, and sketch annotations',
  },
  {
    id: 'youtube',
    label: 'YouTube Embed',
    shortLabel: 'YouTube',
    summary: 'Privacy-enhanced video playback with shared room notes',
  },
  {
    id: 'archive',
    label: 'Internet Archive',
    shortLabel: 'Archive.org',
    summary: 'Live search and embed films, books, audio, and historical media',
  },
  {
    id: 'whiteboard',
    label: 'Whiteboard',
    shortLabel: 'Whiteboard',
    summary: 'Crisp white surface with thick dry-erase marker strokes and text',
  },
  {
    id: 'smartboard',
    label: 'Smartboard',
    shortLabel: 'Smartboard',
    summary: 'Structured grid canvas for frames, arrows, callouts, and photos',
  },
  {
    id: 'pinboard',
    label: 'Pinboard',
    shortLabel: 'Pinboard',
    summary: 'Draggable sticky notes connected by pins and red/cobalt strings',
  },
  {
    id: 'chalkboard',
    label: 'Chalkboard',
    shortLabel: 'Chalkboard',
    summary: 'Matte monochrome slate with textured chalk scribbles and dust',
  },
  {
    id: 'projector',
    label: 'Projector',
    shortLabel: 'Projector',
    summary: 'Bitrate-capped live screen share projected into the sky dock',
  },
];

export const DEFAULT_D4N1A_VISUALS: D4n1aVisualNodes = {
  styleIndex: 1, // Chromatic Stipple Mist
  paletteIndex: 0, // Paper Noon (crisp blue sky + bone paper)
  towerId: 'perimeter', // Unified 36-card deck defaults to open Perimeter Halo
  ringPattern: 'halo',
  cardScale: 'M',
  grain: 0.54,
  wave: 0.28,
  cardInkIndex: 0,
  voiceSafe: false,
  seed: 4102,
  locks: {},
};

/** Starts with JUST ONE Pink Flowering Cherry tree in the Drop-In Clearing */
export const DEFAULT_D4N1A_DROP_IN_ASSETS: D4n1aDropInAsset[] = [
  {
    uid: 'dropin-tree-1',
    assetId: 'cherry',
    x: 0,
    z: 0,
    rotation: 0.25,
    scale: 1.0,
  },
];

export type D4n1aLoadoutCategory = 'trees' | 'flora' | 'sound' | 'build';

export interface D4n1aLoadoutCatalogEntry {
  id: PlaceableId;
  category: D4n1aLoadoutCategory;
  role: 'Tree' | 'Flora' | 'Instrument' | 'Architecture' | 'Water';
  triCost: number;
  manifestBytes: number;
  howItWorks: string;
  acousticNote?: string;
}

export interface D4n1aAssetLibraryPack {
  id: string;
  name: string;
  tagline: string;
  categoryLabel: string;
  items: { assetId: PlaceableId; x: number; z: number; rotation: number; scale: number }[];
}

export const D4N1A_LOADOUT_CATEGORIES: { id: D4n1aLoadoutCategory; label: string }[] = [
  { id: 'trees', label: 'Trees' },
  { id: 'flora', label: 'Flora' },
  { id: 'sound', label: 'Sound' },
  { id: 'build', label: 'Build' },
];

/** Categorized Asset Library items exposed in D4N1A's Drop-In Loadout */
export const D4N1A_LOADOUT_CATALOG: D4n1aLoadoutCatalogEntry[] = [
  // Trees
  {
    id: 'cherry',
    category: 'trees',
    role: 'Tree',
    triCost: 420,
    manifestBytes: 24,
    howItWorks: 'Signature pink-blossom flowering tree at the clearing heart with layered sakura canopies and fallen petals.',
  },
  {
    id: 'redbud',
    category: 'trees',
    role: 'Tree',
    triCost: 390,
    manifestBytes: 24,
    howItWorks: 'Virginia Eastern Redbud bursting with deep magenta-rose spring clusters along graceful boughs.',
  },
  {
    id: 'dogwood',
    category: 'trees',
    role: 'Tree',
    triCost: 360,
    manifestBytes: 22,
    howItWorks: 'Blush-pink & ivory Flowering Dogwood framing the clearing edge with horizontal tiered blooms.',
  },
  {
    id: 'white-oak',
    category: 'trees',
    role: 'Tree',
    triCost: 410,
    manifestBytes: 24,
    howItWorks: 'Broad sunlit canopy oak anchoring a larger meadow gathering circle.',
  },
  {
    id: 'red-maple',
    category: 'trees',
    role: 'Tree',
    triCost: 380,
    manifestBytes: 24,
    howItWorks: 'Warm scarlet-copper landmark tree visible from outer card Chains.',
  },
  {
    id: 'pine',
    category: 'trees',
    role: 'Tree',
    triCost: 340,
    manifestBytes: 22,
    howItWorks: 'Tall evergreen Blue Ridge pine providing crisp vertical contrast beside blossom trees.',
  },
  // Flora
  {
    id: 'azalea',
    category: 'flora',
    role: 'Flora',
    triCost: 160,
    manifestBytes: 16,
    howItWorks: 'Low blooming pink-coral azalea mound softening the clearing stone border.',
  },
  {
    id: 'fern',
    category: 'flora',
    role: 'Flora',
    triCost: 110,
    manifestBytes: 14,
    howItWorks: 'Arching woodland fern rosette tucked beneath shaded tree roots.',
  },
  {
    id: 'wildflower',
    category: 'flora',
    role: 'Flora',
    triCost: 120,
    manifestBytes: 14,
    howItWorks: 'Meadow wildflower drift in buttercup, lavender, and blush tones.',
  },
  {
    id: 'switchgrass',
    category: 'flora',
    role: 'Flora',
    triCost: 130,
    manifestBytes: 14,
    howItWorks: 'Swaying ornamental grass plumes catching warm rim light along the terrace rim.',
  },
  // Sound / Instruments
  {
    id: 'upright-piano',
    category: 'sound',
    role: 'Instrument',
    triCost: 240,
    manifestBytes: 28,
    howItWorks: 'Walnut upright piano with ivory keybed and bench; click to sound warm felt-hammer chords.',
    acousticNote: 'Synthesizes felt-hammer upright piano harmonics via Web Audio.',
  },
  {
    id: 'concert-harp',
    category: 'sound',
    role: 'Instrument',
    triCost: 220,
    manifestBytes: 26,
    howItWorks: 'Arpeggiated spatial string instrument that grounds quiet conversation pauses.',
    acousticNote: 'Plucked resonant pentatonic harp voice.',
  },
  {
    id: 'marimba',
    category: 'sound',
    role: 'Instrument',
    triCost: 260,
    manifestBytes: 26,
    howItWorks: 'Rosewood bar percussion anchor with aluminum resonators for rhythmic room cues.',
    acousticNote: 'Mellow tuned wood-bar chime.',
  },
  {
    id: 'standing-cello',
    category: 'sound',
    role: 'Instrument',
    triCost: 180,
    manifestBytes: 24,
    howItWorks: 'Warm bowed spruce cello resting on its endpin; click for a resonant low fifth.',
    acousticNote: 'Bowed warm low string fifth.',
  },
  {
    id: 'modular-synth',
    category: 'sound',
    role: 'Instrument',
    triCost: 210,
    manifestBytes: 28,
    howItWorks: 'Tabletop walnut-cheek analog synthesizer rack for ambient sky pad swells.',
    acousticNote: 'Detuned warm analog chord pad.',
  },
  {
    id: 'singing-bowl',
    category: 'sound',
    role: 'Instrument',
    triCost: 140,
    manifestBytes: 20,
    howItWorks: 'Hammered bronze bell bowl on a cedar pedestal for call-start chimes.',
    acousticNote: 'Pure shimmering harmonic overtone bell.',
  },
  // Build / Architecture & Water
  {
    id: 'pergola',
    category: 'build',
    role: 'Architecture',
    triCost: 220,
    manifestBytes: 24,
    howItWorks: 'Cedar timber shade frame marking an architectural threshold beneath the sky tower.',
  },
  {
    id: 'bench',
    category: 'build',
    role: 'Architecture',
    triCost: 140,
    manifestBytes: 18,
    howItWorks: 'Hand-joined garden bench inviting quiet listening beneath the blossom canopy.',
  },
  {
    id: 'pond',
    category: 'build',
    role: 'Water',
    triCost: 260,
    manifestBytes: 24,
    howItWorks: 'Fieldstone water basin reflecting the sky palette with floating lily pads.',
  },
  {
    id: 'stone',
    category: 'build',
    role: 'Architecture',
    triCost: 90,
    manifestBytes: 14,
    howItWorks: 'Weathered Blue Ridge limestone boulder grounding meadow contours.',
  },
  {
    id: 'lantern',
    category: 'build',
    role: 'Architecture',
    triCost: 130,
    manifestBytes: 18,
    howItWorks: 'Warm low-glare iron lantern waypoint for dusk or Blueprint sessions.',
  },
  {
    id: 'fire-pit',
    category: 'build',
    role: 'Architecture',
    triCost: 210,
    manifestBytes: 22,
    howItWorks: 'Low circular stone hearth casting subtle amber warmth across the clearing.',
  },
];

/** Backwards-compatible alias used by Receipt Exporter */
export const D4N1A_CURATED_ASSET_GUIDE = D4N1A_LOADOUT_CATALOG;

/** Loadable Asset Library Packs for instant Drop-In Clearing staging */
export const D4N1A_ASSET_LIBRARIES: D4n1aAssetLibraryPack[] = [
  {
    id: 'single-blossom',
    name: 'Single Pink Blossom',
    tagline: 'Minimal baseline: one Yoshino Cherry in the sunlit meadow clearing.',
    categoryLabel: '1 item · Baseline',
    items: [{ assetId: 'cherry', x: 0, z: 0, rotation: 0.25, scale: 1.0 }],
  },
  {
    id: 'virginia-spring-grove',
    name: 'Virginia Pink Grove',
    tagline: 'Layered blossom canopy with Redbud, Dogwood, Azaleas, ferns, and boulders.',
    categoryLabel: '7 items · Botanical',
    items: [
      { assetId: 'cherry', x: 0, z: 0, rotation: 0.25, scale: 1.08 },
      { assetId: 'redbud', x: -7.4, z: -4.2, rotation: 1.1, scale: 0.94 },
      { assetId: 'dogwood', x: 7.2, z: -3.6, rotation: 2.3, scale: 0.9 },
      { assetId: 'azalea', x: -3.6, z: 3.8, rotation: 0.4, scale: 1.0 },
      { assetId: 'fern', x: 2.8, z: 2.4, rotation: 1.6, scale: 1.0 },
      { assetId: 'wildflower', x: -5.2, z: 1.2, rotation: 0.8, scale: 1.05 },
      { assetId: 'stone', x: 4.6, z: 5.1, rotation: 0.5, scale: 1.0 },
    ],
  },
  {
    id: 'acoustic-salon',
    name: 'Acoustic Clearing Salon',
    tagline: 'Pink blossom center paired with Piano, Concert Harp, Marimba, Cello & bench.',
    categoryLabel: '6 items · Sound',
    items: [
      { assetId: 'cherry', x: -2.4, z: -2.0, rotation: 0.3, scale: 1.02 },
      { assetId: 'upright-piano', x: 4.4, z: 1.4, rotation: -0.55, scale: 1.0 },
      { assetId: 'concert-harp', x: -5.4, z: 3.4, rotation: 0.65, scale: 1.0 },
      { assetId: 'marimba', x: 1.6, z: 6.4, rotation: 0.15, scale: 1.0 },
      { assetId: 'standing-cello', x: 5.8, z: -3.8, rotation: -0.9, scale: 1.0 },
      { assetId: 'bench', x: -1.8, z: 5.2, rotation: 0.1, scale: 1.0 },
    ],
  },
  {
    id: 'courtyard-sanctuary',
    name: 'Stone Courtyard & Pond',
    tagline: 'Architectural cedar pergola, reflecting lily pond, hearth pit, lanterns & cherry.',
    categoryLabel: '7 items · Architecture',
    items: [
      { assetId: 'cherry', x: -4.6, z: -3.6, rotation: 0.2, scale: 1.05 },
      { assetId: 'pergola', x: 5.8, z: -4.2, rotation: -0.35, scale: 1.0 },
      { assetId: 'pond', x: 4.2, z: 4.8, rotation: 0.1, scale: 1.0 },
      { assetId: 'fire-pit', x: -0.4, z: 4.4, rotation: 0, scale: 1.0 },
      { assetId: 'bench', x: -4.2, z: 5.0, rotation: 0.55, scale: 1.0 },
      { assetId: 'lantern', x: 8.6, z: 0.6, rotation: 0, scale: 1.0 },
      { assetId: 'switchgrass', x: 1.2, z: -6.4, rotation: 0.4, scale: 1.0 },
    ],
  },
];

// ── Weightroom-Inspired Drop-In Loadout Telemetry ────────────────────────────
export type D4n1aQuantBits = 4 | 6 | 8;

export interface D4n1aHardwareLiftFit {
  name: string;
  capLabel: string;
  usedKB: number;
  budgetKB: number;
  trisUsed: number;
  trisCap: number;
  fits: boolean;
  pct: number;
}

export interface D4n1aWeightroomMetrics {
  bitsPerCoord: D4n1aQuantBits;
  quantLevels: number;
  assetCount: number;
  chainCount: number;
  packedManifestBytes: number;
  deltaBytes: number;
  mediaSheetKB: number;
  totalSyncKB: number;
  minuteStreamKB: number;
  estimatedTris: number;
  meanQuantErrorPct: number;
  sampleBitWord: string;
  categoryCounts: Record<D4n1aLoadoutCategory, number>;
  hardwareFit: D4n1aHardwareLiftFit[];
}

export function computeDropInWeightroomMetrics(
  dropInAssets: D4n1aDropInAsset[],
  chains: D4n1aChain[],
  bitsPerCoord: D4n1aQuantBits,
  residentCount = 0,
): D4n1aWeightroomMetrics {
  const quantLevels = Math.pow(2, bitsPerCoord);
  const categoryCounts: Record<D4n1aLoadoutCategory, number> = {
    trees: 0,
    flora: 0,
    sound: 0,
    build: 0,
  };

  let estimatedTris = 280 + residentCount * 2; // base meadow island + sky dome + unified 36-card instancing + 2△ per sprite resident
  let rawAssetBytes = residentCount * 10;

  for (const a of dropInAssets) {
    const entry = D4N1A_LOADOUT_CATALOG.find((c) => c.id === a.assetId);
    const cat: D4n1aLoadoutCategory = entry?.category ?? 'trees';
    categoryCounts[cat] += 1;
    estimatedTris += entry?.triCost ?? 220;
    // Quantized packing: id(1B) + x,z,rot,scale quantized at bitsPerCoord
    const coordBytes = Math.ceil((4 * bitsPerCoord) / 8);
    rawAssetBytes += 1 + coordBytes;
  }

  let mediaSheetKB = 0;
  let chainBytes = 0;
  for (const ch of chains) {
    chainBytes += 16 + ch.pathPoints.length * 3 + ch.pins.length * 10;
    estimatedTris += 44 + ch.pathPoints.length * 24;
    for (const im of ch.images) {
      mediaSheetKB += im.compressedKb;
    }
  }

  const headerBytes = 32; // visual nodes + seed + room code
  const packedManifestBytes = headerBytes + rawAssetBytes + chainBytes;
  const baselineBytes = headerBytes + 1 + Math.ceil((4 * bitsPerCoord) / 8);
  const deltaBytes = Math.max(0, packedManifestBytes - baselineBytes);
  const totalSyncKB = Number((packedManifestBytes / 1024 + mediaSheetKB).toFixed(2));
  // 15 Hz delta sync envelope for room movement + occasional manifest update
  const minuteStreamKB = Number((((Math.max(48, deltaBytes) * 6 + packedManifestBytes) / 1024)).toFixed(1));
  const meanQuantErrorPct = Number(((0.5 / Math.max(1, quantLevels - 1)) * 100).toFixed(2));

  // Representative 8-bit / N-bit cell word encoding first asset's category & quantized radius
  const lead = dropInAssets[0];
  const leadNorm = lead ? Math.min(1, Math.hypot(lead.x, lead.z) / 18) : 0.12;
  const qVal = Math.round(leadNorm * (quantLevels - 1));
  const sampleBitWord = ((categoryCounts.trees > 0 ? 1 : 0) << (bitsPerCoord - 1) | qVal)
    .toString(2)
    .padStart(bitsPerCoord, '0');

  const hardwareFit: D4n1aHardwareLiftFit[] = [
    {
      name: 'Single-File Packet',
      capLabel: '16 KB · 3k tris',
      usedKB: totalSyncKB,
      budgetKB: 16,
      trisUsed: estimatedTris,
      trisCap: 3000,
      fits: totalSyncKB <= 16 && estimatedTris <= 3000,
      pct: Math.min(100, Math.max((totalSyncKB / 16) * 100, (estimatedTris / 3000) * 100)),
    },
    {
      name: 'Mobile Call Safe',
      capLabel: '96 KB · 6k tris',
      usedKB: totalSyncKB,
      budgetKB: 96,
      trisUsed: estimatedTris,
      trisCap: 6000,
      fits: totalSyncKB <= 96 && estimatedTris <= 6000,
      pct: Math.min(100, Math.max((totalSyncKB / 96) * 100, (estimatedTris / 6000) * 100)),
    },
    {
      name: 'Laptop WebRTC',
      capLabel: '320 KB · 18k tris',
      usedKB: totalSyncKB,
      budgetKB: 320,
      trisUsed: estimatedTris,
      trisCap: 18000,
      fits: totalSyncKB <= 320 && estimatedTris <= 18000,
      pct: Math.min(100, Math.max((totalSyncKB / 320) * 100, (estimatedTris / 18000) * 100)),
    },
    {
      name: 'Desktop Studio',
      capLabel: '1,024 KB · 48k tris',
      usedKB: totalSyncKB,
      budgetKB: 1024,
      trisUsed: estimatedTris,
      trisCap: 48000,
      fits: totalSyncKB <= 1024 && estimatedTris <= 48000,
      pct: Math.min(100, Math.max((totalSyncKB / 1024) * 100, (estimatedTris / 48000) * 100)),
    },
  ];

  return {
    bitsPerCoord,
    quantLevels,
    assetCount: dropInAssets.length,
    chainCount: chains.length,
    packedManifestBytes,
    deltaBytes,
    mediaSheetKB,
    totalSyncKB,
    minuteStreamKB,
    estimatedTris,
    meanQuantErrorPct,
    sampleBitWord,
    categoryCounts,
    hardwareFit,
  };
}

/**
 * D4N1A Archival Art Card Atlas (2048x2048, 8x7 grid, 55 tiles) — ZERO playing-card suits.
 * Fuses Vintage Japanese Hanafuda woodblock motifs (pine & crimson sun, cherry curtain,
 * wisteria, peonies, harvest moon & geese, chrysanthemums, autumn maple, willow rain),
 * Antique Washed-Cobalt & Ochre Oushak Rug Tapestries, Gilt Botanical Medallions, and XD/XP stamps.
 */
function drawHanafudaFlower(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  petals: number,
  outerCol: string,
  innerCol: string,
  centerCol: string,
) {
  ctx.save();
  ctx.translate(cx, cy);
  for (let p = 0; p < petals; p++) {
    const a = (p / petals) * Math.PI * 2;
    ctx.save();
    ctx.rotate(a);
    ctx.fillStyle = outerCol;
    ctx.beginPath();
    ctx.ellipse(0, -r * 0.56, r * 0.34, r * 0.52, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = 'rgba(64, 78, 110, 0.28)';
    ctx.stroke();
    ctx.fillStyle = innerCol;
    ctx.beginPath();
    ctx.ellipse(0, -r * 0.44, r * 0.16, r * 0.28, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = centerCol;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(92, 82, 68, 0.26)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.restore();
}

function drawOushakMedallion(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  primary: string,
  secondary: string,
  accent: string,
) {
  ctx.save();
  ctx.translate(cx, cy);
  // Outer scalloped diamond medallion
  ctx.fillStyle = primary;
  ctx.beginPath();
  ctx.moveTo(0, -ry);
  ctx.quadraticCurveTo(rx * 0.45, -ry * 0.6, rx, 0);
  ctx.quadraticCurveTo(rx * 0.45, ry * 0.6, 0, ry);
  ctx.quadraticCurveTo(-rx * 0.45, ry * 0.6, -rx, 0);
  ctx.quadraticCurveTo(-rx * 0.45, -ry * 0.6, 0, -ry);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(72, 62, 48, 0.48)';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // Inner rosette
  ctx.fillStyle = secondary;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx * 0.56, ry * 0.56, 0, 0, Math.PI * 2);
  ctx.fill();

  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.fillStyle = i % 2 === 0 ? accent : '#f5ede0';
    ctx.beginPath();
    ctx.arc(Math.cos(a) * rx * 0.36, Math.sin(a) * ry * 0.36, Math.min(rx, ry) * 0.13, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#334d75';
  ctx.beginPath();
  ctx.arc(0, 0, Math.min(rx, ry) * 0.18, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// Claude Monet Giverny Pigment Inks (for pure XD/XP inside card faces)
const XD_XP_MOODS: Record<string, { ink: string; tint: string; accent: string; wash: string }> = {
  crimson: { ink: '#b85060', tint: 'rgba(224, 126, 138, 0.13)', accent: '#e07a88', wash: 'rgba(244, 198, 194, 0.24)' },
  cobalt: { ink: '#29579a', tint: 'rgba(116, 162, 214, 0.14)', accent: '#5d93cc', wash: 'rgba(182, 210, 238, 0.26)' },
  ink: { ink: '#2c3d52', tint: 'rgba(118, 136, 162, 0.11)', accent: '#627c9c', wash: 'rgba(196, 210, 224, 0.22)' },
  violet: { ink: '#5a4d8f', tint: 'rgba(154, 136, 206, 0.14)', accent: '#9884cc', wash: 'rgba(208, 196, 236, 0.26)' },
  emerald: { ink: '#2c7568', tint: 'rgba(104, 178, 158, 0.14)', accent: '#5eab98', wash: 'rgba(186, 224, 212, 0.25)' },
  gold: { ink: '#a4742a', tint: 'rgba(224, 184, 102, 0.15)', accent: '#d8ad56', wash: 'rgba(246, 228, 178, 0.26)' },
};

const XD_XP_PIPS: Record<number, [number, number][]> = {
  2: [
    [0, -0.44],
    [0, 0.44],
  ],
  3: [
    [0, -0.48],
    [0, 0],
    [0, 0.48],
  ],
  4: [
    [-0.36, -0.42],
    [0.36, -0.42],
    [-0.36, 0.42],
    [0.36, 0.42],
  ],
  5: [
    [-0.36, -0.44],
    [0.36, -0.44],
    [0, 0],
    [-0.36, 0.44],
    [0.36, 0.44],
  ],
  6: [
    [-0.36, -0.46],
    [0.36, -0.46],
    [-0.36, 0],
    [0.36, 0],
    [-0.36, 0.46],
    [0.36, 0.46],
  ],
};

function drawEmoteSparkle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  col: string,
) {
  ctx.fillStyle = col;
  ctx.fillRect(x - r, y - 1.5, r * 2, 3);
  ctx.fillRect(x - 1.5, y - r, 3, r * 2);
}

/** Paints layered Impressionist broken-brushstroke dabs for Claude Monet optical color mixing */
function paintMonetDabs(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  colors: string[],
  count: number,
  rxMin: number,
  rxMax: number,
  ryMin: number,
  ryMax: number,
  tiltSpread: number,
  alpha: number,
  rnd: () => number,
) {
  ctx.save();
  ctx.globalAlpha = alpha;
  for (let k = 0; k < count; k++) {
    ctx.fillStyle = colors[Math.floor(rnd() * colors.length)];
    const px = x + rnd() * w;
    const py = y + rnd() * h;
    const rx = rxMin + rnd() * (rxMax - rxMin);
    const ry = ryMin + rnd() * (ryMax - ryMin);
    const rot = (rnd() - 0.5) * tiltSpread;
    ctx.beginPath();
    ctx.ellipse(px, py, rx, ry, rot, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/**
 * INSIDE Card Faces (uAtlas, 8x7):
 * Pure, crisp XD / XP emote mode on warm Giverny linen with Monet pigment inks — ZERO playing-card suits.
 */
export function buildD4n1aEmoteAtlasCanvas(outputSize = 2048): HTMLCanvasElement {
  const virtualSize = 2048;
  const canvas = document.createElement('canvas');
  canvas.width = outputSize;
  canvas.height = outputSize;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  if (outputSize !== virtualSize) {
    ctx.scale(outputSize / virtualSize, outputSize / virtualSize);
  }

  ctx.fillStyle = '#f6f3eb';
  ctx.fillRect(0, 0, virtualSize, virtualSize);

  const cellW = virtualSize / ATLAS_COLS;
  const cellH = virtualSize / ATLAS_ROWS;

  for (let i = 0; i < 55; i++) {
    const col = i % ATLAS_COLS;
    const row = Math.floor(i / ATLAS_COLS);
    const x0 = col * cellW;
    const y0 = row * cellH;
    const pad = 8;
    const ix = x0 + pad;
    const iy = y0 + pad;
    const cw = cellW - pad * 2;
    const ch = cellH - pad * 2;
    const cx = x0 + cellW * 0.5;
    const cy = y0 + cellH * 0.5;

    ctx.save();
    ctx.beginPath();
    ctx.rect(ix, iy, cw, ch);
    ctx.clip();

    if (i < 52) {
      const spec = EMOTE_DECK[i % EMOTE_DECK.length];
      const pal = XD_XP_MOODS[spec.mood] ?? XD_XP_MOODS.cobalt;

      // Sunlit Giverny primed linen card stock with soft atmospheric pastel wash
      const washGrad = ctx.createLinearGradient(ix, iy, ix + cw, iy + ch);
      washGrad.addColorStop(0, '#f9f6ee');
      washGrad.addColorStop(0.55, '#f5f2e9');
      washGrad.addColorStop(1, '#eef1f6');
      ctx.fillStyle = washGrad;
      ctx.fillRect(ix, iy, cw, ch);

      // Whisper-soft Monet watercolor halo at top & bottom corners (preserves crisp XD/XP legibility)
      const halo = ctx.createRadialGradient(cx, cy, cw * 0.12, cx, cy, ch * 0.62);
      halo.addColorStop(0, 'rgba(255,255,255,0)');
      halo.addColorStop(1, pal.wash);
      ctx.fillStyle = halo;
      ctx.fillRect(ix, iy, cw, ch);

      // Outer pastel linen frame & inner editorial hairline
      ctx.strokeStyle = '#c8d0de';
      ctx.lineWidth = 4;
      ctx.strokeRect(ix + 2, iy + 2, cw - 4, ch - 4);

      ctx.save();
      ctx.globalAlpha = 0.34;
      ctx.strokeStyle = pal.ink;
      ctx.lineWidth = 2.4;
      ctx.strokeRect(ix + 12, iy + 12, cw - 24, ch - 24);
      ctx.restore();

      // Top-left & rotated bottom-right bold XD/XP corner badges
      ctx.fillStyle = pal.ink;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.font = '900 28px "Courier New", ui-monospace, monospace';
      ctx.fillText(spec.corner, ix + 20, iy + 18);
      drawEmoteSparkle(ctx, ix + 34, iy + 58, 7, pal.accent);

      ctx.save();
      ctx.translate(ix + cw - 20, iy + ch - 18);
      ctx.rotate(Math.PI);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(spec.corner, 0, 0);
      ctx.restore();
      drawEmoteSparkle(ctx, ix + cw - 34, iy + ch - 58, 7, pal.accent);

      if (spec.royal) {
        // Royal framed kaomoji portrait card in Monet pastel tint
        ctx.fillStyle = pal.tint;
        ctx.fillRect(ix + 30, iy + 64, cw - 60, ch - 128);
        ctx.strokeStyle = pal.ink;
        ctx.lineWidth = 3;
        ctx.strokeRect(ix + 30, iy + 64, cw - 60, ch - 128);

        // Sunlit Giverny ochre trim bars
        ctx.fillStyle = '#d8b25c';
        ctx.fillRect(ix + 40, iy + 72, cw - 80, 5);
        ctx.fillRect(ix + 40, iy + ch - 77, cw - 80, 5);

        ctx.fillStyle = pal.ink;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const fSz = spec.center.length > 7 ? 24 : spec.center.length > 5 ? 30 : 40;
        ctx.font = `900 ${fSz}px "Courier New", ui-monospace, monospace`;
        ctx.fillText(spec.center, cx, cy);

        drawEmoteSparkle(ctx, cx, iy + 96, 7, pal.accent);
        drawEmoteSparkle(ctx, cx, iy + ch - 96, 7, pal.accent);
      } else if (spec.pipCount === 1) {
        // Iconic giant Ace-style XD / XP / :P / UwU centerpiece
        ctx.fillStyle = pal.tint;
        ctx.fillRect(ix + 32, iy + 76, cw - 64, ch - 152);
        ctx.fillStyle = pal.accent;
        ctx.fillRect(ix + 32, iy + 76, cw - 64, 3);
        ctx.fillRect(ix + 32, iy + ch - 79, cw - 64, 3);

        ctx.fillStyle = pal.ink;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const aceSz = spec.center.length > 3 ? 52 : 66;
        ctx.font = `900 ${aceSz}px "Courier New", ui-monospace, monospace`;
        ctx.fillText(spec.center, cx, cy);

        drawEmoteSparkle(ctx, cx, cy - 56, 8, pal.accent);
        drawEmoteSparkle(ctx, cx, cy + 56, 8, pal.accent);
      } else {
        // Clean pip-grid of repeating crisp Web Emotes (ZERO playing-card suits!)
        const layout = XD_XP_PIPS[spec.pipCount] ?? XD_XP_PIPS[3];
        const spanX = cw * 0.34;
        const spanY = ch * 0.32;
        ctx.fillStyle = pal.ink;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const fontSz = spec.pipCount >= 5 ? 28 : spec.pipCount >= 4 ? 32 : 38;
        ctx.font = `900 ${fontSz}px "Courier New", ui-monospace, monospace`;
        for (let k = 0; k < layout.length; k++) {
          const [px, py] = layout[k];
          ctx.save();
          ctx.translate(cx + px * spanX, cy + py * spanY);
          if (py > 0.25) ctx.rotate(Math.PI);
          ctx.fillText(spec.center, 0, 0);
          ctx.restore();
        }
      }
    } else if (i === 52 || i === 53) {
      // Summit Wildcards: ★ XD ★ / ★ XP ★ in Giverny Cerulean & Rose Gold
      const sumBg = ctx.createLinearGradient(ix, iy, ix + cw, iy + ch);
      sumBg.addColorStop(0, '#eef4fb');
      sumBg.addColorStop(0.5, '#fbf7ee');
      sumBg.addColorStop(1, '#f4e6ef');
      ctx.fillStyle = sumBg;
      ctx.fillRect(ix, iy, cw, ch);
      ctx.strokeStyle = '#29579a';
      ctx.lineWidth = 6;
      ctx.strokeRect(ix + 8, iy + 8, cw - 16, ch - 16);
      ctx.strokeStyle = '#d8b25c';
      ctx.lineWidth = 3;
      ctx.strokeRect(ix + 18, iy + 18, cw - 36, ch - 36);
      ctx.fillStyle = '#29579a';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '900 44px "Courier New", ui-monospace, monospace';
      ctx.fillText(i === 52 ? '★ XD ★' : '★ XP ★', cx, cy - 12);
      ctx.fillStyle = '#b85060';
      ctx.font = '700 20px "EB Garamond", Garamond, Georgia, serif';
      ctx.fillText('D4N1A · GIVERNY', cx, cy + 34);
    } else {
      ctx.fillStyle = '#3b649c';
      ctx.fillRect(ix, iy, cw, ch);
      ctx.strokeStyle = '#f5f0e3';
      ctx.lineWidth = 4;
      ctx.strokeRect(ix + 14, iy + 14, cw - 28, ch - 28);
    }

    ctx.restore();
  }

  return canvas;
}

/**
 * OUTSIDE Card Backs (uBackAtlas, 4x4 = 16 paintings):
 * Claude Monet Giverny Impressionist Palette — Water Lilies (Nymphéas), Impression Sunrise,
 * Japanese Footbridge, Woman with a Parasol, Poppies at Argenteuil, Rouen Cathedral, Haystacks,
 * San Giorgio Maggiore, and Monet-washed Oushak woven rugs with broken-brushstroke optical mixing.
 */
export function buildD4n1aCardBackAtlasCanvas(outputSize = 2048): HTMLCanvasElement {
  const virtualSize = 2048;
  const cols = 4;
  const rows = 4;
  const canvas = document.createElement('canvas');
  canvas.width = outputSize;
  canvas.height = outputSize;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  if (outputSize !== virtualSize) {
    ctx.scale(outputSize / virtualSize, outputSize / virtualSize);
  }

  ctx.fillStyle = '#edf0f4';
  ctx.fillRect(0, 0, virtualSize, virtualSize);

  const cellW = virtualSize / cols; // 512
  const cellH = virtualSize / rows; // 512

  let gSeed = 88123;
  const rnd = () => {
    gSeed = (gSeed * 1664525 + 1013904223) >>> 0;
    return gSeed / 4294967296;
  };

  for (let i = 0; i < 16; i++) {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x0 = col * cellW;
    const y0 = row * cellH;
    const pad = 12;
    const ix = x0 + pad;
    const iy = y0 + pad;
    const cw = cellW - pad * 2;
    const ch = cellH - pad * 2;
    const cx = x0 + cellW * 0.5;
    const cy = y0 + cellH * 0.5;

    ctx.save();
    ctx.beginPath();
    ctx.rect(ix, iy, cw, ch);
    ctx.clip();

    const isOushak = i === 12 || i === 13 || i === 14;
    const isGiltArch = i === 11 || i === 15;

    if (i === 0) {
      // 0. IMPRESSION, SUNRISE (Le Havre) — Periwinkle harbor mist, glowing apricot sun & broken coral water reflections
      const sky = ctx.createLinearGradient(ix, iy, ix, iy + ch);
      sky.addColorStop(0, '#8ba3c4');
      sky.addColorStop(0.36, '#c7b8ca');
      sky.addColorStop(0.56, '#f0c5a0');
      sky.addColorStop(0.68, '#95aec7');
      sky.addColorStop(1, '#587899');
      ctx.fillStyle = sky;
      ctx.fillRect(ix, iy, cw, ch);
      paintMonetDabs(ctx, ix, iy, cw, ch * 0.54, ['#a4b9d6', '#d8c5d4', '#f6d4b2', '#e8c4c0'], 62, 16, 48, 5, 14, 0.2, 0.36, rnd);
      // Glowing cadmium-apricot sunrise disc
      ctx.fillStyle = '#f2875e';
      ctx.beginPath();
      ctx.arc(ix + cw * 0.64, iy + ch * 0.34, 42, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fcd2a2';
      ctx.beginPath();
      ctx.arc(ix + cw * 0.64, iy + ch * 0.34, 24, 0, Math.PI * 2);
      ctx.fill();
      // Shimmering broken horizontal harbor ripples
      paintMonetDabs(ctx, ix, iy + ch * 0.54, cw, ch * 0.46, ['#6485a8', '#89a8c4', '#b4c6db', '#4a6887', '#c5b7cb'], 78, 18, 52, 3, 7, 0.08, 0.42, rnd);
      paintMonetDabs(ctx, ix + cw * 0.48, iy + ch * 0.55, cw * 0.34, ch * 0.42, ['#f48d62', '#f7b988', '#fad9a8', '#e6755a'], 44, 14, 34, 2.5, 6, 0.06, 0.72, rnd);
      // Soft misty violet skiff silhouette
      ctx.fillStyle = 'rgba(66, 76, 108, 0.78)';
      ctx.beginPath();
      ctx.moveTo(ix + cw * 0.22, iy + ch * 0.74);
      ctx.quadraticCurveTo(ix + cw * 0.38, iy + ch * 0.81, ix + cw * 0.52, iy + ch * 0.74);
      ctx.lineTo(ix + cw * 0.46, iy + ch * 0.78);
      ctx.lineTo(ix + cw * 0.26, iy + ch * 0.78);
      ctx.closePath();
      ctx.fill();
    } else if (i === 1) {
      // 1. GIVERNY NYMPHÉAS I (Water Lilies) — Deep cerulean & turquoise pond with floating emerald pads and rose-cream lilies
      const pond = ctx.createLinearGradient(ix, iy, ix + cw * 0.3, iy + ch);
      pond.addColorStop(0, '#5a80ad');
      pond.addColorStop(0.45, '#6898b5');
      pond.addColorStop(0.78, '#75a5a4');
      pond.addColorStop(1, '#4c6d99');
      ctx.fillStyle = pond;
      ctx.fillRect(ix, iy, cw, ch);
      paintMonetDabs(ctx, ix, iy, cw, ch, ['#8fb8d6', '#9a96c7', '#7db5ad', '#c5d8e8', '#52739e', '#b6d4c4'], 115, 16, 46, 5, 12, 0.24, 0.4, rnd);
      // Floating lily pads & rose-cream blossoms
      const pads: [number, number, number, boolean][] = [
        [0.24, 0.26, 38, true],
        [0.64, 0.24, 42, true],
        [0.44, 0.44, 46, true],
        [0.78, 0.5, 36, false],
        [0.22, 0.62, 44, true],
        [0.58, 0.72, 48, true],
        [0.34, 0.82, 34, false],
        [0.76, 0.8, 40, true],
      ];
      for (const [px, py, pr, bloom] of pads) {
        const lx = ix + cw * px;
        const ly = iy + ch * py;
        ctx.fillStyle = '#5c9172';
        ctx.beginPath();
        ctx.ellipse(lx, ly, pr, pr * 0.56, 0.14, 0.2, Math.PI * 1.92);
        ctx.lineTo(lx, ly);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#89b88a';
        ctx.beginPath();
        ctx.ellipse(lx - 4, ly - 3, pr * 0.62, pr * 0.32, 0.1, 0, Math.PI * 2);
        ctx.fill();
        if (bloom) {
          drawHanafudaFlower(ctx, lx + 4, ly - 6, pr * 0.44, 6, '#e890a4', '#fce8e4', '#f4d97c');
        }
      }
    } else if (i === 2) {
      // 2. JAPANESE FOOTBRIDGE AT GIVERNY — Verdigris arched bridge, cascading wisteria lavender & sunlit willow pond
      const bg = ctx.createLinearGradient(ix, iy, ix, iy + ch);
      bg.addColorStop(0, '#9db99e');
      bg.addColorStop(0.45, '#b6cca2');
      bg.addColorStop(0.62, '#7ba4ad');
      bg.addColorStop(1, '#587da6');
      ctx.fillStyle = bg;
      ctx.fillRect(ix, iy, cw, ch);
      paintMonetDabs(ctx, ix, iy, cw, ch * 0.56, ['#7ba37e', '#b5cf99', '#d8df9e', '#6f967f', '#c7b8df'], 92, 10, 28, 12, 34, 0.35, 0.45, rnd);
      paintMonetDabs(ctx, ix, iy + ch * 0.56, cw, ch * 0.44, ['#648bb3', '#8cb5c4', '#9e97c9', '#77a896', '#d8e3e8'], 84, 18, 44, 4, 9, 0.1, 0.44, rnd);
      // Iconic arched Monet verdigris-sage bridge
      ctx.strokeStyle = '#5e9183';
      ctx.lineWidth = 22;
      ctx.beginPath();
      ctx.arc(cx, iy + ch * 0.84, cw * 0.56, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
      ctx.strokeStyle = '#9ac4b2';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.arc(cx, iy + ch * 0.72, cw * 0.56, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
      // Hanging wisteria racemes above bridge
      for (const sx of [0.16, 0.32, 0.5, 0.68, 0.84]) {
        const wx = ix + cw * sx;
        const len = ch * (0.24 + (sx === 0.5 ? 0.08 : 0.14));
        for (let wy = iy + 14; wy < iy + len; wy += 16) {
          ctx.fillStyle = wy % 32 === 14 ? '#9e8dc7' : '#cbbde8';
          ctx.beginPath();
          ctx.ellipse(wx + Math.sin(wy * 0.1) * 7, wy, 12, 7, 0.25, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      // Lily blossoms in lower pond
      drawHanafudaFlower(ctx, ix + cw * 0.3, iy + ch * 0.78, 22, 6, '#e58ea2', '#fdf0ec', '#f3d97e');
      drawHanafudaFlower(ctx, ix + cw * 0.68, iy + ch * 0.84, 24, 6, '#f2b8c4', '#fff7f0', '#f3d97e');
    } else if (i === 3) {
      // 3. WOMAN WITH A PARASOL SKY — Breezy Monet cerulean sky, billowing warm ivory clouds & sunlit meadow slope
      const sky = ctx.createLinearGradient(ix, iy, ix, iy + ch);
      sky.addColorStop(0, '#6a97c8');
      sky.addColorStop(0.55, '#9ec2e2');
      sky.addColorStop(0.72, '#d8e4ec');
      sky.addColorStop(1, '#9ab581');
      ctx.fillStyle = sky;
      ctx.fillRect(ix, iy, cw, ch);
      paintMonetDabs(ctx, ix, iy, cw, ch * 0.66, ['#f8f5ec', '#e9eef4', '#b4d0e8', '#d6d4e6', '#84aed6'], 95, 20, 56, 10, 24, 0.35, 0.42, rnd);
      // Sunlit grassy hillock
      ctx.fillStyle = '#97b57c';
      ctx.beginPath();
      ctx.moveTo(ix, iy + ch);
      ctx.lineTo(ix, iy + ch * 0.72);
      ctx.quadraticCurveTo(cx, iy + ch * 0.58, ix + cw, iy + ch * 0.74);
      ctx.lineTo(ix + cw, iy + ch);
      ctx.closePath();
      ctx.fill();
      paintMonetDabs(ctx, ix, iy + ch * 0.64, cw, ch * 0.36, ['#c4d48e', '#7d9e6e', '#e8d88a', '#f2b6b2', '#9fb886'], 85, 8, 22, 4, 12, 0.65, 0.52, rnd);
      // Translucent sunlit sage parasol canopy accent
      ctx.fillStyle = 'rgba(220, 236, 214, 0.82)';
      ctx.beginPath();
      ctx.arc(cx, iy + ch * 0.44, 66, Math.PI * 1.05, Math.PI * 1.95);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#7b9c86';
      ctx.lineWidth = 3;
      ctx.stroke();
    } else if (i === 4) {
      // 4. POPPIES AT ARGENTEUIL — Sunlit sage-chartreuse hillside dotted with luminous cadmium-coral poppies
      const sky = ctx.createLinearGradient(ix, iy, ix, iy + ch * 0.48);
      sky.addColorStop(0, '#7ea8d4');
      sky.addColorStop(1, '#d8e3ed');
      ctx.fillStyle = sky;
      ctx.fillRect(ix, iy, cw, ch * 0.48);
      paintMonetDabs(ctx, ix, iy, cw, ch * 0.45, ['#f6f2e8', '#c6d9ea', '#d6cfe4'], 52, 22, 54, 8, 18, 0.25, 0.45, rnd);
      // Distant willow tree line
      paintMonetDabs(ctx, ix, iy + ch * 0.36, cw, ch * 0.14, ['#668a75', '#82a684', '#5c7a7c'], 38, 16, 36, 12, 24, 0.2, 0.68, rnd);
      // Sunlit meadow field
      const field = ctx.createLinearGradient(ix, iy + ch * 0.46, ix, iy + ch);
      field.addColorStop(0, '#b5c98a');
      field.addColorStop(0.5, '#96b376');
      field.addColorStop(1, '#789968');
      ctx.fillStyle = field;
      ctx.fillRect(ix, iy + ch * 0.46, cw, ch * 0.54);
      paintMonetDabs(ctx, ix, iy + ch * 0.48, cw, ch * 0.52, ['#cdd894', '#86a670', '#a9c286', '#dfd28a'], 90, 10, 26, 4, 10, 0.5, 0.45, rnd);
      // Luminous Monet coral-vermilion poppies sweeping diagonally down the hill
      for (let p = 0; p < 34; p++) {
        const t = p / 34;
        const px = ix + cw * (0.14 + t * 0.72 + (rnd() - 0.5) * 0.24);
        const py = iy + ch * (0.5 + t * 0.42 + (rnd() - 0.5) * 0.14);
        const r = 6 + t * 11;
        ctx.fillStyle = p % 3 === 0 ? '#e85d52' : '#d84a48';
        ctx.beginPath();
        ctx.ellipse(px, py, r, r * 0.72, rnd() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#f5a68e';
        ctx.beginPath();
        ctx.arc(px - 2, py - 2, r * 0.34, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (i === 5) {
      // 5. ROUEN CATHEDRAL IN MORNING MIST — Optical lilac, pale turquoise, dusty peach & morning gold stone facade
      const bg = ctx.createLinearGradient(ix, iy, ix + cw, iy + ch);
      bg.addColorStop(0, '#b5c8e0');
      bg.addColorStop(0.45, '#d5cbe0');
      bg.addColorStop(1, '#ebd4c2');
      ctx.fillStyle = bg;
      ctx.fillRect(ix, iy, cw, ch);
      // Gothic cathedral twin towers & central gable silhouette in sunlit ochre-peach
      ctx.fillStyle = '#e7d5be';
      ctx.fillRect(ix + cw * 0.14, iy + ch * 0.18, cw * 0.22, ch * 0.82);
      ctx.fillRect(ix + cw * 0.64, iy + ch * 0.14, cw * 0.22, ch * 0.86);
      ctx.fillRect(ix + cw * 0.34, iy + ch * 0.34, cw * 0.32, ch * 0.66);
      // Pointed portal arches in cool Monet shadow lavender-blue
      ctx.fillStyle = '#8b9cc4';
      for (const [ax, aw, ah] of [
        [0.25, 42, 92],
        [0.5, 68, 128],
        [0.75, 42, 92],
      ]) {
        ctx.beginPath();
        ctx.arc(ix + cw * ax, iy + ch - ah * 0.55, aw * 0.5, Math.PI, Math.PI * 2);
        ctx.lineTo(ix + cw * ax + aw * 0.5, iy + ch);
        ctx.lineTo(ix + cw * ax - aw * 0.5, iy + ch);
        ctx.closePath();
        ctx.fill();
      }
      // Rose window medallion in pearlescent turquoise & gold
      ctx.fillStyle = '#9bbcd4';
      ctx.beginPath();
      ctx.arc(cx, iy + ch * 0.5, 42, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#f2d9a8';
      ctx.lineWidth = 5;
      ctx.stroke();
      // Heavy atmospheric Monet stone dabs across entire facade
      paintMonetDabs(ctx, ix, iy, cw, ch, ['#f5dfc0', '#c7bad8', '#9eb8d6', '#eab9aa', '#f7ecd6', '#8d9fc6'], 130, 8, 22, 6, 16, 0.5, 0.36, rnd);
    } else if (i === 6) {
      // 6. HAYSTACKS AT SUNSET (Meules) — Apricot-rose twilight sky, violet-cobalt shadow & luminous golden straw dome
      const sky = ctx.createLinearGradient(ix, iy, ix, iy + ch * 0.62);
      sky.addColorStop(0, '#96a5ce');
      sky.addColorStop(0.48, '#deb7c4');
      sky.addColorStop(1, '#f7d29e');
      ctx.fillStyle = sky;
      ctx.fillRect(ix, iy, cw, ch * 0.62);
      const ground = ctx.createLinearGradient(ix, iy + ch * 0.6, ix, iy + ch);
      ground.addColorStop(0, '#c8ad8c');
      ground.addColorStop(0.5, '#9d95b5');
      ground.addColorStop(1, '#7582a8');
      ctx.fillStyle = ground;
      ctx.fillRect(ix, iy + ch * 0.6, cw, ch * 0.4);
      paintMonetDabs(ctx, ix, iy, cw, ch * 0.6, ['#f8dfb0', '#ebb9bc', '#b6bedc', '#f5c79e'], 65, 18, 44, 6, 14, 0.2, 0.4, rnd);
      // Warm glowing sunset haystack dome
      ctx.fillStyle = '#d99e62';
      ctx.beginPath();
      ctx.moveTo(ix + cw * 0.16, iy + ch * 0.78);
      ctx.quadraticCurveTo(ix + cw * 0.2, iy + ch * 0.52, ix + cw * 0.5, iy + ch * 0.32);
      ctx.quadraticCurveTo(ix + cw * 0.8, iy + ch * 0.52, ix + cw * 0.84, iy + ch * 0.78);
      ctx.closePath();
      ctx.fill();
      // Violet-rose Monet shadow side & sunlit gold rim
      paintMonetDabs(ctx, ix + cw * 0.18, iy + ch * 0.38, cw * 0.64, ch * 0.4, ['#e6b668', '#c8836e', '#9280ad', '#f4d284', '#b87c7c'], 88, 10, 26, 5, 12, 0.5, 0.5, rnd);
      paintMonetDabs(ctx, ix, iy + ch * 0.76, cw, ch * 0.24, ['#7883ac', '#a795b8', '#d9b58e', '#c69aa8'], 65, 16, 38, 4, 9, 0.12, 0.48, rnd);
    } else if (i === 7) {
      // 7. GIVERNY IRIS & WATER GARDEN — Violet-cobalt Monet irises over rippling turquoise & butter-ochre footplank
      const bg = ctx.createLinearGradient(ix, iy, ix + cw, iy + ch);
      bg.addColorStop(0, '#96bdd4');
      bg.addColorStop(0.55, '#86b0ae');
      bg.addColorStop(1, '#5f84a8');
      ctx.fillStyle = bg;
      ctx.fillRect(ix, iy, cw, ch);
      paintMonetDabs(ctx, ix, iy, cw, ch, ['#a6cde0', '#7ca89a', '#8d96c8', '#d4e4e8', '#b8cca2'], 95, 14, 38, 5, 12, 0.22, 0.4, rnd);
      // Sword-like sage-verdigris iris blades
      ctx.fillStyle = '#4e7f74';
      for (let k = 0; k < 6; k++) {
        const bx = ix + cw * (0.14 + k * 0.14);
        ctx.beginPath();
        ctx.moveTo(bx, iy + ch);
        ctx.quadraticCurveTo(bx - 22, iy + ch * 0.58, bx + (k % 2 === 0 ? 22 : -16), iy + ch * 0.24);
        ctx.quadraticCurveTo(bx + 18, iy + ch * 0.6, bx + 18, iy + ch);
        ctx.closePath();
        ctx.fill();
      }
      // Sunlit ochre garden plank
      ctx.fillStyle = '#e5c782';
      ctx.save();
      ctx.translate(cx, iy + ch * 0.74);
      ctx.rotate(-0.24);
      ctx.fillRect(-cw * 0.46, -18, cw * 0.92, 32);
      ctx.restore();
      // Violet & cerulean Monet iris blooms
      drawHanafudaFlower(ctx, ix + cw * 0.3, iy + ch * 0.28, 44, 5, '#6d62b0', '#b7ace6', '#f4d982');
      drawHanafudaFlower(ctx, ix + cw * 0.68, iy + ch * 0.34, 42, 5, '#5274b8', '#a6c4eb', '#f4d982');
      drawHanafudaFlower(ctx, ix + cw * 0.48, iy + ch * 0.48, 36, 5, '#826cb8', '#cfc2f0', '#f4d982');
    } else if (i === 8) {
      // 8. SAN GIORGIO MAGGIORE AT DUSK — Molten gold-apricot & lavender-rose Venetian lagoon twilight
      const sky = ctx.createLinearGradient(ix, iy, ix, iy + ch);
      sky.addColorStop(0, '#7e8ec0');
      sky.addColorStop(0.28, '#c69db8');
      sky.addColorStop(0.5, '#f2ba7e');
      sky.addColorStop(0.64, '#f5d68a');
      sky.addColorStop(0.7, '#9997b8');
      sky.addColorStop(1, '#4c6596');
      ctx.fillStyle = sky;
      ctx.fillRect(ix, iy, cw, ch);
      paintMonetDabs(ctx, ix, iy, cw, ch * 0.62, ['#f6cc8a', '#e89b8e', '#b69cc4', '#8e9ec8', '#fae2a6'], 78, 18, 48, 6, 15, 0.22, 0.42, rnd);
      // Soft misty violet Venetian campanile & dome silhouette
      ctx.fillStyle = 'rgba(84, 84, 128, 0.72)';
      ctx.fillRect(cx - 14, iy + ch * 0.28, 28, ch * 0.34);
      ctx.beginPath();
      ctx.moveTo(cx - 14, iy + ch * 0.28);
      ctx.lineTo(cx, iy + ch * 0.16);
      ctx.lineTo(cx + 14, iy + ch * 0.28);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx + 58, iy + ch * 0.56, 36, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(ix + cw * 0.16, iy + ch * 0.54, cw * 0.68, ch * 0.08);
      // Shimmering Venetian lagoon gold & periwinkle reflections
      paintMonetDabs(ctx, ix, iy + ch * 0.63, cw, ch * 0.37, ['#5c73a6', '#9a8eb8', '#f0b87c', '#f5d88c', '#d8938c'], 92, 16, 46, 3, 7, 0.08, 0.52, rnd);
    } else if (i === 9) {
      // 9. WEEPING WILLOW & GIVERNY CHERRY BLOSSOMS — Sage-teal willow curtains framing blush-rose sakura over misty blue
      const bg = ctx.createLinearGradient(ix, iy, ix + cw, iy + ch);
      bg.addColorStop(0, '#c2d8e6');
      bg.addColorStop(0.5, '#dde8e0');
      bg.addColorStop(1, '#98b8c4');
      ctx.fillStyle = bg;
      ctx.fillRect(ix, iy, cw, ch);
      paintMonetDabs(ctx, ix, iy, cw, ch, ['#a4c6ba', '#c8dbb6', '#9bb9d4', '#f2d4dc', '#eef2ec'], 88, 12, 32, 10, 28, 0.3, 0.38, rnd);
      // Graceful weeping willow strands in soft Monet verdigris & sage
      ctx.strokeStyle = 'rgba(92, 134, 114, 0.65)';
      ctx.lineWidth = 6;
      for (let w = 0; w < 6; w++) {
        const wx = ix + cw * (0.12 + w * 0.15);
        ctx.beginPath();
        ctx.moveTo(wx, iy);
        ctx.quadraticCurveTo(wx + 24, iy + ch * 0.44, wx - 18, iy + ch * 0.9);
        ctx.stroke();
      }
      // Luminous blush-pink Monet cherry blossom clusters
      for (const [bx, by, br] of [
        [0.26, 0.28, 42],
        [0.64, 0.26, 46],
        [0.46, 0.48, 50],
        [0.24, 0.62, 38],
        [0.74, 0.56, 40],
      ] as [number, number, number][]) {
        drawHanafudaFlower(ctx, ix + cw * bx, iy + ch * by, br, 5, '#e294ab', '#fbe2ea', '#f7e5a4');
      }
    } else if (i === 10) {
      // 10. CHARING CROSS BRIDGE (Thames Fog) — Atmospheric lavender-grey mist, peach sun haze & periwinkle arches
      const bg = ctx.createLinearGradient(ix, iy, ix, iy + ch);
      bg.addColorStop(0, '#b5bfd6');
      bg.addColorStop(0.38, '#d9cde0');
      bg.addColorStop(0.58, '#f0d8c4');
      bg.addColorStop(1, '#8ba2c4');
      ctx.fillStyle = bg;
      ctx.fillRect(ix, iy, cw, ch);
      paintMonetDabs(ctx, ix, iy, cw, ch, ['#c8bed8', '#a8bcd6', '#f2d8bf', '#e6c2cc', '#94aac8'], 100, 18, 48, 8, 18, 0.18, 0.42, rnd);
      // Misty peach-gold sun glow
      const sunHaze = ctx.createRadialGradient(cx, iy + ch * 0.34, 8, cx, iy + ch * 0.34, 110);
      sunHaze.addColorStop(0, 'rgba(255, 232, 184, 0.9)');
      sunHaze.addColorStop(0.45, 'rgba(244, 198, 174, 0.45)');
      sunHaze.addColorStop(1, 'rgba(244, 198, 174, 0)');
      ctx.fillStyle = sunHaze;
      ctx.fillRect(ix, iy, cw, ch * 0.7);
      // Soft lavender-slate Thames bridge span
      ctx.fillStyle = 'rgba(110, 116, 152, 0.64)';
      ctx.fillRect(ix, iy + ch * 0.54, cw, 22);
      for (const px of [0.22, 0.5, 0.78]) {
        ctx.fillRect(ix + cw * px - 12, iy + ch * 0.54, 24, ch * 0.24);
      }
      // Shimmering peach & blue water reflections
      paintMonetDabs(ctx, ix, iy + ch * 0.62, cw, ch * 0.38, ['#f2d2ad', '#93a9cb', '#b8accb', '#e5bcc0'], 62, 16, 40, 3, 7, 0.08, 0.48, rnd);
    } else if (i === 11) {
      // 11. GIVERNY BOTANICAL ARCH — Monet pastel orchard tree inside antique pale-gold filigree arch
      const archBg = ctx.createLinearGradient(ix, iy, ix + cw, iy + ch);
      archBg.addColorStop(0, '#f4f0e4');
      archBg.addColorStop(1, '#e5ebe9');
      ctx.fillStyle = archBg;
      ctx.fillRect(ix, iy, cw, ch);
      ctx.fillStyle = '#d3e5ea';
      ctx.beginPath();
      ctx.arc(cx, iy + ch * 0.46, cw * 0.38, Math.PI, Math.PI * 2);
      ctx.lineTo(cx + cw * 0.38, iy + ch * 0.86);
      ctx.lineTo(cx - cw * 0.38, iy + ch * 0.86);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#c9a964';
      ctx.lineWidth = 7;
      ctx.stroke();
      ctx.fillStyle = '#a3c19a';
      ctx.beginPath();
      ctx.ellipse(cx, iy + ch * 0.86, cw * 0.38, ch * 0.12, 0, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#7e655a';
      ctx.fillRect(cx - 13, iy + ch * 0.54, 26, ch * 0.31);
      ctx.fillStyle = '#6c9c82';
      ctx.beginPath();
      ctx.arc(cx, iy + ch * 0.43, cw * 0.27, 0, Math.PI * 2);
      ctx.fill();
      paintMonetDabs(ctx, cx - 110, iy + ch * 0.22, 220, 175, ['#8ab896', '#b6d4a0', '#69998a', '#f2b8c6', '#f4d98e'], 58, 10, 22, 8, 16, 0.5, 0.64, rnd);
      for (const [mx, my] of [
        [0.14, 0.54],
        [0.86, 0.54],
        [0.14, 0.78],
        [0.86, 0.78],
      ]) {
        ctx.fillStyle = '#f8f4ea';
        ctx.strokeStyle = '#c9a964';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.ellipse(ix + cw * mx, iy + ch * my, 32, 46, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    } else if (i === 12) {
      // 12. MONET WASHED-CERULEAN OUSHAK WOVEN RUG — Giverny sky-blue, periwinkle, peach-rose & sunlit linen
      ctx.fillStyle = '#a6c4de';
      ctx.fillRect(ix + 12, iy + 12, cw - 24, ch - 24);
      ctx.strokeStyle = '#d4bc8c';
      ctx.lineWidth = 14;
      ctx.strokeRect(ix + 46, iy + 46, cw - 92, ch - 92);
      ctx.fillStyle = '#f5f1e8';
      ctx.fillRect(ix + 54, iy + 54, cw - 108, ch - 108);
      paintMonetDabs(ctx, ix + 56, iy + 56, cw - 112, ch - 112, ['#d8e6f2', '#ebe4f2', '#f7ead6', '#e2eee8'], 42, 14, 34, 8, 18, 0.3, 0.35, rnd);
      ctx.globalAlpha = 0.07;
      for (let gx = ix; gx < ix + cw; gx += 8) {
        ctx.fillStyle = '#4a6892';
        ctx.fillRect(gx, iy, 2, ch);
      }
      ctx.globalAlpha = 1;
      drawOushakMedallion(ctx, cx, cy, cw * 0.24, ch * 0.21, '#8fb2d6', '#f2dec8', '#e59a8e');
      drawOushakMedallion(ctx, cx, iy + ch * 0.24, cw * 0.14, ch * 0.1, '#a6bedc', '#f7f1e6', '#e4b784');
      drawOushakMedallion(ctx, cx, iy + ch * 0.76, cw * 0.14, ch * 0.1, '#a6bedc', '#f7f1e6', '#e4b784');
      for (const [fx, fy] of [
        [0.24, 0.34],
        [0.76, 0.34],
        [0.24, 0.66],
        [0.76, 0.66],
      ]) {
        drawOushakMedallion(ctx, ix + cw * fx, iy + ch * fy, cw * 0.08, ch * 0.07, '#b5c8e0', '#f6efe4', '#e8a8a0');
      }
    } else if (i === 13) {
      // 13. MONET SUNLIT OCHRE & WISTERIA LILAC OUSHAK RUNNER — Distressed butter-ochre & lavender mist
      ctx.fillStyle = '#e7dfd2';
      ctx.fillRect(ix + 14, iy + 14, cw - 28, ch - 28);
      ctx.fillStyle = '#efd29a';
      ctx.beginPath();
      ctx.moveTo(cx - 34, iy + 16);
      ctx.lineTo(cx + 34, iy + 16);
      ctx.lineTo(cx + 34, iy + 72);
      ctx.lineTo(cx + 128, iy + 152);
      ctx.lineTo(cx + 128, iy + ch - 152);
      ctx.lineTo(cx + 34, iy + ch - 72);
      ctx.lineTo(cx + 34, iy + ch - 16);
      ctx.lineTo(cx - 34, iy + ch - 16);
      ctx.lineTo(cx - 34, iy + ch - 72);
      ctx.lineTo(cx - 128, iy + ch - 152);
      ctx.lineTo(cx - 128, iy + 152);
      ctx.lineTo(cx - 34, iy + 72);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(154, 140, 184, 0.45)';
      ctx.fillRect(ix + 18, iy + 46, 118, 42);
      ctx.fillRect(ix + cw - 136, iy + 46, 118, 42);
      ctx.fillRect(ix + 18, iy + ch - 88, 118, 42);
      ctx.fillRect(ix + cw - 136, iy + ch - 88, 118, 42);
      drawOushakMedallion(ctx, cx, cy, cw * 0.22, ch * 0.2, '#a393bc', '#f5f0e6', '#e0b874');
      paintMonetDabs(ctx, ix + 20, iy + 20, cw - 40, ch - 40, ['#ffffff', '#e6def2', '#f7e4bc'], 44, 16, 40, 4, 8, 0.1, 0.28, rnd);
    } else if (i === 14) {
      // 14. MONET POND-VERDIGRIS & CORAL-ROSE DOUBLE MEDALLION — Muted Giverny teal, periwinkle & blush
      ctx.fillStyle = '#8eb5b8';
      ctx.fillRect(ix + 12, iy + 12, cw - 24, ch - 24);
      ctx.fillStyle = '#f5f2ea';
      ctx.fillRect(ix + 44, iy + 44, cw - 88, ch - 88);
      ctx.strokeStyle = '#c8b48c';
      ctx.lineWidth = 8;
      ctx.strokeRect(ix + 44, iy + 44, cw - 88, ch - 88);
      paintMonetDabs(ctx, ix + 48, iy + 48, cw - 96, ch - 96, ['#d8eae6', '#e6e0f0', '#f7e6e2'], 38, 14, 30, 8, 16, 0.3, 0.36, rnd);
      drawOushakMedallion(ctx, cx, iy + ch * 0.34, cw * 0.22, ch * 0.16, '#84aeb8', '#f6e6dc', '#e5929a');
      drawOushakMedallion(ctx, cx, iy + ch * 0.66, cw * 0.22, ch * 0.16, '#8fa6ce', '#f6e6dc', '#e5929a');
    } else {
      // 15. GIVERNY SUNBURST NYMPHÉA CREST — Misty cerulean & lilac ground with gilt frame and luminous pastel lotus
      const bg = ctx.createLinearGradient(ix, iy, ix + cw, iy + ch);
      bg.addColorStop(0, '#d5e4f0');
      bg.addColorStop(0.5, '#e8e2ef');
      bg.addColorStop(1, '#f4e8d8');
      ctx.fillStyle = bg;
      ctx.fillRect(ix, iy, cw, ch);
      paintMonetDabs(ctx, ix, iy, cw, ch, ['#b8d2e6', '#d8cce8', '#f6e2be', '#f2ccd2'], 55, 16, 40, 8, 18, 0.35, 0.36, rnd);
      ctx.strokeStyle = '#c8aa68';
      ctx.lineWidth = 12;
      ctx.strokeRect(ix + 22, iy + 22, cw - 44, ch - 44);
      drawOushakMedallion(ctx, cx, cy, cw * 0.34, ch * 0.34, '#a6c4de', '#fbf7ee', '#e69498');
      ctx.strokeStyle = '#c8aa68';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.ellipse(cx, cy, cw * 0.26, ch * 0.24, 0, 0, Math.PI * 2);
      ctx.stroke();
      drawHanafudaFlower(ctx, cx, cy, 48, 8, '#e28898', '#fce4d8', '#f2d37c');
    }

    // 3. Soft Monet museum frame (Misty Cerulean / Antique Pale Gold / Soft Linen — never harsh black!)
    if (isOushak) {
      ctx.strokeStyle = '#89a3bd';
      ctx.lineWidth = 12;
      ctx.strokeRect(ix + 6, iy + 6, cw - 12, ch - 12);
    } else if (isGiltArch) {
      ctx.strokeStyle = '#b49a64';
      ctx.lineWidth = 13;
      ctx.strokeRect(ix + 6, iy + 6, cw - 12, ch - 12);
      ctx.strokeStyle = '#e5d198';
      ctx.lineWidth = 3;
      ctx.strokeRect(ix + 17, iy + 17, cw - 34, ch - 34);
    } else {
      ctx.strokeStyle = '#f5f1e6';
      ctx.lineWidth = 18;
      ctx.strokeRect(ix, iy, cw, ch);
      ctx.strokeStyle = '#6c8ab2';
      ctx.lineWidth = 4;
      ctx.strokeRect(ix + 10, iy + 10, cw - 20, ch - 20);
      ctx.strokeStyle = 'rgba(222, 194, 126, 0.72)';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(ix + 17, iy + 17, cw - 34, ch - 34);
    }

    ctx.restore();
  }

  return canvas;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Randomizes EVERY unlocked node of the visual output deterministically from a fresh seed.
 */
const CARD_SCALES: D4n1aCardScale[] = ['S', 'M', 'L'];

export function randomizeD4n1aVisuals(current: D4n1aVisualNodes, explicitSeed?: number): D4n1aVisualNodes {
  const nextSeed = explicitSeed ?? Math.floor(1000 + Math.random() * 8999);
  const rand = mulberry32(nextSeed);
  const locks = current.locks || {};

  return {
    ...current,
    seed: nextSeed,
    voiceSafe: false,
    styleIndex: locks.styleIndex ? current.styleIndex : Math.floor(rand() * ONAROOM_STYLES.length),
    paletteIndex: locks.paletteIndex ? current.paletteIndex : Math.floor(rand() * ONAROOM_MOODS.length),
    towerId: locks.towerId ? current.towerId : D4N1A_TOWERS[Math.floor(rand() * D4N1A_TOWERS.length)].id,
    ringPattern: locks.ringPattern
      ? current.ringPattern
      : D4N1A_RING_PATTERNS[Math.floor(rand() * D4N1A_RING_PATTERNS.length)].id,
    cardScale: locks.cardScale ? current.cardScale : CARD_SCALES[Math.floor(rand() * CARD_SCALES.length)],
    grain: locks.grain ? current.grain : Math.round((0.18 + rand() * 0.78) * 50) / 50,
    wave: locks.wave ? current.wave : Math.round(rand() * 0.85 * 50) / 50,
    cardInkIndex: locks.cardInkIndex ? current.cardInkIndex : Math.floor(rand() * D4N1A_CARD_INKS.length),
  };
}

export function rollSingleD4n1aNode(
  current: D4n1aVisualNodes,
  node: D4n1aVisualNodeKey,
): D4n1aVisualNodes {
  const nextSeed = Math.floor(1000 + Math.random() * 8999);
  const rand = mulberry32(nextSeed);
  const next = { ...current, seed: nextSeed };
  switch (node) {
    case 'styleIndex':
      next.styleIndex = (current.styleIndex + 1 + Math.floor(rand() * (ONAROOM_STYLES.length - 1))) % ONAROOM_STYLES.length;
      break;
    case 'paletteIndex':
      next.paletteIndex = (current.paletteIndex + 1 + Math.floor(rand() * (ONAROOM_MOODS.length - 1))) % ONAROOM_MOODS.length;
      break;
    case 'towerId': {
      const idx = D4N1A_TOWERS.findIndex((t) => t.id === current.towerId);
      next.towerId = D4N1A_TOWERS[(idx + 1) % D4N1A_TOWERS.length].id;
      break;
    }
    case 'ringPattern': {
      const idx = D4N1A_RING_PATTERNS.findIndex((r) => r.id === current.ringPattern);
      next.ringPattern = D4N1A_RING_PATTERNS[(idx + 1) % D4N1A_RING_PATTERNS.length].id;
      break;
    }
    case 'cardScale': {
      const idx = CARD_SCALES.indexOf(current.cardScale);
      next.cardScale = CARD_SCALES[(idx + 1) % CARD_SCALES.length];
      break;
    }
    case 'grain':
      next.grain = Math.round((0.12 + rand() * 0.85) * 50) / 50;
      break;
    case 'wave':
      next.wave = Math.round(rand() * 0.9 * 50) / 50;
      break;
    case 'cardInkIndex':
      next.cardInkIndex = (current.cardInkIndex + 1) % D4N1A_CARD_INKS.length;
      break;
  }
  return next;
}

export interface D4n1aFpsTierSpec {
  tierIndex: number;
  targetFps: number;
  renderPaused: boolean;
  pixelScaleCap: number;
  videoMaxKbps: number;
  videoMaxFps: number;
  audioKbps: number;
  label: string;
}

export const D4N1A_FPS_TIERS: D4n1aFpsTierSpec[] = [
  { tierIndex: 0, targetFps: 60, renderPaused: false, pixelScaleCap: 0.88, videoMaxKbps: 580, videoMaxFps: 15, audioKbps: 32, label: 'Optimal Call Headroom · 60 fps' },
  { tierIndex: 1, targetFps: 30, renderPaused: false, pixelScaleCap: 0.72, videoMaxKbps: 460, videoMaxFps: 15, audioKbps: 32, label: 'Balanced Call · Paced 30 fps' },
  { tierIndex: 2, targetFps: 20, renderPaused: false, pixelScaleCap: 0.56, videoMaxKbps: 380, videoMaxFps: 12, audioKbps: 32, label: 'Multi-Peer Guard · Paced 20 fps' },
  { tierIndex: 3, targetFps: 12, renderPaused: false, pixelScaleCap: 0.46, videoMaxKbps: 300, videoMaxFps: 10, audioKbps: 32, label: 'High Load · Paced 12 fps' },
  { tierIndex: 4, targetFps: 6, renderPaused: false, pixelScaleCap: 0.38, videoMaxKbps: 220, videoMaxFps: 8, audioKbps: 28, label: 'Voice Shield · Minimal 6 fps' },
  { tierIndex: 5, targetFps: 0, renderPaused: true, pixelScaleCap: 0.38, videoMaxKbps: 180, videoMaxFps: 6, audioKbps: 28, label: 'Audio-Only Focus · 3D Paused' },
];

export interface ClosedLoopGovernorMemory {
  tierIndex: number;
  healthySinceMs: number;
  severeSinceMs: number;
  emaFrameMs: number;
}

export function createClosedLoopGovernorMemory(): ClosedLoopGovernorMemory {
  return {
    tierIndex: 0,
    healthySinceMs: 0,
    severeSinceMs: 0,
    emaFrameMs: 11,
  };
}

/**
 * Closed-loop Variable FPS & Call Clarity Governor with asymmetric hysteresis:
 * - Steps DOWN immediately whenever WebRTC audio jitter/loss, RTT, or frame time spikes
 *   (all the way to Tier 5: 0 fps full 3D pause to protect Opus voice clarity).
 * - Requires 6 seconds of sustained healthy headroom before stepping UP by one tier,
 *   preventing jarring FPS oscillation.
 */
export function stepClosedLoopCallGovernor(
  memory: ClosedLoopGovernorMemory,
  inputs: {
    policy: D4n1aFpsPolicy;
    totalPeers: number;
    livePeersCount: number;
    projectorActive: boolean;
    voiceSafe: boolean;
    lastFrameMs: number;
    audioJitterMs: number;
    packetLossPct: number;
    rttMs: number;
    tabHidden: boolean;
    nowMs: number;
  },
): Omit<
  D4n1aCallGovernorState,
  'policy' | 'simulatedPeers' | 'livePeersCount' | 'projectorActive' | 'micActive' | 'lastFrameMs' | 'audioJitterMs' | 'packetLossPct' | 'rttMs' | 'tabHidden'
> {
  // Exponentially smoothed frame time so single GC spikes don't false-trigger pause
  memory.emaFrameMs = memory.emaFrameMs * 0.72 + Math.max(2, inputs.lastFrameMs) * 0.28;

  if (inputs.tabHidden) {
    const t = D4N1A_FPS_TIERS[5];
    return {
      tierIndex: 5,
      targetFps: 0,
      renderPaused: true,
      pixelScaleCap: t.pixelScaleCap,
      videoMaxKbps: t.videoMaxKbps,
      videoMaxFps: t.videoMaxFps,
      audioKbps: 32,
      statusLabel: 'Background Tab · 3D Yielded',
      clarityReason: 'Tab hidden — WebGL halted to keep voice uninterrupted',
    };
  }

  if (inputs.policy === 'paused') {
    memory.tierIndex = 5;
    const t = D4N1A_FPS_TIERS[5];
    return {
      tierIndex: 5,
      targetFps: 0,
      renderPaused: true,
      pixelScaleCap: t.pixelScaleCap,
      videoMaxKbps: t.videoMaxKbps,
      videoMaxFps: t.videoMaxFps,
      audioKbps: t.audioKbps,
      statusLabel: 'Audio-Only Focus · 3D Paused',
      clarityReason: 'Manual 3D pause active — 100% CPU reserved for call audio',
    };
  }

  if (inputs.voiceSafe) {
    return {
      tierIndex: 3,
      targetFps: 12,
      renderPaused: false,
      pixelScaleCap: 0.45,
      videoMaxKbps: inputs.totalPeers >= 3 ? 280 : 380,
      videoMaxFps: 10,
      audioKbps: 32,
      statusLabel: 'Voice-Safe Floor · Flat Matte (12 fps)',
      clarityReason: 'Voice-Safe floor active — shaders stripped for low GPU load',
    };
  }

  if (inputs.policy !== 'auto') {
    const manualFps = parseInt(inputs.policy, 10);
    const tier =
      D4N1A_FPS_TIERS.find((t) => t.targetFps === manualFps) ?? D4N1A_FPS_TIERS[1];
    memory.tierIndex = tier.tierIndex;
    return {
      tierIndex: tier.tierIndex,
      targetFps: tier.targetFps,
      renderPaused: false,
      pixelScaleCap: tier.pixelScaleCap,
      videoMaxKbps: inputs.totalPeers >= 3 ? Math.min(tier.videoMaxKbps, 380) : tier.videoMaxKbps,
      videoMaxFps: inputs.projectorActive ? Math.min(tier.videoMaxFps, 12) : tier.videoMaxFps,
      audioKbps: tier.audioKbps,
      statusLabel: `Manual Cap · ${tier.targetFps} fps`,
      clarityReason: `Locked manually at ${tier.targetFps} fps`,
    };
  }

  // Compute live desired tier from real WebRTC audio telemetry + main-thread frame time + load
  const reasons: string[] = [];
  let desiredTier = 0;

  if (inputs.totalPeers >= 5) {
    desiredTier = Math.max(desiredTier, 3);
    reasons.push(`${inputs.totalPeers} peers in mesh`);
  } else if (inputs.totalPeers >= 4) {
    desiredTier = Math.max(desiredTier, 2);
    reasons.push(`${inputs.totalPeers} peers`);
  } else if (inputs.totalPeers === 3) {
    desiredTier = Math.max(desiredTier, 1);
    reasons.push('3-peer room');
  }

  if (inputs.projectorActive) {
    desiredTier = Math.max(desiredTier, 2);
    reasons.push('video/screen active');
  }

  // Main-thread / GPU frame duration pressure
  if (memory.emaFrameMs >= 55) {
    desiredTier = Math.max(desiredTier, 5);
    reasons.push(`heavy frame ${Math.round(memory.emaFrameMs)}ms`);
  } else if (memory.emaFrameMs >= 38) {
    desiredTier = Math.max(desiredTier, 4);
    reasons.push(`frame ${Math.round(memory.emaFrameMs)}ms`);
  } else if (memory.emaFrameMs >= 26) {
    desiredTier = Math.max(desiredTier, 3);
    reasons.push(`frame ${Math.round(memory.emaFrameMs)}ms`);
  } else if (memory.emaFrameMs >= 18) {
    desiredTier = Math.max(desiredTier, 2);
  }

  // Live WebRTC audio quality signals (only trigger when in a real call)
  if (inputs.packetLossPct >= 5.0 || inputs.audioJitterMs >= 50) {
    desiredTier = Math.max(desiredTier, 5);
    reasons.push(
      inputs.packetLossPct >= 5.0
        ? `packet loss ${inputs.packetLossPct.toFixed(1)}%`
        : `audio jitter ${Math.round(inputs.audioJitterMs)}ms`,
    );
  } else if (inputs.packetLossPct >= 2.5 || inputs.audioJitterMs >= 32 || inputs.rttMs >= 320) {
    desiredTier = Math.max(desiredTier, 4);
    reasons.push(
      inputs.packetLossPct >= 2.5
        ? `loss ${inputs.packetLossPct.toFixed(1)}%`
        : inputs.audioJitterMs >= 32
          ? `jitter ${Math.round(inputs.audioJitterMs)}ms`
          : `RTT ${Math.round(inputs.rttMs)}ms`,
    );
  } else if (inputs.packetLossPct >= 1.0 || inputs.audioJitterMs >= 20 || inputs.rttMs >= 190) {
    desiredTier = Math.max(desiredTier, 2);
    reasons.push('network congestion guard');
  }

  // Asymmetric hysteresis: fast step-down, 6-second slow step-up
  if (desiredTier === 5) {
    if (memory.severeSinceMs === 0) memory.severeSinceMs = inputs.nowMs;
    // Require 2.4s of sustained severe stress before freezing 3D completely (step to 6 fps immediately meanwhile)
    if (inputs.nowMs - memory.severeSinceMs >= 2400) {
      memory.tierIndex = 5;
    } else {
      memory.tierIndex = Math.max(memory.tierIndex, 4);
    }
    memory.healthySinceMs = 0;
  } else {
    memory.severeSinceMs = 0;
    if (desiredTier > memory.tierIndex) {
      // Immediate step down to protect voice
      memory.tierIndex = desiredTier;
      memory.healthySinceMs = 0;
    } else if (desiredTier < memory.tierIndex) {
      if (memory.healthySinceMs === 0) {
        memory.healthySinceMs = inputs.nowMs;
      } else if (inputs.nowMs - memory.healthySinceMs >= 6000) {
        memory.tierIndex = Math.max(desiredTier, memory.tierIndex - 1);
        memory.healthySinceMs = inputs.nowMs;
      }
    } else {
      memory.healthySinceMs = 0;
    }
  }

  const tier = D4N1A_FPS_TIERS[Math.max(0, Math.min(5, memory.tierIndex))];
  const videoMaxKbps =
    inputs.totalPeers >= 3 ? Math.min(tier.videoMaxKbps, 380) : tier.videoMaxKbps;
  const videoMaxFps = inputs.projectorActive
    ? Math.min(tier.videoMaxFps, 12)
    : tier.videoMaxFps;

  return {
    tierIndex: tier.tierIndex,
    targetFps: tier.targetFps,
    renderPaused: tier.renderPaused,
    pixelScaleCap: tier.pixelScaleCap,
    videoMaxKbps,
    videoMaxFps,
    audioKbps: tier.audioKbps,
    statusLabel: tier.label,
    clarityReason:
      reasons.length > 0
        ? `Auto-scaled for ${reasons.join(' · ')}`
        : inputs.livePeersCount > 0
          ? 'Clear voice headroom · WebRTC stats nominal'
          : 'Optimal local headroom · Ready for live call',
  };
}

export function generateReadableCallRoomCode(): string {
  const words = ['giverny', 'monet', 'meadow', 'cedar', 'blossom', 'linen', 'cobalt', 'willow', 'iris', 'paper'];
  const w = words[Math.floor(Math.random() * words.length)];
  const n = Math.floor(100 + Math.random() * 899);
  return `${w}-${n}`;
}

/**
 * Legacy stateless helper kept compatible for exports & single-shot evaluation.
 */
export function evaluateCallGovernor(
  policy: D4n1aFpsPolicy,
  peers: number,
  projectorActive: boolean,
  voiceSafe: boolean,
  lastFrameMs: number,
): Omit<
  D4n1aCallGovernorState,
  'policy' | 'simulatedPeers' | 'livePeersCount' | 'projectorActive' | 'micActive' | 'lastFrameMs' | 'audioJitterMs' | 'packetLossPct' | 'rttMs' | 'tabHidden'
> {
  const mem = createClosedLoopGovernorMemory();
  mem.emaFrameMs = lastFrameMs;
  return stepClosedLoopCallGovernor(mem, {
    policy,
    totalPeers: peers,
    livePeersCount: Math.max(0, peers - 1),
    projectorActive,
    voiceSafe,
    lastFrameMs,
    audioJitterMs: 0,
    packetLossPct: 0,
    rttMs: 0,
    tabHidden: false,
    nowMs: 10000,
  });
}

/**
 * Generates a deterministic shareable ONAROOM layered room hash link
 * (e.g., `#sky-d4n1~d4n1a-sh-1-0-4102`) that launches D4N1A inside an ONAROOM call.
 */
const TOWER_HASH_CODE: Record<D4n1aTowerId, string> = {
  perimeter: 'p',
  spire: 's',
  rotunda: 'r',
  ziggurat: 'z',
  cloister: 'c',
  moebius: 'm',
  crown: 'k',
};

export function buildLayeredRoomHash(roomCode: string, visuals: D4n1aVisualNodes): string {
  const cleanRoom = roomCode
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '')
    .slice(0, 18) || 'sky-d4n1';
  const tCode = TOWER_HASH_CODE[visuals.towerId] ?? 'p';
  const rCode = visuals.ringPattern[0]; // h, d, s, t
  const sCode = visuals.cardScale.toLowerCase(); // s, m, l
  return `#${cleanRoom}~d4n1a-${tCode}${rCode}${sCode}-${visuals.styleIndex}-${visuals.paletteIndex}-${visuals.seed}`;
}

export function extractYouTubeId(input: string): string {
  const trimmed = input.trim();
  if (/^[A-Za-z0-9_-]{11}$/.test(trimmed)) return trimmed;
  const match = trimmed.match(
    /(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/,
  );
  return match ? match[1] : '';
}

/**
 * Client-side auto-compressor for uploaded Chain images:
 * Downscales to <= 800px longest side and compresses to WebP/JPEG (< 90 KB target)
 * so P2P chunk transfers and Receipt HTML exports stay instant and call-safe.
 */
export async function compressUploadedImageFile(file: File): Promise<D4n1aUploadedImage> {
  const originalKb = Math.max(1, Math.round(file.size / 1024));
  const objectUrl = URL.createObjectURL(file);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not decode image file.'));
      el.src = objectUrl;
    });

    const maxDim = 800;
    const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
    const width = Math.max(1, Math.round((img.naturalWidth || 400) * scale));
    const height = Math.max(1, Math.round((img.naturalHeight || 300) * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D unavailable.');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    let quality = 0.76;
    let dataUrl = canvas.toDataURL('image/webp', quality);
    if (!dataUrl.startsWith('data:image/webp')) {
      dataUrl = canvas.toDataURL('image/jpeg', quality);
    }

    while (dataUrl.length * 0.75 > 90 * 1024 && quality > 0.36) {
      quality -= 0.12;
      const mime = dataUrl.startsWith('data:image/webp') ? 'image/webp' : 'image/jpeg';
      dataUrl = canvas.toDataURL(mime, quality);
    }

    const compressedKb = Math.max(1, Math.round((dataUrl.length * 0.75) / 1024));
    return {
      id: `img-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: file.name || 'uploaded-image',
      dataUrl,
      originalKb,
      compressedKb,
      width,
      height,
      caption: '',
      uploadedAt: Date.now(),
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Computes deterministic 3D poses for the ONE UNIFIED 36-CARD DECK.
 * Perimeter Halo is the default formation; toggling any architectural form smoothly
 * morphs those exact same 36 perimeter cards into the chosen structure.
 */
export function computeD4n1aStructurePoses(
  towerId: D4n1aTowerId,
  ringPattern: D4n1aRingPattern,
  seed: number,
  cardScale: D4n1aCardScale = 'M',
): { x: number; y: number; z: number; rx: number; ry: number; rz: number; scale: number; kind: 'tower' | 'ring' }[] {
  const poses: {
    x: number;
    y: number;
    z: number;
    rx: number;
    ry: number;
    rz: number;
    scale: number;
    kind: 'tower' | 'ring';
  }[] = [];

  const rand = mulberry32(seed + 71);
  const scaleMult = D4N1A_CARD_SCALE_MULT[cardScale] ?? 1.0;
  const N = D4N1A_UNIFIED_CARD_COUNT; // Always exactly 36 unified morphing cards

  if (towerId === 'perimeter') {
    for (let i = 0; i < N; i++) {
      const frac = i / N;
      const angle = frac * Math.PI * 2;
      let radius = 23.2;
      let y = 3.2;
      let rx = -0.14;
      let scale = 1.04;

      if (ringPattern === 'double') {
        const outer = i % 2 === 1;
        radius = outer ? 26.8 : 20.6;
        y = outer ? 6.4 : 2.6;
      } else if (ringPattern === 'spiral') {
        radius = 19.8 + frac * 10.2;
        y = 2.2 + frac * 8.4;
        rx = -0.18;
      } else if (ringPattern === 'staggered') {
        radius = 22.0 + (i % 3) * 2.4;
        y = 2.6 + Math.sin(angle * 4) * 2.5 + (rand() - 0.5) * 0.7;
        scale = 0.96 + (i % 2) * 0.14;
      }

      poses.push({
        x: Math.sin(angle) * radius,
        y,
        z: -Math.cos(angle) * radius,
        rx,
        ry: -angle,
        rz: 0,
        scale: scale * scaleMult,
        kind: 'ring',
      });
    }
    return poses;
  }

  if (towerId === 'spire') {
    const perTier = [11, 9, 7, 5, 4]; // sum = 36
    for (let t = 0; t < perTier.length; t++) {
      const n = perTier[t];
      const radius = 10.0 - t * 1.65;
      const y = 3.4 + t * 4.55;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + t * 0.36;
        poses.push({
          x: Math.sin(a) * radius,
          y,
          z: -Math.cos(a) * radius,
          rx: -0.07,
          ry: -a,
          rz: 0,
          scale: (1.06 - t * 0.08) * scaleMult,
          kind: 'tower',
        });
      }
    }
    return poses;
  }

  if (towerId === 'rotunda') {
    // 16 lower colonnade + 14 upper drum + 6 oculus crown = 36
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      poses.push({
        x: Math.sin(a) * 12.2,
        y: 4.5,
        z: -Math.cos(a) * 12.2,
        rx: 0,
        ry: -a,
        rz: 0,
        scale: 1.1 * scaleMult,
        kind: 'tower',
      });
    }
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + 0.14;
      poses.push({
        x: Math.sin(a) * 10.4,
        y: 11.2,
        z: -Math.cos(a) * 10.4,
        rx: -0.14,
        ry: -a,
        rz: 0,
        scale: 0.98 * scaleMult,
        kind: 'tower',
      });
    }
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      poses.push({
        x: Math.sin(a) * 5.6,
        y: 16.4,
        z: -Math.cos(a) * 5.6,
        rx: -0.68,
        ry: -a,
        rz: 0,
        scale: 0.95 * scaleMult,
        kind: 'tower',
      });
    }
    return poses;
  }

  if (towerId === 'ziggurat') {
    // 16 + 12 + 8 = 36
    const levels = [
      { half: 11.6, perSide: 4, y: 2.9, scale: 1.04 },
      { half: 8.2, perSide: 3, y: 7.6, scale: 0.96 },
      { half: 5.0, perSide: 2, y: 12.2, scale: 0.9 },
    ];
    for (const lv of levels) {
      for (let side = 0; side < 4; side++) {
        for (let k = 0; k < lv.perSide; k++) {
          const u = ((k + 0.5) / lv.perSide - 0.5) * 2 * lv.half;
          let x = 0;
          let z = 0;
          let ry = 0;
          if (side === 0) {
            x = u;
            z = -lv.half;
            ry = 0;
          } else if (side === 1) {
            x = lv.half;
            z = u;
            ry = -Math.PI / 2;
          } else if (side === 2) {
            x = -u;
            z = lv.half;
            ry = Math.PI;
          } else {
            x = -lv.half;
            z = -u;
            ry = Math.PI / 2;
          }
          poses.push({ x, y: lv.y, z, rx: -0.18, ry, rz: 0, scale: lv.scale * scaleMult, kind: 'tower' });
        }
      }
    }
    return poses;
  }

  if (towerId === 'cloister') {
    // 2 intersecting monumental arches of 18 cards each = 36
    for (let arch = 0; arch < 2; arch++) {
      const rot = arch * (Math.PI / 2);
      const count = 18;
      for (let i = 0; i < count; i++) {
        const u = i / (count - 1);
        const theta = Math.PI * u;
        const localX = Math.cos(theta) * 13.0;
        const localY = 2.6 + Math.sin(theta) * 15.2;
        const x = localX * Math.cos(rot);
        const z = localX * Math.sin(rot);
        poses.push({
          x,
          y: localY,
          z,
          rx: 0,
          ry: -rot,
          rz: (u - 0.5) * Math.PI * 0.86,
          scale: 0.98 * scaleMult,
          kind: 'tower',
        });
      }
    }
    return poses;
  }

  if (towerId === 'moebius') {
    // Continuous twisting 36-card Möbius orbital ribbon looping gracefully above the meadow!
    for (let i = 0; i < N; i++) {
      const u = i / N;
      const theta = u * Math.PI * 2;
      const twist = theta * 0.5;
      const majorR = 14.8 + Math.cos(theta * 2) * 2.6;
      const minorLift = Math.sin(theta * 2) * 3.8;
      const y = 9.2 + minorLift + Math.sin(twist) * 1.4;
      poses.push({
        x: Math.sin(theta) * majorR,
        y,
        z: -Math.cos(theta) * majorR,
        rx: Math.sin(twist) * 0.85,
        ry: -theta,
        rz: Math.cos(twist) * 0.42,
        scale: (0.94 + Math.cos(theta * 2) * 0.1) * scaleMult,
        kind: 'tower',
      });
    }
    return poses;
  }

  // 'crown' — Origami Cathedral Crown: 12 radial lower buttresses + 12 swept clerestory wings + 12 zenith lantern petals = 36
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    poses.push({
      x: Math.sin(a) * 15.2,
      y: 3.4,
      z: -Math.cos(a) * 15.2,
      rx: -0.34,
      ry: -a,
      rz: (i % 2 === 0 ? 1 : -1) * 0.18,
      scale: 1.06 * scaleMult,
      kind: 'tower',
    });
  }
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + Math.PI / 12;
    poses.push({
      x: Math.sin(a) * 10.6,
      y: 9.8,
      z: -Math.cos(a) * 10.6,
      rx: 0.36,
      ry: -a,
      rz: (i % 2 === 0 ? -1 : 1) * 0.22,
      scale: 1.0 * scaleMult,
      kind: 'tower',
    });
  }
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    poses.push({
      x: Math.sin(a) * 5.2,
      y: 16.0 + (i % 2) * 1.4,
      z: -Math.cos(a) * 5.2,
      rx: -0.58,
      ry: -a,
      rz: 0,
      scale: 0.88 * scaleMult,
      kind: 'tower',
    });
  }

  return poses;
}

/**
 * Shared 32x32 2-frame pixel-art sprite builder for all 12 D4N1A Sprite Residents
 * (used both by the 3D Three.js meadow billboards and the Loadout drawer preview icons).
 */
export function buildResidentSpriteCanvas(id: D4n1aSpriteResidentId, frame: 0 | 1): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 32;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  ctx.imageSmoothingEnabled = false;

  const px = (x: number, y: number, w: number, h: number, col: string) => {
    ctx.fillStyle = col;
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  };

  const bob = frame === 1 ? -1 : 0;

  if (id === 'giraffe') {
    // Silk-Robe Giraffe on wooden stool: bucket hat, black shades, champagne-pink satin robe!
    // Wooden stool base
    px(10, 25, 13, 2, '#4a2614');
    px(11, 27, 2, 4, '#5e3119');
    px(20, 27, 2, 4, '#5e3119');
    // Bucket hat tilted back
    px(15, 3 + bob, 9, 5, '#ede6d3');
    px(16, 4 + bob, 7, 1, '#262420');
    px(18, 6 + bob, 4, 1, '#262420');
    px(13, 7 + bob, 12, 2, '#d9d0ba');
    // Giraffe ossicone horns + ear
    px(12, 4 + bob, 2, 3, '#b86d36');
    px(15, 5 + bob, 2, 2, '#b86d36');
    // Head + white muzzle
    px(10, 7 + bob, 9, 7, '#e2c496');
    px(7, 10 + bob, 6, 4, '#f5eee2'); // plush snout
    px(13, 9 + bob, 2, 2, '#a85a28'); // giraffe spots
    px(16, 11 + bob, 2, 2, '#a85a28');
    px(11, 12 + bob, 1, 1, '#1a1816'); // cute eye below shades
    // Black rectangular sunglasses!
    px(9, 8 + bob, 7, 2, '#111317');
    px(10, 8 + bob, 1, 1, '#586475'); // lens glint
    px(13, 8 + bob, 1, 1, '#586475');
    // Blush-champagne satin robe with shimmering folds
    px(10, 14 + bob, 13, 11, '#deb7aa');
    px(12, 15 + bob, 9, 8, '#f0d2c8'); // satin highlight
    px(15, 15 + bob, 3, 9, '#c49688'); // draped lapel shadow
    px(19, 17 + bob, 3, 7, '#f7e3dc'); // silk sheen
    // Plush spotted legs & tan paws sticking out
    px(6, 20, 4, 4, '#b8703a'); // left paw
    px(11, 21, 5, 4, '#c47b42'); // front paw
    px(11, 19, 3, 2, '#e2c496');
  } else if (id === 'ranger') {
    // Sketchbook Retro Space Ranger: huge glass bubble helmet, cheeky smile, feather antenna!
    // Wispy angled antenna
    px(23, 5 + bob, 2, 2, '#6f7c86');
    px(25, 3 + bob, 2, 2, '#a8b2ba');
    px(27, 2 + bob, 2, 1, '#d8d4c8');
    // Giant round glass bubble helmet (graphite outline + glass tint + specular gleam)
    px(9, 4 + bob, 14, 1, '#46505a');
    px(7, 5 + bob, 18, 12, '#d8e3e6');
    px(6, 7 + bob, 20, 8, '#cfdce0');
    px(7, 5 + bob, 1, 11, '#46505a');
    px(24, 5 + bob, 1, 11, '#46505a');
    px(9, 16 + bob, 14, 1, '#46505a');
    // Glass sheen crescent on left
    px(8, 7 + bob, 2, 5, '#ffffff');
    px(9, 6 + bob, 2, 2, '#bfe2d2');
    // Rosy smiling face inside helmet
    px(11, 7 + bob, 10, 8, '#ecc0a2');
    px(18, 8 + bob, 3, 5, '#d67e66'); // rosy blush cheek
    px(13, 10 + bob, 1, 1, '#1e2024'); // eye L
    px(17, 10 + bob, 1, 1, '#1e2024'); // eye R
    px(14, 12 + bob, 4, 1, '#362620'); // cheeky grin
    // Chunky cream retro spacesuit torso & pauldrons
    px(6, 16 + bob, 20, 4, '#e8e5d8');
    px(9, 17 + bob, 14, 6, '#dedad0');
    px(10, 17 + bob, 12, 1, '#46505a'); // collar ring
    px(18, 18 + bob, 2, 2, '#b8322c'); // crimson chest button!
    px(22, 18 + bob, 3, 2, '#b8322c'); // shoulder 'Z' insignia
    // Hands on hips
    px(7, 20 + bob, 3, 3, '#7b8a96');
    px(22, 20 + bob, 3, 3, '#7b8a96');
    // Wide armored legs, round knee pads & heavy boots
    const lShift = frame === 0 ? 0 : -1;
    const rShift = frame === 0 ? 0 : 1;
    px(9, 23 + lShift, 5, 6, '#e6e3d6');
    px(18, 23 + rShift, 5, 6, '#e6e3d6');
    px(10, 24 + lShift, 3, 2, '#7d8e9c'); // knee L
    px(19, 24 + rShift, 3, 2, '#7d8e9c'); // knee R
    px(8, 28 + lShift, 6, 3, '#c8c5b8');
    px(18, 28 + rShift, 6, 3, '#c8c5b8');
  } else if (id === 'chrome') {
    // Midnight-Cloaked Gallery Alchemist with crinkled silver-foil heart visor + glass milk bottle!
    // Tall black hooded cloak silhouette
    px(12, 3 + bob, 8, 3, '#14151a');
    px(10, 5 + bob, 12, 8, '#14151a');
    px(7, 13 + bob, 18, 15, '#14151a');
    px(6, 20 + bob, 20, 9, '#191b22');
    // Subtle dark cloth folds
    px(9, 16 + bob, 1, 11, '#262933');
    px(22, 16 + bob, 1, 11, '#262933');
    // Iconic crinkled silver-foil heart-shaped mirror visor!
    px(12, 7 + bob, 3, 3, '#cfd6df');
    px(17, 7 + bob, 3, 3, '#dce2ea');
    px(13, 8 + bob, 6, 4, '#edf1f6');
    px(14, 11 + bob, 4, 2, '#a7b1be');
    px(15, 12 + bob, 2, 1, '#7f8998');
    // Foil crinkle specular sparkles alternating frames
    px(frame === 0 ? 13 : 17, 8 + bob, 2, 1, '#ffffff');
    px(frame === 0 ? 16 : 14, 10 + bob, 1, 1, '#ffffff');
    // Creamy glass flip-top milk bottle held in front!
    px(14, 19 + bob, 4, 2, '#9aa4b0'); // wire bail & neck
    px(13, 21 + bob, 6, 7, '#ece6d4'); // creamy milk
    px(14, 22 + bob, 1, 5, '#ffffff'); // bottle glass highlight
    px(13, 21 + bob, 6, 1, '#c8d0d8');
  } else if (id === 'cobalt') {
    // Electric Cobalt-and-Cyan Arm-Cannon Automaton!
    // Rounded cobalt helmet with bright cyan ridge & red ear hub
    px(10, 3 + bob, 12, 9, '#1c4ed8');
    px(14, 3 + bob, 4, 4, '#56d4ef'); // cyan helmet crest
    px(14, 6 + bob, 4, 2, '#86e6fa'); // forehead gem
    px(9, 7 + bob, 2, 3, '#17389e'); // ear hub L
    px(21, 7 + bob, 2, 3, '#d9382e'); // glowing red ear hub R
    // Face + determined eyes
    px(12, 8 + bob, 8, 5, '#f4cfb0');
    px(13, 9 + bob, 2, 2, '#1b47c2');
    px(17, 9 + bob, 2, 2, '#1b47c2');
    px(13, 9 + bob, 1, 1, '#ffffff');
    px(17, 9 + bob, 1, 1, '#ffffff');
    px(15, 12 + bob, 3, 1, '#9c4e3c');
    // Cyan bodysuit torso + cobalt trunks
    px(11, 13 + bob, 10, 6, '#4cc4eb');
    px(11, 18 + bob, 10, 3, '#1c4ed8');
    // Left fist
    px(8, 14 + bob, 3, 5, '#1c4ed8');
    // Oversized Iconic Cobalt Arm-Cannon with glowing orange blaster muzzle!
    px(21, 13 + bob, 6, 6, '#1c4ed8');
    px(22, 14 + bob, 4, 2, '#3c76f0'); // highlight
    px(26, 14 + bob, 3, 4, frame === 0 ? '#ff5e28' : '#ffd554'); // plasma charge glow!
    px(27, 15 + bob, 1, 2, '#ffffff');
    // Oversized flared cobalt rocket boots
    const step = frame === 0 ? 0 : 1;
    px(10, 21, 4, 4, '#4cc4eb');
    px(18, 21, 4, 4, '#4cc4eb');
    px(8, 24 + step, 6, 6, '#1c4ed8');
    px(18, 25 - step, 6, 6, '#1c4ed8');
    px(9, 25 + step, 2, 4, '#487ff5');
    px(19, 26 - step, 2, 4, '#487ff5');
  } else if (id === 'crab') {
    // Crab-Suit Grump: googly eyestalks, puffy red crab suit, scowling yellow face, huge toothy grin!
    const sway = frame === 0 ? 0 : 1;
    // Tall googly eyestalks + tiny eyelashes
    px(11 + sway, 3 + bob, 4, 4, '#ffffff');
    px(17 - sway, 3 + bob, 4, 4, '#ffffff');
    px(12 + sway, 4 + bob, 2, 2, '#141414'); // pupil L
    px(18 - sway, 4 + bob, 2, 2, '#141414'); // pupil R
    px(12, 7 + bob, 2, 3, '#d64538'); // stalk L
    px(18, 7 + bob, 2, 3, '#d64538'); // stalk R
    // Big puffy red crab body + bulbous claws
    px(8, 10 + bob, 16, 14, '#d9483b');
    px(6, 13 + bob, 20, 10, '#d9483b');
    px(2, 15 + bob + sway, 6, 6, '#cf3d30'); // claw L
    px(24, 15 + bob - sway, 6, 6, '#cf3d30'); // claw R
    // Scowling yellow square face peering out!
    px(12, 11 + bob, 8, 6, '#f4e698');
    px(13, 12 + bob, 2, 1, '#262018'); // angry brow L
    px(17, 12 + bob, 2, 1, '#262018'); // angry brow R
    px(13, 13 + bob, 2, 2, '#ffffff');
    px(17, 13 + bob, 2, 2, '#ffffff');
    px(14, 13 + bob, 1, 1, '#141414');
    px(17, 13 + bob, 1, 1, '#141414');
    px(15, 15 + bob, 2, 1, '#ffffff'); // tiny buck teeth
    // HUGE wide white crab-costume grin across belly!
    px(10, 19 + bob, 12, 3, '#ffffff');
    px(12, 19 + bob, 1, 3, '#2b1b18');
    px(15, 19 + bob, 1, 3, '#2b1b18');
    px(18, 19 + bob, 1, 3, '#2b1b18');
    // Skinny striped legs & tiny black shoes
    px(12, 24, 2, 4, '#f2eee4');
    px(18, 24, 2, 4, '#f2eee4');
    px(10 + sway, 28, 4, 2, '#141414');
    px(18 - sway, 28, 4, 2, '#141414');
  } else if (id === 'bottles') {
    // Iconic Bottle Duo: Blue Hibiscus Bottle (left) & Sparkling Green Bottle (right)!
    const wL = frame === 0 ? 0 : -1;
    const wR = frame === 0 ? -1 : 0;
    // Left: Blue Hibiscus Bottle
    px(5, 6 + wL, 5, 3, '#1a2744'); // cap
    px(3, 9 + wL, 9, 15, '#5b90bd'); // blue bottle body
    px(4, 10 + wL, 2, 12, '#8cc0e8'); // sheen
    px(5, 11 + wL, 4, 4, '#d9b59c'); // face cutout
    px(6, 12 + wL, 1, 1, '#1c1816');
    px(8, 12 + wL, 1, 1, '#1c1816');
    px(6, 17 + wL, 4, 3, '#e62d7a'); // bright pink hibiscus flower!
    px(3, 21 + wL, 9, 3, '#eef4f8'); // white bottom band
    px(5, 24, 2, 5, '#1d2028');
    px(9, 24, 2, 5, '#1d2028');
    // Right: Sparkling Green Bottle
    px(20, 7 + wR, 5, 3, '#d4ae3c'); // gold cap
    px(18, 10 + wR, 9, 15, '#2f9858'); // green bottle body
    px(19, 11 + wR, 2, 12, '#62c987'); // highlight
    px(18, 13 + wR, 9, 2, '#e6b84c'); // gold collar band
    px(20, 11 + wR, 4, 3, '#7d4d34'); // happy face cutout
    px(21, 13 + wR, 2, 1, '#ffffff'); // grin!
    px(20, 25, 2, 4, '#1d2028');
    px(24, 25, 2, 4, '#1d2028');
  } else if (id === 'mori') {
    // Straw sunhat botanist (upgraded to 32x32)
    px(7, 6 + bob, 18, 3, '#e2c278');
    px(10, 3 + bob, 12, 4, '#d4af5e');
    px(10, 6 + bob, 12, 1, '#d46b90');
    px(12, 9 + bob, 8, 5, '#f7dcc8');
    px(13, 11 + bob, 1, 1, '#1b2230');
    px(18, 11 + bob, 1, 1, '#1b2230');
    px(9, 14 + bob, 14, 10, '#6c8c62');
    px(12, 15 + bob, 8, 9, '#faf6ec');
    px(21, 15 + bob, 4, 3, '#f09eb9');
    px(22, 14 + bob, 2, 1, '#fff2f6');
    px(12, 24, 3, frame === 0 ? 5 : 4, '#3b2b24');
    px(17, 24, 3, frame === 0 ? 4 : 5, '#3b2b24');
  } else if (id === 'ollie') {
    // Tuxedo Meadow Cat (32x32)
    const tailY = frame === 0 ? 14 : 13;
    px(22, tailY, 3, 7, '#1e2430');
    px(23, tailY - 2, 3, 3, '#faf9f5');
    px(9, 17 + bob, 13, 7, '#1e2430');
    px(12, 18 + bob, 6, 6, '#faf9f5');
    px(8, 10 + bob, 10, 7, '#1e2430');
    px(8, 7 + bob, 3, 3, '#1e2430');
    px(15, 7 + bob, 3, 3, '#1e2430');
    px(9, 8 + bob, 1, 2, '#f09eb9');
    px(16, 8 + bob, 1, 2, '#f09eb9');
    px(10, 13 + bob, 2, 2, '#f4d35e');
    px(14, 13 + bob, 2, 2, '#f4d35e');
    px(12, 15 + bob, 2, 1, '#f09eb9');
    px(11, 24, 3, frame === 0 ? 4 : 3, '#faf9f5');
    px(18, 24, 3, frame === 0 ? 3 : 4, '#faf9f5');
  } else if (id === 'pip') {
    // Paper Courier (32x32)
    px(10, 4 + bob, 12, 4, '#183A8A');
    px(9, 7 + bob, 15, 2, '#10296A');
    px(12, 9 + bob, 8, 5, '#f8dfc9');
    px(13, 11 + bob, 1, 1, '#1b2230');
    px(18, 11 + bob, 1, 1, '#1b2230');
    px(10, 14 + bob, 12, 10, '#2753b8');
    px(19, 16 + bob, 6, 6, '#faf9f5');
    px(21, 18 + bob, 3, 2, '#C93B2B');
    px(12, 24, 3, frame === 0 ? 5 : 4, '#1d2536');
    px(17, 24, 3, frame === 0 ? 4 : 5, '#1d2536');
  } else if (id === 'bram') {
    // Acoustic Tuner (32x32)
    px(11, 4 + bob, 10, 4, '#4c382c');
    px(12, 8 + bob, 8, 5, '#f3d6be');
    px(12, 10 + bob, 3, 2, '#183A8A');
    px(17, 10 + bob, 3, 2, '#183A8A');
    px(10, 13 + bob, 12, 11, '#2d2830');
    px(13, 13 + bob, 6, 4, '#faf9f5');
    px(15, 15 + bob, 2, 4, '#c88c1e');
    px(23, 9 + bob, 2, 9, '#e2b548');
    px(22, 8 + bob, 1, 4, '#e2b548');
    px(25, 8 + bob, 1, 4, '#e2b548');
    px(12, 24, 3, frame === 0 ? 5 : 4, '#1c1c22');
    px(17, 24, 3, frame === 0 ? 4 : 5, '#1c1c22');
  } else if (id === 'kiki') {
    // Cobalt-and-blush Sky Finch (32x32)
    const wingY = frame === 0 ? 16 : 13;
    px(12, 10 + bob, 5, 3, '#f09eb9');
    px(10, 13 + bob, 10, 7, '#4a7ed6');
    px(12, 17 + bob, 7, 4, '#faf9f5');
    px(7, 14 + bob, 3, 3, '#e2a83c');
    px(12, 14 + bob, 2, 2, '#111622');
    px(15, wingY, 7, 4, '#183A8A');
    px(20, 15 + bob, 5, 3, '#2a56a8');
    px(13, 21, 2, 6, '#c88c1e');
    px(17, 21, 2, 6, '#c88c1e');
  } else {
    // Luma Lantern Keeper (32x32)
    px(10, 5 + bob, 12, 5, '#efe9db');
    px(12, 9 + bob, 8, 4, '#f7dfc9');
    px(13, 11 + bob, 1, 1, '#183A8A');
    px(18, 11 + bob, 1, 1, '#183A8A');
    px(9, 13 + bob, 14, 13, '#f5f0e2');
    px(10, 13 + bob, 12, 2, '#183A8A');
    px(9, 25 + bob, 14, 2, '#183A8A');
    px(23, 12 + bob, 6, 7, frame === 0 ? '#ffd87a' : '#ffe8a3');
    px(24, 13 + bob, 4, 5, '#fff9e6');
    px(23, 11 + bob, 6, 1, '#362d26');
    px(23, 19 + bob, 6, 1, '#362d26');
  }

  return c;
}
