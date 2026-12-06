import type { Cell } from './core/walk-grid';

/**
 * Street geometry of Dotori-dong that the map does not carry as data: where the carriageway
 * is, the zebra crossings and their signals, and the traffic lanes. Mirrors the street plan in
 * tools/map-builder/layout.py (tile coordinates, 16 px tiles); a unit test checks it against
 * the map.
 */
export const TILE = 16;

interface TileRect {
  col: number;
  row: number;
  cols: number;
  rows: number;
}

/** Main street 도토리로 (rows 20-23) and the side street north of the junction (cols 38-41). */
export const ROADS: readonly TileRect[] = [
  { col: 0, row: 20, cols: 64, rows: 4 },
  { col: 38, row: 0, cols: 4, rows: 20 },
];

export type CrossingId = 'west' | 'east' | 'side';

export interface CrossingDef {
  id: CrossingId;
  area: TileRect;
  /** Top-left tiles of the pedestrian signal props that show this crossing's phase. */
  signals: readonly Cell[];
  /** Seconds: cars go, then people walk. The offset keeps crossings out of step. */
  carsSeconds: number;
  walkSeconds: number;
  offset: number;
}

export const CROSSINGS: readonly CrossingDef[] = [
  {
    id: 'west',
    area: { col: 31, row: 20, cols: 2, rows: 4 },
    signals: [
      { col: 30, row: 18 },
      { col: 33, row: 24 },
    ],
    carsSeconds: 16,
    walkSeconds: 9,
    offset: 0,
  },
  {
    id: 'east',
    area: { col: 55, row: 20, cols: 2, rows: 4 },
    signals: [
      { col: 54, row: 18 },
      { col: 57, row: 24 },
    ],
    carsSeconds: 18,
    walkSeconds: 8,
    offset: 7,
  },
  {
    id: 'side',
    area: { col: 38, row: 15, cols: 4, rows: 2 },
    signals: [{ col: 37, row: 13 }],
    carsSeconds: 14,
    walkSeconds: 8,
    offset: 12,
  },
];

export function isRoad(col: number, row: number): boolean {
  return ROADS.some((r) => inRect(r, col, row));
}

export function crossingAt(col: number, row: number): CrossingId | null {
  return CROSSINGS.find((c) => inRect(c.area, col, row))?.id ?? null;
}

function inRect(r: TileRect, col: number, row: number): boolean {
  return col >= r.col && col < r.col + r.cols && row >= r.row && row < r.row + r.rows;
}

/**
 * Traffic lanes as world-pixel lines where wheels touch the road. Koreans drive on the right:
 * eastbound in the south lane, westbound in the north lane, southbound on the west half of the
 * side street, northbound on the east half.
 */
export const LANES = {
  westY: 21 * TILE + 10,
  eastY: 23 * TILE + 10,
  southX: 39 * TILE,
  northX: 41 * TILE,
  /** Where cars stop before a crossing (front bumper), from the painted stop lines. */
  stopEastbound: { west: 29 * TILE + 12, east: 53 * TILE + 12 },
  stopWestbound: { west: 35 * TILE + 2, east: 59 * TILE + 2 },
  stopSouthbound: 13 * TILE + 4,
  stopNorthbound: 19 * TILE - 2,
  /** The junction box of the main street and the side street. */
  junction: { x0: 38 * TILE, x1: 42 * TILE, y0: 20 * TILE, y1: 24 * TILE },
  /** Back alleys used by cyclists: S3 along the bottom edge. */
  alleyS3: { eastY: 47 * TILE + 12, westY: 46 * TILE + 14 },
} as const;
