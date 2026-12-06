import type { Point } from '@/features/game/types/game-types';

/**
 * Kinds of ambient life. Each can be switched off on its own (`GameEngine.setAmbientEnabled`);
 * reduced-motion users get the calm ones only (see `REDUCED_MOTION_OFF`).
 */
export const AMBIENT_CATEGORIES = [
  'npcs',
  'cats',
  'traffic',
  'flora',
  'buildings',
  'street',
  'effects',
] as const;

export type AmbientCategory = (typeof AMBIENT_CATEGORIES)[number];

/** Purely decorative motion that is turned off when the user prefers reduced motion. */
export const REDUCED_MOTION_OFF: readonly AmbientCategory[] = ['flora', 'effects'];

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export type Direction = 'down' | 'up' | 'left' | 'right';

/** Everything an animated thing may need for one frame. */
export interface FrameContext {
  /** Seconds since the previous frame, capped so a background tab does not teleport things. */
  dt: number;
  /** Seconds since the ambient world started. */
  time: number;
  /** The visible part of the world in world pixels, with a margin. */
  view: Rect;
}

/**
 * Anything the animation system drives. One `update` per frame from the engine's ticker;
 * nothing here starts its own loop or timer.
 */
export interface Animated {
  readonly category: AmbientCategory;
  /**
   * World bounds of a purely visual animation. When set and off screen, `update` is skipped.
   * Leave undefined for things whose state must keep moving (people, traffic).
   */
  readonly bounds?: Rect;
  update(ctx: FrameContext): void;
  /** Called when the category is switched on or off: show/hide, restore the static art. */
  setEnabled(enabled: boolean): void;
  destroy(): void;
}

export function intersects(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

export function directionOf(dx: number, dy: number, fallback: Direction): Direction {
  if (Math.abs(dx) < 1e-6 && Math.abs(dy) < 1e-6) return fallback;
  if (Math.abs(dx) >= Math.abs(dy)) return dx < 0 ? 'left' : 'right';
  return dy < 0 ? 'up' : 'down';
}

export function distance(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}
