import type {
  TiledMap,
  TiledMapSource,
  TiledObject,
  TiledObjectLayer,
  TiledPropertyValue,
  TiledTileset,
} from './tiled-types';

/**
 * Pure helpers over a parsed Tiled map: gid lookup, the collision grid and the named places.
 * No PixiJS here, so all of it is unit tested.
 */

/** Tiled stores flip and rotation flags in the top bits of a gid. */
const GID_MASK = 0x1fffffff;

/** Layer names the map is authored with (see tools/map-builder/build.py). */
export const MAP_LAYERS = {
  ground: 'Ground',
  roads: 'Roads',
  buildings: 'Buildings',
  interactive: 'InteractiveObjects',
  nature: 'Nature',
  decorations: 'Decorations',
  wires: 'Wires',
  collision: 'Collision',
  props: 'Props',
  features: 'Features',
} as const;

export interface TileFrame {
  /** Image path as written in the tileset (a key of `TiledMapSource.images`). */
  image: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Finds the image rectangle for a global tile id, or null for an empty or unknown gid. */
export function resolveGid(source: TiledMapSource, rawGid: number): TileFrame | null {
  const gid = rawGid & GID_MASK;
  if (gid === 0) return null;
  let owner: { firstgid: number; tileset: TiledTileset } | null = null;
  for (const ref of source.map.tilesets) {
    if (ref.firstgid > gid) break;
    const tileset = source.tilesets[ref.source];
    if (tileset) owner = { firstgid: ref.firstgid, tileset };
  }
  if (!owner) return null;
  const local = gid - owner.firstgid;
  const { tileset } = owner;
  if (tileset.kind === 'grid') {
    if (local >= tileset.tilecount) return null;
    const col = local % tileset.columns;
    const row = Math.floor(local / tileset.columns);
    return {
      image: tileset.image,
      x: tileset.margin + col * (tileset.tilewidth + tileset.spacing),
      y: tileset.margin + row * (tileset.tileheight + tileset.spacing),
      width: tileset.tilewidth,
      height: tileset.tileheight,
    };
  }
  const tile = tileset.tiles.find((t) => t.id === local);
  if (!tile) return null;
  return { image: tile.image, x: tile.x, y: tile.y, width: tile.width, height: tile.height };
}

export function findObjectLayer(map: TiledMap, name: string): TiledObjectLayer | undefined {
  return map.layers.find(
    (layer): layer is TiledObjectLayer => layer.type === 'objectgroup' && layer.name === name,
  );
}

export function propertyOf(
  object: Pick<TiledObject, 'properties'>,
  name: string,
): TiledPropertyValue | undefined {
  return object.properties?.find((p) => p.name === name)?.value;
}

/** Which tiles can be walked on. Built from the rectangles of the Collision layer. */
export class CollisionGrid {
  private readonly cells: Uint8Array;

  constructor(
    readonly cols: number,
    readonly rows: number,
  ) {
    this.cells = new Uint8Array(cols * rows);
  }

  static fromMap(map: TiledMap): CollisionGrid {
    const grid = new CollisionGrid(map.width, map.height);
    const layer = findObjectLayer(map, MAP_LAYERS.collision);
    for (const object of layer?.objects ?? []) {
      if (object.gid !== undefined) continue;
      const x0 = Math.floor(object.x / map.tilewidth);
      const y0 = Math.floor(object.y / map.tileheight);
      const x1 = Math.ceil((object.x + object.width) / map.tilewidth);
      const y1 = Math.ceil((object.y + object.height) / map.tileheight);
      for (let y = y0; y < y1; y += 1) for (let x = x0; x < x1; x += 1) grid.block(x, y);
    }
    return grid;
  }

  block(col: number, row: number): void {
    if (this.inBounds(col, row)) this.cells[row * this.cols + col] = 1;
  }

  /** Outside the map counts as blocked. */
  isBlocked(col: number, row: number): boolean {
    if (!this.inBounds(col, row)) return true;
    return this.cells[row * this.cols + col] === 1;
  }

  get blockedCount(): number {
    return this.cells.reduce((sum, cell) => sum + cell, 0);
  }

  private inBounds(col: number, row: number): boolean {
    return col >= 0 && row >= 0 && col < this.cols && row < this.rows;
  }
}

/** A named, potentially interactive place on the map (cafe, store, hotel…). */
export interface MapPlace {
  id: string;
  /** Text of the in-world label, exactly as authored. */
  label: string;
  labelEn: string;
  kind: string;
  /** The place's image bounds in world pixels, top-left origin. */
  bounds: { x: number; y: number; width: number; height: number };
  /** Where you would walk in, in world pixels. */
  door: { x: number; y: number };
  /** Where the place's name sign stands (bottom-centre of the sign), in world pixels. */
  labelAnchor: { x: number; y: number };
}

export function readPlaces(map: TiledMap): MapPlace[] {
  const layer = findObjectLayer(map, MAP_LAYERS.interactive);
  if (!layer) return [];
  return layer.objects.flatMap((object) => {
    const label = propertyOf(object, 'label');
    if (typeof label !== 'string' || label === '') return [];
    const id = propertyOf(object, 'placeId');
    const labelEn = propertyOf(object, 'labelEn');
    const kind = propertyOf(object, 'kind');
    const doorX = propertyOf(object, 'doorX');
    const doorY = propertyOf(object, 'doorY');
    const labelX = propertyOf(object, 'labelX');
    const labelY = propertyOf(object, 'labelY');
    // Tile objects are anchored at their bottom-left corner; rectangles at the top-left.
    const top = object.gid !== undefined ? object.y - object.height : object.y;
    return [
      {
        id: typeof id === 'string' ? id : object.name,
        label,
        labelEn: typeof labelEn === 'string' ? labelEn : label,
        kind: typeof kind === 'string' ? kind : object.type,
        bounds: { x: object.x, y: top, width: object.width, height: object.height },
        door: {
          x: typeof doorX === 'number' ? doorX : object.x + object.width / 2,
          y: typeof doorY === 'number' ? doorY : top + object.height,
        },
        labelAnchor: {
          x: typeof labelX === 'number' ? labelX : object.x + object.width / 2,
          y: typeof labelY === 'number' ? labelY : top,
        },
      },
    ];
  });
}

/** A placed prop (tree, lamp, bench…) as recorded in the hidden Props layer. */
export interface MapProp {
  id: number;
  /** Stamp name from the map builder, e.g. `tree_big`, `vending`, `ped_signal`. */
  name: string;
  /** Tile layer that holds its tiles: `Nature` or `Decorations`. */
  layer: string;
  /** Tile-aligned bounds in world pixels, top-left origin. */
  x: number;
  y: number;
  width: number;
  height: number;
  /**
   * World y of the line it stands on, used to sort it against people and buildings. A prop
   * drawn over a building's art (a pot on a roof, a sign on a wall) sorts with that building.
   */
  depth: number;
}

function intersects(
  a: { x: number; y: number; width: number; height: number },
  b: { x: number; y: number; width: number; height: number },
): boolean {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

/** Image bounds of every building and place, top-left origin, and the y it stands on. */
export function readBuildingFootprints(
  map: TiledMap,
): { name: string; x: number; y: number; width: number; height: number; bottom: number }[] {
  return [MAP_LAYERS.buildings, MAP_LAYERS.interactive].flatMap((name) =>
    (findObjectLayer(map, name)?.objects ?? [])
      .filter((o) => o.gid !== undefined)
      .map((o) => ({
        name: o.name,
        x: o.x,
        y: o.y - o.height,
        width: o.width,
        height: o.height,
        bottom: o.y,
      })),
  );
}

export function readProps(map: TiledMap): MapProp[] {
  const layer = findObjectLayer(map, MAP_LAYERS.props);
  if (!layer) return [];
  const buildings = readBuildingFootprints(map);
  return layer.objects.map((object) => {
    const base = propertyOf(object, 'baseY');
    const tileLayer = propertyOf(object, 'layer');
    const bounds = { x: object.x, y: object.y, width: object.width, height: object.height };
    let depth = typeof base === 'number' ? base : object.y + object.height;
    for (const b of buildings) if (intersects(bounds, b)) depth = Math.max(depth, b.bottom);
    return {
      id: object.id,
      name: object.name,
      layer: typeof tileLayer === 'string' ? tileLayer : MAP_LAYERS.decorations,
      ...bounds,
      depth,
    };
  });
}

/** An animatable detail drawn into a building (vent, laundry, curtain, shop sign…). */
export interface MapFeature {
  id: number;
  kind: string;
  /** Building name, or the place id for the cafe, the 7-Eleven and the hotel. */
  building: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export function readFeatures(map: TiledMap): MapFeature[] {
  const layer = findObjectLayer(map, MAP_LAYERS.features);
  if (!layer) return [];
  return layer.objects.map((object) => {
    const building = propertyOf(object, 'building');
    return {
      id: object.id,
      kind: object.name,
      building: typeof building === 'string' ? building : '',
      x: object.x,
      y: object.y,
      width: object.width,
      height: object.height,
    };
  });
}

/** An interactive exit doorway inside an interior map. */
export interface MapExit {
  id: string;
  targetLocation: string;
  /** Clickable doorway & mat bounds in world pixels. */
  bounds: { x: number; y: number; width: number; height: number };
  /** Walkable point right in front of the door for click-to-exit A* routing. */
  approach: { x: number; y: number };
  /** Area that triggers exit when the player walks onto it manually. */
  trigger: { x: number; y: number; width: number; height: number };
}

export function readExits(map: TiledMap): MapExit[] {
  const layer = findObjectLayer(map, MAP_LAYERS.interactive);
  if (!layer) return [];
  return layer.objects.flatMap((object) => {
    if (object.type !== 'exit') return [];
    const exitId = propertyOf(object, 'exitId');
    const targetLocation = propertyOf(object, 'targetLocation');
    const approachX = propertyOf(object, 'approachX');
    const approachY = propertyOf(object, 'approachY');
    const triggerX = propertyOf(object, 'triggerX');
    const triggerY = propertyOf(object, 'triggerY');
    const triggerW = propertyOf(object, 'triggerW');
    const triggerH = propertyOf(object, 'triggerH');
    return [
      {
        id: typeof exitId === 'string' ? exitId : object.name || 'exit',
        targetLocation: typeof targetLocation === 'string' ? targetLocation : 'town',
        bounds: { x: object.x, y: object.y, width: object.width, height: object.height },
        approach: {
          x: typeof approachX === 'number' ? approachX : object.x + object.width / 2,
          y: typeof approachY === 'number' ? approachY : object.y + object.height / 2,
        },
        trigger: {
          x: typeof triggerX === 'number' ? triggerX : object.x,
          y: typeof triggerY === 'number' ? triggerY : object.y,
          width: typeof triggerW === 'number' ? triggerW : object.width,
          height: typeof triggerH === 'number' ? triggerH : object.height,
        },
      },
    ];
  });
}

export type SpawnFacing = 'up' | 'down' | 'left' | 'right';

/** Named player spawn point authored on a map. */
export interface MapSpawn {
  id: string;
  position: { x: number; y: number };
  facing: SpawnFacing;
}

const VALID_FACINGS: ReadonlySet<string> = new Set(['up', 'down', 'left', 'right']);

export function readSpawns(map: TiledMap): MapSpawn[] {
  const layer = findObjectLayer(map, MAP_LAYERS.interactive);
  if (!layer) return [];
  return layer.objects.flatMap((object) => {
    if (object.type !== 'spawn') return [];
    const spawnId = propertyOf(object, 'spawnId');
    const rawFacing = propertyOf(object, 'facing');
    const facing: SpawnFacing =
      typeof rawFacing === 'string' && VALID_FACINGS.has(rawFacing)
        ? (rawFacing as SpawnFacing)
        : 'up';
    return [
      {
        id: typeof spawnId === 'string' ? spawnId : object.name || 'default',
        position: { x: object.x, y: object.y },
        facing,
      },
    ];
  });
}
