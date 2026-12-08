import { Assets, Container, Rectangle, Sprite, Texture } from 'pixi.js';

import {
  DEPTH_RANK,
  depthOf,
  type WorldLayerName,
} from '@/features/game/engine/layers/world-layers';

import {
  CollisionGrid,
  MAP_LAYERS,
  readBuildingFootprints,
  readExits,
  readFeatures,
  readPlaces,
  readProps,
  readSpawns,
  resolveGid,
  type MapExit,
  type MapFeature,
  type MapPlace,
  type MapProp,
  type MapSpawn,
} from './map-data';
import type { TiledLayer, TiledMapSource, TiledObjectLayer, TiledTileLayer } from './tiled-types';

/** Flat layers: drawn as one container each, in the authored order. */
const FLAT_LAYER: Readonly<Record<string, WorldLayerName>> = {
  [MAP_LAYERS.ground]: 'ground',
  [MAP_LAYERS.roads]: 'ground',
  [MAP_LAYERS.wires]: 'overlay',
};

/** Standing layers: every sprite is sorted by depth with people and traffic. */
const DEPTH_RANK_OF: Readonly<Record<string, number>> = {
  [MAP_LAYERS.buildings]: DEPTH_RANK.building,
  [MAP_LAYERS.interactive]: DEPTH_RANK.place,
  [MAP_LAYERS.nature]: DEPTH_RANK.nature,
  [MAP_LAYERS.decorations]: DEPTH_RANK.decoration,
};

export interface MapLayerView {
  name: string;
  target: WorldLayerName;
  container: Container;
}

/**
 * Draws a Tiled map with PixiJS.
 *
 * Flat layers (ground, roads, wires) become one container each. Standing layers (buildings,
 * nature, decorations) become loose sprites with a `zIndex` from the line they stand on, so the
 * engine can sort them together with moving actors in the `objects` layer: a person walking
 * behind a tree is hidden by it, one in front of it is not. The depths come from the map's
 * hidden Props layer; sorted this way the map draws exactly as in its authored layer order.
 *
 * Hidden layers (Collision, Props, Features) are read as data only. Textures come from the
 * shared Assets cache; the sub-textures cut from them belong to this view and are released in
 * `destroy()`.
 */
export class TiledMapView {
  readonly places: readonly MapPlace[];
  readonly exits: readonly MapExit[];
  readonly spawns: readonly MapSpawn[];
  readonly props: readonly MapProp[];
  readonly features: readonly MapFeature[];
  readonly collision: CollisionGrid;
  readonly widthPx: number;
  readonly heightPx: number;
  private views: MapLayerView[] = [];
  private standing: Sprite[] = [];
  /** Tile sprites of the standing tile layers, by `layer:col,row`. */
  private readonly tileSprites = new Map<string, Sprite>();
  /** Depth of each standing tile cell, by `layer:col,row`. */
  private readonly cellDepth = new Map<string, number>();
  private readonly frames = new Map<string, Texture>();
  private readonly buildingBottoms = new Map<string, number>();
  private destroyed = false;

  constructor(private readonly source: TiledMapSource) {
    const { map } = source;
    this.places = readPlaces(map);
    this.exits = readExits(map);
    this.spawns = readSpawns(map);
    this.props = readProps(map);
    this.features = readFeatures(map);
    this.collision = CollisionGrid.fromMap(map);
    this.widthPx = map.width * map.tilewidth;
    this.heightPx = map.height * map.tileheight;
    for (const b of readBuildingFootprints(map)) this.buildingBottoms.set(b.name, b.bottom);
    const { tilewidth: tw, tileheight: th } = map;
    for (const prop of this.props) {
      for (let y = prop.y; y < prop.y + prop.height; y += th) {
        for (let x = prop.x; x < prop.x + prop.width; x += tw) {
          this.cellDepth.set(cellKey(prop.layer, x / tw, y / th), prop.depth);
        }
      }
    }
  }

  /** Flat layer containers, in the authored order. */
  get layers(): readonly MapLayerView[] {
    return this.views;
  }

  /** Sprites of the standing layers, each with its `zIndex` set, for the `objects` layer. */
  get standingSprites(): readonly Sprite[] {
    return this.standing;
  }

  /** The y a building (or place, by id) stands on: its depth in the `objects` layer. */
  buildingBottom(name: string): number | undefined {
    return this.buildingBottoms.get(name);
  }

  /** The tile sprites that draw one prop (to hide them under an animated copy). */
  spritesOf(prop: MapProp): Sprite[] {
    const { tilewidth: tw, tileheight: th } = this.source.map;
    const out: Sprite[] = [];
    for (let y = prop.y; y < prop.y + prop.height; y += th) {
      for (let x = prop.x; x < prop.x + prop.width; x += tw) {
        const sprite = this.tileSprites.get(cellKey(prop.layer, x / tw, y / th));
        if (sprite) out.push(sprite);
      }
    }
    return out;
  }

  /** Loads the images and builds every layer. Resolves to false if destroyed meanwhile. */
  async load(): Promise<boolean> {
    const urls = [...new Set(Object.values(this.source.images))];
    const loaded = await Promise.all(urls.map((url) => Assets.load<Texture>(url)));
    if (this.destroyed) return false;
    const byUrl = new Map(urls.map((url, i) => [url, loaded[i]]));
    const baseFor = (image: string): Texture => {
      const url = this.source.images[image];
      const texture = url === undefined ? undefined : byUrl.get(url);
      if (!texture) throw new Error(`Map image "${image}" did not load`);
      return texture;
    };
    for (const layer of this.source.map.layers) {
      if (!layer.visible) continue;
      const rank = DEPTH_RANK_OF[layer.name];
      if (rank !== undefined && layer.type !== 'imagelayer') {
        this.standing.push(...this.buildStanding(layer, rank, baseFor));
      } else {
        this.views.push({
          name: layer.name,
          target: FLAT_LAYER[layer.name] ?? 'ground',
          container: this.buildFlat(layer, baseFor),
        });
      }
    }
    return true;
  }

  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    for (const { container } of this.views) {
      container.removeFromParent();
      container.destroy({ children: true });
    }
    for (const sprite of this.standing) sprite.destroy();
    this.views = [];
    this.standing = [];
    this.tileSprites.clear();
    // Only the frames are ours; their sources stay in the Assets cache for the next engine.
    for (const texture of this.frames.values()) texture.destroy(false);
    this.frames.clear();
  }

  private buildStanding(
    layer: TiledTileLayer | TiledObjectLayer,
    rank: number,
    baseFor: (image: string) => Texture,
  ): Sprite[] {
    const { map } = this.source;
    const out: Sprite[] = [];
    if (layer.type === 'tilelayer') {
      for (let i = 0; i < layer.data.length; i += 1) {
        const gid = layer.data[i] ?? 0;
        if (gid === 0) continue;
        const texture = this.textureFor(gid, baseFor);
        if (!texture) continue;
        const col = i % layer.width;
        const row = Math.floor(i / layer.width);
        const sprite = new Sprite(texture);
        sprite.label = `${layer.name}:${String(col)},${String(row)}`;
        sprite.position.set(col * map.tilewidth, row * map.tileheight);
        sprite.alpha = layer.opacity;
        // A tile without a prop record (hand-edited map) stands on its own bottom edge.
        const ground =
          this.cellDepth.get(cellKey(layer.name, col, row)) ?? (row + 1) * map.tileheight;
        sprite.zIndex = ground + rank;
        this.tileSprites.set(cellKey(layer.name, col, row), sprite);
        out.push(sprite);
      }
    } else {
      for (const object of layer.objects) {
        if (!object.visible || object.gid === undefined) continue;
        const texture = this.textureFor(object.gid, baseFor);
        if (!texture) continue;
        const sprite = new Sprite(texture);
        sprite.label = object.name;
        // Tile objects are anchored bottom-left in Tiled; they stand on their bottom edge.
        sprite.position.set(Math.round(object.x), Math.round(object.y - texture.height));
        sprite.alpha = layer.opacity;
        sprite.zIndex = depthOf(Math.round(object.y), 0) + rank;
        out.push(sprite);
      }
    }
    return out;
  }

  private buildFlat(layer: TiledLayer, baseFor: (image: string) => Texture): Container {
    const container = new Container({ label: `map:${layer.name}` });
    container.alpha = layer.opacity;
    const { map } = this.source;

    if (layer.type === 'tilelayer') {
      for (let i = 0; i < layer.data.length; i += 1) {
        const gid = layer.data[i] ?? 0;
        if (gid === 0) continue;
        const texture = this.textureFor(gid, baseFor);
        if (!texture) continue;
        const sprite = new Sprite(texture);
        sprite.position.set(
          (i % layer.width) * map.tilewidth,
          Math.floor(i / layer.width) * map.tileheight,
        );
        container.addChild(sprite);
      }
    } else if (layer.type === 'objectgroup') {
      for (const object of layer.objects) {
        if (!object.visible || object.gid === undefined) continue;
        const texture = this.textureFor(object.gid, baseFor);
        if (!texture) continue;
        const sprite = new Sprite(texture);
        sprite.label = object.name;
        sprite.position.set(Math.round(object.x), Math.round(object.y - texture.height));
        container.addChild(sprite);
      }
    } else {
      const sprite = new Sprite(baseFor(layer.image));
      sprite.position.set(layer.x, layer.y);
      container.addChild(sprite);
    }
    return container;
  }

  private textureFor(gid: number, baseFor: (image: string) => Texture): Texture | null {
    const frame = resolveGid(this.source, gid);
    if (!frame) return null;
    const key = `${frame.image}:${String(frame.x)},${String(frame.y)},${String(frame.width)},${String(frame.height)}`;
    let texture = this.frames.get(key);
    if (!texture) {
      const base = baseFor(frame.image);
      texture = new Texture({
        source: base.source,
        frame: new Rectangle(frame.x, frame.y, frame.width, frame.height),
      });
      this.frames.set(key, texture);
    }
    return texture;
  }
}

function cellKey(layer: string, col: number, row: number): string {
  return `${layer}:${String(col)},${String(row)}`;
}
