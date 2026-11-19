import type { Point } from '@/features/game/types/game-types';

export interface PinchState {
  center: Point;
  distance: number;
}

export function getPinchState(a: Point, b: Point): PinchState {
  return {
    center: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
    distance: Math.hypot(b.x - a.x, b.y - a.y),
  };
}

/** Converts a wheel event delta into discrete zoom steps (positive = zoom in). */
export function wheelToZoomSteps(deltaY: number): number {
  if (deltaY === 0) return 0;
  return deltaY < 0 ? 1 : -1;
}
