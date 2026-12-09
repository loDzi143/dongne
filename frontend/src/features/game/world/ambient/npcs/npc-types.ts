import type { Direction } from '../core/ambient-types';
import type { Cell } from '../core/walk-grid';

/**
 * `ambient` residents keep walking their routes in the background. `interactive` is reserved
 * for a resident who should leave that schedule later. Talking is not gated on this flag:
 * every profiled neighbour can be spoken to.
 */
export type NpcKind = 'ambient' | 'interactive';

/**
 * - `stroll`: walks a route of waypoints, pausing at each.
 * - `loiter`: stays around one spot, moving between a few nearby waypoints now and then.
 * - `sit`: sits at `seat` (a bench) the whole time.
 */
export type NpcBehavior = 'stroll' | 'loiter' | 'sit';

/** What a resident does on arriving at a waypoint. */
export type NpcAction = 'idle' | 'look-around' | 'phone' | 'sweep' | 'enter';

/** Animations a resident can play; each must exist in the atlas as `<sprite>/<name>-<dir>`. */
export type NpcAnimation = 'idle' | 'walk' | 'phone' | 'sweep' | 'sit-read' | 'sit-rest';

export interface Waypoint extends Cell {
  /** Seconds to stay. Defaults to the resident's `pause`. */
  pause?: readonly [number, number];
  action?: NpcAction;
  /** Which way to face while there. */
  facing?: Direction;
}

export interface NpcDefinition {
  id: string;
  kind: NpcKind;
  /** Atlas prefix of the resident's frames (tools/sprite-builder/residents.py). */
  sprite: string;
  behavior: NpcBehavior;
  /** Waypoints in tiles. The first one is where the resident starts. */
  route: readonly Waypoint[];
  /** `pingpong` walks back along the route at its end; `loop` goes round. */
  routeMode: 'pingpong' | 'loop';
  /** Walking speed, px per second. */
  speed: number;
  /** Default seconds spent at a waypoint. */
  pause: readonly [number, number];
  /** Chance of turning back at a waypoint instead of going on. */
  turnBackChance: number;
  /** Chance per second of stopping for a moment in the middle of a walk. */
  midStopChance: number;
  animations: readonly NpcAnimation[];
  /** Where a `sit` resident sits: world px of the feet. */
  seat?: { x: number; y: number };
  /** Place a resident can go into through its door (`enter` action), by place id. */
  enters?: string;
}
