/** A tile position. */
export interface Cell {
  col: number;
  row: number;
}

export interface WalkGridOptions {
  cols: number;
  rows: number;
  /** Buildings, props and anything else nobody walks through (the map's Collision layer). */
  isBlocked: (col: number, row: number) => boolean;
  /** Carriageway: off limits except on a crossing. */
  isRoad: (col: number, row: number) => boolean;
  /** Id of the zebra crossing on this cell, if any. */
  crossingAt: (col: number, row: number) => string | null;
}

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

/**
 * Where people and cats can go, and the shortest way between two cells (A*, eight
 * directions, never squeezing between two blocked cells). Pure data: no PixiJS.
 */
export class WalkGrid {
  readonly cols: number;
  readonly rows: number;
  private readonly open: Uint8Array;
  private readonly crossing: (string | null)[];

  constructor(options: WalkGridOptions) {
    this.cols = options.cols;
    this.rows = options.rows;
    this.open = new Uint8Array(this.cols * this.rows);
    this.crossing = new Array<string | null>(this.cols * this.rows).fill(null);
    for (let row = 0; row < this.rows; row += 1) {
      for (let col = 0; col < this.cols; col += 1) {
        const i = row * this.cols + col;
        const crossing = options.crossingAt(col, row);
        this.crossing[i] = crossing;
        const road = options.isRoad(col, row) && crossing === null;
        this.open[i] = options.isBlocked(col, row) || road ? 0 : 1;
      }
    }
  }

  isWalkable(col: number, row: number): boolean {
    if (col < 0 || row < 0 || col >= this.cols || row >= this.rows) return false;
    return this.open[row * this.cols + col] === 1;
  }

  crossingAt(col: number, row: number): string | null {
    if (col < 0 || row < 0 || col >= this.cols || row >= this.rows) return null;
    return this.crossing[row * this.cols + col] ?? null;
  }

  /**
   * Cells from `from` to `to` inclusive, or null when there is no way. Crossings cost extra,
   * so a path only uses one when it has to get to the other side.
   */
  findPath(from: Cell, to: Cell): Cell[] | null {
    if (!this.isWalkable(from.col, from.row) || !this.isWalkable(to.col, to.row)) return null;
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
        if (!this.isWalkable(nc, nr)) continue;
        // a diagonal step slips past one corner (a lamp post), never between two
        if (
          dx !== 0 &&
          dy !== 0 &&
          !this.isWalkable(col + dx, row) &&
          !this.isWalkable(col, row + dy)
        )
          continue;
        const next = nr * this.cols + nc;
        if (closed[next]) continue;
        const cost = step + (this.crossing[next] !== null ? 1.5 : 0);
        const tentative = (g[current] ?? Infinity) + cost;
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

/** Binary min-heap of grid indices by priority. */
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
