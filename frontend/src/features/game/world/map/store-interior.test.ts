import { STORE_NPCS } from '@/features/game/world/locations/location-registry';
import { STORE_INTERIOR_MAP, STORE_WORLD } from '@/features/game/world/map/store-interior';
import {
  CollisionGrid,
  readExits,
  readProps,
  readSpawns,
  resolveGid,
} from '@/features/game/world/map/tiled/map-data';
import { PlayerNavigation } from '@/features/game/world/player/player-navigation';

describe('7-Eleven interior map', () => {
  const { map } = STORE_INTERIOR_MAP;

  it('matches the declared STORE_WORLD dimensions', () => {
    expect([map.width, map.height, map.tilewidth]).toEqual([
      STORE_WORLD.cols,
      STORE_WORLD.rows,
      STORE_WORLD.tileSize,
    ]);
  });

  it('resolves every gid used in its tile layers', () => {
    for (const layer of map.layers) {
      if (layer.type !== 'tilelayer') continue;
      for (const gid of layer.data) {
        if (gid !== 0) {
          expect(
            resolveGid(STORE_INTERIOR_MAP, gid),
            `${layer.name} gid ${String(gid)}`,
          ).not.toBeNull();
        }
      }
    }
  });

  it('blocks the walls, coolers, gondolas, service counter and the till', () => {
    const grid = CollisionGrid.fromMap(map);

    for (let col = 0; col < STORE_WORLD.cols; col += 1) {
      expect(grid.isBlocked(col, 0), `back wall col ${String(col)}`).toBe(true);
      expect(grid.isBlocked(col, 2), `coolers col ${String(col)}`).toBe(true);
      expect(grid.isBlocked(col, 15), `front wall col ${String(col)}`).toBe(true);
    }

    for (let row = 0; row < STORE_WORLD.rows; row += 1) {
      expect(grid.isBlocked(0, row), `left wall row ${String(row)}`).toBe(true);
      expect(grid.isBlocked(21, row), `right wall row ${String(row)}`).toBe(true);
    }

    for (const row of [5, 8]) {
      for (const col of [2, 3, 4, 5, 6, 9, 10, 11, 12, 13, 16, 17, 18, 19]) {
        expect(grid.isBlocked(col, row), `gondola (${String(col)},${String(row)})`).toBe(true);
      }
      for (const col of [7, 8, 14, 15]) {
        expect(grid.isBlocked(col, row), `aisle (${String(col)},${String(row)})`).toBe(false);
      }
    }

    for (let col = 1; col <= 5; col += 1) {
      expect(grid.isBlocked(col, 11), `service counter col ${String(col)}`).toBe(true);
    }
    for (let col = 16; col <= 20; col += 1) {
      expect(grid.isBlocked(col, 11), `till col ${String(col)}`).toBe(true);
    }
  });

  it('keeps spawn, the exit, the aisle and the clerk approach reachable', () => {
    const collision = CollisionGrid.fromMap(map);
    const props = readProps(map);
    const nav = new PlayerNavigation({ collision, props, tileSize: STORE_WORLD.tileSize });

    const [spawn] = readSpawns(map);
    const [exit] = readExits(map);
    const [clerk] = STORE_NPCS;

    expect(spawn).toBeDefined();
    expect(exit).toBeDefined();
    expect(clerk).toBeDefined();
    if (!spawn || !exit || !clerk) return;

    expect(nav.isPositionWalkable(spawn.position.x, spawn.position.y)).toBe(true);
    expect(spawn.position.y).toBeLessThan(exit.trigger.y);
    expect(nav.isPositionWalkable(exit.approach.x, exit.approach.y)).toBe(true);
    expect(nav.findPath(spawn.position, exit.approach)).not.toBeNull();

    const clerkCell = nav.worldToCell(clerk.position);
    expect(nav.isCellWalkable(clerkCell.col, clerkCell.row)).toBe(false);
    expect(nav.isPositionWalkable(clerk.approach.x, clerk.approach.y)).toBe(true);
    expect(nav.findPath(spawn.position, clerk.approach)).not.toBeNull();

    const fridgeFront = nav.cellToWorld({ col: 10, row: 3 });
    const betweenShelves = nav.cellToWorld({ col: 7, row: 6 });
    const byMicrowave = nav.cellToWorld({ col: 3, row: 13 });
    expect(nav.findPath(spawn.position, fridgeFront)).not.toBeNull();
    expect(nav.findPath(spawn.position, betweenShelves)).not.toBeNull();
    expect(nav.findPath(spawn.position, byMicrowave)).not.toBeNull();
    expect(nav.findPath(fridgeFront, clerk.approach)).not.toBeNull();
  });
});
