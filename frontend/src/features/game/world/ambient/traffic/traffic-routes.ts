import type { Point } from '@/features/game/types/game-types';

import { LANES, TILE, type CrossingId } from '../dotori-dong-streets';
import { VEHICLE_TYPES, type VehicleType } from './vehicle-types';

/**
 * Movements through the junction of 도토리로 and the side street. Two vehicles may be in the
 * junction box at once only if their movements do not cross or merge.
 */
export type Movement = 'E' | 'W' | 'SR' | 'SL' | 'EL' | 'WR';

export const CONFLICTS: Readonly<Record<Movement, readonly Movement[]>> = {
  E: ['SL'],
  W: ['SL', 'SR', 'EL'],
  SR: ['W'],
  SL: ['E', 'W', 'EL'],
  EL: ['W', 'SL', 'WR'],
  WR: ['EL'],
};

export type StopKind = 'bus-stop' | 'drop-off' | 'delivery';

export interface TrafficRouteDef {
  id: string;
  /** Wheel line through the streets, world px. Starts and ends off the map. */
  points: Point[];
  movement?: Movement;
  /** Where the vehicle's front enters and its back leaves the junction box. */
  junction?: { enter: Point; exit: Point };
  /** Painted stop lines before crossings: the front bumper stops here on red. */
  stopLines?: { at: Point; crossing: CrossingId }[];
  /** Planned stops: the vehicle's middle stops here for `dwell` seconds. */
  stops?: { at: Point; kind: StopKind; dwell: readonly [number, number] }[];
}

const WEST_EDGE = -70;
const EAST_EDGE = 64 * TILE + 70;
const NORTH_EDGE = -50;
const { westY, eastY, southX, northX, stopEastbound, stopWestbound } = LANES;
/** Just outside the junction box on each approach. */
const BOX_WEST = LANES.junction.x0 - 6;
const BOX_EAST = LANES.junction.x1 + 6;
const BOX_NORTH = LANES.junction.y0 - 6;

const eastboundLines = [
  { at: { x: stopEastbound.west, y: eastY }, crossing: 'west' as const },
  { at: { x: stopEastbound.east, y: eastY }, crossing: 'east' as const },
];
const westboundLines = [
  { at: { x: stopWestbound.east, y: westY }, crossing: 'east' as const },
  { at: { x: stopWestbound.west, y: westY }, crossing: 'west' as const },
];
const southboundLine = { at: { x: southX, y: LANES.stopSouthbound }, crossing: 'side' as const };
const northboundLine = { at: { x: northX, y: LANES.stopNorthbound }, crossing: 'side' as const };

export const ROUTES: readonly TrafficRouteDef[] = [
  {
    id: 'east',
    points: [
      { x: WEST_EDGE, y: eastY },
      { x: EAST_EDGE, y: eastY },
    ],
    movement: 'E',
    junction: { enter: { x: BOX_WEST, y: eastY }, exit: { x: BOX_EAST, y: eastY } },
    stopLines: eastboundLines,
  },
  {
    id: 'west',
    points: [
      { x: EAST_EDGE, y: westY },
      { x: WEST_EDGE, y: westY },
    ],
    movement: 'W',
    junction: { enter: { x: BOX_EAST, y: westY }, exit: { x: BOX_WEST, y: westY } },
    stopLines: westboundLines,
  },
  {
    // down the side street, right turn onto the westbound lane
    id: 'south-right',
    points: [
      { x: southX, y: NORTH_EDGE },
      { x: southX, y: westY },
      { x: WEST_EDGE, y: westY },
    ],
    movement: 'SR',
    junction: { enter: { x: southX, y: BOX_NORTH }, exit: { x: BOX_WEST, y: westY } },
    stopLines: [southboundLine, { at: { x: stopWestbound.west, y: westY }, crossing: 'west' }],
  },
  {
    // down the side street, left turn across to the eastbound lane
    id: 'south-left',
    points: [
      { x: southX, y: NORTH_EDGE },
      { x: southX, y: eastY },
      { x: EAST_EDGE, y: eastY },
    ],
    movement: 'SL',
    junction: { enter: { x: southX, y: BOX_NORTH }, exit: { x: BOX_EAST, y: eastY } },
    stopLines: [southboundLine, { at: { x: stopEastbound.east, y: eastY }, crossing: 'east' }],
  },
  {
    // along the main street eastbound, left turn up the side street
    id: 'east-left',
    points: [
      { x: WEST_EDGE, y: eastY },
      { x: northX, y: eastY },
      { x: northX, y: NORTH_EDGE },
    ],
    movement: 'EL',
    junction: { enter: { x: BOX_WEST, y: eastY }, exit: { x: northX, y: LANES.junction.y0 + 8 } },
    stopLines: [eastboundLines[0] ?? southboundLine, northboundLine],
  },
  {
    // along the main street westbound, right turn up the side street
    id: 'west-right',
    points: [
      { x: EAST_EDGE, y: westY },
      { x: northX, y: westY },
      { x: northX, y: NORTH_EDGE },
    ],
    movement: 'WR',
    junction: { enter: { x: BOX_EAST, y: westY }, exit: { x: northX, y: LANES.junction.y0 + 8 } },
    stopLines: [westboundLines[0] ?? southboundLine, northboundLine],
  },
  {
    // maeul bus: eastbound, stops at the shelter in front of the park
    id: 'bus',
    points: [
      { x: WEST_EDGE - 20, y: eastY },
      { x: EAST_EDGE + 20, y: eastY },
    ],
    movement: 'E',
    junction: { enter: { x: BOX_WEST, y: eastY }, exit: { x: BOX_EAST, y: eastY } },
    stopLines: eastboundLines,
    stops: [{ at: { x: 10 * TILE + 12, y: eastY }, kind: 'bus-stop', dwell: [4, 6] }],
  },
  {
    // taxi: eastbound, drops a guest off in front of the hotel
    id: 'taxi-hotel',
    points: [
      { x: WEST_EDGE, y: eastY },
      { x: EAST_EDGE, y: eastY },
    ],
    movement: 'E',
    junction: { enter: { x: BOX_WEST, y: eastY }, exit: { x: BOX_EAST, y: eastY } },
    stopLines: eastboundLines,
    stops: [{ at: { x: 35 * TILE, y: eastY }, kind: 'drop-off', dwell: [4, 7] }],
  },
  {
    // delivery scooter: westbound, a drop at the 7-Eleven, then one at the cafe
    id: 'delivery-west',
    points: [
      { x: EAST_EDGE, y: westY },
      { x: WEST_EDGE, y: westY },
    ],
    movement: 'W',
    junction: { enter: { x: BOX_EAST, y: westY }, exit: { x: BOX_WEST, y: westY } },
    stopLines: westboundLines,
    stops: [
      { at: { x: 48 * TILE, y: westY }, kind: 'delivery', dwell: [3, 5] },
      { at: { x: 7 * TILE, y: westY }, kind: 'delivery', dwell: [3, 5] },
    ],
  },
  {
    id: 'alley-east',
    points: [
      { x: WEST_EDGE, y: LANES.alleyS3.eastY },
      { x: EAST_EDGE, y: LANES.alleyS3.eastY },
    ],
  },
  {
    id: 'alley-west',
    points: [
      { x: EAST_EDGE, y: LANES.alleyS3.westY },
      { x: WEST_EDGE, y: LANES.alleyS3.westY },
    ],
  },
];

export interface FleetEntry {
  type: VehicleType;
  routes: readonly string[];
  /** Seconds between trips. */
  every: readonly [number, number];
}

/**
 * Every vehicle that lives in the district. Each is one reusable sprite: after a trip it waits
 * off the map, then comes back on one of its routes, so the streets are never empty and never
 * full.
 */
export const FLEET: readonly FleetEntry[] = [
  {
    type: VEHICLE_TYPES.sedan,
    routes: ['east', 'west', 'south-right', 'east-left', 'west-right', 'south-left'],
    every: [5, 18],
  },
  {
    type: VEHICLE_TYPES.hatch,
    routes: ['west', 'east', 'south-left', 'west-right', 'south-right'],
    every: [7, 22],
  },
  { type: VEHICLE_TYPES.suv, routes: ['east', 'west', 'east-left', 'south-right'], every: [9, 26] },
  { type: VEHICLE_TYPES.taxi, routes: ['taxi-hotel', 'west', 'south-left'], every: [8, 24] },
  { type: VEHICLE_TYPES.porter, routes: ['south-left', 'east-left', 'west'], every: [14, 34] },
  { type: VEHICLE_TYPES.bus, routes: ['bus'], every: [16, 28] },
  { type: VEHICLE_TYPES.scooter, routes: ['delivery-west', 'south-right', 'east'], every: [8, 22] },
  { type: VEHICLE_TYPES.scooter, routes: ['delivery-west', 'east-left', 'west'], every: [12, 30] },
  { type: VEHICLE_TYPES.bikeA, routes: ['alley-east', 'alley-west'], every: [8, 22] },
  { type: VEHICLE_TYPES.bikeB, routes: ['alley-west', 'alley-east'], every: [12, 30] },
];

/** At most this many motor vehicles on the main streets at once (bicycles not counted). */
export const MAX_MOTOR_VEHICLES = 7;
