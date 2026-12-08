#!/usr/bin/env python3
"""Builds the Dotori-dong cozy Korean cafe interior map for Tiled and the PixiJS renderer.

    python3 tools/map-builder/build_cafe.py       # from frontend/

Writes into src/assets/game/maps/cafe/:
    cafe.tmj                 Tiled map (JSON), 18x14 tiles of 16 px
    cafe-tiles.tsj/.png      16x16 tileset: oak floor, walls, rugs, bar, furniture, plants
and a full-size preview to tools/map-builder/out/cafe-preview.png.

Requires Python 3.9+ and Pillow. Output is deterministic.
"""

from __future__ import annotations

import json
import math
import sys
from dataclasses import dataclass
from pathlib import Path
from typing import Dict, List, Optional, Tuple

from PIL import Image

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

import palette as P  # noqa: E402
from canvas import Canvas, hex_color as h, with_alpha  # noqa: E402

T = 16
MAP_W, MAP_H = 18, 14
ATLAS_COLS = 16

FRONTEND = HERE.parent.parent
OUT_DIR = FRONTEND / 'src' / 'assets' / 'game' / 'maps' / 'cafe'
PREVIEW_DIR = HERE / 'out'

MAP_FILE = 'cafe.tmj'
TILESET_FILE = 'cafe-tiles.tsj'
TILESET_IMAGE = 'cafe-tiles.png'

# Interior warm palette derived from Dotori-dong's cafe & wood ramps
FLOOR_A = h('#cfa06c')
FLOOR_B = h('#c59460')
FLOOR_C = h('#d8ad7a')
FLOOR_JOINT = h('#a77749')
FLOOR_HIGHLIGHT = h('#e2bb8b')

WALL_TOP = h('#3b3248')
WALL_PLASTER = h('#f3ede2')
WALL_PLASTER_SHADE = h('#e3dacb')
WALL_PLASTER_LIGHT = h('#fbf8f1')
WAINSCOT = h('#a56c43')
WAINSCOT_DARK = h('#7d4e2f')
WAINSCOT_LIGHT = h('#bd8256')
TRIM_WOOD = h('#663e27')

RUG_CREAM = h('#efe5d0')
RUG_CREAM_DARK = h('#ddd0b5')
RUG_SAGE = h('#9ab39d')
RUG_SAGE_DARK = h('#7c9880')
RUG_TERRA = h('#c97a63')
RUG_TERRA_DARK = h('#aa5f4a')

MAT_BASE = h('#8d5f41')
MAT_DARK = h('#6e462d')
MAT_STRIPE = h('#e9d9bc')

COUNTER_TOP = h('#d9a977')
COUNTER_TOP_LIGHT = h('#e9c296')
COUNTER_TOP_EDGE = h('#b27d4e')
COUNTER_FRONT = h('#385a48')
COUNTER_FRONT_DARK = h('#284336')
COUNTER_FRONT_LIGHT = h('#49735d')

CHROME = h('#cfd5e0')
CHROME_LIGHT = h('#edf1f8')
CHROME_DARK = h('#8b93a8')
BRASS = h('#e2b04a')
BRASS_DARK = h('#b38328')

CASE_GLASS = h('#cde8f2', 140)
CASE_SHINE = h('#ffffff', 165)
CAKE_PINK = h('#f29ab0')
CAKE_CREAM = h('#fbf3e2')
CAKE_CHOC = h('#6f4331')
CAKE_BERRY = h('#d9414e')
CAKE_GOLD = h('#e6ae4c')
CAKE_MATCHA = h('#6fa86d')

SUN_PATCH = h('#ffe7a8', 58)
SUN_PATCH_SOFT = h('#fff1c7', 34)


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
    """Slices a multi-tile Canvas into 16x16 atlas indices (None for completely empty cells)."""
    grid: List[List[Optional[int]]] = []
    for ty in range(canvas.h // T):
        row: List[Optional[int]] = []
        for tx in range(canvas.w // T):
            crop = canvas.im.crop((tx * T, ty * T, tx * T + T, ty * T + T))
            if crop.getbbox() is None:
                row.append(None)
            else:
                idx = atlas.add(f'{prefix}:{tx},{ty}', crop)
                row.append(idx)
        grid.append(row)
    return grid


# -- ground floor & rugs ---------------------------------------------------------------------


def draw_ground_canvas() -> Canvas:
    """Draws the full 18x14 cafe floor: warm oak planks, woven rugs, welcome mat, sunlit patches."""
    W, H = MAP_W * T, MAP_H * T
    c = Canvas(W, H, WALL_TOP)

    # Interior floor rectangle (cols 1..16, rows 2..12)
    fx0, fy0, fw, fh = T, 2 * T, 16 * T, 11 * T
    c.rect(fx0, fy0, fw, fh, FLOOR_A)

    # Horizontal warm oak floorboards (4 px tall planks with staggered joints)
    for py in range(fy0, fy0 + fh, 4):
        plank_row = (py - fy0) // 4
        for px in range(fx0, fx0 + fw):
            # Subtle plank variation
            seg = (px + (plank_row % 3) * 19) // 24
            tone = (seg * 7 + plank_row * 3) % 3
            col = (FLOOR_A, FLOOR_B, FLOOR_C)[tone]
            c.set(px, py, FLOOR_HIGHLIGHT if (px + plank_row) % 5 == 0 else col)
            c.set(px, py + 1, col)
            c.set(px, py + 2, col)
            c.set(px, py + 3, FLOOR_JOINT)
        # Vertical plank seams
        seam_offset = (plank_row * 11) % 24
        for sx in range(fx0 + seam_offset, fx0 + fw, 24):
            for dy in range(4):
                c.set(sx, py + dy, FLOOR_JOINT)

    # Behind-bar floor (cols 4..12, row 2): warm slate-cream cafe kitchen tiles
    tile_a, tile_b = h('#ded7ca'), h('#cfc6b8')
    for ty in range(2 * T, 3 * T, 8):
        for tx in range(4 * T, 13 * T, 8):
            col = tile_a if ((tx // 8 + ty // 8) % 2 == 0) else tile_b
            c.rect(tx, ty, 8, 8, col)
            c.hline(tx, ty + 7, 8, h('#bdb3a3'))
            c.vline(tx + 7, ty, 8, h('#bdb3a3'))

    # Soft wall-base shadow along top, left, right edges of the floor
    c.rect(fx0, fy0, fw, 3, with_alpha(P.OUTLINE, 48))
    c.rect(fx0, fy0, 3, fh, with_alpha(P.OUTLINE, 42))
    c.rect(fx0 + fw - 3, fy0, 3, fh, with_alpha(P.OUTLINE, 42))
    c.rect(fx0, fy0 + fh - 2, fw, 2, with_alpha(P.OUTLINE, 36))

    # Seating area soft woven rugs (under left & right table zones)
    for rx in (2 * T - 2, 13 * T - 2):
        for ry in (6 * T - 3, 9 * T - 3):
            rw, rh = 3 * T + 4, T + 10
            c.rect(rx, ry, rw, rh, RUG_CREAM)
            c.frame(rx, ry, rw, rh, RUG_SAGE_DARK)
            c.frame(rx + 2, ry + 2, rw - 4, rh - 4, RUG_SAGE)
            for xx in range(rx + 4, rx + rw - 4, 4):
                c.vline(xx, ry + 3, rh - 6, RUG_CREAM_DARK)
            # Small corner tassels
            for ty_off in (1, rh - 2):
                c.hline(rx - 2, ry + ty_off, 2, RUG_CREAM_DARK)
                c.hline(rx + rw, ry + ty_off, 2, RUG_CREAM_DARK)

    # Center woven runner rug from doorway up toward the ordering counter
    run_x, run_y, run_w, run_h = 8 * T + 2, 4 * T + 6, 2 * T - 4, 7 * T - 2
    c.rect(run_x, run_y, run_w, run_h, RUG_CREAM)
    c.frame(run_x, run_y, run_w, run_h, RUG_TERRA_DARK)
    c.frame(run_x + 2, run_y + 2, run_w - 4, run_h - 4, RUG_TERRA)
    for yy in range(run_y + 5, run_y + run_h - 5, 6):
        c.hline(run_x + 4, yy, run_w - 8, RUG_CREAM_DARK)
        c.hline(run_x + 6, yy + 3, run_w - 12, RUG_SAGE)
    # Fringe at top and bottom of runner
    for xx in range(run_x + 2, run_x + run_w - 2, 3):
        c.vline(xx, run_y - 2, 2, RUG_CREAM_DARK)
        c.vline(xx, run_y + run_h, 2, RUG_CREAM_DARK)

    # Entrance welcome mat (cols 8..9, row 12) + subtle brass threshold
    mx, my, mw, mh = 8 * T + 1, 12 * T + 3, 2 * T - 2, 11
    c.rect(mx, my, mw, mh, MAT_BASE)
    c.frame(mx, my, mw, mh, MAT_DARK)
    c.frame(mx + 2, my + 2, mw - 4, mh - 4, MAT_STRIPE)
    # Subtle exit chevron pointing toward the door
    cx_mid = mx + mw // 2
    c.line(cx_mid - 3, my + 4, cx_mid, my + 7, MAT_STRIPE)
    c.line(cx_mid + 3, my + 4, cx_mid, my + 7, MAT_STRIPE)
    # Warm sunlit doorway threshold spill
    c.rect(8 * T, 12 * T + 14, 2 * T, 2, h('#f6df9e'))

    # Warm diagonal sunbeams spilling from the arched back & side windows
    for wx in (T + 4, 15 * T + 2):
        for dy in range(28):
            c.hline(wx + dy // 4, 2 * T + 2 + dy, 24 - dy // 6, SUN_PATCH_SOFT if dy > 16 else SUN_PATCH)
    for wy in (5 * T + 4, 8 * T + 4):
        for dx in range(26):
            c.vline(T + 1 + dx, wy + dx // 4, 18 - dx // 5, SUN_PATCH_SOFT if dx > 14 else SUN_PATCH)
        for dx in range(26):
            c.vline(17 * T - 2 - dx, wy + dx // 4, 18 - dx // 5, SUN_PATCH_SOFT if dx > 14 else SUN_PATCH)

    return c


# -- architecture (back wall, side walls, bottom wall & entrance door) ------------------------


def draw_back_wall() -> Canvas:
    """18x2 tiles: warm cream plaster back wall, wainscot, arched windows, chalkboard menu & shelves."""
    W, H = MAP_W * T, 2 * T
    c = Canvas(W, H)

    # Top wall cap (dark timber/shadow border)
    c.rect(0, 0, W, 3, WALL_TOP)
    c.hline(0, 3, W, P.OUTLINE)

    # Plaster upper wall & wood wainscot lower wall (inside cols 1..16)
    c.rect(T, 4, 16 * T, 16, WALL_PLASTER)
    c.hline(T, 4, 16 * T, WALL_PLASTER_LIGHT)
    for xx in range(T, 17 * T, 16):
        c.vline(xx, 5, 14, with_alpha(WALL_PLASTER_SHADE, 140))

    # Wainscot lower paneling (y = 20..31)
    c.rect(T, 20, 16 * T, 12, WAINSCOT)
    c.hline(T, 20, 16 * T, TRIM_WOOD)
    c.hline(T, 21, 16 * T, WAINSCOT_LIGHT)
    c.hline(T, 31, 16 * T, TRIM_WOOD)
    for xx in range(T + 4, 17 * T - 4, 8):
        c.rect(xx, 23, 5, 6, WAINSCOT_DARK)
        c.rect(xx + 1, 24, 3, 4, WAINSCOT)

    # Left & right corner wall caps
    c.rect(0, 0, T, H, WALL_TOP)
    c.vline(T - 1, 0, H, P.OUTLINE)
    c.rect(17 * T, 0, T, H, WALL_TOP)
    c.vline(17 * T, 0, H, P.OUTLINE)

    # Two arched sunlit windows (cols 1..2 and cols 15..16)
    for wx in (T + 5, 15 * T + 3):
        ww, wh = 24, 18
        wy = 5
        # Wood frame
        c.rect(wx - 1, wy + 2, ww + 2, wh - 1, TRIM_WOOD)
        c.rect(wx + 1, wy, ww - 2, 3, TRIM_WOOD)
        # Sky/warm lit glass
        c.rect(wx, wy + 3, ww, wh - 3, P.GLASS_LIT)
        c.rect(wx + 2, wy + 1, ww - 4, 3, P.GLASS_LIT_LIGHT)
        c.rect(wx + 1, wy + 4, ww - 2, 6, P.GLASS_LIT_LIGHT)
        # Mullions
        c.vline(wx + ww // 2, wy + 1, wh - 1, TRIM_WOOD)
        c.hline(wx, wy + 10, ww, TRIM_WOOD)
        # Sheer cream curtains on sides
        c.rect(wx, wy + 3, 3, wh - 4, P.CAFE_WHITE)
        c.rect(wx + ww - 3, wy + 3, 3, wh - 4, P.CAFE_WHITE)
        c.vline(wx + 3, wy + 3, wh - 4, WALL_PLASTER_SHADE)
        c.vline(wx + ww - 4, wy + 3, wh - 4, WALL_PLASTER_SHADE)
        # Window sill + tiny potted herb
        c.rect(wx - 2, wy + wh, ww + 4, 2, WAINSCOT_LIGHT)
        c.hline(wx - 2, wy + wh + 2, ww + 4, TRIM_WOOD)
        # Mini pot on sill
        px = wx + 5
        c.rect(px, wy + wh - 3, 4, 3, P.BRICK3)
        c.rect(px - 1, wy + wh - 6, 6, 3, P.LEAF)
        c.set(px + 1, wy + wh - 7, P.LEAF_LIGHT)

    # Hanging ivy plants beside windows (col 3 and col 14)
    for px in (3 * T + 4, 14 * T + 5):
        c.vline(px + 2, 4, 3, P.OUTLINE_SOFT)
        c.rect(px, 7, 5, 3, P.BRICK3)
        c.hline(px, 7, 5, P.BRICK3_LIGHT)
        c.rect(px - 1, 9, 7, 3, P.LEAF)
        c.set(px - 1, 12, P.LEAF_DARK)
        c.set(px + 2, 13, P.LEAF)
        c.set(px + 5, 12, P.LEAF_DARK)
        c.set(px + 1, 8, P.LEAF_LIGHT)

    # Framed coffee poster on col 4..5
    fx, fy, fw, fh = 4 * T + 3, 5, 18, 12
    c.rect(fx, fy, fw, fh, TRIM_WOOD)
    c.rect(fx + 1, fy + 1, fw - 2, fh - 2, P.CAFE_CREAM)
    # Mini coffee cup illustration in frame
    c.rect(fx + 6, fy + 5, 6, 4, P.CAFE_GREEN)
    c.hline(fx + 5, fy + 9, 8, P.CAFE_GREEN)
    c.set(fx + 8, fy + 3, P.WOOD)
    c.set(fx + 10, fy + 2, P.WOOD)

    # Center chalkboard Menu board (cols 6..9) with Hangul '메뉴' and chalk lines
    mx, my, mw, mh = 6 * T + 2, 5, 4 * T - 4, 14
    c.rect(mx, my, mw, mh, TRIM_WOOD)
    c.rect(mx + 1, my + 1, mw - 2, mh - 2, h('#2c3a35'))
    c.hline(mx + 1, my + 1, mw - 2, h('#3b4d46'))
    # Draw crisp miniature chalk header & menu columns
    # Tiny '카페' chalk title centered using 1-bit pixel dots or hangul glyph if fits
    # (Galmuri is 12px tall, so let's draw neat pixel-art menu rows & coffee icon)
    c.rect(mx + 4, my + 3, 4, 3, P.CAFE_CREAM)
    c.hline(mx + 10, my + 4, 14, P.LAMP_LIGHT)
    c.hline(mx + 26, my + 4, 8, P.CAFE_CREAM)
    for row_y in (my + 7, my + 9, my + 11):
        c.hline(mx + 4, row_y, 16, P.CAFE_CREAM)
        c.hline(mx + 22, row_y, 4, h('#85a694'))
        c.hline(mx + 31, row_y, 15, P.CAFE_CREAM)
        c.hline(mx + 48, row_y, 6, P.LAMP_LIGHT)

    # Wooden floating coffee shelves (cols 10..13) with bean jars, ceramic mugs & kettle
    sx, sy = 10 * T + 4, 11
    sw = 3 * T + 4
    c.rect(sx, sy, sw, 2, WAINSCOT)
    c.hline(sx, sy + 2, sw, TRIM_WOOD)
    c.rect(sx, sy + 6, sw, 2, WAINSCOT)
    c.hline(sx, sy + 8, sw, TRIM_WOOD)
    # Upper shelf: glass coffee jars & brass canister
    for jx, col in ((sx + 3, P.WOOD_DARK), (sx + 10, P.WOOD), (sx + 17, P.CAFE_GREEN),
                    (sx + 25, BRASS), (sx + 33, P.CAFE_CREAM), (sx + 40, P.BRICK3)):
        c.rect(jx, sy - 5, 5, 5, col)
        c.frame(jx, sy - 5, 5, 5, P.OUTLINE)
        c.hline(jx + 1, sy - 6, 3, TRIM_WOOD)
        c.set(jx + 1, sy - 4, WALL_PLASTER_LIGHT)
    # Lower shelf: stacked white mugs & pour-over kettle
    for mx_pos in (sx + 4, sx + 10, sx + 16, sx + 22):
        c.rect(mx_pos, sy + 3, 4, 3, P.CAFE_WHITE)
        c.set(mx_pos + 1, sy + 3, WALL_PLASTER_LIGHT)
        c.set(mx_pos + 4, sy + 4, P.CAFE_WHITE_DARK)
    # Gooseneck kettle
    kx = sx + 32
    c.rect(kx, sy + 2, 6, 4, h('#3b3a4a'))
    c.hline(kx + 1, sy + 1, 4, CHROME)
    c.set(kx - 1, sy + 3, h('#3b3a4a'))
    c.set(kx - 2, sy + 2, h('#3b3a4a'))
    c.set(kx + 6, sy + 3, h('#3b3a4a'))

    # Small round wall clock on col 13 right
    clk_x, clk_y = 14 * T - 3, 9
    c.ellipse(clk_x, clk_y, 3.5, 3.5, TRIM_WOOD)
    c.ellipse(clk_x, clk_y, 2.5, 2.5, P.CAFE_WHITE)
    c.set(clk_x, clk_y, P.OUTLINE)
    c.set(clk_x, clk_y - 1, P.OUTLINE)
    c.set(clk_x + 1, clk_y, P.OUTLINE)

    # Back-bar low credenza / espresso bean grinder against wainscot (cols 4..12, bottom of row 1)
    c.rect(4 * T + 2, 23, 9 * T - 4, 9, TRIM_WOOD)
    c.rect(4 * T + 3, 24, 9 * T - 6, 7, WAINSCOT_DARK)
    c.hline(4 * T + 3, 24, 9 * T - 6, COUNTER_TOP)
    # Coffee bean grinder on left & cup stack on right
    c.rect(4 * T + 8, 20, 6, 5, h('#353244'))
    c.rect(4 * T + 9, 18, 4, 2, P.WOOD_DEEP)  # bean hopper
    c.rect(11 * T + 4, 21, 5, 4, P.CAFE_WHITE)
    c.rect(11 * T + 10, 22, 5, 3, P.CAFE_CREAM)

    # Three warm brass pendant lamps hanging cleanly along the top ceiling trim
    for lx in (5 * T + 11, 8 * T + 2, 10 * T + 2):
        c.vline(lx, 3, 2, P.OUTLINE)
        c.rect(lx - 2, 5, 5, 2, BRASS_DARK)
        c.hline(lx - 1, 4, 3, BRASS)
        c.hline(lx - 1, 7, 3, P.LAMP_LIGHT)

    return c


def draw_side_wall(side: str) -> Canvas:
    """1x11 tiles (rows 2..12) for left or right interior wall with warm windows."""
    c = Canvas(T, 11 * T)
    c.rect(0, 0, T, 11 * T, WALL_TOP)
    if side == 'left':
        c.rect(T - 3, 0, 3, 11 * T, WAINSCOT_DARK)
        c.vline(T - 1, 0, 11 * T, P.OUTLINE)
        c.vline(T - 4, 0, 11 * T, P.OUTLINE)
        # Side windows at rows 5..6 (offset 3..4) and rows 8..9 (offset 6..7)
        for wy in (3 * T + 3, 6 * T + 3):
            c.rect(T - 5, wy, 5, 24, TRIM_WOOD)
            c.rect(T - 4, wy + 2, 3, 20, P.GLASS_LIT)
            c.vline(T - 2, wy + 2, 20, P.GLASS_LIT_LIGHT)
            c.hline(T - 5, wy + 12, 5, TRIM_WOOD)
    else:
        c.rect(0, 0, 3, 11 * T, WAINSCOT_DARK)
        c.vline(0, 0, 11 * T, P.OUTLINE)
        c.vline(3, 0, 11 * T, P.OUTLINE)
        for wy in (3 * T + 3, 6 * T + 3):
            c.rect(0, wy, 5, 24, TRIM_WOOD)
            c.rect(1, wy + 2, 3, 20, P.GLASS_LIT)
            c.vline(1, wy + 2, 20, P.GLASS_LIT_LIGHT)
            c.hline(0, wy + 12, 5, TRIM_WOOD)
    return c


def draw_bottom_wall() -> Canvas:
    """18x1 tiles (row 13): bottom exterior wall with sunlit double glass cafe door at cols 8..9."""
    W = MAP_W * T
    c = Canvas(W, T)
    c.rect(0, 0, W, T, WALL_TOP)
    c.hline(T - 1, 0, 16 * T + 2, P.OUTLINE)
    c.rect(T, 1, 16 * T, 4, WAINSCOT_DARK)
    c.hline(T, 1, 16 * T, WAINSCOT)
    c.hline(T, 5, 16 * T, P.OUTLINE)

    # Front glass double entrance door at cols 8..9 (x = 128..160)
    dx = 8 * T
    dw = 2 * T
    c.rect(dx - 2, 0, dw + 4, T, TRIM_WOOD)
    c.frame(dx - 2, 0, dw + 4, T, P.OUTLINE)
    # Warm daylight glass panels
    c.rect(dx + 1, 2, dw // 2 - 2, T - 4, P.GLASS_LIT)
    c.rect(dx + dw // 2 + 1, 2, dw // 2 - 2, T - 4, P.GLASS_LIT)
    c.rect(dx + 2, 3, dw // 2 - 4, 4, P.GLASS_LIT_LIGHT)
    c.rect(dx + dw // 2 + 2, 3, dw // 2 - 4, 4, P.GLASS_LIT_LIGHT)
    # Center door stile & brass handles
    c.vline(dx + dw // 2, 1, T - 2, TRIM_WOOD)
    c.vline(dx + dw // 2 - 1, 1, T - 2, TRIM_WOOD)
    c.vline(dx + dw // 2 - 3, 6, 4, BRASS)
    c.vline(dx + dw // 2 + 2, 6, 4, BRASS)
    # Subtle cafe-green top trim over the door
    c.hline(dx, 1, dw, P.CAFE_GREEN)
    return c


# -- furniture & props -----------------------------------------------------------------------


def draw_bar_counter() -> Canvas:
    """11x2 tiles (cols 3..13, rows 2..3): L/U-shaped bar counter with espresso machine,
    pickup counter, POS cash register, and illuminated glass dessert showcase."""
    W, H = 11 * T, 2 * T
    c = Canvas(W, H)

    # Side returns on row 2 (col 0 = map col 3, col 10 = map col 13)
    for sx in (0, 10 * T):
        c.rect(sx + 1, 0, T - 2, T + 4, COUNTER_TOP)
        c.frame(sx + 1, 0, T - 2, T + 4, P.OUTLINE)
        c.vline(sx + 2, 1, T + 2, COUNTER_TOP_LIGHT)

    # Main horizontal bar counter on row 3 (y = 16..31)
    by = T
    # Ground shadow under counter front
    c.rect(2, H - 1, W - 4, 1, P.SHADOW_DEEP)
    # Front painted sage-green wood paneling (y = 23..30)
    c.rect(1, by + 6, W - 2, 9, COUNTER_FRONT)
    c.frame(1, by + 6, W - 2, 9, P.OUTLINE)
    for px in range(5, W - 5, 10):
        c.rect(px, by + 8, 7, 5, COUNTER_FRONT_DARK)
        c.hline(px + 1, by + 8, 5, COUNTER_FRONT_LIGHT)
    # Oak countertop slab (y = 16..23)
    c.rect(0, by, W, 8, COUNTER_TOP)
    c.frame(0, by, W, 8, P.OUTLINE)
    c.hline(1, by + 1, W - 2, COUNTER_TOP_LIGHT)
    c.hline(1, by + 6, W - 2, COUNTER_TOP_EDGE)

    # --- Espresso machine on cols 1..2 of bar (map cols 4..5), rising cleanly into bottom of row 2
    ex, ey = T + 3, by - 9
    ew, eh = 26, 15
    c.rect(ex, ey, ew, eh, CHROME)
    c.frame(ex, ey, ew, eh, P.OUTLINE)
    c.rect(ex + 1, ey + 1, ew - 2, 4, P.CAFE_GREEN)  # green cafe accent hood
    c.hline(ex + 2, ey + 1, ew - 4, P.CAFE_GREEN_LIGHT)
    c.hline(ex + 2, ey + 5, ew - 4, CHROME_LIGHT)
    # Cup warmer rail on top
    c.rect(ex + 3, ey - 2, 4, 3, P.CAFE_WHITE)
    c.rect(ex + 8, ey - 2, 4, 3, P.CAFE_WHITE)
    c.rect(ex + 14, ey - 2, 4, 3, P.CAFE_CREAM)
    # Two brew groups & portafilter handles + espresso cups
    for gx in (ex + 5, ex + 15):
        c.rect(gx, ey + 6, 5, 3, CHROME_DARK)
        c.rect(gx + 1, ey + 9, 3, 3, P.CAFE_WHITE)
        c.set(gx + 2, ey + 10, P.WOOD_DEEP)
        c.hline(gx + 1, ey + 8, 3, P.OUTLINE)
    # Drip tray & pressure gauge
    c.rect(ex + 2, ey + 12, ew - 4, 2, CHROME_DARK)
    c.set(ex + 22, ey + 7, BRASS)
    c.set(ex + 22, ey + 9, h('#e0434f'))  # power indicator LED

    # --- Pickup & ordering spot on cols 3..4 (map cols 6..7) right in front of barista 지성!
    # Keep top surface clean & low so 지성's torso/arms are completely unobstructed.
    px = 3 * T + 5
    # Wooden serving tray with ceramic latte cup & napkin stand
    c.rect(px, by + 2, 11, 4, P.WOOD_DARK)
    c.rect(px + 1, by + 2, 9, 3, P.WOOD_LIGHT)
    c.rect(px + 3, by + 1, 4, 3, P.CAFE_WHITE)
    c.hline(px + 4, by + 1, 2, P.WOOD)  # latte foam
    # Napkin holder + mini menu tent
    c.rect(px + 15, by + 1, 5, 4, P.CAFE_CREAM)
    c.frame(px + 15, by + 1, 5, 4, P.OUTLINE_SOFT)

    # --- POS Cash Register / Tablet on cols 5..6 (map cols 8..9)
    rx, ry = 5 * T + 4, by - 5
    c.rect(rx, ry + 5, 16, 6, h('#3b3a4a'))
    c.frame(rx, ry + 5, 16, 6, P.OUTLINE)
    # Tilted POS touchscreen
    c.rect(rx + 2, ry, 12, 7, h('#2c2a3a'))
    c.frame(rx + 2, ry, 12, 7, P.OUTLINE)
    c.rect(rx + 3, ry + 1, 10, 5, P.GLASS_LIGHT)
    c.hline(rx + 4, ry + 2, 5, P.CAFE_WHITE)
    c.hline(rx + 4, ry + 4, 7, P.GLASS)
    # Card reader & tiny tip jar beside register
    c.rect(rx + 18, ry + 4, 6, 6, P.CAFE_WHITE)
    c.frame(rx + 18, ry + 4, 6, 6, P.OUTLINE_SOFT)
    c.rect(rx + 19, ry + 7, 4, 2, BRASS)  # coins/tips

    # --- Illuminated Glass Dessert Display Case on cols 7..9 (map cols 10..12)
    dx, dy = 7 * T + 1, by - 6
    dw, dh = 3 * T - 2, 13
    # Warm backlit interior
    c.rect(dx, dy, dw, dh, P.GLASS_LIT)
    c.rect(dx + 1, dy + 1, dw - 2, dh - 2, P.CAFE_CREAM)
    # Two glass shelves
    c.hline(dx + 1, dy + 6, dw - 2, CHROME_DARK)
    c.hline(dx + 1, dy + 11, dw - 2, P.WOOD_DARK)
    # Upper shelf desserts: strawberry shortcake, chocolate cake, matcha cake, lemon tart
    # Strawberry shortcake
    c.rect(dx + 3, dy + 2, 7, 4, CAKE_CREAM)
    c.hline(dx + 3, dy + 4, 7, CAKE_PINK)
    c.set(dx + 5, dy + 1, CAKE_BERRY)
    c.set(dx + 7, dy + 1, CAKE_BERRY)
    # Chocolate ganache cake
    c.rect(dx + 13, dy + 2, 7, 4, CAKE_CHOC)
    c.hline(dx + 14, dy + 2, 5, P.WOOD_LIGHT)
    c.set(dx + 16, dy + 1, CAKE_CREAM)
    # Matcha roll
    c.rect(dx + 23, dy + 2, 7, 4, CAKE_MATCHA)
    c.rect(dx + 25, dy + 3, 3, 2, CAKE_CREAM)
    # Lemon tart
    c.rect(dx + 33, dy + 3, 8, 3, CAKE_GOLD)
    c.hline(dx + 34, dy + 2, 6, P.LAMP_LIGHT)
    # Lower shelf desserts: golden croffles & colorful macarons
    for cx_pos in (dx + 4, dx + 13):
        c.rect(cx_pos, dy + 8, 7, 3, P.WOOD_LIGHT)
        c.set(cx_pos + 2, dy + 7, CAKE_CREAM)
        c.set(cx_pos + 4, dy + 8, P.WOOD_DARK)
    for mx_pos, mcol in ((dx + 24, CAKE_PINK), (dx + 29, P.LAMP_LIGHT),
                         (dx + 34, CAKE_MATCHA), (dx + 39, P.FLOWER_PURPLE)):
        c.rect(mx_pos, dy + 8, 4, 3, mcol)
        c.hline(mx_pos, dy + 9, 4, CAKE_CREAM)
    # Translucent glass overlay & diagonal specular reflection + dark frame
    c.rect(dx + 1, dy + 1, dw - 2, dh - 2, CASE_GLASS)
    c.line(dx + 4, dy + 2, dx + 10, dy + 8, CASE_SHINE)
    c.line(dx + 18, dy + 2, dx + 25, dy + 9, CASE_SHINE)
    c.line(dx + 35, dy + 2, dx + 41, dy + 8, CASE_SHINE)
    c.frame(dx, dy, dw, dh, P.OUTLINE)
    c.hline(dx + 1, dy + 1, dw - 2, CHROME_LIGHT)

    return c


def draw_table_set(variant: int) -> Canvas:
    """3x2 tiles: cozy wooden cafe table with two chairs (left & right) and table items."""
    W, H = 3 * T, 2 * T
    c = Canvas(W, H)

    # Ground shadows on row 1 (y = 16..31)
    c.ellipse(9, 27, 6, 3, P.SHADOW)
    c.ellipse(W - 9, 27, 6, 3, P.SHADOW)
    c.ellipse(W // 2, 27, 9, 4, P.SHADOW_DEEP)

    # Left wooden chair (facing right)
    cx = 4
    c.rect(cx, 13, 3, 12, P.WOOD_DARK)  # backrest
    c.frame(cx, 13, 3, 12, P.OUTLINE)
    c.rect(cx + 2, 20, 8, 5, P.WOOD)  # seat
    c.frame(cx + 2, 20, 8, 5, P.OUTLINE)
    c.hline(cx + 3, 21, 6, P.WOOD_LIGHT)
    c.vline(cx + 3, 25, 4, P.OUTLINE)  # front/back legs
    c.vline(cx + 8, 25, 4, P.OUTLINE)

    # Right wooden chair (facing left)
    rx = W - 12
    c.rect(rx + 5, 13, 3, 12, P.WOOD_DARK)
    c.frame(rx + 5, 13, 3, 12, P.OUTLINE)
    c.rect(rx - 2, 20, 8, 5, P.WOOD)
    c.frame(rx - 2, 20, 8, 5, P.OUTLINE)
    c.hline(rx - 1, 21, 6, P.WOOD_LIGHT)
    c.vline(rx - 1, 25, 4, P.OUTLINE)
    c.vline(rx + 4, 25, 4, P.OUTLINE)

    # Center table (round for variants 0, 2; square for variants 1, 3)
    tx, ty = T, 14
    if variant in (0, 2):
        # Pedestal leg
        c.rect(W // 2 - 2, 23, 4, 6, P.WOOD_DEEP)
        c.hline(W // 2 - 4, 28, 8, P.OUTLINE)
        # Round warm oak tabletop
        c.ellipse(W // 2, 19, 9.5, 6.5, P.OUTLINE)
        c.ellipse(W // 2, 18.5, 8.5, 5.5, COUNTER_TOP_EDGE)
        c.ellipse(W // 2, 18, 8, 5, COUNTER_TOP)
        c.ellipse(W // 2 - 1, 17, 5, 2.5, COUNTER_TOP_LIGHT)
    else:
        # Four legs
        for lx in (tx + 1, tx + T - 3):
            c.rect(lx, 23, 2, 6, P.WOOD_DEEP)
        # Square tabletop
        c.rect(tx - 1, ty, T + 2, 11, COUNTER_TOP)
        c.frame(tx - 1, ty, T + 2, 11, P.OUTLINE)
        c.hline(tx, ty + 1, T, COUNTER_TOP_LIGHT)
        c.hline(tx, ty + 9, T, COUNTER_TOP_EDGE)

    # Cozy tabletop details
    if variant == 0:
        # Two latte cups & tiny vase
        c.rect(tx + 3, ty + 3, 3, 3, P.CAFE_WHITE)
        c.set(tx + 4, ty + 3, P.WOOD)
        c.rect(tx + 10, ty + 4, 3, 3, P.CAFE_WHITE)
        c.set(tx + 11, ty + 4, P.WOOD)
        c.rect(tx + 7, ty + 1, 2, 3, P.CAFE_GREEN)
        c.set(tx + 7, ty, P.FLOWER_PINK)
    elif variant == 1:
        # Cake slice on plate & iced americano
        c.rect(tx + 2, ty + 3, 6, 4, P.CAFE_WHITE)
        c.rect(tx + 3, ty + 3, 4, 2, CAKE_PINK)
        c.set(tx + 4, ty + 2, CAKE_BERRY)
        c.rect(tx + 11, ty + 3, 3, 4, P.GLASS_LIGHT)
        c.rect(tx + 11, ty + 5, 3, 2, P.WOOD_DEEP)
    elif variant == 2:
        # Open book & warm mug
        c.rect(tx + 2, ty + 3, 6, 4, P.CAFE_WHITE)
        c.vline(tx + 5, ty + 3, 4, P.OUTLINE_SOFT)
        c.rect(tx + 10, ty + 3, 3, 3, P.CAFE_CREAM)
        c.set(tx + 11, ty + 3, P.WOOD)
    else:
        # Teapot/cup & tiny succulent pot
        c.rect(tx + 3, ty + 3, 4, 4, P.CAFE_GREEN_LIGHT)
        c.set(tx + 4, ty + 2, P.CAFE_WHITE)
        c.rect(tx + 10, ty + 4, 4, 3, P.BRICK3)
        c.rect(tx + 10, ty + 2, 4, 2, P.LEAF)
        c.set(tx + 11, ty + 1, P.LEAF_LIGHT)

    return c


def draw_tall_plant(variant: int = 0) -> Canvas:
    """1x2 tiles: lush potted indoor cafe plant (monstera / fiddle-leaf fig) in ceramic pot."""
    c = Canvas(T, 2 * T)
    # Shadow
    c.ellipse(8, 29, 5.5, 2.5, P.SHADOW)
    # Terracotta or cream ceramic pot
    pot_main = P.BRICK3 if variant == 0 else P.CAFE_WHITE
    pot_dark = P.BRICK3_DARK if variant == 0 else P.CAFE_WHITE_DARK
    c.rect(4, 21, 8, 8, pot_main)
    c.rect(3, 20, 10, 2, pot_main)
    c.vline(10, 22, 6, pot_dark)
    c.frame(4, 21, 8, 8, P.OUTLINE)
    c.frame(3, 20, 10, 3, P.OUTLINE)
    # Stems & lush layered leaves
    c.vline(8, 12, 9, P.WOOD_DARK)
    leaves = (
        [(8, 10, 5, 4), (4, 13, 3.5, 3), (12, 13, 3.5, 3), (6, 16, 3.5, 2.5), (10, 16, 3.5, 2.5)]
        if variant == 0
        else [(8, 8, 4.5, 4), (4, 12, 3, 3), (12, 12, 3, 3), (8, 14, 5, 3)]
    )
    for lx, ly, rx, ry in leaves:
        c.ellipse(lx, ly, rx + 0.8, ry + 0.8, P.OUTLINE)
    for lx, ly, rx, ry in leaves:
        c.ellipse(lx, ly, rx, ry, P.LEAF_DARK)
        c.ellipse(lx - 0.5, ly - 0.5, rx * 0.75, ry * 0.75, P.LEAF)
        c.set(int(lx - 1), int(ly - 1), P.LEAF_LIGHT)
    return c


def draw_bookshelf() -> Canvas:
    """1x2 tiles: cozy wooden magazine & coffee-book shelf."""
    c = Canvas(T, 2 * T)
    c.rect(1, 29, T - 2, 2, P.SHADOW)
    c.rect(1, 6, T - 2, 24, P.WOOD)
    c.frame(1, 6, T - 2, 24, P.OUTLINE)
    c.hline(2, 7, T - 4, P.WOOD_LIGHT)
    # Three recessed shelves with colorful books & magazines
    book_colors = [P.BRICK, P.CAFE_GREEN, P.HOTEL_NAVY, P.LAMP, P.CAFE_CREAM, P.FLOWER_PINK]
    for si, sy in enumerate((10, 16, 22)):
        c.rect(2, sy, T - 4, 5, P.WOOD_DEEP)
        for bi in range(4):
            bx = 3 + bi * 3
            col = book_colors[(si * 3 + bi) % len(book_colors)]
            bh = 4 if (bi + si) % 2 == 0 else 3
            c.rect(bx, sy + 5 - bh, 2, bh, col)
        c.hline(2, sy + 5, T - 4, P.WOOD_LIGHT)
    return c


def draw_bean_display() -> Canvas:
    """1x2 tiles: wooden cafe display stand with roasted coffee bags & tin cans."""
    c = Canvas(T, 2 * T)
    c.rect(1, 29, T - 2, 2, P.SHADOW)
    c.rect(1, 10, T - 2, 20, P.WOOD)
    c.frame(1, 10, T - 2, 20, P.OUTLINE)
    c.hline(2, 11, T - 4, P.WOOD_LIGHT)
    # Upper shelf: kraft coffee bags
    c.rect(2, 13, T - 4, 6, P.WOOD_DEEP)
    for bx, col in ((3, P.CAFE_CREAM), (7, P.CAFE_GREEN), (11, P.BRICK3)):
        c.rect(bx, 14, 3, 5, col)
        c.set(bx + 1, 15, P.OUTLINE_SOFT)
    # Lower shelf: coffee tins & small plant
    c.rect(2, 21, T - 4, 6, P.WOOD_DEEP)
    c.rect(3, 22, 4, 5, BRASS)
    c.rect(8, 23, 5, 4, P.CAFE_WHITE)
    return c


# -- assembly --------------------------------------------------------------------------------


@dataclass
class PlacedProp:
    name: str
    tx: int
    ty: int
    cols: int
    rows: int
    base_row: int  # row index (0-based inside map) whose bottom is baseY
    solid_cells: List[Tuple[int, int]]


def build() -> None:
    atlas = Atlas()
    atlas.add('empty', Image.new('RGBA', (T, T), (0, 0, 0, 0)))

    ground_data = [0] * (MAP_W * MAP_H)
    deco_data = [0] * (MAP_W * MAP_H)

    # 1. Ground layer (floor, rugs, welcome mat, sunbeams)
    ground_canvas = draw_ground_canvas()
    ground_grid = slice_canvas(atlas, 'ground', ground_canvas)
    for y in range(MAP_H):
        for x in range(MAP_W):
            idx = ground_grid[y][x]
            if idx is not None:
                ground_data[y * MAP_W + x] = idx + 1

    # Helper to stamp a multi-tile Canvas onto Decorations and record depth/collision
    blocked = [[False] * MAP_W for _ in range(MAP_H)]
    prop_records: List[dict] = []

    def place_deco(
        name: str,
        canvas: Canvas,
        tx: int,
        ty: int,
        base_row: int,
        solid: List[Tuple[int, int]],
        record_prop: bool = True,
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
        if record_prop:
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

    # 2. Walls (back wall rows 0..1, left & right walls rows 2..12, bottom wall row 13)
    place_deco(
        'back_wall',
        draw_back_wall(),
        0,
        0,
        base_row=1,
        solid=[(x, y) for y in range(2) for x in range(MAP_W)],
    )
    place_deco(
        'left_wall',
        draw_side_wall('left'),
        0,
        2,
        base_row=12,
        solid=[(0, y) for y in range(11)],
    )
    place_deco(
        'right_wall',
        draw_side_wall('right'),
        MAP_W - 1,
        2,
        base_row=12,
        solid=[(0, y) for y in range(11)],
    )
    place_deco(
        'bottom_wall',
        draw_bottom_wall(),
        0,
        MAP_H - 1,
        base_row=MAP_H - 1,
        solid=[(x, 0) for x in range(MAP_W)],
    )

    # 3. Bar counter (cols 3..13, rows 2..3; player blocked from entire bar + behind-bar rows 2..3)
    bar_solid = [(i, 0) for i in range(11)] + [(i, 1) for i in range(11)]
    place_deco('bar_counter', draw_bar_counter(), 3, 2, base_row=3, solid=bar_solid)

    # 4. Back-corner plants & shelves (row 2; height 2 tiles so top sits nicely against wainscot -> rows 1..2?
    # Note row 1 is occupied by back_wall, so place 1x1 or place them at rows 2..3? Wait:
    # Let's place tall plants at col 1 row 2 (1x2 -> rows 2..3, solid at row 3? Better: cols 1..2 row 2
    # using a 1x1 height or placing at row 2..3 so nothing overlaps back_wall!)
    # Let's check: rows 2..3 cols 1, 2, 15, 16 are completely free on Decorations!
    place_deco('plant_nw', draw_tall_plant(0), 1, 2, base_row=3, solid=[(0, 0), (0, 1)])
    place_deco('bookshelf', draw_bookshelf(), 2, 2, base_row=3, solid=[(0, 0), (0, 1)])
    place_deco('plant_ne', draw_tall_plant(1), 15, 2, base_row=3, solid=[(0, 0), (0, 1)])
    place_deco('bean_display', draw_bean_display(), 16, 2, base_row=3, solid=[(0, 0), (0, 1)])

    # 5. Four cozy cafe tables with chairs (each 3x2 tiles: top row overlaps empty air above, solid on bottom row)
    # Table 1 (upper left): cols 2..4, rows 5..6, solid on row 6
    place_deco('table_1', draw_table_set(0), 2, 5, base_row=6, solid=[(0, 1), (1, 1), (2, 1)])
    # Table 2 (lower left): cols 2..4, rows 8..9, solid on row 9
    place_deco('table_2', draw_table_set(1), 2, 8, base_row=9, solid=[(0, 1), (1, 1), (2, 1)])
    # Table 3 (upper right): cols 13..15, rows 5..6, solid on row 6
    place_deco('table_3', draw_table_set(2), 13, 5, base_row=6, solid=[(0, 1), (1, 1), (2, 1)])
    # Table 4 (lower right): cols 13..15, rows 8..9, solid on row 9
    place_deco('table_4', draw_table_set(3), 13, 8, base_row=9, solid=[(0, 1), (1, 1), (2, 1)])

    # 6. Lower corner potted plants (rows 10..11, cols 1 and 16, solid on row 11)
    place_deco('plant_sw', draw_tall_plant(1), 1, 10, base_row=11, solid=[(0, 1)])
    place_deco('plant_se', draw_tall_plant(0), 16, 10, base_row=11, solid=[(0, 1)])

    # Verify spawn (cols 8..9, row 11), exit mat (cols 8..9, row 12), and barista counter front (col 7, row 4) are walkable
    for cx, cy in ((8, 11), (9, 11), (8, 12), (9, 12), (7, 4), (6, 4)):
        assert not blocked[cy][cx], f'required walkable cell ({cx},{cy}) is blocked'

    # Merge collision rectangles (same run-merging logic as build.py)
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

    # InteractiveObjects: exit door & mat + spawn points
    interactive_objects = [
        {
            'id': next_id,
            'name': 'exit',
            'type': 'exit',
            'x': 8 * T,
            'y': 12 * T,
            'width': 2 * T,
            'height': 2 * T,
            'rotation': 0,
            'visible': True,
            'properties': [
                {'name': 'exitId', 'type': 'string', 'value': 'cafe-exit'},
                {'name': 'targetLocation', 'type': 'string', 'value': 'town'},
                {'name': 'approachX', 'type': 'int', 'value': 9 * T},
                {'name': 'approachY', 'type': 'int', 'value': 12 * T + 11},
                {'name': 'triggerX', 'type': 'int', 'value': 8 * T + 2},
                {'name': 'triggerY', 'type': 'int', 'value': 12 * T + 4},
                {'name': 'triggerW', 'type': 'int', 'value': 2 * T - 4},
                {'name': 'triggerH', 'type': 'int', 'value': 12},
            ],
        },
        {
            'id': next_id + 1,
            'name': 'player-spawn',
            'type': 'spawn',
            'x': 9 * T,
            'y': 11 * T + 11,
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

    # Features: espresso machine steam + warm sunlit window glows
    feature_objects = [
        {
            'id': next_id,
            'name': 'steam',
            'type': 'feature',
            'x': 4 * T + 14,
            'y': 2 * T + 12,
            'width': 4,
            'height': 4,
            'rotation': 0,
            'visible': True,
            'properties': [{'name': 'building', 'type': 'string', 'value': 'espresso-machine'}],
        },
        {
            'id': next_id + 1,
            'name': 'shop-window',
            'type': 'feature',
            'x': T + 5,
            'y': 7,
            'width': 24,
            'height': 15,
            'rotation': 0,
            'visible': True,
            'properties': [{'name': 'building', 'type': 'string', 'value': 'back-wall'}],
        },
        {
            'id': next_id + 2,
            'name': 'shop-window',
            'type': 'feature',
            'x': 15 * T + 3,
            'y': 7,
            'width': 24,
            'height': 15,
            'rotation': 0,
            'visible': True,
            'properties': [{'name': 'building', 'type': 'string', 'value': 'back-wall'}],
        },
    ]
    next_id += 3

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
        'backgroundcolor': '#3b3248',
        'nextlayerid': 7,
        'nextobjectid': next_id,
        'properties': [
            {'name': 'nameKo', 'type': 'string', 'value': '카페'},
            {'name': 'nameEn', 'type': 'string', 'value': 'Cafe'},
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
        'name': 'cafe-tiles',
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

    # Render crisp 3x preview for visual inspection
    preview = Image.new('RGBA', (MAP_W * T, MAP_H * T), (59, 50, 72, 255))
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
    preview.resize((MAP_W * T * 3, MAP_H * T * 3), Image.NEAREST).save(
        PREVIEW_DIR / 'cafe-preview.png'
    )
    print(
        json.dumps({
            'map': str((OUT_DIR / MAP_FILE).relative_to(FRONTEND)),
            'size': [MAP_W, MAP_H],
            'tiles': len(atlas.keys),
            'collisionRects': len(collision_objects),
            'props': len(prop_objects),
        })
    )


if __name__ == '__main__':
    build()
