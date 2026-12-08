import type { Container } from 'pixi.js';

import type { TiledMapView } from '@/features/game/world/map/tiled/tiled-map-view';

import { CAT_DEFINITIONS } from './cats/cat-definitions';
import { CatSystem } from './cats/cat-system';
import type { AmbientAssets } from './core/ambient-assets';
import type { AmbientCategory, Rect } from './core/ambient-types';
import { AnimationSystem } from './core/animation-system';
import { createRandom } from './core/random';
import { WalkGrid } from './core/walk-grid';
import { crossingAt, isRoad } from './dotori-dong-streets';
import { NPC_DEFINITIONS } from './npcs/npc-definitions';
import { NpcSystem } from './npcs/npc-system';
import { BuildingLife } from './scenery/building-life';
import { Flora } from './scenery/flora';
import { DustMotes, Steam, type SteamSource } from './scenery/particles';
import { StreetLife } from './scenery/street-life';
import { SignalLamps, TrafficSignals } from './traffic/traffic-signals';
import { TrafficSystem } from './traffic/traffic-system';

export interface AmbientWorldOptions {
  map: TiledMapView;
  assets: AmbientAssets;
  /** The depth-sorted `objects` layer: people, cats, traffic and animated map art. */
  objects: Container;
  /** The `atmosphere` layer: dust in the air, over everything that stands. */
  atmosphere: Container;
  /** Optional check for the playable character (e.g. to trigger automatic shop doors). */
  isPlayerNear?: (point: { x: number; y: number }, radius: number) => boolean;
  seed?: number;
}

/** Builds the walk grid for people and cats from the map's collision and the street plan. */
export function createWalkGrid(map: Pick<TiledMapView, 'collision'>): WalkGrid {
  const { collision } = map;
  return new WalkGrid({
    cols: collision.cols,
    rows: collision.rows,
    isBlocked: (col, row) => collision.isBlocked(col, row),
    isRoad,
    crossingAt,
  });
}

/**
 * The life of Dotori-dong: residents, cats, traffic, swaying plants, busy buildings and the
 * weather, all driven by one AnimationSystem that the engine steps from its ticker.
 */
export class AmbientWorld {
  readonly animation = new AnimationSystem();
  readonly signals = new TrafficSignals();
  readonly npcs: NpcSystem;
  readonly traffic: TrafficSystem;

  constructor({
    map,
    assets,
    objects,
    atmosphere,
    isPlayerNear,
    seed = Date.now(),
  }: AmbientWorldOptions) {
    const random = createRandom(seed);
    const grid = createWalkGrid(map);
    const doors = new Map(map.places.map((p) => [p.id, p.door]));

    this.npcs = this.animation.add(
      new NpcSystem(objects, assets, NPC_DEFINITIONS, {
        grid,
        signals: this.signals,
        random,
        doorOf: (id) => doors.get(id) ?? null,
      }),
    );
    this.animation.add(new CatSystem(objects, assets, CAT_DEFINITIONS, grid, random));
    this.traffic = this.animation.add(new TrafficSystem(objects, assets, this.signals, random));
    this.animation.add(new SignalLamps(objects, assets, map.props, this.signals));

    this.animation.add(new Flora(objects, assets, map.props, (p) => map.spritesOf(p), random));
    this.animation.add(
      new BuildingLife(
        objects,
        assets,
        map.features,
        (name) => map.buildingBottom(name),
        (point, radius) =>
          this.npcs.isAnyoneNear(point, radius) || (isPlayerNear?.(point, radius) ?? false),
        random,
      ),
    );
    this.animation.add(new StreetLife(objects, assets, map.props, random));

    const steam: SteamSource[] = [];
    for (const f of map.features) {
      const bottom = map.buildingBottom(f.building) ?? f.y + f.height;
      if (f.kind === 'vent') {
        steam.push({ at: { x: f.x + 3, y: f.y }, depth: bottom, every: [1.2, 3] });
      } else if (f.kind === 'steam') {
        steam.push({ at: { x: f.x, y: f.y }, depth: bottom, every: [0.6, 1.2] });
      }
    }
    this.animation.add(new Steam(objects, assets, steam, random));
    this.animation.add(new DustMotes(atmosphere, assets, 8, random));

    // open on a street that is already busy
    this.traffic.prewarm(40);
  }

  /** One frame: signals always run (traffic depends on them), the rest per category. */
  update(dt: number, view: Rect): void {
    this.signals.advance(Math.min(0.1, Math.max(0, dt)));
    this.animation.update(dt, view);
  }

  setEnabled(category: AmbientCategory, enabled: boolean): void {
    this.animation.setEnabled(category, enabled);
  }

  isEnabled(category: AmbientCategory): boolean {
    return this.animation.isEnabled(category);
  }

  destroy(): void {
    this.animation.destroy();
  }
}
