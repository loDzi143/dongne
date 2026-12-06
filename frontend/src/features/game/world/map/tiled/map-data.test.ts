import { DOTORI_DONG_MAP } from '@/features/game/world/map/dotori-dong';
import { DEFAULT_WORLD } from '@/features/game/world/map/world-config';

import { CollisionGrid, MAP_LAYERS, readPlaces, resolveGid } from './map-data';
import { createTiledMapSource } from './parse-tiled';

const tinyMap = JSON.stringify({
  orientation: 'orthogonal',
  infinite: false,
  width: 4,
  height: 3,
  tilewidth: 16,
  tileheight: 16,
  tilesets: [
    { firstgid: 1, source: 'tiles.tsj' },
    { firstgid: 11, source: 'buildings.tsj' },
  ],
  layers: [
    {
      id: 1,
      name: 'Ground',
      type: 'tilelayer',
      width: 4,
      height: 3,
      visible: true,
      opacity: 1,
      data: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 0, 0x80000002],
    },
    {
      id: 2,
      name: 'InteractiveObjects',
      type: 'objectgroup',
      visible: true,
      opacity: 1,
      objects: [
        {
          id: 1,
          gid: 11,
          name: 'cafe',
          type: 'place',
          x: 16,
          y: 48,
          width: 32,
          height: 40,
          visible: true,
          properties: [
            { name: 'placeId', type: 'string', value: 'cafe' },
            { name: 'label', type: 'string', value: '카페' },
            { name: 'labelEn', type: 'string', value: 'Cafe' },
            { name: 'labelX', type: 'int', value: 32 },
            { name: 'labelY', type: 'int', value: 14 },
          ],
        },
      ],
    },
    {
      id: 3,
      name: 'Collision',
      type: 'objectgroup',
      visible: false,
      opacity: 1,
      objects: [
        { id: 2, name: '', type: 'collision', x: 16, y: 16, width: 32, height: 16, visible: true },
      ],
    },
  ],
});

const source = createTiledMapSource({
  map: tinyMap,
  tilesets: {
    'tiles.tsj': JSON.stringify({
      name: 'tiles',
      tilewidth: 16,
      tileheight: 16,
      columns: 4,
      tilecount: 10,
      margin: 0,
      spacing: 0,
      image: 'tiles.png',
    }),
    'buildings.tsj': JSON.stringify({
      name: 'buildings',
      columns: 0,
      tilecount: 1,
      tiles: [
        {
          id: 0,
          image: 'buildings.png',
          imagewidth: 256,
          imageheight: 128,
          x: 40,
          y: 8,
          width: 32,
          height: 40,
        },
      ],
    }),
  },
  images: { 'tiles.png': '/tiles.png', 'buildings.png': '/buildings.png' },
});

describe('resolveGid', () => {
  it('finds grid tiles by column and row', () => {
    expect(resolveGid(source, 6)).toEqual({
      image: 'tiles.png',
      x: 16,
      y: 16,
      width: 16,
      height: 16,
    });
  });

  it('finds sub-rectangles in image collections', () => {
    expect(resolveGid(source, 11)).toEqual({
      image: 'buildings.png',
      x: 40,
      y: 8,
      width: 32,
      height: 40,
    });
  });

  it('ignores flip flags and returns null for empty or unknown gids', () => {
    expect(resolveGid(source, 0x80000002)).toEqual(resolveGid(source, 2));
    expect(resolveGid(source, 0)).toBeNull();
    expect(resolveGid(source, 12)).toBeNull();
  });
});

describe('CollisionGrid', () => {
  it('blocks every tile a collision rectangle covers, and the outside of the map', () => {
    const grid = CollisionGrid.fromMap(source.map);
    expect(grid.isBlocked(1, 1)).toBe(true);
    expect(grid.isBlocked(2, 1)).toBe(true);
    expect(grid.isBlocked(0, 1)).toBe(false);
    expect(grid.isBlocked(1, 0)).toBe(false);
    expect(grid.isBlocked(-1, 0)).toBe(true);
    expect(grid.isBlocked(4, 0)).toBe(true);
    expect(grid.blockedCount).toBe(2);
  });
});

describe('readPlaces', () => {
  it('reads labels and turns bottom-left tile objects into top-left bounds', () => {
    expect(readPlaces(source.map)).toEqual([
      {
        id: 'cafe',
        label: '카페',
        labelEn: 'Cafe',
        kind: 'place',
        bounds: { x: 16, y: 8, width: 32, height: 40 },
        door: { x: 32, y: 48 },
        labelAnchor: { x: 32, y: 14 },
      },
    ]);
  });
});

describe('createTiledMapSource', () => {
  it('rejects a map whose tileset file is missing', () => {
    expect(() => createTiledMapSource({ map: tinyMap, tilesets: {}, images: {} })).toThrow(
      /tileset "tiles.tsj" was not provided/,
    );
  });
});

describe('Dotori-dong map', () => {
  const { map } = DOTORI_DONG_MAP;

  it('matches the world size the camera is built for', () => {
    expect([map.width, map.height, map.tilewidth]).toEqual([
      DEFAULT_WORLD.cols,
      DEFAULT_WORLD.rows,
      DEFAULT_WORLD.tileSize,
    ]);
  });

  it('has the authored layers in draw order', () => {
    expect(map.layers.map((layer) => layer.name)).toEqual(Object.values(MAP_LAYERS));
  });

  it('labels exactly the cafe, the 7-Eleven and the hotel', () => {
    const places = readPlaces(map);
    expect(places.map((p) => [p.id, p.label])).toEqual([
      ['cafe', '카페'],
      ['seven-eleven', '7-eleven'],
      ['hotel', '호텔'],
    ]);
    const buildings = map.layers.find((l) => l.name === MAP_LAYERS.buildings);
    expect(buildings?.type === 'objectgroup' && buildings.objects.every((o) => !o.properties)).toBe(
      true,
    );
  });

  it('places the named places apart from each other', () => {
    const [a, b, c] = readPlaces(map).map((p) => p.door);
    const far = (p: { x: number; y: number }, q: { x: number; y: number }) =>
      Math.hypot(p.x - q.x, p.y - q.y) > 16 * 12;
    expect(a && b && c && far(a, b) && far(b, c) && far(a, c)).toBe(true);
  });

  it('resolves every gid it uses', () => {
    for (const layer of map.layers) {
      const gids =
        layer.type === 'tilelayer'
          ? layer.data
          : layer.type === 'objectgroup'
            ? layer.objects.flatMap((o) => (o.gid === undefined ? [] : [o.gid]))
            : [];
      for (const gid of gids) {
        if (gid !== 0)
          expect(
            resolveGid(DOTORI_DONG_MAP, gid),
            `${layer.name} gid ${String(gid)}`,
          ).not.toBeNull();
      }
    }
  });

  it('blocks buildings and keeps every door step walkable', () => {
    const grid = CollisionGrid.fromMap(map);
    for (const place of readPlaces(map)) {
      const col = Math.floor(place.door.x / map.tilewidth);
      const row = Math.floor(place.door.y / map.tileheight);
      expect(grid.isBlocked(col, row - 1), `${place.id} body`).toBe(true);
      expect(grid.isBlocked(col, row), `${place.id} door step`).toBe(false);
    }
  });
});
