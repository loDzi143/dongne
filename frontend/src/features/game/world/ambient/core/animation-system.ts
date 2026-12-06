import {
  AMBIENT_CATEGORIES,
  intersects,
  type AmbientCategory,
  type Animated,
  type FrameContext,
  type Rect,
} from './ambient-types';

/** Longest step a frame may take: after a background tab, things resume instead of jumping. */
const MAX_DT = 0.1;

/**
 * The one update loop for everything ambient. The engine calls `update` from its PixiJS ticker;
 * each registered thing is stepped once, skipped while its category is off, and — for purely
 * visual animations with `bounds` — skipped while it is off screen.
 */
export class AnimationSystem {
  private readonly items = new Set<Animated>();
  private readonly enabled = new Map<AmbientCategory, boolean>(
    AMBIENT_CATEGORIES.map((c) => [c, true]),
  );
  private time = 0;

  add<T extends Animated>(item: T): T {
    this.items.add(item);
    if (!this.isEnabled(item.category)) item.setEnabled(false);
    return item;
  }

  remove(item: Animated): void {
    this.items.delete(item);
  }

  isEnabled(category: AmbientCategory): boolean {
    return this.enabled.get(category) ?? true;
  }

  setEnabled(category: AmbientCategory, enabled: boolean): void {
    if (this.isEnabled(category) === enabled) return;
    this.enabled.set(category, enabled);
    for (const item of this.items) if (item.category === category) item.setEnabled(enabled);
  }

  /** Number of registered things per category (for debugging and tests). */
  count(): Record<AmbientCategory, number> {
    const out = Object.fromEntries(AMBIENT_CATEGORIES.map((c) => [c, 0])) as Record<
      AmbientCategory,
      number
    >;
    for (const item of this.items) out[item.category] += 1;
    return out;
  }

  update(dtSeconds: number, view: Rect): void {
    const dt = Math.min(MAX_DT, Math.max(0, dtSeconds));
    this.time += dt;
    const ctx: FrameContext = { dt, time: this.time, view };
    for (const item of this.items) {
      if (!this.isEnabled(item.category)) continue;
      if (item.bounds && !intersects(item.bounds, view)) continue;
      item.update(ctx);
    }
  }

  destroy(): void {
    for (const item of this.items) item.destroy();
    this.items.clear();
  }
}
