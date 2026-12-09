import { CollisionGrid } from '@/features/game/world/map/tiled/map-data';

import { findConversationStandPoint } from './conversation-stand';
import { PlayerNavigation } from './player-navigation';

function buildGrid(plan: readonly string[]): PlayerNavigation {
  const rows = plan.length;
  const cols = plan[0]?.length ?? 0;
  const collision = new CollisionGrid(cols, rows);
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      if (plan[row]?.[col] === '#') collision.block(col, row);
    }
  }
  return new PlayerNavigation({ collision });
}

describe('findConversationStandPoint', () => {
  it('stops a short step toward the hero, not on the neighbour', () => {
    const nav = buildGrid(['.......', '.......', '.......', '.......']);
    const npc = nav.cellToWorld({ col: 4, row: 2 });
    const hero = nav.cellToWorld({ col: 1, row: 2 });
    const stand = findConversationStandPoint(nav, npc, hero);

    expect(stand).not.toBeNull();
    if (!stand) return;
    const gap = Math.hypot(stand.x - npc.x, stand.y - npc.y);
    expect(gap).toBeGreaterThanOrEqual(14);
    expect(gap).toBeLessThanOrEqual(24);
    expect(stand.x).toBeLessThan(npc.x);
    expect(nav.findPath(hero, stand)).not.toBeNull();
    expect(nav.isPositionWalkable(stand.x, stand.y)).toBe(true);
  });

  it('walks around a wall instead of standing inside it', () => {
    const nav = buildGrid(['.......', '.......', '..#....', '.......', '.......']);
    const npc = nav.cellToWorld({ col: 3, row: 2 });
    const hero = nav.cellToWorld({ col: 0, row: 2 });
    const stand = findConversationStandPoint(nav, npc, hero);

    expect(stand).not.toBeNull();
    if (!stand) return;
    expect(nav.isPositionWalkable(stand.x, stand.y)).toBe(true);
    expect(Math.hypot(stand.x - npc.x, stand.y - npc.y)).toBeGreaterThanOrEqual(14);
    expect(nav.findPath(hero, stand)?.length).toBeGreaterThan(0);
  });

  it('gives up when the neighbour cannot be reached', () => {
    const nav = buildGrid(['##.#...', '##.#...', '##.#...', '##.#...']);
    const npc = nav.cellToWorld({ col: 1, row: 1 });
    const hero = nav.cellToWorld({ col: 5, row: 1 });
    expect(findConversationStandPoint(nav, npc, hero)).toBeNull();
  });
});
