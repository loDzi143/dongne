import { HOTEL_NPCS } from '@/features/game/world/locations/location-registry';
import { HOTEL_INTERIOR_MAP, HOTEL_WORLD } from '@/features/game/world/map/hotel-interior';
import {
  CollisionGrid,
  readExits,
  readProps,
  readSpawns,
  resolveGid,
} from '@/features/game/world/map/tiled/map-data';
import { PlayerNavigation } from '@/features/game/world/player/player-navigation';

describe('Hotel lobby map', () => {
  const { map } = HOTEL_INTERIOR_MAP;

  it('matches the declared HOTEL_WORLD dimensions', () => {
    expect([map.width, map.height, map.tilewidth]).toEqual([
      HOTEL_WORLD.cols,
      HOTEL_WORLD.rows,
      HOTEL_WORLD.tileSize,
    ]);
  });

  it('resolves every gid used in its tile layers', () => {
    for (const layer of map.layers) {
      if (layer.type !== 'tilelayer') continue;
      for (const gid of layer.data) {
        if (gid !== 0) {
          expect(
            resolveGid(HOTEL_INTERIOR_MAP, gid),
            `${layer.name} gid ${String(gid)}`,
          ).not.toBeNull();
        }
      }
    }
  });

  it('blocks the walls, the desk, the lounge furniture and the elevator', () => {
    const grid = CollisionGrid.fromMap(map);

    for (let col = 0; col < HOTEL_WORLD.cols; col += 1) {
      expect(grid.isBlocked(col, 0), `back wall col ${String(col)}`).toBe(true);
      expect(grid.isBlocked(col, 1), `back wall lower col ${String(col)}`).toBe(true);
      expect(grid.isBlocked(col, 15), `front wall col ${String(col)}`).toBe(true);
    }

    for (let row = 0; row < HOTEL_WORLD.rows; row += 1) {
      expect(grid.isBlocked(0, row), `left wall row ${String(row)}`).toBe(true);
      expect(grid.isBlocked(23, row), `right wall row ${String(row)}`).toBe(true);
    }

    for (let col = 4; col <= 14; col += 1) {
      expect(grid.isBlocked(col, 2), `desk back col ${String(col)}`).toBe(true);
      expect(grid.isBlocked(col, 3), `desk front col ${String(col)}`).toBe(true);
    }

    for (let col = 2; col <= 6; col += 1) {
      expect(grid.isBlocked(col, 6), `sofa col ${String(col)}`).toBe(true);
      expect(grid.isBlocked(col, 7), `sofa base col ${String(col)}`).toBe(true);
    }
    expect(grid.isBlocked(3, 9)).toBe(true);
    expect(grid.isBlocked(4, 9)).toBe(true);
    expect(grid.isBlocked(2, 11)).toBe(true);
    expect(grid.isBlocked(7, 11)).toBe(true);

    for (let row = 2; row <= 6; row += 1) {
      for (let col = 20; col <= 22; col += 1) {
        expect(grid.isBlocked(col, row), `elevator (${String(col)},${String(row)})`).toBe(true);
      }
    }
    // The window console closes row 2; the walk up to the doors is the column beside them.
    for (const row of [3, 4, 5, 6]) {
      expect(grid.isBlocked(19, row), `elevator approach row ${String(row)}`).toBe(false);
    }
  });

  it('keeps a single street exit and leaves the elevator non-interactive', () => {
    const exits = readExits(map);
    expect(exits).toHaveLength(1);
    expect(exits[0]?.id).toBe('hotel-exit');
    expect(exits[0]?.targetLocation).toBe('town');

    const propNames = readProps(map).map((prop) => prop.name);
    expect(propNames).toContain('elevator');
    expect(propNames.filter((name) => name === 'exit')).toHaveLength(0);
  });

  it('keeps spawn, the exit, the desk and the elevator approach reachable', () => {
    const collision = CollisionGrid.fromMap(map);
    const props = readProps(map);
    const nav = new PlayerNavigation({ collision, props, tileSize: HOTEL_WORLD.tileSize });

    const [spawn] = readSpawns(map);
    const [exit] = readExits(map);
    const [receptionist] = HOTEL_NPCS;

    expect(spawn).toBeDefined();
    expect(exit).toBeDefined();
    expect(receptionist).toBeDefined();
    if (!spawn || !exit || !receptionist) return;

    expect(nav.isPositionWalkable(spawn.position.x, spawn.position.y)).toBe(true);
    expect(spawn.position.y).toBeLessThan(exit.trigger.y);
    expect(nav.isPositionWalkable(exit.approach.x, exit.approach.y)).toBe(true);
    expect(nav.findPath(spawn.position, exit.approach)).not.toBeNull();

    const deskCell = nav.worldToCell(receptionist.position);
    expect(nav.isCellWalkable(deskCell.col, deskCell.row)).toBe(false);
    expect(nav.isPositionWalkable(receptionist.approach.x, receptionist.approach.y)).toBe(true);
    expect(nav.findPath(spawn.position, receptionist.approach)).not.toBeNull();

    const elevatorFront = nav.cellToWorld({ col: 19, row: 5 });
    const betweenChairs = nav.cellToWorld({ col: 5, row: 12 });
    const alongCarpet = nav.cellToWorld({ col: 12, row: 8 });
    expect(nav.isPositionWalkable(elevatorFront.x, elevatorFront.y)).toBe(true);
    expect(nav.findPath(spawn.position, elevatorFront)).not.toBeNull();
    expect(nav.findPath(spawn.position, betweenChairs)).not.toBeNull();
    expect(nav.findPath(elevatorFront, receptionist.approach)).not.toBeNull();
    expect(nav.findPath(alongCarpet, exit.approach)).not.toBeNull();

    const elevatorShaft = nav.cellToWorld({ col: 21, row: 4 });
    expect(nav.isCellWalkable(21, 4)).toBe(false);
    expect(nav.findPath(spawn.position, elevatorShaft)).toBeNull();
  });
});
