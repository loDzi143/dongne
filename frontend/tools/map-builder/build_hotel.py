#!/usr/bin/env python3
"""Builds the Dotori-dong hotel lobby for Tiled and the PixiJS renderer.

    python3 tools/map-builder/build_hotel.py       # from frontend/

Writes into src/assets/game/maps/hotel/:
    hotel.tmj                  Tiled map (JSON), 24x16 tiles of 16 px
    hotel-tiles.tsj/.png       16x16 tileset: stone floor, glass doors, reception, lounge, elevator
and a full-size preview to tools/map-builder/out/hotel-preview.png.

Same pipeline as build_cafe.py and build_store.py. The plan is a hotel lobby, not a copy of
either: glass doors at the bottom, a long reception desk across the back, a lounge on the left,
a carpet down the middle, and a closed elevator on the right. The elevator is scenery only.

Requires Python 3.9+ and Pillow. Output is deterministic.
"""

from __future__ import annotations

import json
import math
import sys
from collections import deque
from pathlib import Path
from typing import Dict, List, Optional, Sequence, Tuple

from PIL import Image

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

import hangul as HG  # noqa: E402
import palette as P  # noqa: E402
from canvas import Canvas, hex_color as h, with_alpha  # noqa: E402

T = 16
MAP_W, MAP_H = 24, 16
ATLAS_COLS = 16

FRONTEND = HERE.parent.parent
OUT_DIR = FRONTEND / 'src' / 'assets' / 'game' / 'maps' / 'hotel'
PREVIEW_DIR = HERE / 'out'

MAP_FILE = 'hotel.tmj'
TILESET_FILE = 'hotel-tiles.tsj'
TILESET_IMAGE = 'hotel-tiles.png'

# Warm limestone, oak, navy and brass — a small modern Korean hotel, not the cafe or the store.
CEILING = h('#3a342c')
PLASTER = h('#f7f2e8')
PLASTER_SHADE = h('#e6ddd0')
STONE = h('#e3d7c6')
STONE_B = h('#d9ccb8')
STONE_C = h('#efe6d8')
STONE_L = h('#f6f0e4')
GROUT = h('#c9bba6')
WOOD = h('#b8895a')
WOOD_L = h('#e0b888')
WOOD_DARK = h('#6b4630')
WOOD_PANEL = h('#c9a06e')
WAINSCOT = h('#8d6846')
NAVY = h('#2f4e8a')
NAVY_D = h('#1d3360')
BRASS = h('#d4a84b')
BRASS_D = h('#9a7428')
BRASS_L = h('#f2d78a')
SOFA = h('#8ea492')
SOFA_BACK = h('#76907c')
SOFA_DARK = h('#56725c')
PILLOW = h('#f4efe4')
PILLOW_B = h('#e4c4ae')
CARPET = h('#f0e2cb')
CARPET_EDGE = h('#d8c2a2')
CARPET_MED = h('#3f63a8')
RUG = h('#e5efe6')
RUG_EDGE = h('#6d8b74')
MAT = h('#3e4858')
MAT_STRIPE = h('#c9b48a')
LEAF = h('#3c8c5e')
LEAF_D = h('#2a6844')
LEAF_L = h('#7dbe78')
SKY = h('#c5dde8')
SKY_DEEP = h('#8fb4c6')
CITY = h('#7f97a6')
FRAME = h('#f4efe6')
FRAME_DARK = h('#2e2a28')
METAL = h('#d5dbe2')
METAL_D = h('#6a7280')
METAL_L = h('#f4f7fa')
DOOR = h('#d7dee6')
DOOR_B = h('#c5ced8')
GLASS = h('#d4eaf2')
GLASS_HI = h('#ffffff', 170)
SUN = h('#ffe6a8', 46)
POT = h('#c4a06a')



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


def draw_hangul_plaque(c: Canvas, cx: int, y: int, word: str, ink: Tuple[int, int, int, int]) -> None:
    """Brass-edged plate centred on cx, lettered with the shared Galmuri bitmaps."""
    tw = HG.text_width(word)
    pad = 4
    pw, ph = tw + pad * 2, HG.HEIGHT + 6
    x = cx - pw // 2
    c.rect(x, y, pw, ph, h('#f8f3e8'))
    c.frame(x, y, pw, ph, BRASS)
    c.frame(x + 1, y + 1, pw - 2, ph - 2, BRASS_L)
    for gy, row in enumerate(HG.text_mask(word)):
        for k, on in enumerate(row):
            if on:
                c.set(x + pad + k, y + 3 + gy, ink)


def draw_window(c: Canvas, x: int, y: int, w: int, height: int) -> None:
    """A mullioned window with a pale city skyline, used on the far wall and the street front."""
    c.rect(x, y, w, height, FRAME)
    c.frame(x, y, w, height, WOOD_DARK)
    c.rect(x + 2, y + 2, w - 4, height - 4, SKY)
    c.rect(x + 2, y + 2 + height // 2, w - 4, height - 4 - height // 2, SKY_DEEP)
    mid = x + w // 2
    c.vline(mid, y, height, WOOD_DARK)
    if w > 36:
        c.vline(x + w // 4, y, height, WOOD)
        c.vline(x + 3 * w // 4, y, height, WOOD)
    c.hline(x + 3, y + 3, max(4, w // 5), GLASS_HI)
    # Distant roofs along the sill.
    sill = y + height - 6
    c.rect(x + 4, sill, 5, 4, CITY)
    c.rect(x + 11, sill - 3, 4, 7, h('#6d8696'))
    if w > 40:
        c.rect(x + w - 16, sill, 7, 4, CITY)
        c.rect(x + w - 24, sill - 2, 5, 6, h('#9aafbc'))


def draw_clock(c: Canvas, x: int, y: int) -> None:
    c.ellipse(x + 5, y + 5, 5, 5, FRAME)
    c.ellipse(x + 5, y + 5, 4, 4, h('#f8f3e8'))
    c.frame(x + 1, y + 1, 9, 9, WOOD_DARK)
    c.set(x + 5, y + 5, NAVY)
    c.vline(x + 5, y + 3, 3, NAVY)
    c.hline(x + 5, y + 5, 3, NAVY_D)


def draw_sconce(c: Canvas, x: int, y: int) -> None:
    c.rect(x, y, 3, 2, BRASS_D)
    c.rect(x - 1, y + 2, 5, 2, BRASS)
    c.set(x + 1, y + 4, h('#ffe7a8'))
    c.set(x, y + 4, h('#fff4cc', 180))
    c.set(x + 2, y + 4, h('#fff4cc', 180))


# -- ground ----------------------------------------------------------------------------------


def draw_ground() -> Canvas:
    """Limestone slabs, a lounge rug, a centre carpet and the mat inside the glass doors."""
    W, H = MAP_W * T, MAP_H * T
    c = Canvas(W, H, CEILING)
    fx, fy, fw, fh = T, 2 * T, 22 * T, 13 * T
    tones = (STONE, STONE_B, STONE_C, STONE_L)
    for ty in range(fy, fy + fh, T):
        for tx in range(fx, fx + fw, T):
            tone = tones[((tx // T) * 3 + (ty // T) * 5) % 4]
            c.rect(tx, ty, T, T, tone)
            c.hline(tx, ty + T - 1, T, GROUT)
            c.vline(tx + T - 1, ty, T, GROUT)
            # A faint vein so the slabs are not flat fills.
            if ((tx // T) + (ty // T)) % 2 == 0:
                c.hline(tx + 3, ty + 6, 8, with_alpha(GROUT, 90))

    c.frame(fx + 2, fy + 2, fw - 4, fh - 4, WOOD)
    c.frame(fx + 4, fy + 4, fw - 8, fh - 8, WOOD_L)

    # Lounge rug under the sofas (cols 2–8, rows 6–12).
    rx, ry, rw, rh = 2 * T + 2, 6 * T + 2, 7 * T - 4, 6 * T - 2
    c.rect(rx, ry, rw, rh, RUG)
    c.frame(rx, ry, rw, rh, RUG_EDGE)
    c.frame(rx + 2, ry + 2, rw - 4, rh - 4, h('#f7fbf6'))

    # Centre carpet (cols 10–14, rows 5–12) with a navy medallion.
    cx, cy, cw, ch = 10 * T, 5 * T, 5 * T, 8 * T
    c.rect(cx, cy, cw, ch, CARPET)
    c.frame(cx, cy, cw, ch, NAVY)
    c.frame(cx + 3, cy + 3, cw - 6, ch - 6, BRASS)
    c.frame(cx + 5, cy + 5, cw - 10, ch - 10, CARPET_EDGE)
    mx, my = cx + cw // 2, cy + ch // 2
    c.ellipse(mx, my, 12, 16, CARPET_MED)
    c.ellipse(mx, my, 6, 8, BRASS)
    c.ellipse(mx, my, 2, 3, h('#f8f3e8'))

    # Runner from the carpet to the doors.
    c.rect(11 * T + 4, 13 * T, 2 * T - 8, T + 6, CARPET)
    c.frame(11 * T + 4, 13 * T, 2 * T - 8, T + 6, BRASS_D)

    # Daylight under the back windows.
    c.rect(T + 6, 2 * T, 3 * T - 4, 2 * T, SUN)
    c.rect(15 * T + 2, 2 * T, 4 * T, 2 * T, SUN)

    # Welcome mat on row 14, in front of the automatic doors (cols 10–13).
    mat_x, mat_y, mat_w, mat_h = 10 * T + 6, 14 * T + 2, 4 * T - 12, T - 4
    c.rect(mat_x, mat_y, mat_w, mat_h, MAT)
    c.frame(mat_x, mat_y, mat_w, mat_h, BRASS)
    c.hline(mat_x + 3, mat_y + 4, mat_w - 6, MAT_STRIPE)
    c.hline(mat_x + 3, mat_y + 8, mat_w - 6, MAT_STRIPE)

    c.rect(fx, fy, fw, 3, with_alpha(P.OUTLINE, 42))
    c.rect(fx, fy, 2, fh, with_alpha(P.OUTLINE, 28))
    c.rect(fx + fw - 2, fy, 2, fh, with_alpha(P.OUTLINE, 28))
    return c


# -- architecture ----------------------------------------------------------------------------


def draw_back() -> Canvas:
    """Far wall: windows, a wood feature wall with the Reception plaque, elevator header."""
    W, H = MAP_W * T, 2 * T
    c = Canvas(W, H, CEILING)
    c.rect(0, 0, W, 4, CEILING)
    c.hline(0, 4, W, WOOD_DARK)
    c.rect(0, 5, W, 20, PLASTER)
    c.rect(0, 24, W, 8, WAINSCOT)
    c.hline(0, 24, W, WOOD_L)
    c.hline(0, 31, W, WOOD_DARK)

    # Windows left of the desk (cols 1–3) and between the desk and the elevator (cols 15–19).
    draw_window(c, 18, 7, 46, 16)
    draw_window(c, 246, 7, 70, 16)
    draw_sconce(c, 12, 10)
    draw_sconce(c, 232, 10)

    # Wood feature wall behind the desk.
    c.rect(68, 6, 174, 18, WOOD_PANEL)
    c.frame(68, 6, 174, 18, WOOD_DARK)
    for x in range(80, 234, 14):
        c.vline(x, 7, 16, WOOD_DARK)
    # A small landscape left of the sign, a clock to the right.
    c.rect(76, 9, 28, 12, h('#f8f3e8'))
    c.frame(76, 9, 28, 12, WOOD_DARK)
    c.rect(78, 11, 24, 6, SKY)
    c.rect(78, 16, 24, 3, h('#7d9a72'))
    c.ellipse(90, 13, 3, 3, h('#f2d78a'))
    draw_clock(c, 196, 9)

    draw_hangul_plaque(c, 152, 6, '프런트', NAVY)

    # Elevator lintel and floor indicator, continuing into the shaft below.
    c.rect(320, 5, 48, 26, h('#4a5148'))
    c.frame(320, 5, 48, 26, BRASS)
    c.rect(334, 10, 20, 14, h('#142033'))
    c.frame(334, 10, 20, 14, BRASS_D)
    c.vline(343, 13, 9, h('#9fe3c0'))
    c.vline(344, 13, 9, h('#9fe3c0'))
    c.set(342, 14, h('#9fe3c0'))
    # Up chevron above the digit.
    c.set(343, 8, BRASS_L)
    c.set(342, 9, BRASS_L)
    c.set(344, 9, BRASS_L)
    return c


def draw_side(side: str) -> Canvas:
    """Interior pier: plaster, a sconce and one framed picture."""
    c = Canvas(T, 13 * T, CEILING)
    face_x = T - 6 if side == 'left' else 0
    c.rect(face_x, 0, 6, c.h, PLASTER)
    c.vline(T - 1 if side == 'left' else 0, 0, c.h, P.OUTLINE)
    c.rect(face_x, c.h - 10, 6, 10, WAINSCOT)
    c.hline(face_x, c.h - 10, 6, WOOD_L)
    for sy in (T + 4, 7 * T):
        c.rect(face_x + 1, sy, 4, 2, BRASS_D)
        c.rect(face_x, sy + 2, 6, 2, BRASS)
        c.set(face_x + 2, sy + 4, h('#ffe7a8'))
    py = 4 * T
    c.rect(face_x, py, 6, 26, h('#f8f3e8'))
    c.frame(face_x, py, 6, 26, WOOD_DARK)
    c.rect(face_x + 1, py + 3, 4, 12, SKY)
    c.rect(face_x + 1, py + 14, 4, 6, h('#c47a58'))
    c.set(face_x + 2, py + 8, h('#f2d78a'))
    return c


def draw_front() -> Canvas:
    """Street wall with side windows and a four-tile automatic glass door."""
    W = MAP_W * T
    c = Canvas(W, T, CEILING)
    c.rect(0, 0, W, T, PLASTER)
    c.rect(0, 10, W, 6, WAINSCOT)
    c.hline(0, 10, W, WOOD_L)
    draw_window(c, 2 * T + 4, 1, 4 * T - 8, 14)
    draw_window(c, 18 * T + 2, 1, 4 * T - 6, 14)

    dx, dw = 10 * T, 4 * T
    c.rect(dx - 3, 0, dw + 6, T, FRAME_DARK)
    c.frame(dx - 3, 0, dw + 6, T, BRASS)
    c.rect(dx + 22, 1, 20, 3, h('#141820'))
    c.set(dx + dw // 2, 2, h('#7dcea0'))
    leaf = dw // 2 - 4
    c.rect(dx + 2, 5, leaf, T - 6, GLASS)
    c.rect(dx + dw // 2 + 2, 5, leaf, T - 6, h('#c5e0ec'))
    c.vline(dx + dw // 2, 4, T - 4, METAL_L)
    c.hline(dx + dw // 2 - 5, 10, 3, BRASS)
    c.hline(dx + dw // 2 + 2, 10, 3, BRASS)
    c.hline(dx + 6, 6, 14, GLASS_HI)
    c.hline(dx + dw // 2 + 8, 6, 14, GLASS_HI)
    return c


def draw_door_hood() -> Canvas:
    """Upper jamb of the automatic doors. The centre stays glassy so the mat still reads."""
    c = Canvas(4 * T, T)
    c.rect(0, 0, 4, T, FRAME_DARK)
    c.rect(4 * T - 4, 0, 4, T, FRAME_DARK)
    c.hline(0, 0, 4 * T, BRASS)
    c.hline(0, 1, 4 * T, FRAME_DARK)
    c.rect(22, 2, 20, 3, h('#141820'))
    c.set(32, 3, h('#e05050'))
    c.rect(6, 6, 22, 10, h('#d5eef5', 85))
    c.rect(36, 6, 22, 10, h('#c5e4ef', 85))
    return c


# -- furniture -------------------------------------------------------------------------------


def draw_sill() -> Canvas:
    """Planter ledge under the left windows. Closes the staff side of the desk."""
    c = Canvas(3 * T, T)
    c.rect(0, 8, 3 * T, 8, h('#d9d3c8'))
    c.hline(0, 8, 3 * T, STONE_L)
    c.hline(0, 15, 3 * T, h('#b7ab9b'))
    for x in (4, 20, 36):
        c.rect(x + 2, 9, 5, 4, POT)
        c.ellipse(x + 4, 6, 6, 4, LEAF)
        c.ellipse(x + 2, 7, 3, 2, LEAF_D)
        c.set(x + 6, 5, h('#f2d78a'))
    return c


def draw_console() -> Canvas:
    """Low table under the right-hand windows: vase, brochures, a lamp."""
    c = Canvas(5 * T, T)
    c.rect(0, 8, 5 * T, 8, WOOD)
    c.hline(0, 8, 5 * T, WOOD_L)
    c.hline(0, 15, 5 * T, WOOD_DARK)
    c.rect(8, 4, 6, 6, h('#f7f4ee'))
    c.ellipse(11, 3, 5, 3, LEAF)
    c.ellipse(9, 4, 3, 2, LEAF_L)
    c.rect(28, 5, 5, 6, h('#f8f3e8'))
    c.rect(34, 5, 5, 6, NAVY)
    c.rect(40, 5, 5, 6, h('#c45c4a'))
    c.rect(62, 7, 3, 4, BRASS_D)
    c.ellipse(63, 5, 4, 3, h('#ffe7a8'))
    return c


def draw_desk_back() -> Canvas:
    """Counter top behind 이민호: monitor, phone, papers, bell, key cards."""
    c = Canvas(11 * T, T)
    c.rect(0, 1, 11 * T, 14, WOOD_L)
    c.hline(0, 1, 11 * T, h('#f0d2a4'))
    c.hline(0, 14, 11 * T, WOOD_DARK)
    # Papers and the phone, left of where he stands.
    c.rect(16, 4, 14, 9, h('#f8f3e8'))
    c.hline(18, 6, 10, GROUT)
    c.hline(18, 8, 8, GROUT)
    c.hline(18, 10, 9, GROUT)
    c.rect(26, 3, 10, 8, h('#fffdf8'))
    c.rect(40, 6, 12, 7, h('#2c3144'))
    c.rect(42, 7, 7, 4, NAVY)
    c.set(50, 8, h('#7dcea0'))
    c.rect(58, 7, 10, 6, NAVY)
    c.hline(60, 9, 6, BRASS)
    # Monitor and keyboard to his right, so his sprite does not cover them.
    c.rect(108, 0, 18, 11, h('#243044'))
    c.rect(110, 1, 14, 8, h('#b7dff0'))
    c.hline(111, 2, 8, GLASS_HI)
    c.rect(114, 11, 6, 2, METAL_D)
    c.rect(104, 13, 22, 2, h('#d9d3c6'))
    # Service bell and a small vase at the far end.
    c.ellipse(146, 8, 6, 4, BRASS)
    c.rect(143, 11, 7, 2, BRASS_D)
    c.vline(146, 4, 3, BRASS_D)
    c.set(146, 4, BRASS_L)
    c.rect(162, 6, 6, 7, h('#f7f4ee'))
    c.ellipse(165, 4, 4, 3, LEAF)
    return c


def draw_desk_front() -> Canvas:
    """Guest side of the desk. A light stone face, so the navy uniform stays readable."""
    c = Canvas(11 * T, T)
    c.rect(0, 0, 11 * T, T, h('#f3eadc'))
    c.rect(0, 0, 11 * T, 3, WOOD)
    c.hline(0, 3, 11 * T, WOOD_DARK)
    c.rect(0, 12, 11 * T, 2, NAVY)
    c.rect(0, 14, 11 * T, 2, WOOD_DARK)
    for x in (56, 104, 152):
        c.vline(x, 4, 8, h('#e4d7c4'))
    c.set(164, 7, BRASS)
    c.set(163, 8, BRASS)
    c.set(165, 8, BRASS)
    c.set(164, 9, BRASS)
    return c


def draw_elevator() -> Canvas:
    """Closed elevator: stone frame, two doors, call panel, threshold. Not a door you can use."""
    c = Canvas(3 * T, 5 * T)
    c.rect(0, 0, 3 * T, 5 * T, h('#4e564e'))
    c.frame(0, 0, 3 * T, 5 * T, BRASS)
    c.rect(3, 2, 42, 74, METAL_D)
    # Door leaves.
    c.rect(5, 4, 18, 66, DOOR)
    c.rect(25, 4, 18, 66, DOOR_B)
    c.vline(23, 4, 66, METAL_L)
    c.vline(24, 4, 66, METAL_D)
    c.vline(8, 8, 56, h('#eef3f7'))
    c.vline(39, 8, 56, h('#b7c0ca'))
    # Call panel on the right jamb.
    c.rect(43, 28, 4, 22, h('#1c2430'))
    c.frame(43, 28, 4, 22, BRASS)
    c.set(44, 32, BRASS_L)
    c.hline(44, 33, 2, BRASS_L)
    c.set(45, 36, h('#7dcea0'))
    c.set(44, 42, METAL)
    c.hline(44, 43, 2, METAL)
    # Threshold.
    c.rect(5, 70, 38, 6, h('#2a2e30'))
    c.hline(7, 71, 34, BRASS)
    c.hline(7, 74, 34, METAL_D)
    return c


def draw_sofa() -> Canvas:
    c = Canvas(5 * T, 2 * T)
    c.rect(2, 1, 76, 14, SOFA_BACK)
    c.frame(2, 1, 76, 14, SOFA_DARK)
    c.rect(4, 15, 72, 12, SOFA)
    c.vline(28, 16, 10, SOFA_DARK)
    c.vline(52, 16, 10, SOFA_DARK)
    c.rect(8, 4, 8, 8, PILLOW)
    c.rect(62, 4, 8, 8, PILLOW_B)
    c.rect(6, 27, 4, 4, WOOD_DARK)
    c.rect(70, 27, 4, 4, WOOD_DARK)
    return c


def draw_chair() -> Canvas:
    c = Canvas(2 * T, 2 * T)
    c.ellipse(16, 8, 12, 8, SOFA_BACK)
    c.frame(6, 2, 20, 12, SOFA_DARK)
    c.rect(6, 14, 20, 12, SOFA)
    c.rect(9, 4, 6, 7, PILLOW)
    c.rect(7, 26, 3, 4, WOOD_DARK)
    c.rect(22, 26, 3, 4, WOOD_DARK)
    return c


def draw_loveseat() -> Canvas:
    """Two-seat sofa facing the carpet, back against the right side of the seat."""
    c = Canvas(3 * T, 2 * T)
    c.rect(32, 2, 14, 28, SOFA_BACK)
    c.frame(32, 2, 14, 28, SOFA_DARK)
    c.rect(4, 4, 28, 22, SOFA)
    c.vline(18, 6, 18, SOFA_DARK)
    c.rect(6, 6, 8, 8, PILLOW)
    c.rect(8, 26, 3, 4, WOOD_DARK)
    c.rect(24, 26, 3, 4, WOOD_DARK)
    return c


def draw_table() -> Canvas:
    c = Canvas(2 * T, T)
    c.rect(1, 2, 30, 11, WOOD_L)
    c.frame(1, 2, 30, 11, WOOD_DARK)
    c.rect(4, 4, 9, 7, h('#f8f3e8'))
    c.hline(5, 6, 7, NAVY)
    c.hline(5, 8, 5, h('#c45c4a'))
    c.rect(16, 5, 9, 6, h('#3f63a8'))
    c.hline(18, 7, 5, h('#f8f3e8'))
    c.rect(3, 13, 3, 3, WOOD_DARK)
    c.rect(26, 13, 3, 3, WOOD_DARK)
    return c


def draw_plant() -> Canvas:
    c = Canvas(T, T)
    c.rect(5, 10, 6, 5, POT)
    c.frame(5, 10, 6, 5, WOOD_DARK)
    c.ellipse(8, 7, 6, 5, LEAF)
    c.ellipse(5, 8, 3, 3, LEAF_D)
    c.ellipse(11, 6, 3, 3, LEAF_L)
    c.set(8, 4, h('#f2d78a'))
    c.set(6, 6, h('#f4c2c8'))
    return c


def draw_directory() -> Canvas:
    """A standing lobby directory. It is a sign, not a control."""
    c = Canvas(T, T)
    c.vline(7, 10, 5, METAL_D)
    c.vline(8, 10, 5, METAL_D)
    c.rect(2, 1, 12, 10, h('#f8f3e8'))
    c.frame(2, 1, 12, 10, NAVY)
    c.hline(4, 3, 8, NAVY)
    c.hline(4, 5, 5, BRASS_D)
    c.hline(4, 7, 6, h('#6d8b74'))
    c.set(6, 8, h('#c45c4a'))
    return c


def draw_luggage() -> Canvas:
    c = Canvas(2 * T, T)
    c.hline(2, 12, 28, METAL)
    c.vline(4, 7, 6, METAL_D)
    c.vline(27, 7, 6, METAL_D)
    c.rect(6, 2, 9, 10, NAVY)
    c.frame(6, 2, 9, 10, NAVY_D)
    c.hline(8, 6, 5, BRASS)
    c.rect(17, 4, 9, 8, WOOD)
    c.frame(17, 4, 9, 8, WOOD_DARK)
    c.set(5, 14, h('#2a2e30'))
    c.set(27, 14, h('#2a2e30'))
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
        solid: Sequence[Tuple[int, int]],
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
        base_row=1,
        solid=[(x, y) for y in range(2) for x in range(MAP_W)],
    )
    place_deco(
        'left_wall',
        draw_side('left'),
        0,
        2,
        base_row=14,
        solid=[(0, y) for y in range(13)],
    )
    place_deco(
        'right_wall',
        draw_side('right'),
        MAP_W - 1,
        2,
        base_row=14,
        solid=[(0, y) for y in range(13)],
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

    # Row 2 is the staff side: planter, counter top, window console. Guests stay in front of it.
    # The desk front is split so 이민호 (feet on row 3) draws over the counter top and behind the lip.
    place_deco(
        'window_sill',
        draw_sill(),
        1,
        2,
        base_row=2,
        solid=[(x, 0) for x in range(3)],
    )
    place_deco(
        'reception_back',
        draw_desk_back(),
        4,
        2,
        base_row=2,
        solid=[(x, 0) for x in range(11)],
    )
    place_deco(
        'window_console',
        draw_console(),
        15,
        2,
        base_row=2,
        solid=[(x, 0) for x in range(5)],
    )
    place_deco(
        'reception_front',
        draw_desk_front(),
        4,
        3,
        base_row=3,
        solid=[(x, 0) for x in range(11)],
    )
    place_deco(
        'elevator',
        draw_elevator(),
        20,
        2,
        base_row=6,
        solid=[(x, y) for y in range(5) for x in range(3)],
    )

    place_deco(
        'sofa',
        draw_sofa(),
        2,
        6,
        base_row=7,
        solid=[(x, y) for y in range(2) for x in range(5)],
    )
    place_deco('plant_lounge', draw_plant(), 8, 6, base_row=6, solid=[(0, 0)])
    place_deco(
        'loveseat',
        draw_loveseat(),
        15,
        8,
        base_row=9,
        solid=[(x, y) for y in range(2) for x in range(3)],
    )
    place_deco(
        'coffee_table',
        draw_table(),
        3,
        9,
        base_row=9,
        solid=[(0, 0), (1, 0)],
    )
    place_deco(
        'armchair_left',
        draw_chair(),
        2,
        10,
        base_row=11,
        solid=[(x, y) for y in range(2) for x in range(2)],
    )
    place_deco(
        'armchair_right',
        draw_chair(),
        6,
        10,
        base_row=11,
        solid=[(x, y) for y in range(2) for x in range(2)],
    )
    place_deco('directory', draw_directory(), 17, 12, base_row=12, solid=[(0, 0)])
    place_deco('plant_entry', draw_plant(), 2, 13, base_row=13, solid=[(0, 0)])
    place_deco('plant_corner', draw_plant(), 22, 12, base_row=12, solid=[(0, 0)])
    place_deco(
        'luggage',
        draw_luggage(),
        20,
        13,
        base_row=13,
        solid=[(0, 0), (1, 0)],
    )

    # Spawn, the mat, the desk front, the elevator approach, and a way through the lounge.
    required_open = (
        (11, 13), (12, 13), (11, 14), (12, 14),
        (9, 4), (4, 4), (16, 4), (19, 3), (19, 5),
        (5, 8), (5, 12), (8, 10), (12, 8), (14, 10), (18, 12),
    )
    for cx, cy in required_open:
        if blocked[cy][cx]:
            raise SystemExit(f'required walkable cell ({cx},{cy}) is blocked')

    required_solid = (
        (0, 4), (23, 8), (9, 2), (9, 3), (2, 2), (17, 2),
        (21, 4), (21, 6), (4, 7), (3, 9), (3, 11), (7, 11),
        (16, 8), (17, 12), (20, 13), (8, 6),
    )
    for cx, cy in required_solid:
        if not blocked[cy][cx]:
            raise SystemExit(f'required solid cell ({cx},{cy}) is open')

    def reaches(start: Tuple[int, int], goal: Tuple[int, int]) -> bool:
        seen = {start}
        queue = deque([start])
        while queue:
            x, y = queue.popleft()
            if (x, y) == goal:
                return True
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                nxt = (x + dx, y + dy)
                nx, ny = nxt
                if nxt in seen or not (0 <= nx < MAP_W and 0 <= ny < MAP_H) or blocked[ny][nx]:
                    continue
                seen.add(nxt)
                queue.append(nxt)
        return False

    spawn_cell = (12, 13)
    for goal in ((9, 4), (19, 5), (5, 8), (12, 14), (14, 11), (7, 12)):
        if not reaches(spawn_cell, goal):
            raise SystemExit(f'no path from spawn to {goal}')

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

    # The only interactive object is the street door. The elevator is a prop, not an exit.
    interactive_objects = [
        {
            'id': next_id,
            'name': 'exit',
            'type': 'exit',
            'x': 10 * T,
            'y': 14 * T,
            'width': 4 * T,
            'height': 2 * T,
            'rotation': 0,
            'visible': True,
            'properties': [
                {'name': 'exitId', 'type': 'string', 'value': 'hotel-exit'},
                {'name': 'targetLocation', 'type': 'string', 'value': 'town'},
                {'name': 'approachX', 'type': 'int', 'value': 12 * T},
                {'name': 'approachY', 'type': 'int', 'value': 14 * T + 11},
                {'name': 'triggerX', 'type': 'int', 'value': 10 * T + 4},
                {'name': 'triggerY', 'type': 'int', 'value': 14 * T + 4},
                {'name': 'triggerW', 'type': 'int', 'value': 4 * T - 8},
                {'name': 'triggerH', 'type': 'int', 'value': 12},
            ],
        },
        {
            'id': next_id + 1,
            'name': 'player-spawn',
            'type': 'spawn',
            'x': 12 * T,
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
            'name': 'shop-window',
            'type': 'feature',
            'x': 20,
            'y': 8,
            'width': 42,
            'height': 14,
            'rotation': 0,
            'visible': True,
            'properties': [{'name': 'building', 'type': 'string', 'value': 'hotel'}],
        },
        {
            'id': next_id + 1,
            'name': 'shop-window',
            'type': 'feature',
            'x': 248,
            'y': 8,
            'width': 66,
            'height': 14,
            'rotation': 0,
            'visible': True,
            'properties': [{'name': 'building', 'type': 'string', 'value': 'hotel'}],
        },
    ]
    next_id += 2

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
        'backgroundcolor': '#3a342c',
        'nextlayerid': 7,
        'nextobjectid': next_id,
        'properties': [
            {'name': 'nameKo', 'type': 'string', 'value': '호텔'},
            {'name': 'nameEn', 'type': 'string', 'value': 'Hotel'},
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
        'name': 'hotel-tiles',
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

    preview = Image.new('RGBA', (MAP_W * T, MAP_H * T), (58, 52, 44, 255))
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
    preview.resize((MAP_W * T * 4, MAP_H * T * 4), Image.NEAREST).save(PREVIEW_DIR / 'hotel-preview.png')

    debug = preview.copy()
    px = debug.load()
    assert px is not None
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
    debug.resize((MAP_W * T * 3, MAP_H * T * 3), Image.NEAREST).save(PREVIEW_DIR / 'hotel-collision.png')

    print(json.dumps({
        'map': str((OUT_DIR / MAP_FILE).relative_to(FRONTEND)),
        'size': [MAP_W, MAP_H],
        'tiles': len(atlas.keys),
        'collisionRects': len(collision_objects),
        'props': len(prop_objects),
    }))


if __name__ == '__main__':
    build()
