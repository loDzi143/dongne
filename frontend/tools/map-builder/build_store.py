#!/usr/bin/env python3
"""Builds the Dotori-dong 7-Eleven interior for Tiled and the PixiJS renderer.

    python3 tools/map-builder/build_store.py       # from frontend/

Writes into src/assets/game/maps/store/:
    store.tmj                  Tiled map (JSON), 22x16 tiles of 16 px
    store-tiles.tsj/.png       16x16 tileset: tile floor, coolers, gondolas, checkout
and a full-size preview to tools/map-builder/out/store-preview.png.

Same pipeline as build_cafe.py (shared canvas, palette, Tiled layers). The plan is a
convenience-store floor, not the cafe: coolers on the back wall, two gondola runs with
2-tile aisles, a ramyeon counter on the left and the till on the right by the doors.

Requires Python 3.9+ and Pillow. Output is deterministic.
"""

from __future__ import annotations

import json
import math
import sys
from pathlib import Path
from typing import Dict, List, Optional, Sequence, Tuple

from PIL import Image

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

import palette as P  # noqa: E402
from canvas import Canvas, hex_color as h, mix, with_alpha  # noqa: E402

T = 16
MAP_W, MAP_H = 22, 16
ATLAS_COLS = 16

FRONTEND = HERE.parent.parent
OUT_DIR = FRONTEND / 'src' / 'assets' / 'game' / 'maps' / 'store'
PREVIEW_DIR = HERE / 'out'

MAP_FILE = 'store.tmj'
TILESET_FILE = 'store-tiles.tsj'
TILESET_IMAGE = 'store-tiles.png'

# Commercial floor and 7-Eleven brand colours (palette.SE_* plus cooler metals).
FLOOR = h('#e6e2d8')
FLOOR_B = h('#dbd6cb')
FLOOR_C = h('#efebe3')
GROUT = h('#c9c3b6')
FLOOR_LIGHT = h('#f7f4ee')

CEILING = h('#2c3344')
WALL = h('#f3f5f8')
WALL_SHADE = h('#e1e6ee')
WALL_DARK = h('#d2d8e2')

ORANGE = P.SE_ORANGE
ORANGE_D = h('#d46512')
ORANGE_L = h('#ffb06a')
GREEN = P.SE_GREEN
GREEN_D = P.SE_GREEN_DARK
GREEN_L = h('#3cb56a')
RED = P.SE_RED
RED_D = h('#b81e26')

METAL = h('#c5ccd8')
METAL_D = h('#6e7688')
METAL_L = h('#eef2f8')
KICK = h('#3e4556')

COOLER = h('#163044')
COOLER_SHELF = h('#2c516e')
GLASS = h('#d7eef8', 150)
GLASS_HI = h('#ffffff', 170)

WARM = h('#f6e2b4')
WARM_BG = h('#6b3d2c')

BAG_RED = h('#e23b3b')
BAG_YELLOW = h('#f2c14e')
BAG_GREEN = h('#3aaa62')
BAG_BLUE = h('#3d7ed6')
BAG_PINK = h('#f09ab4')
BAG_PURPLE = h('#8a6ad4')
BAG_BROWN = h('#8a5a3c')
BAG_WHITE = h('#f7f4ee')
BAG_BLACK = h('#2c3140')
CUP_RED = h('#d23a32')
CUP_BLACK = h('#2a2e38')
CUP_YELLOW = h('#e6b23c')
MILK = h('#f4efe4')


class Atlas:
    def __init__(self) -> None:
        self.keys: List[str] = []
        self.images: List[Image.Image] = []
        self.index: Dict[str, int] = {}

    def add(self, key: str, image: Image.Image) -> int:
        if key in self.index:
            return self.index[key]
        idx = len(self.keys)
        self.index[key] = idx
        self.keys.append(key)
        self.images.append(image)
        return idx

    def image(self) -> Image.Image:
        rows = math.ceil(len(self.images) / ATLAS_COLS)
        sheet = Image.new('RGBA', (ATLAS_COLS * T, rows * T), (0, 0, 0, 0))
        for i, im in enumerate(self.images):
            sheet.paste(im, ((i % ATLAS_COLS) * T, (i // ATLAS_COLS) * T))
        return sheet


def slice_canvas(atlas: Atlas, prefix: str, canvas: Canvas) -> List[List[Optional[int]]]:
    grid: List[List[Optional[int]]] = []
    for ty in range(canvas.h // T):
        row: List[Optional[int]] = []
        for tx in range(canvas.w // T):
            crop = canvas.im.crop((tx * T, ty * T, tx * T + T, ty * T + T))
            if crop.getbbox() is None:
                row.append(None)
            else:
                row.append(atlas.add(f'{prefix}:{tx},{ty}', crop))
        grid.append(row)
    return grid


def stripes(c: Canvas, x: int, y: int, w: int, heights: Tuple[int, int, int] = (4, 3, 2)) -> int:
    """Orange / green / red brand band. Returns the y just below it."""
    c.rect(x, y, w, heights[0], ORANGE)
    c.rect(x, y + heights[0], w, heights[1], GREEN)
    c.rect(x, y + sum(heights[:2]), w, heights[2], RED)
    return y + sum(heights)


def digit_7(c: Canvas, x: int, y: int, col: Tuple[int, int, int, int] = P.SE_WHITE) -> None:
    c.hline(x, y, 5, col)
    c.hline(x, y + 1, 5, col)
    c.set(x + 4, y + 2, col)
    c.set(x + 3, y + 3, col)
    c.set(x + 3, y + 4, col)
    c.set(x + 2, y + 5, col)
    c.set(x + 2, y + 6, col)


# -- ground ----------------------------------------------------------------------------------


def draw_ground() -> Canvas:
    """Light commercial tile, fluorescent wash down the aisles, striped welcome mat."""
    W, H = MAP_W * T, MAP_H * T
    c = Canvas(W, H, CEILING)
    fx, fy, fw, fh = T, 3 * T, 20 * T, 12 * T
    c.rect(fx, fy, fw, fh, FLOOR)

    for ty in range(fy, fy + fh, 8):
        for tx in range(fx, fx + fw, 8):
            tone = (tx // 8 + ty // 8) % 3
            col = (FLOOR, FLOOR_B, FLOOR_C)[tone]
            c.rect(tx, ty, 8, 8, col)
            c.hline(tx, ty + 7, 8, GROUT)
            c.vline(tx + 7, ty, 8, GROUT)

    # Cool fluorescent strips along the cross-aisles (rows 3, 6, 9) and the centre run.
    for row in (3, 6, 9, 13):
        c.rect(fx + 4, row * T + 2, fw - 8, 4, with_alpha(FLOOR_LIGHT, 90))
    c.rect(10 * T + 2, 3 * T, 2 * T - 4, 11 * T, with_alpha(h('#fffdf6'), 36))

    # Soft shadow where the floor meets the coolers and the side walls.
    c.rect(fx, fy, fw, 3, with_alpha(P.OUTLINE, 40))
    c.rect(fx, fy, 2, fh, with_alpha(P.OUTLINE, 36))
    c.rect(fx + fw - 2, fy, 2, fh, with_alpha(P.OUTLINE, 36))

    # Welcome mat in front of the automatic doors (cols 10–11, rows 13–14).
    mx, my, mw, mh = 10 * T + 2, 13 * T + 4, 2 * T - 4, 2 * T - 8
    c.rect(mx, my, mw, mh, ORANGE)
    c.rect(mx + 2, my + 4, mw - 4, 6, GREEN)
    c.rect(mx + 2, my + mh - 8, mw - 4, 4, GREEN_D)
    c.frame(mx, my, mw, mh, ORANGE_D)
    return c


# -- architecture ----------------------------------------------------------------------------


def draw_back() -> Canvas:
    """22×3: brand band, drink coolers, and the ready-meal case on the right."""
    W, H = MAP_W * T, 3 * T
    c = Canvas(W, H, CEILING)
    c.rect(0, 0, W, 3, CEILING)
    c.hline(0, 3, W, P.OUTLINE)

    # Interior wall face, cols 1..20.
    c.rect(T, 4, 20 * T, 12, WALL)
    stripes(c, T, 4, 20 * T, (4, 3, 2))
    # White sign band under the stripes, with a 7 on each side.
    c.rect(T, 13, 20 * T, 6, WALL)
    digit_7(c, 2 * T, 13, ORANGE)
    digit_7(c, 19 * T + 6, 13, ORANGE)

    # Cooler header.
    c.rect(T, 19, 13 * T, 5, ORANGE)
    c.hline(T, 19, 13 * T, ORANGE_L)
    c.hline(T, 23, 13 * T, ORANGE_D)
    # Ready-meal header (warmer).
    c.rect(14 * T, 19, 7 * T, 5, h('#f0c14a'))
    c.hline(14 * T, 23, 7 * T, h('#c48a22'))

    # Glass doors. Drinks occupy cols 1–13, hot food cols 14–20.
    c.rect(T + 1, 24, 13 * T - 2, 18, COOLER)
    c.rect(14 * T + 1, 24, 7 * T - 2, 18, WARM_BG)
    _drink_doors(c, T + 2, 25, 13)
    _meal_doors(c, 14 * T + 2, 25, 7)

    # Kick plate.
    c.rect(T, 43, 20 * T, 5, KICK)
    c.hline(T, 43, 20 * T, METAL_D)
    c.hline(T + 2, 45, 20 * T - 4, METAL)

    # Corner returns.
    c.rect(0, 0, T, H, CEILING)
    c.vline(T - 1, 0, H, P.OUTLINE)
    c.rect(21 * T, 0, T, H, CEILING)
    c.vline(21 * T, 0, H, P.OUTLINE)
    return c


def _door_mullions(c: Canvas, x: int, y: int, doors: int, door_w: int, door_h: int) -> None:
    for i in range(doors + 1):
        c.vline(x + i * door_w, y, door_h, METAL_L)
        c.vline(x + i * door_w + 1, y, door_h, METAL_D)


def _drink_doors(c: Canvas, x: int, y: int, cols: int) -> None:
    """Bottles and cans behind glass, one door per two tiles."""
    width = cols * T - 4
    door = 2 * T
    bottles = [
        BAG_RED, h('#1f4e9a'), MILK, BAG_GREEN, ORANGE, BAG_YELLOW,
        BAG_BLACK, h('#7a3e9a'), h('#e7d7a2'), h('#d4537a'), BAG_BLUE, GREEN_L,
    ]
    for i in range(width // 3):
        col = bottles[i % len(bottles)]
        bx = x + 2 + i * 3
        if bx + 2 >= x + width:
            break
        tall = 12 if i % 4 != 3 else 8
        by = y + (2 if tall == 12 else 6)
        c.rect(bx, by, 2, tall, col)
        c.set(bx, by, mix(col, BAG_WHITE, 0.45))
        # Can shoulders on every third column.
        if i % 3 == 1:
            c.hline(bx, by, 2, mix(col, BAG_WHITE, 0.7))
    c.rect(x, y, width, 18, GLASS)
    c.hline(x + 2, y + 1, width - 6, GLASS_HI)
    _door_mullions(c, x - 1, y - 1, max(1, cols // 2), door, 20)
    # Shelf line through the glass.
    c.hline(x, y + 10, width, with_alpha(COOLER_SHELF, 220))


def _meal_doors(c: Canvas, x: int, y: int, cols: int) -> None:
    """Triangle kimbap, sandwiches and salad bowls in the warm case."""
    width = cols * T - 4
    c.rect(x, y + 8, width, 2, h('#c48a22'))
    # Upper shelf: kimbap triangles.
    for i in range(11):
        bx = x + 3 + i * 8
        if bx + 6 >= x + width:
            break
        c.points(
            [(bx + 3, y + 1), (bx + 2, y + 2), (bx + 4, y + 2),
             (bx + 1, y + 3), (bx + 2, y + 3), (bx + 3, y + 3), (bx + 4, y + 3), (bx + 5, y + 3),
             (bx, y + 4), (bx + 1, y + 4), (bx + 2, y + 4), (bx + 3, y + 4),
             (bx + 4, y + 4), (bx + 5, y + 4), (bx + 6, y + 4)],
            h('#2f6a3a') if i % 2 == 0 else h('#e7d7a2'),
        )
        c.hline(bx + 1, y + 5, 5, BAG_BLACK)
    # Lower shelf: sandwich boxes and a red salad bowl.
    for i, col in enumerate((BAG_WHITE, h('#f3d2a2'), BAG_PINK, h('#8fd0a0'), BAG_WHITE, h('#f3d2a2'))):
        bx = x + 4 + i * 16
        if bx + 10 >= x + width:
            break
        c.rect(bx, y + 11, 10, 5, col)
        c.frame(bx, y + 11, 10, 5, with_alpha(P.OUTLINE, 180))
        c.hline(bx + 1, y + 12, 8, mix(col, BAG_WHITE, 0.4))
    c.rect(x, y, width, 18, h('#ffe7b0', 80))
    _door_mullions(c, x - 1, y - 1, max(1, cols // 2), 2 * T, 20)


def draw_side(side: str) -> Canvas:
    """1×12 interior pier: white wall, brand stripe, one poster."""
    c = Canvas(T, 12 * T, CEILING)
    face_x = T - 5 if side == 'left' else 0
    c.rect(face_x, 0, 5, 12 * T, WALL)
    c.vline(T - 1 if side == 'left' else 0, 0, 12 * T, P.OUTLINE)
    stripes(c, face_x, 2, 5, (3, 2, 2))
    # Poster.
    py = 4 * T
    if side == 'left':
        c.rect(face_x, py, 5, 28, ORANGE)
        c.rect(face_x, py + 6, 5, 14, CUP_RED)
        c.rect(face_x + 1, py + 8, 3, 8, BAG_WHITE)
        c.set(face_x + 2, py + 22, GREEN_L)
    else:
        c.rect(face_x, py, 5, 28, GREEN)
        c.rect(face_x, py + 8, 5, 10, BAG_WHITE)
        c.hline(face_x, py + 12, 5, ORANGE)
    # Second, smaller price poster lower down.
    qy = 8 * T
    c.rect(face_x, qy, 5, 16, BAG_WHITE)
    c.hline(face_x, qy, 5, ORANGE)
    c.hline(face_x, qy + 5, 4, GREEN)
    c.hline(face_x, qy + 9, 3, RED)
    return c


def draw_door_hood() -> Canvas:
    """Upper frame of the automatic doors, on the mat row. Centre stays clear."""
    c = Canvas(2 * T, T)
    c.rect(0, 0, 3, T, KICK)
    c.rect(2 * T - 3, 0, 3, T, KICK)
    c.vline(3, 0, T, METAL_L)
    c.vline(2 * T - 4, 0, T, METAL_L)
    c.hline(0, 0, 2 * T, ORANGE)
    c.hline(0, 1, 2 * T, GREEN)
    c.rect(11, 3, 10, 2, BAG_BLACK)
    c.set(16, 3, RED)
    # Faint glass so the leaves read above the mat without hiding it.
    c.rect(4, 4, 10, T - 4, h('#d5eef5', 90))
    c.rect(18, 4, 10, T - 4, h('#c5e4ef', 90))
    return c


def draw_front() -> Canvas:
    """1 tile deep: glass automatic doors centred on cols 10–11."""
    W = MAP_W * T
    c = Canvas(W, T, CEILING)
    c.rect(T, 0, 20 * T, T, WALL_DARK)
    stripes(c, T, 0, 20 * T, (3, 2, 2))
    c.hline(T, 7, 20 * T, P.OUTLINE)

    dx, dw = 10 * T, 2 * T
    # Erase the stripe over the opening and draw the door.
    c.rect(dx - 2, 0, dw + 4, T, KICK)
    c.frame(dx - 2, 0, dw + 4, T, P.OUTLINE)
    c.hline(dx - 1, 1, dw + 2, ORANGE)
    c.hline(dx - 1, 2, dw + 2, GREEN)
    # Sensor housing.
    c.rect(dx + 6, 3, dw - 12, 2, BAG_BLACK)
    c.set(dx + dw // 2, 3, RED)
    # Two glass leaves.
    c.rect(dx + 1, 5, dw // 2 - 2, T - 6, h('#d5eef5'))
    c.rect(dx + dw // 2 + 1, 5, dw // 2 - 2, T - 6, h('#c5e4ef'))
    c.vline(dx + dw // 2, 4, T - 4, METAL_L)
    c.hline(dx + 2, 6, 6, GLASS_HI)
    c.hline(dx + dw // 2 + 2, 6, 6, GLASS_HI)
    # A 7 on the wall just left of the door.
    digit_7(c, dx - 12, 8, ORANGE)
    return c


# -- fixtures --------------------------------------------------------------------------------


THEMES = {
    'snacks': [BAG_RED, BAG_YELLOW, BAG_GREEN, ORANGE, BAG_BLUE, BAG_PINK],
    'noodles': [CUP_RED, CUP_BLACK, CUP_YELLOW, BAG_WHITE, CUP_RED, h('#f07a28')],
    'candy': [BAG_PINK, BAG_RED, BAG_YELLOW, BAG_PURPLE, BAG_BLUE, BAG_GREEN],
    'sundries': [BAG_WHITE, h('#7eb6e0'), h('#f2e2b8'), BAG_GREEN, MILK, h('#d7dbe6')],
}


def _bag(c: Canvas, x: int, y: int, col: Tuple[int, int, int, int]) -> None:
    c.rect(x, y + 1, 4, 5, col)
    c.hline(x + 1, y, 2, mix(col, BAG_BLACK, 0.35))
    c.set(x + 1, y + 2, mix(col, BAG_WHITE, 0.55))


def _cup(c: Canvas, x: int, y: int, col: Tuple[int, int, int, int]) -> None:
    c.rect(x, y + 1, 4, 4, col)
    c.hline(x, y, 4, mix(col, BAG_WHITE, 0.35))
    c.hline(x + 1, y + 2, 2, BAG_WHITE)
    c.set(x + 3, y + 4, mix(col, BAG_BLACK, 0.3))


def _box(c: Canvas, x: int, y: int, w: int, hgt: int, col: Tuple[int, int, int, int]) -> None:
    c.rect(x, y, w, hgt, col)
    c.frame(x, y, w, hgt, with_alpha(P.OUTLINE, 160))
    c.hline(x + 1, y + 1, max(1, w - 2), mix(col, BAG_WHITE, 0.45))


def draw_gondola(width: int, theme: str) -> Canvas:
    """Two-shelf gondola seen from the south. The top tile is the upper shelf (walk-behind)."""
    W, H = width * T, 2 * T
    c = Canvas(W, H)
    colors = THEMES[theme]
    # Upper shelf, kept in the lower half of the top tile so the aisle behind stays readable.
    c.rect(1, 6, W - 2, 2, METAL_D)
    c.hline(1, 6, W - 2, METAL_L)
    _stock(c, 2, 8, W - 4, theme, colors, noodles=(theme == 'noodles'))
    c.rect(0, 14, W, 2, ORANGE)
    c.hline(2, 14, W - 4, ORANGE_L)
    # Lower shelf.
    c.rect(1, 16, W - 2, 2, METAL)
    c.hline(1, 16, W - 2, METAL_L)
    _stock(c, 2, 18, W - 4, theme, list(reversed(colors)), noodles=(theme == 'noodles'))
    # Kick and end cheeks.
    c.rect(0, 26, W, 6, KICK)
    c.hline(0, 26, W, METAL_D)
    c.vline(0, 6, 26, METAL_D)
    c.vline(W - 1, 6, 26, METAL_D)
    # Price channel.
    c.rect(2, 24, W - 4, 2, BAG_WHITE)
    for i in range(0, W - 8, 7):
        c.hline(4 + i, 24, 3, ORANGE if (i // 7) % 2 == 0 else GREEN)
    return c


def _stock(
    c: Canvas,
    x: int,
    y: int,
    width: int,
    theme: str,
    colors: Sequence[Tuple[int, int, int, int]],
    noodles: bool,
) -> None:
    if theme == 'sundries':
        cursor = x
        i = 0
        while cursor < x + width - 6:
            _box(c, cursor, y, 6, 5, colors[i % len(colors)])
            cursor += 7
            i += 1
        return
    step = 5
    for i in range((width) // step):
        col = colors[i % len(colors)]
        if noodles:
            _cup(c, x + i * step, y, col)
        elif theme == 'candy':
            _box(c, x + i * step, y + 1, 3, 4, col)
        else:
            _bag(c, x + i * step, y, col)


def draw_service() -> Canvas:
    """5×3: two microwaves, a ramyeon kettle, cup noodles, orange counter front."""
    W, H = 5 * T, 3 * T
    c = Canvas(W, H)
    # Counter top.
    c.rect(0, 10, W, 22, h('#ece7dc'))
    c.hline(0, 10, W, BAG_WHITE)
    c.rect(0, 30, W, 2, ORANGE_D)
    # Front panel.
    c.rect(0, 32, W, 16, ORANGE)
    c.hline(0, 32, W, ORANGE_L)
    stripes(c, 4, 36, W - 8, (3, 2, 2))
    c.rect(0, 46, W, 2, KICK)

    # Microwaves.
    for mx in (4, 22):
        c.rect(mx, 12, 16, 14, h('#2c3140'))
        c.rect(mx + 1, 13, 10, 10, h('#9fd0de'))
        c.hline(mx + 2, 14, 6, GLASS_HI)
        c.rect(mx + 12, 14, 3, 2, GREEN_L)  # display
        c.set(mx + 13, 18, BAG_RED)
        c.hline(mx + 1, 24, 14, METAL_D)
    # Hot-water dispenser.
    c.rect(42, 8, 14, 20, BAG_WHITE)
    c.frame(42, 8, 14, 20, METAL_D)
    c.rect(44, 10, 10, 6, RED)
    c.rect(48, 18, 2, 6, METAL)
    c.rect(46, 24, 6, 3, h('#c5ccd8'))
    # Cup noodles waiting.
    for i, col in enumerate((CUP_RED, CUP_BLACK, CUP_YELLOW, CUP_RED)):
        _cup(c, 44 + (i % 2) * 6, 28 + (i // 2) * 0, col)
    _cup(c, 58, 26, CUP_YELLOW)
    _cup(c, 66, 26, CUP_RED)
    # Chopstick box.
    c.rect(4, 28, 10, 3, h('#e7dcc4'))
    c.hline(5, 29, 8, h('#c4a36a'))
    return c


def draw_table() -> Canvas:
    """2×2: a small square table, two stools and a cup of ramyeon."""
    c = Canvas(2 * T, 2 * T)
    for sx in (2, 22):
        c.ellipse(sx + 4, 9, 4.2, 2.6, h('#5c6478'))
        c.ellipse(sx + 4, 8, 3, 1.8, METAL_L)
        c.rect(sx + 3, 11, 2, 7, METAL_D)
    c.rect(7, 13, 18, 12, h('#f7f4ee'))
    c.frame(7, 13, 18, 12, METAL_D)
    c.hline(8, 14, 16, BAG_WHITE)
    c.rect(14, 25, 4, 5, METAL_D)
    _cup(c, 13, 15, CUP_RED)
    c.hline(19, 18, 3, h('#e7dcc4'))
    return c


def draw_checkout() -> Canvas:
    """5×4 till against the right wall. The clerk stands in the open centre, facing south."""
    W, H = 5 * T, 4 * T
    c = Canvas(W, H)
    # Back counter (gum, batteries, a monitor facing the clerk).
    c.rect(0, 4, W, 14, h('#e7e2d6'))
    c.hline(0, 4, W, BAG_WHITE)
    c.rect(4, 0, 18, 10, h('#2c3140'))  # monitor back
    c.rect(6, 2, 14, 6, h('#1b2030'))
    c.hline(8, 4, 8, h('#3d7ed6'))
    for i, col in enumerate((BAG_PINK, BAG_YELLOW, BAG_BLUE, GREEN_L, BAG_RED, ORANGE)):
        _box(c, 28 + (i % 6) * 8, 6, 6, 8, col)
    # Standing well — left as counter floor so the clerk sprite reads clearly.
    c.rect(2, 18, W - 4, 14, h('#d9d3c6'))
    c.rect(4, 20, 10, 8, h('#c9e2d4'))  # anti-fatigue mat
    # Till surface.
    c.rect(0, 32, W, 16, h('#f4f1ea'))
    c.hline(0, 32, W, BAG_WHITE)
    # POS on the customer's left, candy acrylic on the right. Centre stays clear.
    c.rect(4, 34, 14, 10, h('#2c3140'))
    c.rect(6, 36, 10, 5, h('#9fe3c0'))
    c.hline(7, 38, 6, BAG_WHITE)
    c.rect(20, 40, 8, 4, METAL)  # card reader
    c.rect(48, 34, 22, 10, h('#e7f6ee'))
    c.frame(48, 34, 22, 10, GREEN)
    for i, col in enumerate((BAG_RED, BAG_YELLOW, BAG_PINK, BAG_BLUE, ORANGE)):
        c.rect(50 + i * 4, 36, 3, 6, col)
    # Orange / green front.
    c.rect(0, 48, W, 12, ORANGE)
    c.hline(0, 48, W, ORANGE_L)
    c.rect(0, 54, W, 4, GREEN)
    c.rect(0, 60, W, 4, KICK)
    digit_7(c, 8, 49, BAG_WHITE)
    return c


def draw_baskets() -> Canvas:
    c = Canvas(T, T)
    c.rect(2, 4, 12, 8, ORANGE)
    c.frame(2, 4, 12, 8, ORANGE_D)
    c.hline(3, 6, 10, ORANGE_L)
    c.hline(3, 8, 10, ORANGE_D)
    c.rect(4, 2, 8, 2, GREEN)
    c.hline(5, 2, 6, GREEN_L)
    # Handles.
    c.hline(4, 3, 2, METAL_D)
    c.hline(10, 3, 2, METAL_D)
    return c


def draw_promo() -> Canvas:
    """Floor stand advertising a 1+1 deal."""
    c = Canvas(T, T)
    c.vline(7, 10, 5, METAL_D)
    c.vline(8, 10, 5, METAL_D)
    c.rect(2, 1, 12, 10, ORANGE)
    c.frame(2, 1, 12, 10, ORANGE_D)
    c.rect(3, 4, 10, 6, BAG_WHITE)
    # 1 + 1
    c.vline(4, 5, 4, GREEN_D)
    c.set(6, 6, RED)
    c.set(7, 7, RED)
    c.set(6, 8, RED)
    c.set(7, 5, RED)
    c.vline(9, 5, 4, GREEN_D)
    return c


def draw_bin() -> Canvas:
    c = Canvas(T, T)
    c.rect(3, 4, 10, 10, h('#e7e2d6'))
    c.frame(3, 4, 10, 10, METAL_D)
    c.rect(3, 4, 10, 3, GREEN)
    c.ellipse(8, 10, 2, 2, BAG_WHITE)
    return c


# -- assembly --------------------------------------------------------------------------------


def build() -> None:
    atlas = Atlas()
    atlas.add('empty', Image.new('RGBA', (T, T), (0, 0, 0, 0)))

    ground_data = [0] * (MAP_W * MAP_H)
    deco_data = [0] * (MAP_W * MAP_H)

    ground_grid = slice_canvas(atlas, 'ground', draw_ground())
    for y in range(MAP_H):
        for x in range(MAP_W):
            idx = ground_grid[y][x]
            if idx is not None:
                ground_data[y * MAP_W + x] = idx + 1

    blocked = [[False] * MAP_W for _ in range(MAP_H)]
    prop_records: List[dict] = []

    def place_deco(
        name: str,
        canvas: Canvas,
        tx: int,
        ty: int,
        base_row: int,
        solid: List[Tuple[int, int]],
    ) -> None:
        grid = slice_canvas(atlas, f'deco:{name}', canvas)
        rows = len(grid)
        cols = len(grid[0]) if rows else 0
        for j, row in enumerate(grid):
            for i, idx in enumerate(row):
                if idx is None:
                    continue
                mx, my = tx + i, ty + j
                if not (0 <= mx < MAP_W and 0 <= my < MAP_H):
                    raise SystemExit(f'{name} leaves map at {mx},{my}')
                if deco_data[my * MAP_W + mx] != 0:
                    raise SystemExit(f'{name} overlaps existing decoration at {mx},{my}')
                deco_data[my * MAP_W + mx] = idx + 1
        for sx, sy in solid:
            blocked[ty + sy][tx + sx] = True
        prop_records.append({
            'name': name,
            'type': 'prop',
            'x': tx * T,
            'y': ty * T,
            'width': cols * T,
            'height': rows * T,
            'properties': [
                {'name': 'layer', 'type': 'string', 'value': 'Decorations'},
                {'name': 'baseY', 'type': 'int', 'value': (base_row + 1) * T},
            ],
        })

    place_deco(
        'back_wall',
        draw_back(),
        0,
        0,
        base_row=2,
        solid=[(x, y) for y in range(3) for x in range(MAP_W)],
    )
    place_deco(
        'left_wall',
        draw_side('left'),
        0,
        3,
        base_row=14,
        solid=[(0, y) for y in range(12)],
    )
    place_deco(
        'right_wall',
        draw_side('right'),
        MAP_W - 1,
        3,
        base_row=14,
        solid=[(0, y) for y in range(12)],
    )
    place_deco(
        'front_wall',
        draw_front(),
        0,
        MAP_H - 1,
        base_row=MAP_H - 1,
        solid=[(x, 0) for x in range(MAP_W)],
    )
    place_deco('door_hood', draw_door_hood(), 10, 14, base_row=14, solid=[])

    # Gondolas. Tops sit on the row above; only the base row blocks.
    gondolas = (
        ('snacks_a', 'snacks', 2, 4, 5),
        ('noodles_a', 'noodles', 9, 4, 5),
        ('candy_a', 'candy', 16, 4, 4),
        ('sundries_b', 'sundries', 2, 7, 5),
        ('noodles_b', 'noodles', 9, 7, 5),
        ('snacks_b', 'snacks', 16, 7, 4),
    )
    for name, theme, tx, ty, width in gondolas:
        place_deco(
            name,
            draw_gondola(width, theme),
            tx,
            ty,
            base_row=ty + 1,
            solid=[(i, 1) for i in range(width)],
        )

    place_deco(
        'service',
        draw_service(),
        1,
        10,
        base_row=12,
        solid=[(x, y) for y in range(3) for x in range(5)],
    )
    place_deco(
        'table',
        draw_table(),
        8,
        11,
        base_row=12,
        solid=[(0, 1), (1, 1)],
    )
    # Split so the clerk (feet on row 11) draws in front of the back counter and behind the till lip,
    # the same depth trick the cafe uses for the barista.
    checkout = draw_checkout()
    checkout_back = Canvas(5 * T, 2 * T)
    checkout_back.paste(checkout.im.crop((0, 0, 5 * T, 2 * T)), 0, 0)
    checkout_front = Canvas(5 * T, 2 * T)
    checkout_front.paste(checkout.im.crop((0, 2 * T, 5 * T, 4 * T)), 0, 0)
    place_deco(
        'checkout_back',
        checkout_back,
        16,
        9,
        base_row=10,
        solid=[(x, y) for y in range(2) for x in range(5)],
    )
    place_deco(
        'checkout_front',
        checkout_front,
        16,
        11,
        base_row=12,
        solid=[(x, y) for y in range(2) for x in range(5)],
    )
    place_deco('baskets', draw_baskets(), 6, 14, base_row=14, solid=[(0, 0)])
    place_deco('promo', draw_promo(), 13, 13, base_row=13, solid=[(0, 0)])
    place_deco('bin', draw_bin(), 15, 14, base_row=14, solid=[(0, 0)])

    # Spawn, exit mat, clerk lane, both aisle gaps, fridge front.
    required = (
        (10, 13), (11, 13), (10, 14), (11, 14),
        (18, 13), (7, 5), (8, 5), (14, 5), (15, 5),
        (7, 8), (14, 8), (10, 3), (10, 6), (7, 12), (10, 12), (3, 13),
    )
    for cx, cy in required:
        if blocked[cy][cx]:
            raise SystemExit(f'required walkable cell ({cx},{cy}) is blocked')

    # Clerk stands on the till, which must stay solid.
    for cx, cy in ((18, 11), (18, 12), (3, 11), (4, 5), (11, 8)):
        if not blocked[cy][cx]:
            raise SystemExit(f'required solid cell ({cx},{cy}) is open')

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

    next_id = 1
    collision_objects = []
    for rx, ry, rw, rh in rects_out:
        collision_objects.append({
            'id': next_id,
            'name': '',
            'type': 'collision',
            'x': rx * T,
            'y': ry * T,
            'width': rw * T,
            'height': rh * T,
            'rotation': 0,
            'visible': True,
        })
        next_id += 1

    prop_objects = []
    for record in prop_records:
        prop_objects.append({'id': next_id, **record, 'rotation': 0, 'visible': True})
        next_id += 1

    interactive_objects = [
        {
            'id': next_id,
            'name': 'exit',
            'type': 'exit',
            'x': 10 * T,
            'y': 13 * T,
            'width': 2 * T,
            'height': 2 * T,
            'rotation': 0,
            'visible': True,
            'properties': [
                {'name': 'exitId', 'type': 'string', 'value': 'store-exit'},
                {'name': 'targetLocation', 'type': 'string', 'value': 'town'},
                {'name': 'approachX', 'type': 'int', 'value': 11 * T},
                {'name': 'approachY', 'type': 'int', 'value': 14 * T + 11},
                {'name': 'triggerX', 'type': 'int', 'value': 10 * T + 2},
                {'name': 'triggerY', 'type': 'int', 'value': 14 * T + 4},
                {'name': 'triggerW', 'type': 'int', 'value': 2 * T - 4},
                {'name': 'triggerH', 'type': 'int', 'value': 12},
            ],
        },
        {
            'id': next_id + 1,
            'name': 'player-spawn',
            'type': 'spawn',
            'x': 11 * T,
            'y': 13 * T + 11,
            'width': 0,
            'height': 0,
            'rotation': 0,
            'visible': True,
            'properties': [
                {'name': 'spawnId', 'type': 'string', 'value': 'default'},
                {'name': 'facing', 'type': 'string', 'value': 'up'},
            ],
        },
    ]
    next_id += 2

    feature_objects = [
        {
            'id': next_id,
            'name': 'steam',
            'type': 'feature',
            'x': 1 * T + 12,
            'y': 10 * T + 10,
            'width': 4,
            'height': 4,
            'rotation': 0,
            'visible': True,
            'properties': [{'name': 'building', 'type': 'string', 'value': 'microwave'}],
        },
        {
            'id': next_id + 1,
            'name': 'steam',
            'type': 'feature',
            'x': 4 * T + 2,
            'y': 10 * T + 6,
            'width': 4,
            'height': 4,
            'rotation': 0,
            'visible': True,
            'properties': [{'name': 'building', 'type': 'string', 'value': 'ramyeon-kettle'}],
        },
        {
            'id': next_id + 2,
            'name': 'fridge-glow',
            'type': 'feature',
            'x': 2 * T,
            'y': 1 * T + 8,
            'width': 4 * T,
            'height': 18,
            'rotation': 0,
            'visible': True,
            'properties': [{'name': 'building', 'type': 'string', 'value': 'coolers'}],
        },
        {
            'id': next_id + 3,
            'name': 'fridge-glow',
            'type': 'feature',
            'x': 8 * T,
            'y': 1 * T + 8,
            'width': 4 * T,
            'height': 18,
            'rotation': 0,
            'visible': True,
            'properties': [{'name': 'building', 'type': 'string', 'value': 'coolers'}],
        },
        {
            'id': next_id + 4,
            'name': 'fridge-glow',
            'type': 'feature',
            'x': 15 * T,
            'y': 1 * T + 8,
            'width': 4 * T,
            'height': 18,
            'rotation': 0,
            'visible': True,
            'properties': [{'name': 'building', 'type': 'string', 'value': 'ready-meals'}],
        },
    ]
    next_id += 5

    def tile_layer(lid: int, name: str, data: List[int]) -> dict:
        return {
            'id': lid,
            'name': name,
            'type': 'tilelayer',
            'x': 0,
            'y': 0,
            'width': MAP_W,
            'height': MAP_H,
            'opacity': 1,
            'visible': True,
            'data': data,
        }

    def object_layer(lid: int, name: str, objects: list, visible: bool = True) -> dict:
        return {
            'id': lid,
            'name': name,
            'type': 'objectgroup',
            'x': 0,
            'y': 0,
            'opacity': 1,
            'visible': visible,
            'draworder': 'topdown',
            'objects': objects,
        }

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
        'backgroundcolor': '#2c3344',
        'nextlayerid': 7,
        'nextobjectid': next_id,
        'properties': [
            {'name': 'nameKo', 'type': 'string', 'value': '세븐일레븐'},
            {'name': 'nameEn', 'type': 'string', 'value': '7-Eleven'},
        ],
        'tilesets': [{'firstgid': 1, 'source': TILESET_FILE}],
        'layers': [
            tile_layer(1, 'Ground', ground_data),
            tile_layer(2, 'Decorations', deco_data),
            object_layer(3, 'InteractiveObjects', interactive_objects, visible=False),
            object_layer(4, 'Collision', collision_objects, visible=False),
            object_layer(5, 'Props', prop_objects, visible=False),
            object_layer(6, 'Features', feature_objects, visible=False),
        ],
    }

    atlas_img = atlas.image()
    tiles_tsj = {
        'type': 'tileset',
        'version': '1.10',
        'tiledversion': '1.11.0',
        'name': 'store-tiles',
        'tilewidth': T,
        'tileheight': T,
        'spacing': 0,
        'margin': 0,
        'columns': ATLAS_COLS,
        'tilecount': len(atlas.keys),
        'image': TILESET_IMAGE,
        'imagewidth': atlas_img.width,
        'imageheight': atlas_img.height,
    }

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    PREVIEW_DIR.mkdir(parents=True, exist_ok=True)
    atlas_img.save(OUT_DIR / TILESET_IMAGE, optimize=True)
    (OUT_DIR / MAP_FILE).write_text(json.dumps(tmj, ensure_ascii=False, separators=(',', ':')) + '\n')
    (OUT_DIR / TILESET_FILE).write_text(json.dumps(tiles_tsj, indent=1) + '\n')

    preview = Image.new('RGBA', (MAP_W * T, MAP_H * T), (44, 51, 68, 255))
    for layer in tmj['layers']:
        if not layer.get('visible', True) or layer['type'] != 'tilelayer':
            continue
        for i, gid in enumerate(layer['data']):
            if gid == 0:
                continue
            tid = gid - 1
            sx, sy = (tid % ATLAS_COLS) * T, (tid // ATLAS_COLS) * T
            tile = atlas_img.crop((sx, sy, sx + T, sy + T))
            preview.alpha_composite(tile, ((i % MAP_W) * T, (i // MAP_W) * T))
    preview.resize((MAP_W * T * 4, MAP_H * T * 4), Image.NEAREST).save(PREVIEW_DIR / 'store-preview.png')

    debug = preview.copy()
    px = debug.load()
    for y in range(MAP_H):
        for x in range(MAP_W):
            if not blocked[y][x]:
                continue
            for dy in range(T):
                for dx in range(T):
                    r, g, b, a = px[x * T + dx, y * T + dy]
                    px[x * T + dx, y * T + dy] = (
                        min(255, r + 50),
                        max(0, g - 20),
                        max(0, b - 20),
                        a,
                    )
    debug.resize((MAP_W * T * 3, MAP_H * T * 3), Image.NEAREST).save(PREVIEW_DIR / 'store-collision.png')

    print(json.dumps({
        'map': str((OUT_DIR / MAP_FILE).relative_to(FRONTEND)),
        'size': [MAP_W, MAP_H],
        'tiles': len(atlas.keys),
        'collisionRects': len(collision_objects),
        'props': len(prop_objects),
    }))


if __name__ == '__main__':
    build()
