/**
 * The subset of the Tiled JSON map format (Tiled 1.10+, `.tmj` / `.tsj`) the game reads.
 * https://doc.mapeditor.org/en/stable/reference/json-map-format/
 */

export type TiledPropertyValue = string | number | boolean;

export interface TiledProperty {
  name: string;
  type: string;
  value: TiledPropertyValue;
}

interface TiledLayerBase {
  id: number;
  name: string;
  visible: boolean;
  opacity: number;
  properties?: TiledProperty[];
}

export interface TiledTileLayer extends TiledLayerBase {
  type: 'tilelayer';
  width: number;
  height: number;
  /** Global tile ids, row by row; 0 is an empty cell. */
  data: number[];
}

export interface TiledObject {
  id: number;
  name: string;
  type: string;
  x: number;
  y: number;
  width: number;
  height: number;
  visible: boolean;
  /** Set for tile objects (images placed freely); such objects are anchored bottom-left. */
  gid?: number;
  properties?: TiledProperty[];
}

export interface TiledObjectLayer extends TiledLayerBase {
  type: 'objectgroup';
  objects: TiledObject[];
}

export interface TiledImageLayer extends TiledLayerBase {
  type: 'imagelayer';
  image: string;
  x: number;
  y: number;
}

export type TiledLayer = TiledTileLayer | TiledObjectLayer | TiledImageLayer;

export interface TiledTilesetRef {
  firstgid: number;
  /** Path of the external tileset file, relative to the map. */
  source: string;
}

export interface TiledMap {
  orientation: 'orthogonal';
  width: number;
  height: number;
  tilewidth: number;
  tileheight: number;
  layers: TiledLayer[];
  tilesets: TiledTilesetRef[];
  properties?: TiledProperty[];
}

/** A tileset cut from one image on a regular grid. */
export interface TiledGridTileset {
  kind: 'grid';
  name: string;
  tilewidth: number;
  tileheight: number;
  columns: number;
  tilecount: number;
  margin: number;
  spacing: number;
  image: string;
}

/** One tile of an image-collection tileset; x/y/width/height select a sub-rectangle (Tiled 1.9+). */
export interface TiledCollectionTile {
  id: number;
  image: string;
  x: number;
  y: number;
  width: number;
  height: number;
  type?: string;
  properties?: TiledProperty[];
}

/** A tileset of freely sized images, used here for whole buildings. */
export interface TiledCollectionTileset {
  kind: 'collection';
  name: string;
  tilecount: number;
  tiles: TiledCollectionTile[];
}

export type TiledTileset = TiledGridTileset | TiledCollectionTileset;

/** Everything needed to draw one map: the parsed documents and the URL of every image. */
export interface TiledMapSource {
  map: TiledMap;
  /** Keyed by the `source` path used in `map.tilesets`. */
  tilesets: Readonly<Record<string, TiledTileset>>;
  /** Keyed by the image path used in tilesets and image layers. */
  images: Readonly<Record<string, string>>;
}
