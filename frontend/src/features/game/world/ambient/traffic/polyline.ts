import type { Point } from '@/features/game/types/game-types';

/** A path through the streets, measured: where you are and which way you face at distance s. */
export class Polyline {
  readonly points: readonly Point[];
  /** Distance from the start to each point. */
  readonly stations: readonly number[];
  readonly length: number;

  constructor(points: readonly Point[]) {
    if (points.length < 2) throw new Error('A polyline needs two points');
    this.points = points;
    const stations = [0];
    let total = 0;
    for (let i = 1; i < points.length; i += 1) {
      const a = points[i - 1];
      const b = points[i];
      if (!a || !b) continue;
      total += Math.hypot(b.x - a.x, b.y - a.y);
      stations.push(total);
    }
    this.stations = stations;
    this.length = total;
  }

  private segmentAt(s: number): number {
    for (let i = 1; i < this.stations.length; i += 1) {
      if (s <= (this.stations[i] ?? 0)) return i - 1;
    }
    return this.points.length - 2;
  }

  /**
   * Position at distance s, clamped to the ends. With `extend`, a distance before the start or
   * past the end carries on in a straight line along the first or last segment.
   */
  at(s: number, extend = false): Point {
    if (extend && (s < 0 || s > this.length)) {
      const end = s < 0 ? 0 : this.length;
      const base = this.at(end);
      const dir = this.heading(end);
      const over = s - end;
      return { x: base.x + dir.x * over, y: base.y + dir.y * over };
    }
    const i = this.segmentAt(Math.max(0, Math.min(this.length, s)));
    const a = this.points[i] ?? { x: 0, y: 0 };
    const b = this.points[i + 1] ?? a;
    const s0 = this.stations[i] ?? 0;
    const seg = (this.stations[i + 1] ?? s0) - s0;
    const t = seg > 0 ? (Math.max(0, Math.min(this.length, s)) - s0) / seg : 0;
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
  }

  /** Unit direction of travel at distance s. */
  heading(s: number): Point {
    const i = this.segmentAt(Math.max(0, Math.min(this.length, s)));
    const a = this.points[i] ?? { x: 0, y: 0 };
    const b = this.points[i + 1] ?? a;
    const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    return { x: (b.x - a.x) / len, y: (b.y - a.y) / len };
  }

  /** Distance along the path of the point closest to `p`. */
  project(p: Point): number {
    let best = 0;
    let bestDist = Infinity;
    for (let i = 0; i + 1 < this.points.length; i += 1) {
      const a = this.points[i];
      const b = this.points[i + 1];
      if (!a || !b) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len2 = dx * dx + dy * dy || 1;
      const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2));
      const qx = a.x + dx * t;
      const qy = a.y + dy * t;
      const d = Math.hypot(p.x - qx, p.y - qy);
      if (d < bestDist) {
        bestDist = d;
        best = (this.stations[i] ?? 0) + Math.sqrt(len2) * t;
      }
    }
    return best;
  }
}
