import { CAFE_NPCS } from '@/features/game/world/locations/location-registry';
import { CAFE_INTERIOR_MAP, CAFE_WORLD } from '@/features/game/world/map/cafe-interior';
import {
  CollisionGrid,
  readExits,
  readProps,
  readSpawns,
  resolveGid,
} from '@/features/game/world/map/tiled/map-data';
import { PlayerNavigation } from '@/features/game/world/player/player-navigation';

describe('Cafe interior map', () => {
  const { map } = CAFE_INTERIOR_MAP;

  it('matches the declared CAFE_WORLD dimensions', () => {
    expect([map.width, map.height, map.tilewidth]).toEqual([
      CAFE_WORLD.cols,
      CAFE_WORLD.rows,
      CAFE_WORLD.tileSize,
    ]);
  });

  it('resolves every gid used in its tile layers', () => {
    for (const layer of map.layers) {
      if (layer.type !== 'tilelayer') continue;
      for (const gid of layer.data) {
        if (gid !== 0) {
          expect(resolveGid(CAFE_INTERIOR_MAP, gid), `${layer.name} gid ${String(gid)}`).not.toBeNull();
        }
      }
    }
  });

  it('blocks perimeter walls, the bar counter, behind-bar zone and all tables', () => {
    const grid = CollisionGrid.fromMap(map);

    // Top back wall (rows 0..1) and bottom wall (row 13)
    for (let col = 0; col < CAFE_WORLD.cols; col += 1) {
      expect(grid.isBlocked(col, 0), `top wall col ${String(col)}`).toBe(true);
      expect(grid.isBlocked(col, 1), `back wall col ${String(col)}`).toBe(true);
      expect(grid.isBlocked(col, 13), `bottom wall col ${String(col)}`).toBe(true);
    }

    // Left and right side walls
    for (let row = 0; row < CAFE_WORLD.rows; row += 1) {
      expect(grid.isBlocked(0, row), `left wall row ${String(row)}`).toBe(true);
      expect(grid.isBlocked(17, row), `right wall row ${String(row)}`).toBe(true);
    }

    // Bar counter & behind-bar zone (cols 3..13, rows 2..3)
    for (let col = 3; col <= 13; col += 1) {
      expect(grid.isBlocked(col, 2), `behind bar col ${String(col)}`).toBe(true);
      expect(grid.isBlocked(col, 3), `bar counter col ${String(col)}`).toBe(true);
    }

    // All 4 seating groups (cols 2..4 & 13..15 on rows 6 and 9)
    for (const row of [6, 9]) {
      for (const col of [2, 3, 4, 13, 14, 15]) {
        expect(grid.isBlocked(col, row), `table cell (${String(col)},${String(row)})`).toBe(true);
      }
    }
  });

  it('provides walkable spawn, exit, barista counter front and clear A* paths between them', () => {
    const collision = CollisionGrid.fromMap(map);
    const props = readProps(map);
    const nav = new PlayerNavigation({ collision, props, tileSize: CAFE_WORLD.tileSize });

    const [spawn] = readSpawns(map);
    const [exit] = readExits(map);
    const [barista] = CAFE_NPCS;

    expect(spawn).toBeDefined();
    expect(exit).toBeDefined();
    expect(barista).toBeDefined();
    if (!spawn || !exit || !barista) return;

    // Spawn is walkable and sits above the exit trigger so entering never auto-exits immediately.
    expect(nav.isPositionWalkable(spawn.position.x, spawn.position.y)).toBe(true);
    expect(spawn.position.y).toBeLessThan(exit.trigger.y);

    // Exit approach is walkable and reachable from spawn.
    expect(nav.isPositionWalkable(exit.approach.x, exit.approach.y)).toBe(true);
    expect(nav.findPath(spawn.position, exit.approach)).not.toBeNull();

    // Barista stands behind the blocked bar counter, while his customer-side approach is reachable.
    const baristaCell = nav.worldToCell(barista.position);
    expect(nav.isCellWalkable(baristaCell.col, baristaCell.row)).toBe(false);
    expect(nav.isPositionWalkable(barista.approach.x, barista.approach.y)).toBe(true);
    expect(nav.findPath(spawn.position, barista.approach)).not.toBeNull();
  });
});
