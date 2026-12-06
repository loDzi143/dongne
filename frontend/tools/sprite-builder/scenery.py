"""Animation frames made from the map's own art, plus small effect sprites.

Swaying trees, flowers and flags, flapping laundry and quilts, curtains, the cafe's hanging
sign and the 7-Eleven's sliding doors are cut from the map atlases and nudged a pixel at a
time, so they can never drift from the art they replace. Positions come from the map's hidden
`Props` and `Features` layers (see tools/map-builder/build.py).
"""

from __future__ import annotations

import json
from typing import Dict, List, Optional, Tuple

from PIL import Image

from common import MAP_DIR, P, h

T = 16

# Stamps that sway, and how: crown rows move, trunks and pots stay.
SWAY = {
    # Kenney trees and the code-drawn ones: the upper ~55 % of the stamp sways
    'tree_big': 0.55, 'tree_round': 0.55, 'tree_planter': 0.45, 'conifer': 0.5, 'conifer_small': 0.5,
    'tree_small': 0.55, 'tree_small2': 0.55, 'autumn_big': 0.55, 'autumn_round': 0.55,
    'autumn_small': 0.55, 'pine': 0.5, 'cherry': 0.55, 'ginkgo': 0.55, 'zelkova': 0.55,
    'maple': 0.55,
    # low plants: only their tops
    'bush': 0.35, 'azalea': 0.35, 'hydrangea': 0.35, 'tuft': 0.6, 'flower_pots': 0.4,
}
FLAGS = ('flag_kr', 'flag_navy', 'flag_white')


def _load_map() -> Tuple[dict, Image.Image, dict, Image.Image]:
    tmj = json.loads((MAP_DIR / 'dotori-dong.tmj').read_text())
    tiles = Image.open(MAP_DIR / 'dongne-tiles.png').convert('RGBA')
    btsj = json.loads((MAP_DIR / 'dongne-buildings.tsj').read_text())
    sheet = Image.open(MAP_DIR / 'dongne-buildings.png').convert('RGBA')
    return tmj, tiles, btsj, sheet


def _layer(tmj: dict, name: str) -> dict:
    return next(layer for layer in tmj['layers'] if layer['name'] == name)


def _prop(o: dict, key: str):  # type: ignore[no-untyped-def]
    return next((p['value'] for p in o.get('properties', []) if p['name'] == key), None)


def stamp_image(tmj: dict, tiles: Image.Image, obj: dict) -> Image.Image:
    """The pixels of one placed prop, cut from its tile layer."""
    layer = _layer(tmj, _prop(obj, 'layer'))
    cols = tiles.width // T
    out = Image.new('RGBA', (obj['width'], obj['height']), (0, 0, 0, 0))
    for j in range(obj['height'] // T):
        for i in range(obj['width'] // T):
            x, y = obj['x'] // T + i, obj['y'] // T + j
            gid = layer['data'][y * tmj['width'] + x]
            if not gid:
                continue
            t = gid - 1
            tile = tiles.crop(((t % cols) * T, (t // cols) * T, (t % cols) * T + T, (t // cols) * T + T))
            out.alpha_composite(tile, (i * T, j * T))
    return out


def _roll_row(im: Image.Image, y: int, dx: int, x0: int = 0, x1: Optional[int] = None) -> None:
    """Shifts one row sideways by dx inside [x0, x1), repeating the edge pixel it uncovers."""
    px = im.load()
    x1 = im.width if x1 is None else x1
    row = [px[x, y] for x in range(x0, x1)]
    n = len(row)
    for i in range(n):
        src = min(max(i - dx, 0), n - 1)
        px[x0 + i, y] = row[src]


def _roll_col(im: Image.Image, x: int, dy: int, y0: int, y1: int) -> None:
    px = im.load()
    col = [px[x, y] for y in range(y0, y1)]
    n = len(col)
    for i in range(n):
        src = min(max(i - dy, 0), n - 1)
        px[x, y0 + i] = col[src]


def sway_frames(im: Image.Image, share: float) -> List[Image.Image]:
    """Rest, lean right, rest, lean left: the top `share` of the opaque rows moves 1 px."""
    rows = [y for y in range(im.height) if any(im.getpixel((x, y))[3] for x in range(im.width))]
    if not rows:
        return [im]
    top, bottom = rows[0], rows[-1]
    cut = top + max(1, round((bottom - top + 1) * share))
    frames = [im.copy()]
    for dx in (1, -1):
        f = im.copy()
        for y in range(top, cut):
            _roll_row(f, y, dx)
        frames.append(f)
    return [frames[0], frames[1], frames[0], frames[2]]


def flag_frames(im: Image.Image) -> List[Image.Image]:
    """The cloth (x >= 3, rows 2-14) ripples: the wave in the art travels along it."""
    frames = []
    for phase in range(4):
        f = im.copy()
        for x in range(3, im.width):
            old = 1 if ((x - 3) // 4) % 2 else 0
            new = 1 if ((x - 3 + phase) // 4) % 2 else 0
            if new != old:
                _roll_col(f, x, new - old, 2, 15)
        frames.append(f)
    return frames


# -- building features -----------------------------------------------------------------------


def _building_crop(tmj: dict, btsj: dict, sheet: Image.Image, building: str,
                   rect: Tuple[int, int, int, int]) -> Image.Image:
    first = tmj['tilesets'][1]['firstgid']
    for name in ('Buildings', 'InteractiveObjects'):
        for o in _layer(tmj, name)['objects']:
            if o['name'] != building:
                continue
            tile = btsj['tiles'][o['gid'] - first]
            bx, by = o['x'], o['y'] - o['height']
            x, y, w, hh = rect
            sx, sy = tile['x'] + x - bx, tile['y'] + y - by
            return sheet.crop((sx, sy, sx + w, sy + hh))
    raise KeyError(building)


def laundry_frames(im: Image.Image) -> List[Image.Image]:
    """Clothes on a line: the hems swing while the pegged tops stay."""
    out = [im.copy()]
    for dx in (1, -1):
        f = im.copy()
        for y in range(2, im.height):
            _roll_row(f, y, dx)
        out.append(f)
    return [out[0], out[1], out[0], out[2]]


def quilt_frames(im: Image.Image) -> List[Image.Image]:
    out = [im.copy()]
    f = im.copy()
    for y in range(3, im.height - 1):
        _roll_row(f, y, 1)
    out.append(f)
    return [out[0], out[1]]


def curtain_frames(im: Image.Image) -> List[Image.Image]:
    """A curtain stirs by an open window: its lower half bellies out one pixel."""
    f = im.copy()
    for y in range(im.height // 2, im.height):
        _roll_row(f, y, 1)
    return [im.copy(), f]


def sign_frames(im: Image.Image) -> List[Image.Image]:
    """The cafe's round sign swings under its bracket (the top row stays)."""
    out = [im.copy()]
    for dx in (1, -1):
        f = im.copy()
        for y in range(2, im.height):
            _roll_row(f, y, dx)
        out.append(f)
    return [out[0], out[1], out[0], out[2]]


def door_frames(im: Image.Image) -> List[Image.Image]:
    """Automatic doors: the two glass leaves slide apart into the wall pockets."""
    inside = h('#f3fafd')
    floor = h('#d9e3ea')
    mid = im.width // 2
    out = []
    for gap in (0, 2, 4, 6, 7):
        f = Image.new('RGBA', im.size, inside)
        px = f.load()
        for y in range(im.height - 4, im.height):
            for x in range(im.width):
                px[x, y] = floor
        left = im.crop((0, 0, mid, im.height))
        right = im.crop((mid, 0, im.width, im.height))
        f.alpha_composite(left, (-gap, 0))
        f.alpha_composite(right, (gap, 0)) if gap == 0 else f.paste(right, (mid + gap, 0))
        if gap:
            f.paste(left.crop((gap, 0, mid, im.height)), (0, 0))
        out.append(f)
    return out


# -- small effects -----------------------------------------------------------------------------


def steam_frames() -> List[Image.Image]:
    """A puff of steam that swells and thins out (drawn white; the game fades it)."""
    out = []
    shapes = [
        ['..##..', '.####.', '..##..'],
        ['..###..', '.#####.', '.#####.', '..###..'],
        ['..####..', '.######.', '########', '.######.', '..##.#..'],
        ['..##.##..', '.#######.', '##.####.#', '.####.##.', '..#..#...'],
    ]
    for i, shape in enumerate(shapes):
        im = Image.new('RGBA', (9, 6), (0, 0, 0, 0))
        px = im.load()
        oy = 6 - len(shape)
        for y, row in enumerate(shape):
            for x, ch in enumerate(row):
                if ch == '#':
                    edge = (y == 0 or y == len(shape) - 1)
                    px[x, y + oy] = (246, 244, 250, 150 if edge else 220)
        out.append(im)
    return out


def leaf_frames(color: Tuple[int, int, int, int], shade: Tuple[int, int, int, int]) -> List[Image.Image]:
    """A tiny leaf or petal tumbling: four turns."""
    shapes = [['#s', '##'], ['##', 's#'], ['s#.', '.##'], ['#.', '##', '.s']]
    out = []
    for shape in shapes:
        im = Image.new('RGBA', (3, 3), (0, 0, 0, 0))
        px = im.load()
        for y, row in enumerate(shape):
            for x, ch in enumerate(row):
                if ch == '#':
                    px[x, y] = color
                elif ch == 's':
                    px[x, y] = shade
        out.append(im)
    return out


def signal_glyphs() -> Dict[str, Image.Image]:
    """Pedestrian signal men, lit and dark, laid over the map's signal heads (4 x 4)."""
    man = [(1, 0), (2, 0), (1, 1), (2, 1), (0, 2), (3, 2), (1, 3), (2, 3)]
    walk = [(1, 0), (2, 0), (1, 1), (2, 1), (0, 2), (3, 2), (0, 3), (3, 3)]
    out = {}
    for name, pts, col in (('red-on', man, h('#ff5a5f')), ('green-off', walk, h('#24563f'))):
        im = Image.new('RGBA', (4, 4), (0, 0, 0, 0))
        for x, y in pts:
            im.putpixel((x, y), col)
        out[name] = im
    # the boxes behind the men, to blank out the lit man when it is off
    box = Image.new('RGBA', (4, 4), h('#2b2b33'))
    out['box'] = box
    return out


def cafe_lights(width: int) -> List[Image.Image]:
    """The cafe roof's string lights, twinkling in two alternating sets (same maths as the art)."""
    frames = []
    for phase in range(2):
        im = Image.new('RGBA', (width, 12), (0, 0, 0, 0))
        px = im.load()
        for xx in range(3, width - 3):
            yy = 4 + abs(((xx // 6) % 2) * 6 - (xx % 6)) // 2
            if xx % 4 == 0:
                lit = (xx // 4) % 2 == phase
                px[xx, yy + 1] = h('#fff6d6') if lit else h('#f0b85a')
        frames.append(im)
    return frames


def window_glow() -> Image.Image:
    return Image.new('RGBA', (1, 1), (255, 255, 255, 255))


# -- everything ----------------------------------------------------------------------------------


def build_scenery() -> Tuple[Dict[str, Image.Image], Dict[str, List[str]], Dict[str, dict]]:
    """Frames, animations, and per-instance data (where each map animation goes)."""
    tmj, tiles, btsj, sheet = _load_map()
    frames: Dict[str, Image.Image] = {}
    anims: Dict[str, List[str]] = {}
    instances: Dict[str, dict] = {}

    def add(anim: str, ims: List[Image.Image]) -> None:
        keys = []
        cache: Dict[bytes, str] = {}
        for i, im in enumerate(ims):
            data = im.tobytes()
            if data in cache:  # reuse identical frames (rest poses repeat)
                keys.append(cache[data])
                continue
            key = f'{anim}-{i}'
            frames[key] = im
            cache[data] = key
            keys.append(key)
        anims[anim] = keys

    # props that sway: one animation per stamp kind, shared by every copy of it
    props = _layer(tmj, 'Props')['objects']
    done = set()
    for o in props:
        name = o['name']
        if name in done or (name not in SWAY and name not in FLAGS):
            continue
        done.add(name)
        im = stamp_image(tmj, tiles, o)
        add(f'prop/{name}', flag_frames(im) if name in FLAGS else sway_frames(im, SWAY[name]))

    # building features: each one is cut from its own building
    for o in _layer(tmj, 'Features')['objects']:
        kind = o['name']
        building = _prop(o, 'building')
        rect = (o['x'], o['y'], o['width'], o['height'])
        maker = {'laundry': laundry_frames, 'quilt': quilt_frames, 'curtain': curtain_frames,
                 'hanging-sign': sign_frames, 'sliding-door': door_frames}.get(kind)
        if maker is None or not o['width'] or not o['height']:
            continue
        im = _building_crop(tmj, btsj, sheet, building, rect)
        add(f'feature/{o["id"]}', maker(im))

    add('fx/steam', steam_frames())
    add('fx/leaf-green', leaf_frames(P.LEAF, P.LEAF_DARK))
    add('fx/leaf-autumn', leaf_frames(h('#f0a04a'), h('#c8642e')))
    add('fx/leaf-ginkgo', leaf_frames(h('#f5d04c'), h('#d6a843')))
    add('fx/petal', leaf_frames(h('#f8c8d4'), h('#f28fa0')))
    for name, im in signal_glyphs().items():
        frames[f'fx/signal-{name}'] = im
    cafe = next(o for o in _layer(tmj, 'Features')['objects'] if o['name'] == 'string-lights')
    add('fx/cafe-lights', cafe_lights(cafe['width'] + 6))
    frames['fx/pixel'] = window_glow()
    return frames, anims, instances


if __name__ == '__main__':
    f, a, _ = build_scenery()
    print(len(f), 'frames', len(a), 'animations')
