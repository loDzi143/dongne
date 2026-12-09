import type { Point } from '@/features/game/types/game-types';
import { directionOf, type Direction } from '@/features/game/world/ambient/core/ambient-types';

import type { PlayerNavigation } from './player-navigation';

/** How far the hero stops from a neighbour's feet, in world pixels. */
const STANDOFF_PX = 22;
/** Closer than this and the two sprites occupy the same spot. */
const MIN_SEPARATION_PX = 14;

const CARDINALS: readonly Direction[] = ['down', 'left', 'right', 'up'];

function vectorOf(direction: Direction): Point {
  switch (direction) {
    case 'left':
      return { x: -1, y: 0 };
    case 'right':
      return { x: 1, y: 0 };
    case 'up':
      return { x: 0, y: -1 };
    case 'down':
      return { x: 0, y: 1 };
  }
}

/**
 * A walkable point a short step away from `npcPos`, preferring the side the hero is already on.
 * Returns null when every side is blocked or no path reaches it. Uses the player's existing
 * pathfinding, so the walk still goes around walls.
 */
export function findConversationStandPoint(
  nav: PlayerNavigation,
  npcPos: Point,
  fromPos: Point,
): Point | null {
  const primary = directionOf(fromPos.x - npcPos.x, fromPos.y - npcPos.y, 'down');
  const directions = [primary, ...CARDINALS.filter((direction) => direction !== primary)];
  const candidates: Point[] = directions.map((direction) => {
    const vector = vectorOf(direction);
    return { x: npcPos.x + vector.x * STANDOFF_PX, y: npcPos.y + vector.y * STANDOFF_PX };
  });

  for (const [sx, sy] of [
    [1, 1],
    [1, -1],
    [-1, 1],
    [-1, -1],
  ] as const) {
    candidates.push({
      x: npcPos.x + sx * STANDOFF_PX * Math.SQRT1_2,
      y: npcPos.y + sy * STANDOFF_PX * Math.SQRT1_2,
    });
  }

  for (const candidate of candidates) {
    const clamped = nav.clampPointInsideWalkableCell(candidate);
    if (!clamped) continue;
    if (Math.hypot(clamped.x - npcPos.x, clamped.y - npcPos.y) < MIN_SEPARATION_PX) continue;
    if (!nav.findPath(fromPos, clamped)) continue;
    return clamped;
  }
  return null;
}
