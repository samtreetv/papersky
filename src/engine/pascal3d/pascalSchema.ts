// Pascal3D Semantic Scene Graph Schema, Multi-Level Architectural Presets,
// Command Dispatch (Standalone + External Agent/MCP Interop), and Spatial Metrics.
//
// Compatible with Pascal3D's flat ID-indexed dictionary hierarchy:
//   Site -> Building -> Level -> { Slab, Wall (+ Door/Window openings), Stair, Roof, Item, Zone }

export type PascalMaterialId =
  | 'travertine'
  | 'concrete'
  | 'cedar'
  | 'plaster'
  | 'slate'
  | 'oak'
  | 'bronze';

export type PascalItemKind =
  | 'courtyard-tree'
  | 'reflecting-pool'
  | 'lantern-column'
  | 'bench-plinth'
  | 'acoustic-monolith'
  | 'beacon-orb';

export type PascalPresetId = 'pavilion' | 'citadel' | 'atelier';

export type PascalCameraMode = 'third' | 'fps' | 'orbit' | 'plan';

export type PascalToolId =
  | 'explore'
  | 'place-wall'
  | 'place-door'
  | 'place-window'
  | 'place-item'
  | 'paint-material'
  | 'delete';

export type PascalNodeType =
  | 'site'
  | 'building'
  | 'level'
  | 'slab'
  | 'wall'
  | 'stair'
  | 'roof'
  | 'item'
  | 'zone';

export interface PascalOpening {
  id: string;
  kind: 'door' | 'window';
  /** Offset distance from wall start point along wall axis (meters) */
  offset: number;
  width: number;
  height: number;
  /** Sill elevation above wall bottom (0 for doors) */
  sill: number;
  /** Door swing state (0 = closed, 1 = open) */
  openRatio?: number;
  /** Optional hinge side */
  hinge?: 'left' | 'right';
}

export interface PascalNodeBase {
  id: string;
  type: PascalNodeType;
  name: string;
  parentId: string | null;
  children: string[];
  visible?: boolean;
}

export interface PascalSiteNode extends PascalNodeBase {
  type: 'site';
  terrainSeed: number;
  terrainAmplitude: number;
  biome: 'blue-ridge' | 'limestone-cliff' | 'alpine-meadow';
}

export interface PascalBuildingNode extends PascalNodeBase {
  type: 'building';
  position: [number, number, number];
  rotationY: number;
}

export interface PascalLevelNode extends PascalNodeBase {
  type: 'level';
  index: number;
  elevation: number;
  height: number;
}

export interface PascalSlabNode extends PascalNodeBase {
  type: 'slab';
  /** 2D polygon vertices [x, z] in building coordinates */
  polygon: [number, number][];
  thickness: number;
  material: PascalMaterialId;
  /** Optional rectangular oculus / stair cutout holes [minX, minZ, maxX, maxZ] */
  cutouts?: [number, number, number, number][];
}

export interface PascalWallNode extends PascalNodeBase {
  type: 'wall';
  start: [number, number];
  end: [number, number];
  height: number;
  thickness: number;
  material: PascalMaterialId;
  openings: PascalOpening[];
}

export interface PascalStairNode extends PascalNodeBase {
  type: 'stair';
  /** Bottom center start [x, z] and top center end [x, z] */
  start: [number, number];
  end: [number, number];
  width: number;
  rise: number;
  steps: number;
  material: PascalMaterialId;
  railing: boolean;
}

export interface PascalRoofNode extends PascalNodeBase {
  type: 'roof';
  polygon: [number, number][];
  thickness: number;
  overhang: number;
  material: PascalMaterialId;
  /** Optional open skylight oculus [cx, cz, width, depth] */
  oculus?: [number, number, number, number];
}

export interface PascalItemNode extends PascalNodeBase {
  type: 'item';
  kind: PascalItemKind;
  position: [number, number, number];
  rotationY: number;
  scale: [number, number, number];
  material?: PascalMaterialId;
  activated?: boolean;
  toneHz?: number;
}

export interface PascalZoneNode extends PascalNodeBase {
  type: 'zone';
  polygon: [number, number][];
  colorHex: string;
}

export type PascalNode =
  | PascalSiteNode
  | PascalBuildingNode
  | PascalLevelNode
  | PascalSlabNode
  | PascalWallNode
  | PascalStairNode
  | PascalRoofNode
  | PascalItemNode
  | PascalZoneNode;

export interface PascalSceneDocument {
  schema: 'pascal3d/v1';
  id: string;
  name: string;
  presetId: PascalPresetId | 'custom';
  updatedAt: string;
  rootId: string;
  buildingId: string;
  activeLevelId: string;
  spawn: [number, number, number];
  nodes: Record<string, PascalNode>;
}

export interface PascalBuildingMetrics {
  nodeCount: number;
  levelCount: number;
  wallCount: number;
  doorCount: number;
  windowCount: number;
  stairCount: number;
  itemCount: number;
  beaconTotal: number;
  beaconActivated: number;
  totalFloorAreaM2: number;
  totalWallLengthM: number;
}

export interface PascalPresetMeta {
  id: PascalPresetId;
  name: string;
  subtitle: string;
  levels: number;
  accentHex: string;
}

export const PASCAL_PRESETS: PascalPresetMeta[] = [
  {
    id: 'pavilion',
    name: 'Blue Ridge Pavilion',
    subtitle: '2-story cantilevered travertine & cedar gallery around a reflecting pool',
    levels: 2,
    accentHex: '#8ee6a8',
  },
  {
    id: 'citadel',
    name: 'Masada Cliff Terraces',
    subtitle: '3-level stepped limestone colonnade, bridges & rooftop observatory',
    levels: 3,
    accentHex: '#f3c978',
  },
  {
    id: 'atelier',
    name: 'Pascal Glass Atelier',
    subtitle: 'Double-height concrete & glass studio loft with interior mezzanine',
    levels: 2,
    accentHex: '#7bb5dd',
  },
];

export const PASCAL_MATERIALS: {
  id: PascalMaterialId;
  label: string;
  swatch: string;
}[] = [
  { id: 'travertine', label: 'Travertine', swatch: '#d8ccb8' },
  { id: 'concrete', label: 'Concrete', swatch: '#9ea3a8' },
  { id: 'cedar', label: 'Cedar Slats', swatch: '#a76840' },
  { id: 'plaster', label: 'Lime Plaster', swatch: '#ebe4d6' },
  { id: 'slate', label: 'Basalt Slate', swatch: '#3d434a' },
  { id: 'oak', label: 'White Oak', swatch: '#c59c6c' },
  { id: 'bronze', label: 'Bronze Steel', swatch: '#4a3f36' },
];

export const PASCAL_ITEM_CATALOG: {
  kind: PascalItemKind;
  label: string;
  swatch: string;
}[] = [
  { kind: 'beacon-orb', label: 'Resonance Beacon', swatch: '#f3c978' },
  { kind: 'courtyard-tree', label: 'Courtyard Maple', swatch: '#72b87c' },
  { kind: 'lantern-column', label: 'Bronze Lantern', swatch: '#f2b552' },
  { kind: 'bench-plinth', label: 'Travertine Bench', swatch: '#d8ccb8' },
  { kind: 'acoustic-monolith', label: 'Acoustic Stele', swatch: '#7bb5dd' },
  { kind: 'reflecting-pool', label: 'Reflecting Pool', swatch: '#4b8fa8' },
];

export type PascalCommand =
  | {
      op: 'add-wall';
      levelId?: string;
      start: [number, number];
      end: [number, number];
      height?: number;
      thickness?: number;
      material?: PascalMaterialId;
      name?: string;
    }
  | {
      op: 'add-opening';
      wallId: string;
      kind: 'door' | 'window';
      offset: number;
      width?: number;
      height?: number;
      sill?: number;
    }
  | {
      op: 'toggle-door';
      wallId: string;
      openingId: string;
      openRatio?: number;
    }
  | {
      op: 'add-item';
      levelId?: string;
      kind: PascalItemKind;
      position: [number, number, number];
      rotationY?: number;
      scale?: [number, number, number];
      material?: PascalMaterialId;
      name?: string;
    }
  | {
      op: 'set-material';
      nodeId: string;
      material: PascalMaterialId;
    }
  | {
      op: 'remove-node';
      nodeId: string;
    }
  | {
      op: 'activate-beacon';
      nodeId: string;
      activated?: boolean;
    }
  | {
      op: 'add-level';
      name?: string;
      height?: number;
    }
  | {
      op: 'load-preset';
      presetId: PascalPresetId;
    };

let seqCounter = 100;
function nextNodeId(prefix: string): string {
  seqCounter += 1;
  return `${prefix}_${seqCounter.toString(36)}`;
}

function rectPoly(minX: number, minZ: number, maxX: number, maxZ: number): [number, number][] {
  return [
    [minX, minZ],
    [maxX, minZ],
    [maxX, maxZ],
    [minX, maxZ],
  ];
}

function polygonArea2D(poly: [number, number][]): number {
  if (poly.length < 3) return 0;
  let sum = 0;
  for (let i = 0; i < poly.length; i++) {
    const [x1, z1] = poly[i];
    const [x2, z2] = poly[(i + 1) % poly.length];
    sum += x1 * z2 - x2 * z1;
  }
  return Math.abs(sum) * 0.5;
}

class SceneBuilder {
  nodes: Record<string, PascalNode> = {};

  add<T extends PascalNode>(node: T): T {
    this.nodes[node.id] = node;
    if (node.parentId && this.nodes[node.parentId]) {
      const parent = this.nodes[node.parentId];
      if (!parent.children.includes(node.id)) {
        parent.children.push(node.id);
      }
    }
    return node;
  }
}

function buildPavilionPreset(): PascalSceneDocument {
  const b = new SceneBuilder();
  const site = b.add<PascalSiteNode>({
    id: 'site_root',
    type: 'site',
    name: 'Blue Ridge Overlook Site',
    parentId: null,
    children: [],
    terrainSeed: 17,
    terrainAmplitude: 3.4,
    biome: 'blue-ridge',
  });

  const building = b.add<PascalBuildingNode>({
    id: 'bldg_pavilion',
    type: 'building',
    name: 'Courtyard Pavilion',
    parentId: site.id,
    children: [],
    position: [0, 0, 0],
    rotationY: 0,
  });

  // ── LEVEL 1 (Ground Terrace & Gallery, y = 0.0m) ────────────────────────
  const l1 = b.add<PascalLevelNode>({
    id: 'lvl_ground',
    type: 'level',
    name: 'Level 1 · Ground Gallery',
    parentId: building.id,
    children: [],
    index: 0,
    elevation: 0,
    height: 3.6,
  });

  // Main courtyard plinth slab
  b.add<PascalSlabNode>({
    id: 'slab_l1_main',
    type: 'slab',
    name: 'Ground Travertine Plinth',
    parentId: l1.id,
    children: [],
    polygon: rectPoly(-11, -9, 11, 9),
    thickness: 0.36,
    material: 'travertine',
  });

  // Entry forecourt terrace
  b.add<PascalSlabNode>({
    id: 'slab_l1_entry',
    type: 'slab',
    name: 'South Arrival Apron',
    parentId: l1.id,
    children: [],
    polygon: rectPoly(-5.5, 9, 5.5, 13.5),
    thickness: 0.24,
    material: 'slate',
  });

  // West Gallery Enclosure
  b.add<PascalWallNode>({
    id: 'wall_l1_west',
    type: 'wall',
    name: 'West Gallery Wall',
    parentId: l1.id,
    children: [],
    start: [-10, -8],
    end: [-10, 8],
    height: 3.6,
    thickness: 0.32,
    material: 'travertine',
    openings: [
      { id: 'op_w1', kind: 'window', offset: 2.2, width: 3.4, height: 2.2, sill: 0.65 },
      { id: 'op_w2', kind: 'window', offset: 9.8, width: 3.8, height: 2.2, sill: 0.65 },
    ],
  });

  // North Clerestory Spine Wall
  b.add<PascalWallNode>({
    id: 'wall_l1_north',
    type: 'wall',
    name: 'North Ridge Wall',
    parentId: l1.id,
    children: [],
    start: [-10, -8],
    end: [10, -8],
    height: 3.6,
    thickness: 0.34,
    material: 'concrete',
    openings: [
      { id: 'op_n1', kind: 'window', offset: 2.4, width: 4.4, height: 2.35, sill: 0.55 },
      { id: 'op_n2', kind: 'door', offset: 9.1, width: 2.0, height: 2.75, sill: 0, openRatio: 0.35, hinge: 'left' },
      { id: 'op_n3', kind: 'window', offset: 13.4, width: 4.2, height: 2.35, sill: 0.55 },
    ],
  });

  // East Cedar Reading Wing Wall
  b.add<PascalWallNode>({
    id: 'wall_l1_east',
    type: 'wall',
    name: 'East Cedar Wing',
    parentId: l1.id,
    children: [],
    start: [10, -8],
    end: [10, 8],
    height: 3.6,
    thickness: 0.3,
    material: 'cedar',
    openings: [
      { id: 'op_e1', kind: 'window', offset: 2.5, width: 3.8, height: 2.2, sill: 0.6 },
      { id: 'op_e2', kind: 'door', offset: 10.2, width: 1.6, height: 2.6, sill: 0, openRatio: 0, hinge: 'right' },
    ],
  });

  // South Portal Wall (with wide monumental pivot entry door)
  b.add<PascalWallNode>({
    id: 'wall_l1_south_w',
    type: 'wall',
    name: 'South Colonnade West',
    parentId: l1.id,
    children: [],
    start: [-10, 8],
    end: [-2.4, 8],
    height: 3.6,
    thickness: 0.32,
    material: 'travertine',
    openings: [
      { id: 'op_sw1', kind: 'window', offset: 1.6, width: 4.2, height: 2.4, sill: 0.45 },
    ],
  });

  b.add<PascalWallNode>({
    id: 'wall_l1_south_portal',
    type: 'wall',
    name: 'Main Entry Pivot Wall',
    parentId: l1.id,
    children: [],
    start: [-2.4, 8],
    end: [2.4, 8],
    height: 3.6,
    thickness: 0.3,
    material: 'bronze',
    openings: [
      { id: 'op_entry_door', kind: 'door', offset: 1.3, width: 2.2, height: 2.85, sill: 0, openRatio: 0.72, hinge: 'left' },
    ],
  });

  b.add<PascalWallNode>({
    id: 'wall_l1_south_e',
    type: 'wall',
    name: 'South Colonnade East',
    parentId: l1.id,
    children: [],
    start: [2.4, 8],
    end: [10, 8],
    height: 3.6,
    thickness: 0.32,
    material: 'travertine',
    openings: [
      { id: 'op_se1', kind: 'window', offset: 1.8, width: 4.0, height: 2.4, sill: 0.45 },
    ],
  });

  // Interior Gallery Baffle Partition (West)
  b.add<PascalWallNode>({
    id: 'wall_l1_baffle',
    type: 'wall',
    name: 'Gallery Acoustic Baffle',
    parentId: l1.id,
    children: [],
    start: [-4.5, -6.5],
    end: [-4.5, 2.5],
    height: 3.4,
    thickness: 0.24,
    material: 'plaster',
    openings: [
      { id: 'op_baffle_door', kind: 'door', offset: 3.4, width: 1.8, height: 2.65, sill: 0, openRatio: 0.85, hinge: 'right' },
    ],
  });

  // Monumental Stair connecting Level 1 -> Level 2 (East side, walking North)
  b.add<PascalStairNode>({
    id: 'stair_l1_to_l2',
    type: 'stair',
    name: 'East Gallery Staircase',
    parentId: l1.id,
    children: [],
    start: [7.2, 4.8],
    end: [7.2, -3.2],
    width: 2.4,
    rise: 3.6,
    steps: 18,
    material: 'oak',
    railing: true,
  });

  // Ground Level Architectural & Playable Items
  b.add<PascalItemNode>({
    id: 'item_pool_center',
    type: 'item',
    name: 'Courtyard Reflecting Pool',
    parentId: l1.id,
    children: [],
    kind: 'reflecting-pool',
    position: [0.4, 0, 0.2],
    rotationY: 0,
    scale: [5.4, 1, 5.2],
  });

  b.add<PascalItemNode>({
    id: 'item_tree_sw',
    type: 'item',
    name: 'Courtyard Red Maple',
    parentId: l1.id,
    children: [],
    kind: 'courtyard-tree',
    position: [-7.2, 0, 4.4],
    rotationY: 0.5,
    scale: [1.05, 1.1, 1.05],
  });

  b.add<PascalItemNode>({
    id: 'item_tree_outer_w',
    type: 'item',
    name: 'West Ridge Maple',
    parentId: l1.id,
    children: [],
    kind: 'courtyard-tree',
    position: [-14.5, -0.1, 4.0],
    rotationY: 1.3,
    scale: [1.35, 1.35, 1.35],
  });

  b.add<PascalItemNode>({
    id: 'item_tree_outer_e',
    type: 'item',
    name: 'East Ridge Maple',
    parentId: l1.id,
    children: [],
    kind: 'courtyard-tree',
    position: [14.2, -0.1, -3.5],
    rotationY: 2.2,
    scale: [1.4, 1.3, 1.4],
  });

  b.add<PascalItemNode>({
    id: 'item_lantern_entry_w',
    type: 'item',
    name: 'Entry Lantern West',
    parentId: l1.id,
    children: [],
    kind: 'lantern-column',
    position: [-3.4, 0, 10.6],
    rotationY: 0,
    scale: [1, 1, 1],
  });

  b.add<PascalItemNode>({
    id: 'item_lantern_entry_e',
    type: 'item',
    name: 'Entry Lantern East',
    parentId: l1.id,
    children: [],
    kind: 'lantern-column',
    position: [3.4, 0, 10.6],
    rotationY: 0,
    scale: [1, 1, 1],
  });

  b.add<PascalItemNode>({
    id: 'item_bench_west',
    type: 'item',
    name: 'Gallery Viewing Bench',
    parentId: l1.id,
    children: [],
    kind: 'bench-plinth',
    position: [-7.2, 0, -2.5],
    rotationY: Math.PI / 2,
    scale: [1.1, 1, 1],
  });

  b.add<PascalItemNode>({
    id: 'item_monolith_n',
    type: 'item',
    name: 'North Acoustic Stele',
    parentId: l1.id,
    children: [],
    kind: 'acoustic-monolith',
    position: [-1.4, 0, -5.6],
    rotationY: 0.25,
    scale: [1, 1, 1],
    toneHz: 293.66,
  });

  // Playable Resonance Beacons (Level 1)
  b.add<PascalItemNode>({
    id: 'beacon_1',
    type: 'item',
    name: 'South Courtyard Beacon',
    parentId: l1.id,
    children: [],
    kind: 'beacon-orb',
    position: [0.4, 0, 4.6],
    rotationY: 0,
    scale: [1, 1, 1],
    activated: false,
    toneHz: 261.63,
  });

  b.add<PascalItemNode>({
    id: 'beacon_2',
    type: 'item',
    name: 'West Gallery Beacon',
    parentId: l1.id,
    children: [],
    kind: 'beacon-orb',
    position: [-7.4, 0, -5.5],
    rotationY: 0,
    scale: [1, 1, 1],
    activated: false,
    toneHz: 329.63,
  });

  b.add<PascalItemNode>({
    id: 'beacon_3',
    type: 'item',
    name: 'North Meadow Beacon',
    parentId: l1.id,
    children: [],
    kind: 'beacon-orb',
    position: [0.5, 0, -11.5],
    rotationY: 0,
    scale: [1, 1, 1],
    activated: false,
    toneHz: 392.0,
  });

  // ── LEVEL 2 (Cantilevered Overlook Deck & Study, y = 3.6m) ──────────────
  const l2 = b.add<PascalLevelNode>({
    id: 'lvl_upper',
    type: 'level',
    name: 'Level 2 · Cantilever Terrace',
    parentId: building.id,
    children: [],
    index: 1,
    elevation: 3.6,
    height: 3.4,
  });

  // Upper slab with cutout for stairwell & reflecting-pool light well
  b.add<PascalSlabNode>({
    id: 'slab_l2_main',
    type: 'slab',
    name: 'Upper Cantilever Floorplate',
    parentId: l2.id,
    children: [],
    polygon: rectPoly(-11.2, -9.2, 10.6, 7.6),
    thickness: 0.34,
    material: 'oak',
    cutouts: [
      [5.6, -3.5, 8.8, 5.2], // Stairwell opening
      [-2.2, -2.4, 3.0, 2.8], // Open-air courtyard light well over pool
    ],
  });

  // Upper Study Pavilion Enclosure (West & North)
  b.add<PascalWallNode>({
    id: 'wall_l2_north',
    type: 'wall',
    name: 'Upper Panorama Wall',
    parentId: l2.id,
    children: [],
    start: [-10.2, -8.2],
    end: [9.4, -8.2],
    height: 3.4,
    thickness: 0.28,
    material: 'plaster',
    openings: [
      { id: 'op_l2_n1', kind: 'window', offset: 1.8, width: 6.2, height: 2.35, sill: 0.5 },
      { id: 'op_l2_n2', kind: 'window', offset: 10.6, width: 6.2, height: 2.35, sill: 0.5 },
    ],
  });

  b.add<PascalWallNode>({
    id: 'wall_l2_west',
    type: 'wall',
    name: 'Upper Cedar Clerestory',
    parentId: l2.id,
    children: [],
    start: [-10.2, -8.2],
    end: [-10.2, 5.8],
    height: 3.4,
    thickness: 0.28,
    material: 'cedar',
    openings: [
      { id: 'op_l2_w1', kind: 'window', offset: 2.4, width: 4.5, height: 2.2, sill: 0.6 },
      { id: 'op_l2_w2', kind: 'door', offset: 9.2, width: 1.9, height: 2.6, sill: 0, openRatio: 0.5, hinge: 'left' },
    ],
  });

  // Low architectural parapet walls along open south/east terrace edge
  b.add<PascalWallNode>({
    id: 'wall_l2_parapet_s',
    type: 'wall',
    name: 'South Terrace Parapet',
    parentId: l2.id,
    children: [],
    start: [-10.2, 7.2],
    end: [9.8, 7.2],
    height: 1.05,
    thickness: 0.2,
    material: 'concrete',
    openings: [],
  });

  b.add<PascalWallNode>({
    id: 'wall_l2_parapet_e',
    type: 'wall',
    name: 'East Terrace Parapet',
    parentId: l2.id,
    children: [],
    start: [10.0, -8.2],
    end: [10.0, 7.2],
    height: 1.05,
    thickness: 0.2,
    material: 'concrete',
    openings: [],
  });

  // Cantilevered Floating Roof Canopy with Skylight Oculus
  b.add<PascalRoofNode>({
    id: 'roof_pavilion',
    type: 'roof',
    name: 'Cantilever Oculus Roof',
    parentId: l2.id,
    children: [],
    polygon: rectPoly(-11.4, -9.4, 5.2, 4.8),
    thickness: 0.32,
    overhang: 0.8,
    material: 'slate',
    oculus: [-0.8, -1.5, 4.8, 4.6],
  });

  b.add<PascalItemNode>({
    id: 'item_l2_lantern',
    type: 'item',
    name: 'Terrace Lantern',
    parentId: l2.id,
    children: [],
    kind: 'lantern-column',
    position: [-6.4, 0, 5.2],
    rotationY: 0,
    scale: [0.95, 0.95, 0.95],
  });

  b.add<PascalItemNode>({
    id: 'item_l2_bench',
    type: 'item',
    name: 'Overlook Terrace Bench',
    parentId: l2.id,
    children: [],
    kind: 'bench-plinth',
    position: [-1.2, 0, 5.2],
    rotationY: 0,
    scale: [1.2, 1, 1],
  });

  // Playable Resonance Beacons (Level 2)
  b.add<PascalItemNode>({
    id: 'beacon_4',
    type: 'item',
    name: 'Upper Study Beacon',
    parentId: l2.id,
    children: [],
    kind: 'beacon-orb',
    position: [-6.8, 0, -4.6],
    rotationY: 0,
    scale: [1, 1, 1],
    activated: false,
    toneHz: 440.0,
  });

  b.add<PascalItemNode>({
    id: 'beacon_5',
    type: 'item',
    name: 'Skyline Overlook Beacon',
    parentId: l2.id,
    children: [],
    kind: 'beacon-orb',
    position: [2.8, 0, 5.4],
    rotationY: 0,
    scale: [1, 1, 1],
    activated: false,
    toneHz: 523.25,
  });

  return {
    schema: 'pascal3d/v1',
    id: 'pascal_pavilion_v1',
    name: 'Blue Ridge Courtyard Pavilion',
    presetId: 'pavilion',
    updatedAt: new Date().toISOString(),
    rootId: site.id,
    buildingId: building.id,
    activeLevelId: l1.id,
    spawn: [0, 0.05, 11.8],
    nodes: b.nodes,
  };
}

function buildCitadelPreset(): PascalSceneDocument {
  const b = new SceneBuilder();
  const site = b.add<PascalSiteNode>({
    id: 'site_citadel',
    type: 'site',
    name: 'Masada Cliff Plateau',
    parentId: null,
    children: [],
    terrainSeed: 42,
    terrainAmplitude: 5.2,
    biome: 'limestone-cliff',
  });

  const building = b.add<PascalBuildingNode>({
    id: 'bldg_citadel',
    type: 'building',
    name: 'Masada Cliff Terraces',
    parentId: site.id,
    children: [],
    position: [0, 0, 0],
    rotationY: 0,
  });

  // Level 1: Water Court
  const l1 = b.add<PascalLevelNode>({
    id: 'lvl_c1',
    type: 'level',
    name: 'Level 1 · Cistern Court',
    parentId: building.id,
    children: [],
    index: 0,
    elevation: 0,
    height: 3.4,
  });

  b.add<PascalSlabNode>({
    id: 'slab_c1',
    type: 'slab',
    name: 'Limestone Cistern Plinth',
    parentId: l1.id,
    children: [],
    polygon: rectPoly(-11, -10, 11, 10),
    thickness: 0.45,
    material: 'travertine',
  });

  b.add<PascalWallNode>({
    id: 'wall_c1_n',
    type: 'wall',
    name: 'North Bastion Wall',
    parentId: l1.id,
    children: [],
    start: [-10, -9],
    end: [10, -9],
    height: 3.4,
    thickness: 0.44,
    material: 'travertine',
    openings: [
      { id: 'c_n1', kind: 'window', offset: 2.2, width: 3.2, height: 2.1, sill: 0.7 },
      { id: 'c_n2', kind: 'door', offset: 8.8, width: 2.4, height: 2.7, sill: 0, openRatio: 0.8, hinge: 'left' },
      { id: 'c_n3', kind: 'window', offset: 14.2, width: 3.2, height: 2.1, sill: 0.7 },
    ],
  });

  b.add<PascalWallNode>({
    id: 'wall_c1_w',
    type: 'wall',
    name: 'West Colonnade Wall',
    parentId: l1.id,
    children: [],
    start: [-10, -9],
    end: [-10, 9],
    height: 3.4,
    thickness: 0.42,
    material: 'travertine',
    openings: [
      { id: 'c_w1', kind: 'window', offset: 2.5, width: 4.0, height: 2.2, sill: 0.6 },
      { id: 'c_w2', kind: 'window', offset: 10.5, width: 4.0, height: 2.2, sill: 0.6 },
    ],
  });

  b.add<PascalWallNode>({
    id: 'wall_c1_e',
    type: 'wall',
    name: 'East Colonnade Wall',
    parentId: l1.id,
    children: [],
    start: [10, -9],
    end: [10, 9],
    height: 3.4,
    thickness: 0.42,
    material: 'travertine',
    openings: [
      { id: 'c_e1', kind: 'window', offset: 2.5, width: 4.0, height: 2.2, sill: 0.6 },
      { id: 'c_e2', kind: 'window', offset: 10.5, width: 4.0, height: 2.2, sill: 0.6 },
    ],
  });

  b.add<PascalStairNode>({
    id: 'stair_c1_c2',
    type: 'stair',
    name: 'West Processional Stair',
    parentId: l1.id,
    children: [],
    start: [-6.8, 6.4],
    end: [-6.8, -1.6],
    width: 2.6,
    rise: 3.4,
    steps: 17,
    material: 'travertine',
    railing: true,
  });

  b.add<PascalItemNode>({
    id: 'item_c_pool',
    type: 'item',
    name: 'Desert Cistern Pool',
    parentId: l1.id,
    children: [],
    kind: 'reflecting-pool',
    position: [1.5, 0, 1.5],
    rotationY: 0,
    scale: [6.4, 1, 5.2],
  });

  b.add<PascalItemNode>({
    id: 'beacon_c1',
    type: 'item',
    name: 'Cistern Beacon',
    parentId: l1.id,
    children: [],
    kind: 'beacon-orb',
    position: [1.5, 0, 6.8],
    rotationY: 0,
    scale: [1, 1, 1],
    activated: false,
    toneHz: 246.94,
  });

  b.add<PascalItemNode>({
    id: 'beacon_c2',
    type: 'item',
    name: 'East Arcade Beacon',
    parentId: l1.id,
    children: [],
    kind: 'beacon-orb',
    position: [7.6, 0, -5.5],
    rotationY: 0,
    scale: [1, 1, 1],
    activated: false,
    toneHz: 293.66,
  });

  // Level 2: Middle Terrace
  const l2 = b.add<PascalLevelNode>({
    id: 'lvl_c2',
    type: 'level',
    name: 'Level 2 · Horizon Terrace',
    parentId: building.id,
    children: [],
    index: 1,
    elevation: 3.4,
    height: 3.2,
  });

  b.add<PascalSlabNode>({
    id: 'slab_c2',
    type: 'slab',
    name: 'Middle Horizon Deck',
    parentId: l2.id,
    children: [],
    polygon: rectPoly(-10.2, -9.2, 8.8, 5.2),
    thickness: 0.36,
    material: 'plaster',
    cutouts: [[-8.4, -2.0, -5.2, 6.6]],
  });

  b.add<PascalWallNode>({
    id: 'wall_c2_n',
    type: 'wall',
    name: 'Horizon Archway Wall',
    parentId: l2.id,
    children: [],
    start: [-9.2, -8.4],
    end: [7.8, -8.4],
    height: 3.2,
    thickness: 0.36,
    material: 'travertine',
    openings: [
      { id: 'c2_w1', kind: 'window', offset: 2.0, width: 4.5, height: 2.1, sill: 0.55 },
      { id: 'c2_w2', kind: 'window', offset: 9.5, width: 5.0, height: 2.1, sill: 0.55 },
    ],
  });

  b.add<PascalWallNode>({
    id: 'wall_c2_parapet',
    type: 'wall',
    name: 'Middle Terrace Parapet',
    parentId: l2.id,
    children: [],
    start: [-4.5, 4.8],
    end: [8.4, 4.8],
    height: 1.0,
    thickness: 0.24,
    material: 'travertine',
    openings: [],
  });

  b.add<PascalStairNode>({
    id: 'stair_c2_c3',
    type: 'stair',
    name: 'Observatory Ascent Stair',
    parentId: l2.id,
    children: [],
    start: [5.6, 2.8],
    end: [5.6, -4.4],
    width: 2.3,
    rise: 3.2,
    steps: 16,
    material: 'travertine',
    railing: true,
  });

  b.add<PascalItemNode>({
    id: 'item_c2_lantern',
    type: 'item',
    name: 'Terrace Brazier Lantern',
    parentId: l2.id,
    children: [],
    kind: 'lantern-column',
    position: [-2.0, 0, 2.2],
    rotationY: 0,
    scale: [1, 1.1, 1],
  });

  b.add<PascalItemNode>({
    id: 'beacon_c3',
    type: 'item',
    name: 'Horizon Terrace Beacon',
    parentId: l2.id,
    children: [],
    kind: 'beacon-orb',
    position: [-1.5, 0, -4.5],
    rotationY: 0,
    scale: [1, 1, 1],
    activated: false,
    toneHz: 369.99,
  });

  // Level 3: Rooftop Observatory
  const l3 = b.add<PascalLevelNode>({
    id: 'lvl_c3',
    type: 'level',
    name: 'Level 3 · Sky Observatory',
    parentId: building.id,
    children: [],
    index: 2,
    elevation: 6.6,
    height: 3.0,
  });

  b.add<PascalSlabNode>({
    id: 'slab_c3',
    type: 'slab',
    name: 'Sky Observatory Platform',
    parentId: l3.id,
    children: [],
    polygon: rectPoly(-7.4, -8.8, 7.6, 0.8),
    thickness: 0.34,
    material: 'slate',
    cutouts: [[4.2, -4.8, 7.0, 3.0]],
  });

  b.add<PascalRoofNode>({
    id: 'roof_c3',
    type: 'roof',
    name: 'Observatory Solar Canopy',
    parentId: l3.id,
    children: [],
    polygon: rectPoly(-6.8, -8.2, 3.2, -1.2),
    thickness: 0.28,
    overhang: 0.6,
    material: 'bronze',
    oculus: [-1.8, -4.7, 3.2, 3.0],
  });

  b.add<PascalItemNode>({
    id: 'item_c3_monolith',
    type: 'item',
    name: 'Zenith Tuning Stele',
    parentId: l3.id,
    children: [],
    kind: 'acoustic-monolith',
    position: [-4.4, 0, -4.7],
    rotationY: 0,
    scale: [1.1, 1.15, 1.1],
    toneHz: 493.88,
  });

  b.add<PascalItemNode>({
    id: 'beacon_c4',
    type: 'item',
    name: 'Observatory Oculus Beacon',
    parentId: l3.id,
    children: [],
    kind: 'beacon-orb',
    position: [-1.8, 0, -4.7],
    rotationY: 0,
    scale: [1.15, 1.15, 1.15],
    activated: false,
    toneHz: 587.33,
  });

  return {
    schema: 'pascal3d/v1',
    id: 'pascal_citadel_v1',
    name: 'Masada Cliff Terraces',
    presetId: 'citadel',
    updatedAt: new Date().toISOString(),
    rootId: site.id,
    buildingId: building.id,
    activeLevelId: l1.id,
    spawn: [-6.8, 0.05, 12.2],
    nodes: b.nodes,
  };
}

function buildAtelierPreset(): PascalSceneDocument {
  const b = new SceneBuilder();
  const site = b.add<PascalSiteNode>({
    id: 'site_atelier',
    type: 'site',
    name: 'Alpine Meadow Atelier Site',
    parentId: null,
    children: [],
    terrainSeed: 88,
    terrainAmplitude: 2.2,
    biome: 'alpine-meadow',
  });

  const building = b.add<PascalBuildingNode>({
    id: 'bldg_atelier',
    type: 'building',
    name: 'Pascal Glass Atelier',
    parentId: site.id,
    children: [],
    position: [0, 0, 0],
    rotationY: 0,
  });

  const l1 = b.add<PascalLevelNode>({
    id: 'lvl_a1',
    type: 'level',
    name: 'Level 1 · Studio Floor',
    parentId: building.id,
    children: [],
    index: 0,
    elevation: 0,
    height: 3.8,
  });

  b.add<PascalSlabNode>({
    id: 'slab_a1',
    type: 'slab',
    name: 'Polished Concrete Floor',
    parentId: l1.id,
    children: [],
    polygon: rectPoly(-10.5, -8.5, 10.5, 8.5),
    thickness: 0.34,
    material: 'concrete',
  });

  b.add<PascalWallNode>({
    id: 'wall_a1_n',
    type: 'wall',
    name: 'North Concrete Spine',
    parentId: l1.id,
    children: [],
    start: [-9.8, -7.8],
    end: [9.8, -7.8],
    height: 7.2,
    thickness: 0.36,
    material: 'concrete',
    openings: [
      { id: 'a_n1', kind: 'window', offset: 1.5, width: 7.0, height: 5.2, sill: 0.7 },
      { id: 'a_n2', kind: 'window', offset: 11.0, width: 7.0, height: 5.2, sill: 0.7 },
    ],
  });

  b.add<PascalWallNode>({
    id: 'wall_a1_w',
    type: 'wall',
    name: 'West Studio Glass Wall',
    parentId: l1.id,
    children: [],
    start: [-9.8, -7.8],
    end: [-9.8, 7.8],
    height: 3.8,
    thickness: 0.28,
    material: 'bronze',
    openings: [
      { id: 'a_w1', kind: 'window', offset: 1.2, width: 5.6, height: 2.9, sill: 0.3 },
      { id: 'a_w2', kind: 'window', offset: 8.4, width: 5.6, height: 2.9, sill: 0.3 },
    ],
  });

  b.add<PascalWallNode>({
    id: 'wall_a1_e',
    type: 'wall',
    name: 'East Cedar Library Wall',
    parentId: l1.id,
    children: [],
    start: [9.8, -7.8],
    end: [9.8, 7.8],
    height: 3.8,
    thickness: 0.3,
    material: 'cedar',
    openings: [
      { id: 'a_e1', kind: 'door', offset: 6.4, width: 2.2, height: 2.8, sill: 0, openRatio: 0.65, hinge: 'left' },
    ],
  });

  b.add<PascalWallNode>({
    id: 'wall_a1_s',
    type: 'wall',
    name: 'South Curtain Entry',
    parentId: l1.id,
    children: [],
    start: [-9.8, 7.8],
    end: [9.8, 7.8],
    height: 3.8,
    thickness: 0.28,
    material: 'plaster',
    openings: [
      { id: 'a_s1', kind: 'window', offset: 1.4, width: 5.6, height: 2.7, sill: 0.4 },
      { id: 'a_s2', kind: 'door', offset: 8.6, width: 2.4, height: 2.9, sill: 0, openRatio: 0.8, hinge: 'right' },
      { id: 'a_s3', kind: 'window', offset: 12.6, width: 5.6, height: 2.7, sill: 0.4 },
    ],
  });

  b.add<PascalStairNode>({
    id: 'stair_a1_a2',
    type: 'stair',
    name: 'Cantilever Mezzanine Stair',
    parentId: l1.id,
    children: [],
    start: [-6.8, 4.6],
    end: [-6.8, -3.4],
    width: 2.2,
    rise: 3.8,
    steps: 19,
    material: 'oak',
    railing: true,
  });

  b.add<PascalItemNode>({
    id: 'item_a_tree',
    type: 'item',
    name: 'Interior Atrium Tree',
    parentId: l1.id,
    children: [],
    kind: 'courtyard-tree',
    position: [2.8, 0, 1.8],
    rotationY: 0.8,
    scale: [1.15, 1.25, 1.15],
  });

  b.add<PascalItemNode>({
    id: 'item_a_bench',
    type: 'item',
    name: 'Studio Critique Bench',
    parentId: l1.id,
    children: [],
    kind: 'bench-plinth',
    position: [-1.5, 0, 2.2],
    rotationY: 0,
    scale: [1.3, 1, 1],
  });

  b.add<PascalItemNode>({
    id: 'beacon_a1',
    type: 'item',
    name: 'Atrium Beacon',
    parentId: l1.id,
    children: [],
    kind: 'beacon-orb',
    position: [0.0, 0, -3.4],
    rotationY: 0,
    scale: [1, 1, 1],
    activated: false,
    toneHz: 261.63,
  });

  b.add<PascalItemNode>({
    id: 'beacon_a2',
    type: 'item',
    name: 'Cedar Alcove Beacon',
    parentId: l1.id,
    children: [],
    kind: 'beacon-orb',
    position: [6.8, 0, -4.2],
    rotationY: 0,
    scale: [1, 1, 1],
    activated: false,
    toneHz: 329.63,
  });

  // Level 2: Floating Interior Mezzanine
  const l2 = b.add<PascalLevelNode>({
    id: 'lvl_a2',
    type: 'level',
    name: 'Level 2 · Studio Mezzanine',
    parentId: building.id,
    children: [],
    index: 1,
    elevation: 3.8,
    height: 3.4,
  });

  b.add<PascalSlabNode>({
    id: 'slab_a2',
    type: 'slab',
    name: 'Suspended Oak Mezzanine',
    parentId: l2.id,
    children: [],
    polygon: rectPoly(-9.6, -7.6, 9.6, -0.6),
    thickness: 0.3,
    material: 'oak',
    cutouts: [[-8.2, -3.8, -5.4, 0.2]],
  });

  b.add<PascalWallNode>({
    id: 'wall_a2_rail',
    type: 'wall',
    name: 'Mezzanine Balustrade',
    parentId: l2.id,
    children: [],
    start: [-5.2, -0.8],
    end: [9.4, -0.8],
    height: 1.05,
    thickness: 0.16,
    material: 'bronze',
    openings: [],
  });

  b.add<PascalRoofNode>({
    id: 'roof_atelier',
    type: 'roof',
    name: 'Atelier Sawtooth Skylight Roof',
    parentId: l2.id,
    children: [],
    polygon: rectPoly(-10.8, -8.8, 10.8, 8.8),
    thickness: 0.34,
    overhang: 0.9,
    material: 'slate',
    oculus: [2.4, 2.2, 6.2, 5.2],
  });

  b.add<PascalItemNode>({
    id: 'item_a2_lantern',
    type: 'item',
    name: 'Mezzanine Drafting Lantern',
    parentId: l2.id,
    children: [],
    kind: 'lantern-column',
    position: [1.5, 0, -4.4],
    rotationY: 0,
    scale: [1, 1, 1],
  });

  b.add<PascalItemNode>({
    id: 'beacon_a3',
    type: 'item',
    name: 'Mezzanine Drafting Beacon',
    parentId: l2.id,
    children: [],
    kind: 'beacon-orb',
    position: [6.4, 0, -4.2],
    rotationY: 0,
    scale: [1, 1, 1],
    activated: false,
    toneHz: 440.0,
  });

  b.add<PascalItemNode>({
    id: 'beacon_a4',
    type: 'item',
    name: 'West Gallery Bridge Beacon',
    parentId: l2.id,
    children: [],
    kind: 'beacon-orb',
    position: [-3.4, 0, -4.2],
    rotationY: 0,
    scale: [1, 1, 1],
    activated: false,
    toneHz: 523.25,
  });

  return {
    schema: 'pascal3d/v1',
    id: 'pascal_atelier_v1',
    name: 'Pascal Glass Atelier',
    presetId: 'atelier',
    updatedAt: new Date().toISOString(),
    rootId: site.id,
    buildingId: building.id,
    activeLevelId: l1.id,
    spawn: [0, 0.05, 11.4],
    nodes: b.nodes,
  };
}

export function createPascalPreset(presetId: PascalPresetId): PascalSceneDocument {
  if (presetId === 'citadel') return buildCitadelPreset();
  if (presetId === 'atelier') return buildAtelierPreset();
  return buildPavilionPreset();
}

export function getLevels(doc: PascalSceneDocument): PascalLevelNode[] {
  return Object.values(doc.nodes)
    .filter((n): n is PascalLevelNode => n.type === 'level')
    .sort((a, b) => a.index - b.index);
}

export function getParentLevel(doc: PascalSceneDocument, node: PascalNode): PascalLevelNode | null {
  let cur: PascalNode | undefined = node;
  let guard = 0;
  while (cur && guard < 12) {
    if (cur.type === 'level') return cur;
    cur = cur.parentId ? doc.nodes[cur.parentId] : undefined;
    guard++;
  }
  return null;
}

export function computeBuildingMetrics(doc: PascalSceneDocument): PascalBuildingMetrics {
  let levelCount = 0;
  let wallCount = 0;
  let doorCount = 0;
  let windowCount = 0;
  let stairCount = 0;
  let itemCount = 0;
  let beaconTotal = 0;
  let beaconActivated = 0;
  let totalFloorAreaM2 = 0;
  let totalWallLengthM = 0;

  for (const node of Object.values(doc.nodes)) {
    if (node.type === 'level') levelCount++;
    else if (node.type === 'slab') {
      let area = polygonArea2D(node.polygon);
      if (node.cutouts) {
        for (const [minX, minZ, maxX, maxZ] of node.cutouts) {
          area -= Math.max(0, maxX - minX) * Math.max(0, maxZ - minZ);
        }
      }
      totalFloorAreaM2 += Math.max(0, area);
    } else if (node.type === 'wall') {
      wallCount++;
      totalWallLengthM += Math.hypot(node.end[0] - node.start[0], node.end[1] - node.start[1]);
      for (const op of node.openings) {
        if (op.kind === 'door') doorCount++;
        else windowCount++;
      }
    } else if (node.type === 'stair') {
      stairCount++;
    } else if (node.type === 'item') {
      itemCount++;
      if (node.kind === 'beacon-orb') {
        beaconTotal++;
        if (node.activated) beaconActivated++;
      }
    }
  }

  return {
    nodeCount: Object.keys(doc.nodes).length,
    levelCount,
    wallCount,
    doorCount,
    windowCount,
    stairCount,
    itemCount,
    beaconTotal,
    beaconActivated,
    totalFloorAreaM2: Math.round(totalFloorAreaM2 * 10) / 10,
    totalWallLengthM: Math.round(totalWallLengthM * 10) / 10,
  };
}

function cloneDoc(doc: PascalSceneDocument): PascalSceneDocument {
  return JSON.parse(JSON.stringify(doc)) as PascalSceneDocument;
}

export function applyPascalCommand(
  doc: PascalSceneDocument,
  cmd: PascalCommand,
): { doc: PascalSceneDocument; summary: string } {
  if (cmd.op === 'load-preset') {
    const fresh = createPascalPreset(cmd.presetId);
    return { doc: fresh, summary: `Loaded preset: ${fresh.name}` };
  }

  const next = cloneDoc(doc);
  next.updatedAt = new Date().toISOString();

  if (cmd.op === 'add-wall') {
    const levelId = cmd.levelId && next.nodes[cmd.levelId] ? cmd.levelId : next.activeLevelId;
    const level = next.nodes[levelId] as PascalLevelNode | undefined;
    if (!level || level.type !== 'level') {
      return { doc, summary: 'Invalid target level for wall' };
    }
    const len = Math.hypot(cmd.end[0] - cmd.start[0], cmd.end[1] - cmd.start[1]);
    if (len < 0.4) return { doc, summary: 'Wall segment too short' };
    const id = nextNodeId('wall');
    const wall: PascalWallNode = {
      id,
      type: 'wall',
      name: cmd.name ?? `Wall ${id.slice(-3).toUpperCase()}`,
      parentId: level.id,
      children: [],
      start: [Math.round(cmd.start[0] * 2) / 2, Math.round(cmd.start[1] * 2) / 2],
      end: [Math.round(cmd.end[0] * 2) / 2, Math.round(cmd.end[1] * 2) / 2],
      height: cmd.height ?? level.height,
      thickness: cmd.thickness ?? 0.3,
      material: cmd.material ?? 'travertine',
      openings: [],
    };
    next.nodes[id] = wall;
    level.children.push(id);
    next.presetId = 'custom';
    return { doc: next, summary: `Added ${wall.material} wall (${len.toFixed(1)}m)` };
  }

  if (cmd.op === 'add-opening') {
    const node = next.nodes[cmd.wallId];
    if (!node || node.type !== 'wall') {
      return { doc, summary: `Wall ${cmd.wallId} not found` };
    }
    const wallLen = Math.hypot(node.end[0] - node.start[0], node.end[1] - node.start[1]);
    const width = Math.min(wallLen - 0.5, cmd.width ?? (cmd.kind === 'door' ? 1.8 : 2.6));
    if (width < 0.7) return { doc, summary: 'Wall too narrow for opening' };
    const height = Math.min(node.height - 0.35, cmd.height ?? (cmd.kind === 'door' ? 2.55 : 1.9));
    const sill = cmd.kind === 'door' ? 0 : Math.min(node.height - height - 0.25, cmd.sill ?? 0.65);
    const offset = Math.max(0.25, Math.min(wallLen - width - 0.25, cmd.offset - width * 0.5));
    const overlaps = node.openings.some(
      (existing) => offset < existing.offset + existing.width + 0.14 && offset + width > existing.offset - 0.14,
    );
    if (overlaps) {
      return { doc, summary: 'Opening overlaps an existing door or window on this wall' };
    }
    const opening: PascalOpening = {
      id: nextNodeId(cmd.kind),
      kind: cmd.kind,
      offset,
      width,
      height,
      sill,
      openRatio: cmd.kind === 'door' ? 0.65 : undefined,
      hinge: 'left',
    };
    node.openings.push(opening);
    next.presetId = 'custom';
    return { doc: next, summary: `Cut ${cmd.kind} into ${node.name}` };
  }

  if (cmd.op === 'toggle-door') {
    const node = next.nodes[cmd.wallId];
    if (!node || node.type !== 'wall') return { doc, summary: 'Wall not found' };
    const op = node.openings.find((o) => o.id === cmd.openingId && o.kind === 'door');
    if (!op) return { doc, summary: 'Door not found' };
    const nextRatio =
      typeof cmd.openRatio === 'number'
        ? Math.max(0, Math.min(1, cmd.openRatio))
        : (op.openRatio ?? 0) > 0.35
          ? 0
          : 0.85;
    op.openRatio = nextRatio;
    return { doc: next, summary: nextRatio > 0.2 ? 'Opened pivot door' : 'Closed pivot door' };
  }

  if (cmd.op === 'add-item') {
    const levelId = cmd.levelId && next.nodes[cmd.levelId] ? cmd.levelId : next.activeLevelId;
    const level = next.nodes[levelId] as PascalLevelNode | undefined;
    if (!level || level.type !== 'level') return { doc, summary: 'Target level not found' };
    const id = nextNodeId('item');
    const item: PascalItemNode = {
      id,
      type: 'item',
      name: cmd.name ?? `${cmd.kind.replace('-', ' ')}`,
      parentId: level.id,
      children: [],
      kind: cmd.kind,
      position: [
        Math.round(cmd.position[0] * 2) / 2,
        cmd.position[1] ?? 0,
        Math.round(cmd.position[2] * 2) / 2,
      ],
      rotationY: cmd.rotationY ?? 0,
      scale: cmd.scale ?? (cmd.kind === 'reflecting-pool' ? [4.2, 1, 3.6] : [1, 1, 1]),
      material: cmd.material,
      activated: cmd.kind === 'beacon-orb' ? false : undefined,
      toneHz: cmd.kind === 'beacon-orb' || cmd.kind === 'acoustic-monolith' ? 392.0 : undefined,
    };
    next.nodes[id] = item;
    level.children.push(id);
    next.presetId = 'custom';
    return { doc: next, summary: `Placed ${item.name}` };
  }

  if (cmd.op === 'set-material') {
    const node = next.nodes[cmd.nodeId];
    if (!node) return { doc, summary: 'Node not found' };
    if (
      node.type === 'wall' ||
      node.type === 'slab' ||
      node.type === 'roof' ||
      node.type === 'stair'
    ) {
      node.material = cmd.material;
      next.presetId = 'custom';
      return { doc: next, summary: `Applied ${cmd.material} to ${node.name}` };
    }
    return { doc, summary: 'Node does not accept surface material' };
  }

  if (cmd.op === 'remove-node') {
    const node = next.nodes[cmd.nodeId];
    if (!node || node.type === 'site' || node.type === 'building' || node.type === 'level') {
      return { doc, summary: 'Cannot delete structural root node' };
    }
    if (node.parentId && next.nodes[node.parentId]) {
      next.nodes[node.parentId].children = next.nodes[node.parentId].children.filter(
        (cid) => cid !== node.id,
      );
    }
    delete next.nodes[node.id];
    next.presetId = 'custom';
    return { doc: next, summary: `Removed ${node.name}` };
  }

  if (cmd.op === 'activate-beacon') {
    const node = next.nodes[cmd.nodeId];
    if (!node || node.type !== 'item' || node.kind !== 'beacon-orb') {
      return { doc, summary: 'Beacon node not found' };
    }
    node.activated = cmd.activated ?? !node.activated;
    return {
      doc: next,
      summary: node.activated ? `Resonated ${node.name}` : `Muted ${node.name}`,
    };
  }

  if (cmd.op === 'add-level') {
    const levels = getLevels(next);
    const top = levels[levels.length - 1];
    const nextIdx = top ? top.index + 1 : 0;
    const elev = top ? top.elevation + top.height : 0;
    const h = cmd.height ?? 3.4;
    const id = nextNodeId('lvl');
    const level: PascalLevelNode = {
      id,
      type: 'level',
      name: cmd.name ?? `Level ${nextIdx + 1} · Deck`,
      parentId: next.buildingId,
      children: [],
      index: nextIdx,
      elevation: elev,
      height: h,
    };
    next.nodes[id] = level;
    const bldg = next.nodes[next.buildingId];
    if (bldg) bldg.children.push(id);
    // Add starter slab so player can immediately walk or build on the new level
    const slabId = nextNodeId('slab');
    next.nodes[slabId] = {
      id: slabId,
      type: 'slab',
      name: `Level ${nextIdx + 1} Terrace Slab`,
      parentId: id,
      children: [],
      polygon: rectPoly(-6, -6, 6, 6),
      thickness: 0.3,
      material: 'travertine',
    };
    level.children.push(slabId);
    next.activeLevelId = id;
    next.presetId = 'custom';
    return { doc: next, summary: `Added ${level.name} at +${elev.toFixed(1)}m` };
  }

  return { doc, summary: 'No-op command' };
}

export function serializePascalDocument(doc: PascalSceneDocument): string {
  return JSON.stringify(doc, null, 2);
}

export function parsePascalDocument(rawText: string): PascalSceneDocument | null {
  try {
    const parsed = JSON.parse(rawText) as Partial<PascalSceneDocument>;
    if (!parsed || typeof parsed !== 'object') return null;
    if (!parsed.nodes || typeof parsed.nodes !== 'object') return null;
    if (!parsed.rootId || !parsed.buildingId || !parsed.activeLevelId) return null;
    if (!parsed.nodes[parsed.rootId] || !parsed.nodes[parsed.buildingId]) return null;
    return {
      schema: 'pascal3d/v1',
      id: parsed.id || `pascal_import_${Date.now().toString(36)}`,
      name: parsed.name || 'Imported Pascal3D Scene',
      presetId: parsed.presetId || 'custom',
      updatedAt: new Date().toISOString(),
      rootId: parsed.rootId,
      buildingId: parsed.buildingId,
      activeLevelId: parsed.activeLevelId,
      spawn: Array.isArray(parsed.spawn) && parsed.spawn.length === 3 ? parsed.spawn : [0, 0.1, 11],
      nodes: parsed.nodes as Record<string, PascalNode>,
    };
  } catch {
    return null;
  }
}
