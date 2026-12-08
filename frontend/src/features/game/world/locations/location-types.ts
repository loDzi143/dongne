import type { Point, WorldConfig } from '@/features/game/types/game-types';
import type { Direction } from '@/features/game/world/ambient/core/ambient-types';
import type { NpcKind } from '@/features/game/world/ambient/npcs/npc-types';
import type { TiledMapSource } from '@/features/game/world/map/tiled/tiled-types';

/**
 * Playable locations in the game. Add new interior ids here and register them in
 * `location-registry.ts` as additional buildings open up.
 */
export type LocationId = 'town' | 'cafe' | 'seven-eleven' | 'hotel';

export type InteriorLocationId = Exclude<LocationId, 'town'>;

export interface LocationState {
  location: LocationId;
  isTransitioning: boolean;
}

export type LocationListener = (state: LocationState) => void;

/** Stationary or counter-bound NPC living inside an interior location. */
export interface InteriorNpcDefinition {
  id: string;
  kind: NpcKind;
  /** Atlas prefix in `ambient.json` (e.g. `barista`). */
  sprite: string;
  /** Standing feet position in world pixels. */
  position: Point;
  /** Default facing direction. */
  facing: Direction;
  /** Walkable point on the customer side where the player stands to interact with this NPC. */
  approach: Point;
  /** Periodic work animation name under `<sprite>/` (e.g. `brew`). */
  workAnimation?: string;
  /** Idle duration range [min, max] in seconds between work animations. */
  idleDuration?: readonly [number, number];
  /** Work animation duration range [min, max] in seconds. */
  workDuration?: readonly [number, number];
  /** Frames per second for the work animation. */
  workFps?: number;
}

/** Declarative definition for an enterable interior scene. */
export interface InteriorDefinition {
  id: InteriorLocationId;
  /** Matching `placeId` on the town map and in `PLACES`. */
  placeId: string;
  world: WorldConfig;
  map: TiledMapSource;
  npcs: readonly InteriorNpcDefinition[];
}
