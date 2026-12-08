import { crossingAt, isRoad } from '@/features/game/world/ambient/dotori-dong-streets';
import { DOTORI_DONG_MAP } from '@/features/game/world/map/dotori-dong';
import { CollisionGrid, readPlaces, readProps } from '@/features/game/world/map/tiled/map-data';

import { FOOT_HALF_WIDTH, PLAYER_PASS_THROUGH_PROPS, PlayerNavigation } from './player-navigation';

function buildGrid(plan: readonly string[]): PlayerNavigation {
  const rows = plan.length;
  const cols = plan[0]?.length ?? 0;
  const collision = new CollisionGrid(cols, rows);
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      if (plan[r]?.[c] === '#') collision.block(c, r);
    }
  }
  return new PlayerNavigation({
    collision,
    isRoad: (c, r) => ['R', 'X'].includes(plan[r]?.[c] ?? ''),
    crossingAt: (c, r) => (plan[r]?.[c] === 'X' ? 'zebra' : null),
  });
}

describe('PlayerNavigation', () => {
  it('blocks movement through solid tiles and outside world bounds', () => {
    const nav = buildGrid(['.....', '..#..', '.....']);
    const start = nav.cellToWorld({ col: 1, row: 1 });

    // Try walking right straight into the blocked cell (col 2, row 1).
    const hitWall = nav.resolveMove(start, 20, 0);
    expect(nav.isPositionWalkable(hitWall.x, hitWall.y)).toBe(true);
    expect(hitWall.x).toBeLessThan(2 * 16 - FOOT_HALF_WIDTH + 0.1);

    // Try walking past the left world boundary.
    const hitEdge = nav.resolveMove(nav.cellToWorld({ col: 0, row: 0 }), -50, -50);
    expect(hitEdge.x).toBeGreaterThanOrEqual(FOOT_HALF_WIDTH);
    expect(hitEdge.y).toBeGreaterThanOrEqual(3);
  });

  it('slides smoothly along a wall during diagonal input', () => {
    const nav = buildGrid(['.....', '..#..', '.....']);
    const start = nav.cellToWorld({ col: 1, row: 1 });
    const next = nav.resolveMove(start, 10, 10);
    expect(next.y).toBeGreaterThan(start.y);
    expect(nav.isPositionWalkable(next.x, next.y)).toBe(true);
  });

  it('finds an A* path around obstacles without cutting solid corners', () => {
    const nav = buildGrid(['.....', '.##..', '.....']);
    const from = nav.cellToWorld({ col: 0, row: 0 });
    const to = nav.cellToWorld({ col: 2, row: 2 });
    const cells = nav.findCellPath(nav.worldToCell(from), nav.worldToCell(to));
    expect(cells).not.toBeNull();
    const list = cells ?? [];
    for (let i = 1; i < list.length; i += 1) {
      const a = list[i - 1];
      const b = list[i];
      if (!a || !b || a.col === b.col || a.row === b.row) continue;
      // Neither orthogonal neighbour may be blocked on a diagonal step.
      expect(nav.isCellWalkable(b.col, a.row)).toBe(true);
      expect(nav.isCellWalkable(a.col, b.row)).toBe(true);
    }
  });

  it('prefers zebra crossings over the open carriageway in A* routes', () => {
    const nav = buildGrid(['.....', 'RRXRR', '.....']);
    const cells = nav.findCellPath({ col: 1, row: 0 }, { col: 1, row: 2 });
    expect(cells).not.toBeNull();
    expect(cells?.some((c) => c.col === 2 && c.row === 1)).toBe(true);
  });

  it('routes from Dotori-dong spawn to every interactive place entrance', () => {
    const collision = CollisionGrid.fromMap(DOTORI_DONG_MAP.map);
    const props = readProps(DOTORI_DONG_MAP.map);
    const nav = new PlayerNavigation({ collision, props, isRoad, crossingAt });
    const spawn = nav.cellToWorld({ col: 31, row: 24 });
    expect(nav.isPositionWalkable(spawn.x, spawn.y)).toBe(true);

    for (const place of readPlaces(DOTORI_DONG_MAP.map)) {
      const doorPoint =
        nav.clampPointInsideWalkableCell(place.door) ??
        nav.cellToWorld(
          nav.findNearestWalkableCell(nav.worldToCell(place.door), 4) ?? { col: 0, row: 0 },
        );
      const path = nav.findPath(spawn, doorPoint);
      expect(path, `path to ${place.id}`).not.toBeNull();
      expect((path ?? []).length, `non-empty path to ${place.id}`).toBeGreaterThan(0);
    }
  });

  it('allows passing through lamps, utility poles, cones, road signs and trees while keeping buildings and other props solid', () => {
    const collision = CollisionGrid.fromMap(DOTORI_DONG_MAP.map);
    const props = readProps(DOTORI_DONG_MAP.map);
    const nav = new PlayerNavigation({ collision, props, isRoad, crossingAt });

    const requiredCategories = [
      'lamp',
      'pole',
      'cone',
      'sign_30',
      'sign_crossing',
      'street_sign',
      'tree_big',
      'ginkgo',
      'cherry',
      'pine',
    ];
    for (const name of requiredCategories) {
      const sample = props.find((p) => p.name === name);
      expect(sample, `prop ${name} exists on map`).toBeDefined();
      if (!sample) continue;
      const col = Math.floor(sample.x / 16);
      const baseRow = Math.floor((sample.y + sample.height) / 16) - 1;
      expect(nav.isCellWalkable(col, baseRow), `${name} cell should be walkable`).toBe(true);
      const pt = nav.cellToWorld({ col, row: baseRow });
      expect(nav.isPositionWalkable(pt.x, pt.y), `${name} position should be walkable`).toBe(true);
    }

    // Solid props not in the pass-through list remain blocked.
    for (const solidName of ['bench', 'vending', 'bus_stop', 'bush']) {
      expect(PLAYER_PASS_THROUGH_PROPS.has(solidName)).toBe(false);
      const sample = props.find((p) => p.name === solidName);
      expect(sample, `prop ${solidName} exists on map`).toBeDefined();
      if (!sample) continue;
      const col = Math.floor(sample.x / 16);
      const baseRow = Math.floor((sample.y + sample.height) / 16) - 1;
      expect(nav.isCellWalkable(col, baseRow), `${solidName} should stay blocked`).toBe(false);
    }
  });
});
