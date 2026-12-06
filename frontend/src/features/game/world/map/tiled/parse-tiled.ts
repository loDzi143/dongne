import type {
  TiledCollectionTile,
  TiledLayer,
  TiledMap,
  TiledMapSource,
  TiledObject,
  TiledProperty,
  TiledTileset,
  TiledTilesetRef,
} from './tiled-types';

/**
 * Turns Tiled JSON text into typed documents, checking only what the renderer relies on.
 * A broken export fails here with a message naming the field, not later as a blank map.
 */

type Json = Record<string, unknown>;

function fail(where: string, message: string): never {
  throw new Error(`Tiled ${where}: ${message}`);
}

function asObject(value: unknown, where: string): Json {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    fail(where, 'expected an object');
  }
  return value as Json;
}

function num(obj: Json, key: string, where: string): number {
  const value = obj[key];
  if (typeof value !== 'number' || !Number.isFinite(value))
    fail(where, `"${key}" must be a number`);
  return value;
}

function str(obj: Json, key: string, where: string): string {
  const value = obj[key];
  if (typeof value !== 'string') fail(where, `"${key}" must be a string`);
  return value;
}

function arr(obj: Json, key: string, where: string): unknown[] {
  const value = obj[key];
  if (!Array.isArray(value)) fail(where, `"${key}" must be an array`);
  return value;
}

function optionalNum(obj: Json, key: string, fallback: number): number {
  const value = obj[key];
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function bool(obj: Json, key: string, fallback: boolean): boolean {
  const value = obj[key];
  return typeof value === 'boolean' ? value : fallback;
}

function properties(obj: Json, where: string): TiledProperty[] | undefined {
  if (obj.properties === undefined) return undefined;
  return arr(obj, 'properties', where).map((raw, i) => {
    const p = asObject(raw, `${where} property ${String(i)}`);
    const value = p.value;
    if (typeof value !== 'string' && typeof value !== 'number' && typeof value !== 'boolean') {
      fail(where, `property "${String(p.name)}" has an unsupported value`);
    }
    return { name: str(p, 'name', where), type: str(p, 'type', where), value };
  });
}

function parseObject(raw: unknown, where: string): TiledObject {
  const o = asObject(raw, where);
  const object: TiledObject = {
    id: num(o, 'id', where),
    name: typeof o.name === 'string' ? o.name : '',
    type: typeof o.type === 'string' ? o.type : typeof o.class === 'string' ? o.class : '',
    x: num(o, 'x', where),
    y: num(o, 'y', where),
    width: optionalNum(o, 'width', 0),
    height: optionalNum(o, 'height', 0),
    visible: bool(o, 'visible', true),
  };
  if (o.gid !== undefined) object.gid = num(o, 'gid', where);
  const props = properties(o, where);
  if (props) object.properties = props;
  return object;
}

function parseLayer(raw: unknown, mapWidth: number, mapHeight: number): TiledLayer {
  const l = asObject(raw, 'layer');
  const name = str(l, 'name', 'layer');
  const where = `layer "${name}"`;
  const base = {
    id: num(l, 'id', where),
    name,
    visible: bool(l, 'visible', true),
    opacity: optionalNum(l, 'opacity', 1),
    ...(l.properties !== undefined ? { properties: properties(l, where) } : {}),
  };
  const type = str(l, 'type', where);
  switch (type) {
    case 'tilelayer': {
      const data = arr(l, 'data', where);
      const width = num(l, 'width', where);
      const height = num(l, 'height', where);
      if (width !== mapWidth || height !== mapHeight) fail(where, 'size differs from the map');
      if (data.length !== width * height) fail(where, 'data length does not match its size');
      if (!data.every((gid) => typeof gid === 'number' && Number.isInteger(gid) && gid >= 0)) {
        fail(where, 'data must hold non-negative integer gids (export with CSV/array encoding)');
      }
      return { ...base, type, width, height, data: data as number[] };
    }
    case 'objectgroup':
      return {
        ...base,
        type,
        objects: arr(l, 'objects', where).map((o, i) =>
          parseObject(o, `${where} object ${String(i)}`),
        ),
      };
    case 'imagelayer':
      return {
        ...base,
        type,
        image: str(l, 'image', where),
        x: optionalNum(l, 'x', 0),
        y: optionalNum(l, 'y', 0),
      };
    default:
      return fail(where, `unsupported layer type "${type}"`);
  }
}

export function parseTiledMap(text: string): TiledMap {
  const m = asObject(JSON.parse(text) as unknown, 'map');
  if (m.orientation !== 'orthogonal') fail('map', 'only orthogonal maps are supported');
  if (m.infinite === true) fail('map', 'infinite maps are not supported');
  const width = num(m, 'width', 'map');
  const height = num(m, 'height', 'map');
  const tilesets: TiledTilesetRef[] = arr(m, 'tilesets', 'map').map((raw, i) => {
    const t = asObject(raw, `tileset ref ${String(i)}`);
    if (typeof t.source !== 'string') fail('map', 'tilesets must be external files (.tsj)');
    return { firstgid: num(t, 'firstgid', 'tileset ref'), source: t.source };
  });
  const map: TiledMap = {
    orientation: 'orthogonal',
    width,
    height,
    tilewidth: num(m, 'tilewidth', 'map'),
    tileheight: num(m, 'tileheight', 'map'),
    tilesets: tilesets.sort((a, b) => a.firstgid - b.firstgid),
    layers: arr(m, 'layers', 'map').map((l) => parseLayer(l, width, height)),
  };
  const props = properties(m, 'map');
  if (props) map.properties = props;
  return map;
}

export function parseTiledTileset(text: string): TiledTileset {
  const t = asObject(JSON.parse(text) as unknown, 'tileset');
  const name = str(t, 'name', 'tileset');
  const where = `tileset "${name}"`;
  const columns = optionalNum(t, 'columns', 0);
  if (typeof t.image === 'string' && columns > 0) {
    return {
      kind: 'grid',
      name,
      tilewidth: num(t, 'tilewidth', where),
      tileheight: num(t, 'tileheight', where),
      columns,
      tilecount: num(t, 'tilecount', where),
      margin: optionalNum(t, 'margin', 0),
      spacing: optionalNum(t, 'spacing', 0),
      image: t.image,
    };
  }
  const tiles: TiledCollectionTile[] = arr(t, 'tiles', where).map((raw, i) => {
    const tile = asObject(raw, `${where} tile ${String(i)}`);
    const tileWhere = `${where} tile ${String(i)}`;
    const parsed: TiledCollectionTile = {
      id: num(tile, 'id', tileWhere),
      image: str(tile, 'image', tileWhere),
      x: optionalNum(tile, 'x', 0),
      y: optionalNum(tile, 'y', 0),
      width: optionalNum(tile, 'width', num(tile, 'imagewidth', tileWhere)),
      height: optionalNum(tile, 'height', num(tile, 'imageheight', tileWhere)),
    };
    if (typeof tile.type === 'string') parsed.type = tile.type;
    const props = properties(tile, tileWhere);
    if (props) parsed.properties = props;
    return parsed;
  });
  return { kind: 'collection', name, tilecount: num(t, 'tilecount', where), tiles };
}

interface RawMapSource {
  map: string;
  tilesets: Record<string, string>;
  images: Record<string, string>;
}

/** Parses a map with its tilesets and checks that every file it references was provided. */
export function createTiledMapSource(raw: RawMapSource): TiledMapSource {
  const map = parseTiledMap(raw.map);
  const tilesets: Record<string, TiledTileset> = {};
  for (const ref of map.tilesets) {
    const text = raw.tilesets[ref.source];
    if (text === undefined) fail('map', `tileset "${ref.source}" was not provided`);
    tilesets[ref.source] = parseTiledTileset(text);
  }
  const needed = new Set<string>();
  for (const tileset of Object.values(tilesets)) {
    if (tileset.kind === 'grid') needed.add(tileset.image);
    else for (const tile of tileset.tiles) needed.add(tile.image);
  }
  for (const layer of map.layers) if (layer.type === 'imagelayer') needed.add(layer.image);
  for (const image of needed) {
    if (raw.images[image] === undefined) fail('map', `image "${image}" was not provided`);
  }
  return { map, tilesets, images: raw.images };
}
