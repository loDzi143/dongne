#!/usr/bin/env python3
"""Builds the Dotori-dong starter map for Tiled and the PixiJS renderer.

    python3 tools/map-builder/build.py            # from frontend/

Writes into src/assets/game/maps/dotori-dong/:
    dotori-dong.tmj          Tiled map (JSON), 64x48 tiles of 16 px
    dongne-tiles.tsj/.png    16x16 tileset: generated ground, roads, props + Kenney CC0 tiles
    dongne-buildings.tsj/.png  image-collection tileset, one sub-rectangle per building
    dongne-wires.png         overhead power lines (image layer)
and a full-size preview to tools/map-builder/out/dotori-dong-preview.png.

Requires Python 3.9+ and Pillow. Output is deterministic: the same code gives the same files.
"""

from __future__ import annotations

import json
import math
import sys
from pathlib import Path
from typing import Dict, List, Optional, Tuple

from PIL import Image

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

import palette as P  # noqa: E402
import props  # noqa: E402
import terrain  # noqa: E402
from canvas import Canvas, with_alpha  # noqa: E402
from layout import GROUND_SURFACES, MAP_H, MAP_W, ROAD_SURFACES, Plan, make_plan  # noqa: E402

T = 16
FRONTEND = HERE.parent.parent
OUT_DIR = FRONTEND / 'src' / 'assets' / 'game' / 'maps' / 'dotori-dong'
PREVIEW_DIR = HERE / 'out'
KENNEY_SHEET = HERE / 'vendor' / 'kenney-rpg-urban' / 'tilemap_packed.png'
KENNEY_COLS = 27
ATLAS_COLS = 16

MAP_FILE = 'dotori-dong.tmj'
TILESET_FILE = 'dongne-tiles.tsj'
TILESET_IMAGE = 'dongne-tiles.png'
BUILDINGS_FILE = 'dongne-buildings.tsj'
BUILDINGS_IMAGE = 'dongne-buildings.png'
WIRES_IMAGE = 'dongne-wires.png'


class Atlas:
    """Collects unique 16x16 tiles by key and packs them into one image."""

    def __init__(self) -> None:
        self.keys: List[str] = []
        self.images: List[Image.Image] = []
        self.index: Dict[str, int] = {}
        self.sources: Dict[int, str] = {}
        self.kenney = Image.open(KENNEY_SHEET).convert('RGBA')

    def add(self, key: str, image: Image.Image, source: str = 'generated') -> int:
        if key in self.index:
            return self.index[key]
        self.index[key] = len(self.keys)
        self.keys.append(key)
        self.images.append(image)
        self.sources[self.index[key]] = source
        return self.index[key]

    def kenney_tile(self, key: str) -> int:
        idx = int(key[1:])
        x, y = (idx % KENNEY_COLS) * T, (idx // KENNEY_COLS) * T
        return self.add(key, self.kenney.crop((x, y, x + T, y + T)), 'kenney')

    def image(self) -> Image.Image:
        rows = math.ceil(len(self.images) / ATLAS_COLS)
        sheet = Image.new('RGBA', (ATLAS_COLS * T, rows * T), (0, 0, 0, 0))
        for i, im in enumerate(self.images):
            sheet.paste(im, ((i % ATLAS_COLS) * T, (i // ATLAS_COLS) * T))
        return sheet


def slice_canvas(atlas: Atlas, name: str, canvas: Canvas) -> List[List[str]]:
    grid: List[List[str]] = []
    for ty in range(canvas.h // T):
        row = []
        for tx in range(canvas.w // T):
            key = f'prop:{name}:{tx},{ty}'
            atlas.add(key, canvas.im.crop((tx * T, ty * T, tx * T + T, ty * T + T)))
            row.append(key)
        grid.append(row)
    return grid


# -- terrain ---------------------------------------------------------------------------------


def surface_at(plan: Plan, x: int, y: int) -> Optional[str]:
    if 0 <= x < plan.w and 0 <= y < plan.h:
        return plan.surface[y][x]
    return None


def neighbours(plan: Plan, x: int, y: int) -> Tuple[Optional[str], ...]:
    return (surface_at(plan, x, y - 1), surface_at(plan, x + 1, y),
            surface_at(plan, x, y + 1), surface_at(plan, x - 1, y))


def variant_of(x: int, y: int) -> int:
    return (x * 73856093 ^ y * 19349663) % 12


def terrain_tile(atlas: Atlas, plan: Plan, x: int, y: int) -> Tuple[int, int]:
    """Returns (ground_index, roads_index); -1 where the layer is empty."""
    surf = plan.surface[y][x]
    n = neighbours(plan, x, y)
    v = variant_of(x, y)
    marks = tuple(plan.marks.get((x, y), []))
    soft = {'grass', 'bed', 'sand', 'meadow'}

    def mask(pred) -> Tuple[bool, bool, bool, bool]:  # type: ignore[no-untyped-def]
        return tuple(pred(s) for s in n)  # type: ignore[return-value]

    if surf in GROUND_SURFACES:
        if surf == 'grass':
            key = f'grass:{v % 6}'
            img = terrain.grass(v % 6, flowers=False)
        elif surf == 'meadow':
            key = f'meadow:{v % 6}'
            img = terrain.grass(v % 6 + 10, flowers=True)
        elif surf == 'sand':
            m = mask(lambda s: s != 'sand')
            key = f'sand:{v % 4}:{m}'
            img = terrain.sand(v % 4, m)
        elif surf == 'bed':
            m = mask(lambda s: s != 'bed')
            key = f'bed:{v % 4}:{m}'
            img = terrain.flowerbed(v % 4, m)
        else:  # lot
            m = mask(lambda s: s in soft)
            key = f'lot:{v}:{m}:{marks}:{x % 2},{y % 2}'
            img = terrain.lot(v, m, x, y)
            terrain.road_marks(img, marks, x, y)
        return atlas.add(key, img.im), -1

    if surf == 'road':
        gutter = mask(lambda s: s == 'side')
        key = f'road:{v}:{gutter}:{marks}:{x % 2},{y % 2}'
        c = terrain.asphalt(v, gutter)
        terrain.road_marks(c, marks, x, y)
        return -1, atlas.add(key, c.im)
    if surf == 'alley':
        gutter = mask(lambda s: s in ('side', 'road'))
        key = f'alley:{v}:{marks}:{x % 2},{y % 2}'
        c = terrain.asphalt(v, (False, False, False, False), alley=True)
        terrain.road_marks(c, marks, x, y)
        return -1, atlas.add(key, c.im)
    if surf == 'side':
        curb = mask(lambda s: s == 'road')
        edging = mask(lambda s: s in soft)
        tactile = plan.tactile.get((x, y), '')
        key = f'side:{v % 3}:{curb}:{edging}:{tactile}:{marks}:{x % 2},{y % 4}'
        c = terrain.sidewalk(v % 3, curb, edging, x, y, tactile)
        terrain.road_marks(c, marks, x, y)
        return -1, atlas.add(key, c.im)
    if surf == 'plaza':
        edging = mask(lambda s: s in soft or s in ('alley', 'lot'))
        key = f'plaza:{edging}:{x % 2},{y % 2}'
        return -1, atlas.add(key, terrain.plaza(v, edging, x, y).im)
    if surf == 'path':
        edging = mask(lambda s: s in soft)
        key = f'path:{edging}:{x % 5},{y % 5}'
        return -1, atlas.add(key, terrain.path(v, edging, x, y).im)
    if surf == 'deck':
        edging = mask(lambda s: s not in ('deck',) and s is not None and s != 'lot')
        key = f'deck:{edging}:{x % 4},{y % 4}'
        return -1, atlas.add(key, terrain.deck(v, edging, x, y).im)
    raise ValueError(f'unknown surface {surf!r} at {x},{y}')


# -- wires -----------------------------------------------------------------------------------


def _sagging(c: Canvas, x0: float, y0: float, x1: float, y1: float, sag: float, color) -> None:
    length = math.hypot(x1 - x0, y1 - y0)
    steps = int(length) + 1
    prev = None
    for i in range(steps + 1):
        t = i / steps
        px = x0 + (x1 - x0) * t
        py = y0 + (y1 - y0) * t + sag * 4 * t * (1 - t)
        pt = (int(round(px)), int(round(py)))
        if prev is not None and pt != prev:
            c.line(prev[0], prev[1], pt[0], pt[1], color)
        prev = pt


def draw_wires(plan: Plan) -> Image.Image:
    """Overhead lines: two power conductors on the crossarm, one lower telecom cable on every
    other span, and a few single service drops from poles to facades."""
    c = Canvas(plan.w * T, plan.h * T)
    wire = with_alpha(P.OUTLINE, 200)
    telecom = with_alpha(P.OUTLINE, 150)
    drop = with_alpha(P.OUTLINE, 170)

    def anchor(cell: Tuple[int, int], offset: int) -> Tuple[float, float]:
        x, y = cell
        return x * T + 2 + offset, (y - 2) * T + 5

    for line in plan.pole_lines:
        for n, (a, b) in enumerate(zip(line, line[1:])):
            for k, (oa, ob) in enumerate(((0, 0), (12, 12))):
                (x0, y0), (x1, y1) = anchor(a, oa), anchor(b, ob)
                length = math.hypot(x1 - x0, y1 - y0)
                _sagging(c, x0, y0, x1, y1, min(14.0, length * 0.06) + k, wire)
            # one communication cable, lower on the pole, on every other span
            if n % 2 == 0:
                (x0, y0), (x1, y1) = anchor(a, 7), anchor(b, 7)
                length = math.hypot(x1 - x0, y1 - y0)
                _sagging(c, x0, y0 + 16, x1, y1 + 16, min(18.0, length * 0.08), telecom)

    by_name = {pb.building.name: pb for pb in plan.buildings}
    for pole, name, dx in plan.drops:
        pb = by_name[name]
        tx = pb.tx * T + dx
        x0, y0 = anchor(pole, 12 if tx > pole[0] * T + 8 else 0)
        # clipped to the wall a little below the crossarm, never above the parapet
        ty = max(pb.ty * T + 2 * T + 4, int(y0) + 5)
        length = math.hypot(tx - x0, ty - y0)
        _sagging(c, x0, y0 + 1, tx, ty, min(6.0, length * 0.05), drop)
        c.rect(tx - 1, ty, 2, 2, P.OUTLINE_SOFT)  # clamp on the wall
    return c.im


# -- assembly --------------------------------------------------------------------------------


def build() -> None:
    plan = make_plan()
    atlas = Atlas()
    atlas.add('empty', Image.new('RGBA', (T, T), (0, 0, 0, 0)))  # keeps id 0 transparent

    # props first: sliced custom drawings and Kenney stamps
    custom_tiles = {name: slice_canvas(atlas, name, img) for name, img in props.custom_images().items()}
    stamps = props.build_stamps(custom_tiles)

    layers: Dict[str, List[int]] = {name: [0] * (MAP_W * MAP_H) for name in
                                    ('Ground', 'Roads', 'Nature', 'Decorations')}
    for y in range(MAP_H):
        for x in range(MAP_W):
            g, r = terrain_tile(atlas, plan, x, y)
            if g >= 0:
                layers['Ground'][y * MAP_W + x] = g + 1
            if r >= 0:
                layers['Roads'][y * MAP_W + x] = r + 1

    # buildings occupy their whole rectangle
    blocked = [[False] * MAP_W for _ in range(MAP_H)]
    footprint = [[''] * MAP_W for _ in range(MAP_H)]
    for pb in plan.buildings:
        b = pb.building
        if b.image.h != b.h * T or b.image.w < b.w * T:
            raise SystemExit(f'building {b.name}: image {b.image.w}x{b.image.h} does not match {b.w}x{b.h} tiles')
        for yy in range(pb.ty, pb.ty + b.h):
            for xx in range(pb.tx, pb.tx + b.w):
                if not (0 <= xx < MAP_W and 0 <= yy < MAP_H):
                    raise SystemExit(f'building {b.name} leaves the map at {xx},{yy}')
                if footprint[yy][xx]:
                    raise SystemExit(f'building {b.name} overlaps {footprint[yy][xx]} at {xx},{yy}')
                footprint[yy][xx] = b.name
                blocked[yy][xx] = True

    owners: Dict[Tuple[str, int, int], str] = {}
    prop_records: List[dict] = []
    for name, tx, ty in plan.stamps:
        stamp = stamps[name]
        prop_records.append(prop_record(name, stamp, tx, ty))
        for j, row in enumerate(stamp.cells):
            for i, key in enumerate(row):
                if key is None:
                    continue
                x, y = tx + i, ty + j
                if not (0 <= x < MAP_W and 0 <= y < MAP_H):
                    raise SystemExit(f'stamp {name} at {tx},{ty} leaves the map')
                owner = owners.get((stamp.layer, x, y))
                if owner:
                    raise SystemExit(f'stamp {name} at {tx},{ty} overlaps {owner} on {stamp.layer} at {x},{y}')
                owners[(stamp.layer, x, y)] = f'{name}@{tx},{ty}'
                idx = atlas.kenney_tile(key) if key.startswith('k') else atlas.index[key]
                layers[stamp.layer][y * MAP_W + x] = idx + 1
        for i, j in stamp.solid:
            x, y = tx + i, ty + j
            if footprint[y][x]:
                raise SystemExit(f'stamp {name} at {tx},{ty} stands inside building {footprint[y][x]}')
            if plan.surface[y][x] == 'road':
                raise SystemExit(f'stamp {name} at {tx},{ty} blocks the road at {x},{y}')
            blocked[y][x] = True

    # tile ids in the atlas are 0-based; gid = id + firstgid(1)
    tile_count = len(atlas.keys)
    buildings_firstgid = 1 + tile_count

    # building image collection: pack images in a simple shelf layout
    shelf_w = 1024
    rects: List[Tuple[int, int, int, int]] = []
    cx = cy = shelf_h = 0
    for pb in plan.buildings:
        im = pb.building.image.im
        if cx + im.width > shelf_w:
            cx, cy, shelf_h = 0, cy + shelf_h + 2, 0
        rects.append((cx, cy, im.width, im.height))
        cx += im.width + 2
        shelf_h = max(shelf_h, im.height)
    sheet_h = cy + shelf_h
    sheet = Image.new('RGBA', (shelf_w, sheet_h), (0, 0, 0, 0))
    for pb, (rx, ry, rw, rh) in zip(plan.buildings, rects):
        sheet.paste(pb.building.image.im, (rx, ry))

    bld_tiles = []
    for i, (pb, (rx, ry, rw, rh)) in enumerate(zip(plan.buildings, rects)):
        bld_tiles.append({
            'id': i,
            'image': BUILDINGS_IMAGE,
            'imagewidth': shelf_w,
            'imageheight': sheet_h,
            'x': rx, 'y': ry, 'width': rw, 'height': rh,
            'type': pb.building.kind,
            'properties': [{'name': 'name', 'type': 'string', 'value': pb.building.name}],
        })

    next_id = 1
    building_objects, interactive_objects, collision_objects = [], [], []
    for i, pb in enumerate(plan.buildings):
        b = pb.building
        obj = {
            'id': next_id,
            'gid': buildings_firstgid + i,
            'name': b.name,
            'type': b.kind,
            'x': pb.tx * T,
            'y': (pb.ty + b.h) * T,  # tile objects are anchored bottom-left
            'width': b.image.w,
            'height': b.image.h,
            'rotation': 0,
            'visible': True,
        }
        next_id += 1
        if pb.place:
            door_x, door_y = b.door
            obj['type'] = 'place'
            obj['name'] = pb.place['id']
            obj['properties'] = [
                {'name': 'placeId', 'type': 'string', 'value': pb.place['id']},
                {'name': 'label', 'type': 'string', 'value': pb.place['label']},
                {'name': 'labelEn', 'type': 'string', 'value': pb.place['labelEn']},
                {'name': 'kind', 'type': 'string', 'value': b.kind},
                {'name': 'doorX', 'type': 'int', 'value': pb.tx * T + door_x},
                {'name': 'doorY', 'type': 'int', 'value': pb.ty * T + door_y},
                # the name sign stands on the back edge of the roof, centred on the body
                {'name': 'labelX', 'type': 'int', 'value': pb.tx * T + b.w * T // 2},
                {'name': 'labelY', 'type': 'int', 'value': pb.ty * T + 6},
            ]
            interactive_objects.append(obj)
        else:
            building_objects.append(obj)

    # collision: merge blocked cells into horizontal runs, then stack equal runs vertically
    runs: Dict[Tuple[int, int], int] = {}
    rects_out: List[List[int]] = []
    for y in range(MAP_H):
        x = 0
        while x < MAP_W:
            if blocked[y][x]:
                x0 = x
                while x < MAP_W and blocked[y][x]:
                    x += 1
                key = (x0, x)
                if key in runs and rects_out[runs[key]][1] + rects_out[runs[key]][3] == y:
                    rects_out[runs[key]][3] += 1
                else:
                    runs[key] = len(rects_out)
                    rects_out.append([x0, y, x - x0, 1])
            else:
                x += 1
    # props: one hidden rectangle per placed stamp, so the game can depth-sort and animate them
    prop_objects = []
    for record in prop_records:
        prop_objects.append({'id': next_id, **record, 'rotation': 0, 'visible': True})
        next_id += 1

    # features: animatable details drawn into the building art (see buildings.note)
    feature_objects = []
    for pb in plan.buildings:
        b = pb.building
        top = pb.ty * T
        for f in b.image.__dict__.get('features', []):
            extra = [{'name': k, 'type': 'string' if isinstance(v, str) else 'int', 'value': v}
                     for k, v in f.items() if k not in ('kind', 'x', 'y', 'w', 'h')]
            feature_objects.append({
                'id': next_id, 'name': f['kind'], 'type': 'feature',
                'x': pb.tx * T + f['x'], 'y': top + f['y'], 'width': f['w'], 'height': f['h'],
                'rotation': 0, 'visible': True,
                'properties': [{'name': 'building', 'type': 'string',
                                'value': pb.place['id'] if pb.place else b.name}, *extra],
            })
            next_id += 1

    for rx, ry, rw, rh in rects_out:
        collision_objects.append({
            'id': next_id, 'name': '', 'type': 'collision',
            'x': rx * T, 'y': ry * T, 'width': rw * T, 'height': rh * T,
            'rotation': 0, 'visible': True,
        })
        next_id += 1

    def tile_layer(lid: int, name: str, data: List[int]) -> dict:
        return {'id': lid, 'name': name, 'type': 'tilelayer', 'x': 0, 'y': 0, 'width': MAP_W,
                'height': MAP_H, 'opacity': 1, 'visible': True, 'data': data}

    def object_layer(lid: int, name: str, objects: list, visible: bool = True) -> dict:
        return {'id': lid, 'name': name, 'type': 'objectgroup', 'x': 0, 'y': 0, 'opacity': 1,
                'visible': visible, 'draworder': 'topdown', 'objects': objects}

    tmj = {
        'type': 'map',
        'version': '1.10',
        'tiledversion': '1.11.0',
        'orientation': 'orthogonal',
        'renderorder': 'right-down',
        'infinite': False,
        'width': MAP_W,
        'height': MAP_H,
        'tilewidth': T,
        'tileheight': T,
        'backgroundcolor': '#aeabbe',
        'nextlayerid': 11,
        'nextobjectid': next_id,
        'properties': [
            {'name': 'nameKo', 'type': 'string', 'value': '도토리동'},
            {'name': 'nameEn', 'type': 'string', 'value': 'Dotori-dong'},
        ],
        'tilesets': [
            {'firstgid': 1, 'source': TILESET_FILE},
            {'firstgid': buildings_firstgid, 'source': BUILDINGS_FILE},
        ],
        'layers': [
            tile_layer(1, 'Ground', layers['Ground']),
            tile_layer(2, 'Roads', layers['Roads']),
            object_layer(3, 'Buildings', building_objects),
            object_layer(4, 'InteractiveObjects', interactive_objects),
            tile_layer(5, 'Nature', layers['Nature']),
            tile_layer(6, 'Decorations', layers['Decorations']),
            {'id': 7, 'name': 'Wires', 'type': 'imagelayer', 'image': WIRES_IMAGE, 'x': 0, 'y': 0,
             'opacity': 1, 'visible': True, 'repeatx': False, 'repeaty': False},
            object_layer(8, 'Collision', collision_objects, visible=False),
            object_layer(9, 'Props', prop_objects, visible=False),
            object_layer(10, 'Features', feature_objects, visible=False),
        ],
    }

    atlas_img = atlas.image()
    tiles_tsj = {
        'type': 'tileset', 'version': '1.10', 'tiledversion': '1.11.0',
        'name': 'dongne-tiles', 'tilewidth': T, 'tileheight': T, 'spacing': 0, 'margin': 0,
        'columns': ATLAS_COLS, 'tilecount': tile_count,
        'image': TILESET_IMAGE, 'imagewidth': atlas_img.width, 'imageheight': atlas_img.height,
    }
    buildings_tsj = {
        'type': 'tileset', 'version': '1.10', 'tiledversion': '1.11.0',
        'name': 'dongne-buildings', 'tilewidth': max(r[2] for r in rects),
        'tileheight': max(r[3] for r in rects), 'spacing': 0, 'margin': 0,
        'columns': 0, 'tilecount': len(bld_tiles),
        'grid': {'orientation': 'orthogonal', 'width': 1, 'height': 1},
        'objectalignment': 'bottomleft',
        'tiles': bld_tiles,
    }

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    PREVIEW_DIR.mkdir(parents=True, exist_ok=True)
    atlas_img.save(OUT_DIR / TILESET_IMAGE, optimize=True)
    sheet.save(OUT_DIR / BUILDINGS_IMAGE, optimize=True)
    wires = draw_wires(plan)
    wires.save(OUT_DIR / WIRES_IMAGE, optimize=True)
    (OUT_DIR / MAP_FILE).write_text(json.dumps(tmj, ensure_ascii=False, separators=(',', ':')) + '\n')
    (OUT_DIR / TILESET_FILE).write_text(json.dumps(tiles_tsj, indent=1) + '\n')
    (OUT_DIR / BUILDINGS_FILE).write_text(json.dumps(buildings_tsj, indent=1) + '\n')

    preview = render_preview(tmj, atlas_img, sheet, rects, wires)
    preview.save(PREVIEW_DIR / 'dotori-dong-preview.png')
    kenney_used = sum(1 for s in atlas.sources.values() if s == 'kenney')
    print(json.dumps({
        'map': str((OUT_DIR / MAP_FILE).relative_to(FRONTEND)),
        'tiles': tile_count, 'kenneyTiles': kenney_used, 'buildings': len(plan.buildings),
        'places': [o['name'] for o in interactive_objects], 'collisionRects': len(collision_objects),
        'atlas': list(atlas_img.size), 'buildingSheet': list(sheet.size),
    }))


def prop_record(name: str, stamp, tx: int, ty: int) -> dict:  # type: ignore[no-untyped-def]
    """A placed stamp as a Tiled rectangle: its tile bounds, layer and depth line.

    `baseY` is where the prop meets the ground (the bottom of its lowest solid row, or of the
    stamp when nothing is solid). Things standing in front of that line draw over the prop.
    """
    rows = len(stamp.cells)
    cols = max(len(row) for row in stamp.cells)
    base_row = max((j for _i, j in stamp.solid), default=rows - 1)
    return {
        'name': name,
        'type': 'prop',
        'x': tx * T,
        'y': ty * T,
        'width': cols * T,
        'height': rows * T,
        'properties': [
            {'name': 'layer', 'type': 'string', 'value': stamp.layer},
            {'name': 'baseY', 'type': 'int', 'value': (ty + base_row + 1) * T},
        ],
    }


def render_preview(tmj: dict, atlas_img: Image.Image, sheet: Image.Image,
                   rects: List[Tuple[int, int, int, int]], wires: Image.Image) -> Image.Image:
    """Composites the map exactly in layer order, as the game draws it."""
    out = Image.new('RGBA', (MAP_W * T, MAP_H * T), (174, 171, 190, 255))
    first_b = tmj['tilesets'][1]['firstgid']
    for layer in tmj['layers']:
        if not layer.get('visible', True):
            continue
        if layer['type'] == 'tilelayer':
            for i, gid in enumerate(layer['data']):
                if gid == 0:
                    continue
                tid = gid - 1
                sx, sy = (tid % ATLAS_COLS) * T, (tid // ATLAS_COLS) * T
                tile = atlas_img.crop((sx, sy, sx + T, sy + T))
                out.alpha_composite(tile, ((i % MAP_W) * T, (i // MAP_W) * T))
        elif layer['type'] == 'objectgroup':
            for obj in layer['objects']:
                if 'gid' not in obj:
                    continue
                rx, ry, rw, rh = rects[obj['gid'] - first_b]
                out.alpha_composite(sheet.crop((rx, ry, rx + rw, ry + rh)),
                                    (int(obj['x']), int(obj['y']) - rh))
        elif layer['type'] == 'imagelayer':
            out.alpha_composite(wires, (0, 0))
    return out


if __name__ == '__main__':
    build()
