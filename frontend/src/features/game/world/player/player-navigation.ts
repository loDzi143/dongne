import type { Point } from '@/features/game/types/game-types';
import type { Cell } from '@/features/game/world/ambient/core/walk-grid';
import { TILE } from '@/features/game/world/ambient/dotori-dong-streets';
import type { CollisionGrid, MapProp } from '@/features/game/world/map/tiled/map-data';
import { clamp } from '@/utils/math';

/** Half-width of the player's ground footprint collider (world px). */
export const FOOT_HALF_WIDTH = 4;
/** Distance above the feet anchor included in the ground collider (world px). */
export const FOOT_TOP = 3;
/** Distance below the feet anchor included in the ground collider (world px). */
export const FOOT_BOTTOM = 2;
/** Vertical offset of a person's feet inside a 16 px tile (matches NPC `FEET_Y`). */
export const TILE_FEET_Y = 11;

/**
 * Map props that the player character can pass through (street lamps, utility poles,
 * traffic cones, road/street signs and trees), while NPCs keep using the full collision map.
 */
export const PLAYER_PASS_THROUGH_PROPS: ReadonlySet<string> = new Set([
  // Street lamps and utility poles
  'lamp',
  'pole',
  // Traffic cones
  'cone',
  // Road and street signs
  'sign_30',
  'sign_school',
  'sign_crossing',
  'sign_p',
  'street_sign',
  // Trees
  'tree_small',
  'tree_small2',
  'autumn_small',
  'conifer_small',
  'cherry',
  'ginkgo',
  'zelkova',
  'maple',
]);

const EPSILON = 0.01;
/** Extra A* step cost for walking on non-crossing road tiles so auto-paths prefer zebras. */
const ROAD_PENALTY = 6;
/** Slight preference for sidewalks over crossings unless actually crossing the street. */
const CROSSING_PENALTY = 0.5;

const NEIGHBOURS: readonly (readonly [number, number, number])[] = [
  [1, 0, 1],
  [-1, 0, 1],
  [0, 1, 1],
  [0, -1, 1],
  [1, 1, Math.SQRT2],
  [1, -1, Math.SQRT2],
  [-1, 1, Math.SQRT2],
  [-1, -1, Math.SQRT2],
];

export interface PlayerNavigationOptions {
  collision: CollisionGrid;
  /** Map props metadata used to carve out player-passable props (lamps, poles, signs, cones, trees). */
  props?: readonly MapProp[];
  tileSize?: number;
  isRoad?: (col: number, row: number) => boolean;
  crossingAt?: (col: number, row: number) => string | null;
}

/**
 * Pure collision, world-bounds and A* pathfinding helpers for the player character.
 * No PixiJS dependency so every edge case can be unit tested directly.
 */
export class PlayerNavigation {
  readonly cols: number;
  readonly rows: number;
  readonly tileSize: number;
  readonly worldWidth: number;
  readonly worldHeight: number;
  private readonly collision: CollisionGrid;
  private readonly passThrough: Uint8Array;
  private readonly isRoad: (col: number, row: number) => boolean;
  private readonly crossingAt: (col: number, row: number) => string | null;

  constructor(options: PlayerNavigationOptions) {
    this.collision = options.collision;
    this.cols = options.collision.cols;
    this.rows = options.collision.rows;
    this.tileSize = options.tileSize ?? TILE;
    this.worldWidth = this.cols * this.tileSize;
    this.worldHeight = this.rows * this.tileSize;
    this.passThrough = new Uint8Array(this.cols * this.rows);
    for (const prop of options.props ?? []) {
      if (!PLAYER_PASS_THROUGH_PROPS.has(prop.name)) continue;
      const baseRow = Math.floor((prop.y + prop.height) / this.tileSize) - 1;
      const col0 = Math.floor(prop.x / this.tileSize);
      const col1 = Math.ceil((prop.x + prop.width) / this.tileSize);
      if (baseRow < 0 || baseRow >= this.rows) continue;
      for (let col = Math.max(0, col0); col < Math.min(this.cols, col1); col += 1) {
        this.passThrough[baseRow * this.cols + col] = 1;
      }
    }
    this.isRoad = options.isRoad ?? (() => false);
    this.crossingAt = options.crossingAt ?? (() => null);
  }

  /** Converts a world feet point to its containing tile cell (clamped to map bounds). */
  worldToCell(point: Point): Cell {
    return {
      col: clamp(Math.floor(point.x / this.tileSize), 0, this.cols - 1),
      row: clamp(Math.floor(point.y / this.tileSize), 0, this.rows - 1),
    };
  }

  /** Converts a tile cell to the standing feet position inside that tile. */
  cellToWorld(cell: Cell): Point {
    const feetOffset = this.tileSize === TILE ? TILE_FEET_Y : Math.round(this.tileSize * 0.68);
    return {
      x: cell.col * this.tileSize + this.tileSize / 2,
      y: cell.row * this.tileSize + feetOffset,
    };
  }

  isCellWalkable(col: number, row: number): boolean {
    if (col < 0 || row < 0 || col >= this.cols || row >= this.rows) return false;
    if (this.passThrough[row * this.cols + col] === 1) return true;
    return !this.collision.isBlocked(col, row);
  }

  /** Returns true when the player's entire foot collider fits inside walkable map space. */
  isPositionWalkable(x: number, y: number): boolean {
    const minX = x - FOOT_HALF_WIDTH;
    const maxX = x + FOOT_HALF_WIDTH - EPSILON;
    const minY = y - FOOT_TOP;
    const maxY = y + FOOT_BOTTOM - EPSILON;

    if (minX < 0 || minY < 0 || maxX >= this.worldWidth || maxY >= this.worldHeight) {
      return false;
    }

    const col0 = Math.floor(minX / this.tileSize);
    const col1 = Math.floor(maxX / this.tileSize);
    const row0 = Math.floor(minY / this.tileSize);
    const row1 = Math.floor(maxY / this.tileSize);

    for (let row = row0; row <= row1; row += 1) {
      for (let col = col0; col <= col1; col += 1) {
        if (!this.isCellWalkable(col, row)) return false;
      }
    }
    return true;
  }

  /**
   * Adjusts a point inside a walkable tile so the player's foot collider does not overlap
   * neighbouring solid tiles. Returns null if the tile itself is blocked or outside the map.
   */
  clampPointInsideWalkableCell(point: Point): Point | null {
    if (point.x < 0 || point.y < 0 || point.x >= this.worldWidth || point.y >= this.worldHeight) {
      return null;
    }
    const col = Math.floor(point.x / this.tileSize);
    const row = Math.floor(point.y / this.tileSize);
    if (!this.isCellWalkable(col, row)) return null;
    if (this.isPositionWalkable(point.x, point.y)) return { ...point };

    const leftEdge = col * this.tileSize;
    const rightEdge = (col + 1) * this.tileSize;
    const topEdge = row * this.tileSize;
    const bottomEdge = (row + 1) * this.tileSize;

    const minX = this.isCellWalkable(col - 1, row)
      ? leftEdge
      : leftEdge + FOOT_HALF_WIDTH + EPSILON;
    const maxX = this.isCellWalkable(col + 1, row)
      ? rightEdge - EPSILON
      : rightEdge - FOOT_HALF_WIDTH - EPSILON;
    const minY = this.isCellWalkable(col, row - 1) ? topEdge : topEdge + FOOT_TOP + EPSILON;
    const maxY = this.isCellWalkable(col, row + 1)
      ? bottomEdge - EPSILON
      : bottomEdge - FOOT_BOTTOM - EPSILON;

    const candidate = {
      x: clamp(point.x, minX, maxX),
      y: clamp(point.y, minY, maxY),
    };
    return this.isPositionWalkable(candidate.x, candidate.y)
      ? candidate
      : this.cellToWorld({ col, row });
  }

  /**
   * Moves `from` by `(dx, dy)` using axis-separated collision resolution so the player slides
   * smoothly along walls and never leaves the playable world bounds.
   */
  resolveMove(from: Point, dx: number, dy: number): Point {
    const maxStep = Math.max(Math.abs(dx), Math.abs(dy));
    // Sub-step large displacements so the collider can never tunnel across a tile wall.
    const steps = Math.max(1, Math.ceil(maxStep / 4));
    const stepX = dx / steps;
    const stepY = dy / steps;

    let x = from.x;
    let y = from.y;

    for (let i = 0; i < steps; i += 1) {
      if (stepX !== 0) {
        const nextX = clamp(x + stepX, FOOT_HALF_WIDTH, this.worldWidth - FOOT_HALF_WIDTH);
        if (this.isPositionWalkable(nextX, y)) {
          x = nextX;
        }
      }
      if (stepY !== 0) {
        const nextY = clamp(y + stepY, FOOT_TOP, this.worldHeight - FOOT_BOTTOM);
        if (this.isPositionWalkable(x, nextY)) {
          y = nextY;
        }
      }
    }

    return { x, y };
  }

  /**
   * Finds the nearest walkable cell to `origin` within `maxRadius` tiles (useful when clicking
   * on a building facade or an NPC standing right next to a prop).
   */
  findNearestWalkableCell(origin: Cell, maxRadius = 4): Cell | null {
    if (this.isCellWalkable(origin.col, origin.row)) return origin;
    for (let r = 1; r <= maxRadius; r += 1) {
      let best: Cell | null = null;
      let bestDistSq = Infinity;
      for (let dy = -r; dy <= r; dy += 1) {
        for (let dx = -r; dx <= r; dx += 1) {
          if (Math.abs(dx) !== r && Math.abs(dy) !== r) continue;
          const col = origin.col + dx;
          const row = origin.row + dy;
          if (!this.isCellWalkable(col, row)) continue;
          const distSq = dx * dx + dy * dy;
          if (distSq < bestDistSq) {
            bestDistSq = distSq;
            best = { col, row };
          }
        }
      }
      if (best !== null) return best;
    }
    return null;
  }

  /**
   * Computes an A* path of world-space waypoints from `from` to `to` (excluding `from`, ending
   * at the exact walkable destination point). Returns null when the destination is unreachable.
   */
  findPath(from: Point, to: Point): Point[] | null {
    const safeGoal = this.clampPointInsideWalkableCell(to);
    if (!safeGoal) return null;

    const startCell = this.worldToCell(from);
    const goalCell = this.worldToCell(safeGoal);
    const actualStart = this.isCellWalkable(startCell.col, startCell.row)
      ? startCell
      : this.findNearestWalkableCell(startCell, 2);
    if (!actualStart) return null;

    if (actualStart.col === goalCell.col && actualStart.row === goalCell.row) {
      return [safeGoal];
    }

    const cells = this.findCellPath(actualStart, goalCell);
    if (!cells || cells.length === 0) return null;

    const waypoints = cells.slice(1, -1).map((cell) => this.cellToWorld(cell));
    waypoints.push(safeGoal);
    return waypoints;
  }

  /**
   * Eight-directional A* over the tile grid. Never cuts diagonally past any blocked corner,
   * and prefers sidewalks and zebra crossings over walking down the open carriageway.
   */
  findCellPath(from: Cell, to: Cell): Cell[] | null {
    if (!this.isCellWalkable(from.col, from.row) || !this.isCellWalkable(to.col, to.row)) {
      return null;
    }

    const size = this.cols * this.rows;
    const start = from.row * this.cols + from.col;
    const goal = to.row * this.cols + to.col;

    const g = new Float64Array(size).fill(Infinity);
    const came = new Int32Array(size).fill(-1);
    const closed = new Uint8Array(size);
    const heap = new MinHeap();

    g[start] = 0;
    heap.push(start, this.heuristic(start, goal));

    while (heap.size > 0) {
      const current = heap.pop();
      if (current === goal) return this.unwind(came, goal);
      if (closed[current]) continue;
      closed[current] = 1;

      const col = current % this.cols;
      const row = (current - col) / this.cols;

      for (const [dx, dy, step] of NEIGHBOURS) {
        const nc = col + dx;
        const nr = row + dy;
        if (!this.isCellWalkable(nc, nr)) continue;

        // Strict corner guard: never clip diagonally past any solid building, tree or prop.
        if (
          dx !== 0 &&
          dy !== 0 &&
          (!this.isCellWalkable(col + dx, row) || !this.isCellWalkable(col, row + dy))
        ) {
          continue;
        }

        const next = nr * this.cols + nc;
        if (closed[next]) continue;

        const crossing = this.crossingAt(nc, nr);
        const roadPenalty =
          crossing !== null ? CROSSING_PENALTY : this.isRoad(nc, nr) ? ROAD_PENALTY : 0;
        const tentative = (g[current] ?? Infinity) + step + roadPenalty;

        if (tentative < (g[next] ?? Infinity)) {
          g[next] = tentative;
          came[next] = current;
          heap.push(next, tentative + this.heuristic(next, goal));
        }
      }
    }

    return null;
  }

  private heuristic(a: number, b: number): number {
    const ax = a % this.cols;
    const bx = b % this.cols;
    const dx = Math.abs(ax - bx);
    const dy = Math.abs((a - ax) / this.cols - (b - bx) / this.cols);
    return Math.max(dx, dy) + (Math.SQRT2 - 1) * Math.min(dx, dy);
  }

  private unwind(came: Int32Array, goal: number): Cell[] {
    const out: Cell[] = [];
    let at = goal;
    while (at !== -1) {
      out.push({ col: at % this.cols, row: Math.floor(at / this.cols) });
      at = came[at] ?? -1;
    }
    return out.reverse();
  }
}

/** Binary min-heap of grid indices ordered by f-score. */
class MinHeap {
  private readonly keys: number[] = [];
  private readonly prio: number[] = [];

  get size(): number {
    return this.keys.length;
  }

  push(key: number, priority: number): void {
    this.keys.push(key);
    this.prio.push(priority);
    let i = this.keys.length - 1;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if ((this.prio[parent] ?? 0) <= priority) break;
      this.swap(i, parent);
      i = parent;
    }
  }

  pop(): number {
    const top = this.keys[0] ?? -1;
    const lastKey = this.keys.pop();
    const lastPrio = this.prio.pop();
    if (this.keys.length > 0 && lastKey !== undefined && lastPrio !== undefined) {
      this.keys[0] = lastKey;
      this.prio[0] = lastPrio;
      let i = 0;
      for (;;) {
        const l = i * 2 + 1;
        const r = l + 1;
        let m = i;
        if (l < this.keys.length && (this.prio[l] ?? 0) < (this.prio[m] ?? 0)) m = l;
        if (r < this.keys.length && (this.prio[r] ?? 0) < (this.prio[m] ?? 0)) m = r;
        if (m === i) break;
        this.swap(i, m);
        i = m;
      }
    }
    return top;
  }

  private swap(a: number, b: number): void {
    const k = this.keys[a] ?? 0;
    const p = this.prio[a] ?? 0;
    this.keys[a] = this.keys[b] ?? 0;
    this.prio[a] = this.prio[b] ?? 0;
    this.keys[b] = k;
    this.prio[b] = p;
  }
}
