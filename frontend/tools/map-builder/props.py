"""Street furniture and small props, drawn to the Kenney RPG Urban Pack scale and palette.

Props are drawn as one image of whole tiles and sliced into 16x16 tiles for Tiled. Stamps
from the Kenney sheet are referenced by tile index (27 columns, packed, no spacing).
"""

from __future__ import annotations

import random
from dataclasses import dataclass, field
from typing import Callable, Dict, List, Optional, Sequence, Tuple

import palette as P
from pathlib import Path

from PIL import Image

from canvas import Canvas, Color, hex_color as h, mix

T = 16


@dataclass
class Stamp:
    """A multi-tile prop. `cells[row][col]` is a tile key or None; `solid` lists blocked cells."""

    name: str
    cells: List[List[Optional[str]]]
    layer: str  # 'Nature' or 'Decorations'
    solid: List[Tuple[int, int]] = field(default_factory=list)

    @property
    def w(self) -> int:
        return len(self.cells[0])

    @property
    def h(self) -> int:
        return len(self.cells)


# -- custom drawings --------------------------------------------------------------------------


def utility_pole() -> Canvas:
    """Concrete utility pole (전봇대): crossarm with insulators, transformer, posters, guard."""
    c = Canvas(T, 3 * T)
    # shaft
    c.rect(7, 4, 3, 44 - 4, P.CONCRETE_LIGHT)
    c.vline(9, 4, 40, P.CONCRETE_DARK)
    c.vline(7, 4, 40, P.FRAME)
    # crossarm and insulators
    c.rect(1, 6, 15, 2, P.METAL_DARK)
    c.hline(1, 6, 15, P.METAL)
    for x in (2, 5, 12, 14):
        c.rect(x, 4, 1, 2, P.FLOWER_WHITE)
    # transformer drum
    c.rect(10, 12, 5, 8, P.METAL)
    c.vline(14, 12, 8, P.METAL_DARK)
    c.hline(10, 12, 5, P.METAL_LIGHT)
    c.hline(10, 16, 5, P.METAL_DARK)
    # step bolts
    for y in range(22, 36, 3):
        c.set(6 if (y // 3) % 2 else 10, y, P.METAL_DARK)
    # torn posters and the yellow-black guard at the bottom
    c.rect(7, 30, 3, 4, P.FLOWER_YELLOW)
    c.set(8, 31, P.FLOWER_RED)
    for y in range(40, 45):
        c.hline(7, y, 3, P.FLOWER_YELLOW if y % 2 else P.OUTLINE)
    c.outline(P.OUTLINE)
    c.hline(10, 45, 4, P.SHADOW)
    return c


def tub_planter(variant: int) -> Canvas:
    """Rubber tub (고무대야) of green onions or lettuce - every alley has a few."""
    c = Canvas(T, T)
    rng = random.Random(f'tub{variant}')
    tub = [h('#c8343c'), h('#2f6fb3'), h('#3d3852')][variant % 3]
    c.ellipse(8, 11, 7, 4, mix(tub, P.OUTLINE, 0.25))
    c.rect(2, 9, 12, 5, tub)
    c.ellipse(8, 9, 6, 2.5, P.SOIL)
    for x in range(3, 14, 2):
        top = rng.randrange(1, 5)
        c.vline(x, top, 9 - top, P.LEAF if x % 4 else P.GRASS_LIGHT)
        c.set(x, top, P.LEAF_LIGHT)
    c.hline(2, 9, 12, mix(tub, P.FRAME, 0.35))
    c.outline(P.OUTLINE)
    c.hline(4, 15, 9, P.SHADOW)
    return c


def scooter() -> Canvas:
    """Delivery scooter with a red box on the back."""
    c = Canvas(T, T)
    c.ellipse(4, 12, 2.5, 2.5, P.OUTLINE)
    c.ellipse(12, 12, 2.5, 2.5, P.OUTLINE)
    c.set(4, 12, P.METAL)
    c.set(12, 12, P.METAL)
    c.rect(5, 8, 7, 3, P.FLOWER_WHITE)
    c.rect(3, 9, 3, 2, P.METAL_DARK)
    c.rect(11, 4, 2, 6, P.METAL_DARK)
    c.hline(10, 4, 4, P.OUTLINE_SOFT)
    c.rect(1, 3, 6, 5, P.SE_RED)
    c.hline(1, 3, 6, h('#f06a6f'))
    c.rect(3, 5, 2, 1, P.FLOWER_WHITE)
    c.outline(P.OUTLINE)
    c.hline(2, 15, 13, P.SHADOW)
    return c


def bicycle(color: Color) -> Canvas:
    c = Canvas(T, T)
    for cx in (4, 12):
        c.ellipse(cx, 11, 3.5, 3.5, P.OUTLINE)
        c.ellipse(cx, 11, 2.5, 2.5, (0, 0, 0, 0))
    canvas_clear_ring(c)
    c.line(4, 11, 8, 7, color)
    c.line(8, 7, 12, 11, color)
    c.line(8, 7, 7, 11, color)
    c.line(7, 11, 4, 11, color)
    c.hline(7, 6, 3, P.OUTLINE)
    c.line(11, 5, 12, 11, color)
    c.hline(10, 5, 3, P.OUTLINE)
    c.rect(3, 8, 3, 2, P.METAL)  # basket
    c.hline(3, 15, 11, P.SHADOW)
    return c


def canvas_clear_ring(c: Canvas) -> None:
    """Hollows out wheel discs drawn with ellipse so only the tyre ring stays."""
    for cx in (4, 12):
        for y in range(8, 14):
            for x in range(cx - 2, cx + 3):
                dx, dy = x + 0.5 - cx, y + 0.5 - 11
                if dx * dx + dy * dy < 5:
                    c.clear(x, y)
        c.set(cx, 11, P.METAL)


def cafe_table() -> Canvas:
    c = Canvas(T, T)
    for x in (1, 12):  # chairs
        c.rect(x, 6, 3, 6, P.WOOD_DARK)
        c.rect(x, 9, 3, 2, P.WOOD)
        c.vline(x, 11, 3, P.WOOD_DEEP)
        c.vline(x + 2, 11, 3, P.WOOD_DEEP)
    c.ellipse(8, 8, 4.5, 2.5, P.CAFE_WHITE)
    c.hline(5, 9, 7, P.CAFE_WHITE_DARK)
    c.vline(8, 10, 4, P.WOOD_DEEP)
    c.rect(6, 6, 2, 2, P.FLOWER_WHITE)  # cups
    c.set(10, 7, P.WOOD_LIGHT)
    c.outline(P.OUTLINE)
    c.hline(3, 14, 11, P.SHADOW)
    return c


def store_table() -> Canvas:
    """Convenience-store terrace: green plastic table, stools and a parasol (2 tiles tall)."""
    c = Canvas(T, 2 * T)
    # parasol canopy (upper tile), stripes in brand-neutral green and white
    for y in range(4, 12):
        half = 2 + (y - 4)
        for x in range(8 - half, 8 + half):
            if 0 <= x < T:
                c.set(x, y, P.SE_GREEN if ((x - 8) // 3) % 2 == 0 else P.FLOWER_WHITE)
    c.hline(0, 12, T, P.SE_GREEN_DARK)
    c.vline(8, 13, 13, P.METAL_DARK)
    # table and stools (lower tile)
    c.rect(2, 22, 12, 3, P.SE_GREEN)
    c.hline(2, 22, 12, h('#3fae6c'))
    c.vline(3, 25, 4, P.SE_GREEN_DARK)
    c.vline(12, 25, 4, P.SE_GREEN_DARK)
    for x in (0, 14):
        c.rect(x, 26, 2, 3, P.FLOWER_WHITE)
    c.rect(5, 20, 2, 2, P.FLOWER_YELLOW)  # ramen cup
    c.rect(9, 20, 1, 2, P.SE_GREEN)  # bottle
    c.outline(P.OUTLINE)
    c.hline(1, 30, 14, P.SHADOW)
    return c


def a_board() -> Canvas:
    c = Canvas(T, T)
    c.rect(4, 3, 8, 10, P.WOOD_DEEP)
    c.rect(5, 4, 6, 7, h('#2b2b2b'))
    c.hline(6, 5, 4, P.FLOWER_WHITE)
    c.hline(6, 7, 3, P.FLOWER_YELLOW)
    c.hline(6, 9, 4, P.FLOWER_PINK)
    c.vline(4, 13, 2, P.WOOD_DEEP)
    c.vline(11, 13, 2, P.WOOD_DEEP)
    c.outline(P.OUTLINE)
    c.hline(4, 15, 9, P.SHADOW)
    return c


def bench() -> Canvas:
    c = Canvas(2 * T, T)
    c.rect(2, 4, 28, 3, P.WOOD)
    c.hline(2, 4, 28, P.WOOD_LIGHT)
    c.rect(2, 8, 28, 3, P.WOOD)
    c.hline(2, 8, 28, P.WOOD_LIGHT)
    for x in (4, 26):
        c.rect(x, 7, 2, 7, P.METAL_DARK)
    c.outline(P.OUTLINE)
    c.hline(3, 14, 27, P.SHADOW)
    return c


def vending() -> Canvas:
    c = Canvas(T, 2 * T)
    c.rect(2, 6, 12, 24, P.SE_RED)
    c.hline(2, 6, 12, h('#f06a6f'))
    c.rect(3, 8, 10, 12, P.GLASS_LIGHT)
    for row in range(3):
        for col in range(4):
            c.rect(4 + col * 2 + (1 if col > 1 else 0), 9 + row * 4, 1, 3,
                   [P.FLOWER_YELLOW, P.SIGN_BLUE_LIGHT, P.SE_GREEN, P.FLOWER_PINK][(row + col) % 4])
    c.rect(3, 22, 6, 4, P.OUTLINE_SOFT)
    c.rect(10, 22, 3, 3, P.METAL_LIGHT)
    c.outline(P.OUTLINE)
    c.hline(3, 30, 12, P.SHADOW)
    return c


def recycling() -> Canvas:
    """Recycling corner: coloured bins and stacked white volume-rate trash bags."""
    c = Canvas(2 * T, T)
    for i, col in enumerate((P.SIGN_BLUE_LIGHT, P.FLOWER_YELLOW, P.SE_GREEN)):
        x = 1 + i * 7
        c.rect(x, 4, 6, 10, col)
        c.rect(x - 1, 3, 8, 2, mix(col, P.OUTLINE, 0.3))
        c.set(x + 2, 7, P.FLOWER_WHITE)
    for bx, by in ((23, 8), (27, 9), (25, 4)):
        c.ellipse(bx, by + 2, 3.5, 3, P.FLOWER_WHITE)
        c.set(bx, by - 1, P.FLOWER_YELLOW)
    c.outline(P.OUTLINE)
    c.hline(1, 15, 30, P.SHADOW)
    return c


def postbox() -> Canvas:
    """Red Korean post box (우체통)."""
    c = Canvas(T, T)
    c.rect(4, 3, 8, 11, P.SE_RED)
    c.ellipse(8, 3, 4, 2, h('#f06a6f'))
    c.rect(5, 6, 6, 1, P.OUTLINE)
    c.rect(6, 9, 4, 2, P.FLOWER_WHITE)
    c.outline(P.OUTLINE)
    c.hline(5, 15, 8, P.SHADOW)
    return c


def bollard() -> Canvas:
    c = Canvas(T, T)
    c.rect(6, 6, 4, 8, P.METAL_LIGHT)
    c.vline(9, 6, 8, P.METAL_DARK)
    c.ellipse(8, 6, 2, 1, P.FRAME)
    c.hline(6, 9, 4, P.FLOWER_YELLOW)
    c.outline(P.OUTLINE)
    c.hline(7, 14, 5, P.SHADOW)
    return c


def cone() -> Canvas:
    c = Canvas(T, T)
    for y in range(4, 13):
        half = 1 + (y - 4) // 3
        c.hline(8 - half, y, half * 2, P.SE_ORANGE if y not in (8, 9) else P.FLOWER_WHITE)
    c.rect(4, 13, 8, 2, P.SE_ORANGE)
    c.outline(P.OUTLINE)
    c.hline(5, 15, 8, P.SHADOW)
    return c


def street_sign() -> Canvas:
    """Blue street-name plate on a pole (도로명 표지판); lettering is abstract on purpose."""
    c = Canvas(T, 2 * T)
    c.rect(7, 8, 2, 23, P.METAL)
    c.vline(8, 8, 23, P.METAL_DARK)
    c.rect(1, 3, 14, 7, P.SIGN_BLUE)
    c.hline(1, 3, 14, P.SIGN_BLUE_LIGHT)
    c.rect(2, 5, 7, 1, P.FLOWER_WHITE)
    c.rect(2, 7, 4, 1, P.FLOWER_WHITE)
    c.rect(11, 5, 3, 3, P.FLOWER_WHITE)
    c.set(12, 6, P.SIGN_BLUE)
    c.outline(P.OUTLINE)
    c.hline(6, 31, 5, P.SHADOW)
    return c


def ped_signal() -> Canvas:
    """Pedestrian signal: two boxes (red man above, green man lit below)."""
    c = Canvas(T, 2 * T)
    c.rect(7, 12, 2, 19, P.METAL)
    c.vline(8, 12, 19, P.METAL_DARK)
    c.rect(4, 2, 8, 6, h('#2b2b33'))
    c.rect(4, 8, 8, 6, h('#2b2b33'))
    c.points([(7, 3), (8, 3), (7, 4), (8, 4), (6, 5), (9, 5), (7, 6), (8, 6)], h('#5a2a2e'))
    c.points([(7, 9), (8, 9), (7, 10), (8, 10), (6, 11), (9, 11), (6, 12), (9, 12)], h('#4ff0a0'))
    c.outline(P.OUTLINE)
    c.hline(6, 31, 5, P.SHADOW)
    return c


def bus_stop() -> Canvas:
    """Seoul bus shelter: blue roof, glass back panels, bench, route board (3x2 tiles)."""
    c = Canvas(3 * T, 2 * T)
    c.rect(1, 4, 46, 6, P.SIGN_BLUE)
    c.hline(1, 4, 46, P.SIGN_BLUE_LIGHT)
    c.hline(1, 9, 46, h('#163d7d'))
    c.rect(3, 10, 42, 15, P.GLASS_LIGHT)
    for x in range(3, 46, 14):
        c.vline(x, 10, 19, P.METAL_DARK)
    c.rect(3, 10, 42, 2, P.GLASS)
    # route board / LED arrival panel
    c.rect(32, 12, 11, 6, h('#1f1f29'))
    for x in range(33, 42, 2):
        c.set(x, 14, P.LAMP_LIGHT)
        c.set(x + 1, 16, h('#4ff0a0'))
    # map poster
    c.rect(6, 12, 8, 8, P.FLOWER_WHITE)
    c.rect(7, 13, 6, 6, h('#cfe6c8'))
    c.line(7, 18, 12, 13, P.SIGN_BLUE_LIGHT)
    # bench
    c.rect(16, 22, 14, 3, P.METAL)
    c.hline(16, 22, 14, P.METAL_LIGHT)
    c.vline(17, 25, 4, P.METAL_DARK)
    c.vline(28, 25, 4, P.METAL_DARK)
    c.outline(P.OUTLINE)
    c.hline(2, 30, 45, P.SHADOW)
    return c


def slide() -> Canvas:
    """Playground slide (2x2): platform, ladder, chute."""
    c = Canvas(2 * T, 2 * T)
    c.rect(4, 6, 10, 8, P.FLOWER_YELLOW)
    c.rect(4, 4, 10, 3, P.SE_RED)
    c.hline(4, 4, 10, h('#f06a6f'))
    for y in range(14, 28, 3):
        c.hline(5, y, 8, P.SIGN_BLUE_LIGHT)
    c.vline(5, 14, 14, P.SIGN_BLUE)
    c.vline(12, 14, 14, P.SIGN_BLUE)
    for i in range(16):
        c.rect(14 + i, 8 + i, 4, 3, P.SE_GREEN if i < 15 else P.SE_GREEN_DARK)
    c.outline(P.OUTLINE)
    c.hline(5, 29, 26, P.SHADOW)
    return c


def swing() -> Canvas:
    c = Canvas(2 * T, 2 * T)
    c.rect(1, 4, 30, 2, P.SE_RED)
    for x in (2, 29):
        c.rect(x, 6, 2, 22, P.SE_RED)
        c.vline(x + 1, 6, 22, h('#a01d26'))
    for sx in (8, 20):
        c.vline(sx, 6, 14, P.METAL_DARK)
        c.vline(sx + 4, 6, 14, P.METAL_DARK)
        c.rect(sx - 1, 20, 7, 2, P.FLOWER_YELLOW)
    c.outline(P.OUTLINE)
    c.hline(2, 29, 29, P.SHADOW)
    return c


def gym() -> Canvas:
    """Outdoor exercise equipment (야외 운동기구): a walker and a waist twister."""
    c = Canvas(2 * T, 2 * T)
    # walker
    c.rect(2, 8, 2, 20, P.FLOWER_YELLOW)
    c.rect(12, 8, 2, 20, P.FLOWER_YELLOW)
    c.rect(2, 7, 12, 2, P.SIGN_BLUE_LIGHT)
    c.line(5, 9, 4, 24, P.SIGN_BLUE)
    c.line(10, 9, 11, 24, P.SIGN_BLUE)
    c.rect(3, 24, 3, 2, P.METAL)
    c.rect(10, 24, 3, 2, P.METAL)
    # twister
    c.rect(22, 12, 2, 16, P.SIGN_BLUE_LIGHT)
    c.rect(18, 11, 10, 2, P.FLOWER_YELLOW)
    c.ellipse(23, 26, 5, 2, P.FLOWER_YELLOW)
    c.ellipse(23, 26, 3, 1, P.METAL)
    c.outline(P.OUTLINE)
    c.hline(2, 29, 28, P.SHADOW)
    return c


def flag_pole(color_a: Color, color_b: Color, taegeuk: bool = False) -> Canvas:
    """Flag pole (3 tiles tall) with a waving flag at the top."""
    c = Canvas(T, 3 * T)
    c.rect(1, 2, 2, 44, P.METAL_LIGHT)
    c.vline(2, 2, 44, P.METAL_DARK)
    c.rect(1, 0, 2, 2, P.HOTEL_GOLD)
    fx, fy, fw, fh = 3, 3, 13, 9
    for x in range(fw):
        wave = 1 if (x // 4) % 2 else 0
        for y in range(fh):
            col = color_a
            if not taegeuk and 3 <= y <= 5:
                col = color_b
            c.set(fx + x, fy + y + wave, col)
        c.set(fx + x, fy + fh + wave, mix(color_a, P.OUTLINE, 0.25))
    if taegeuk:
        # Korean flag: white field, red-over-blue circle, four black trigrams at the corners
        cx, cy = fx + 6, fy + 4
        c.rect(cx - 2, cy - 2, 4, 2, P.SE_RED)
        c.rect(cx - 2, cy, 4, 2, h('#2f5fb0'))
        c.set(cx - 3, cy - 1, P.SE_RED)
        c.set(cx + 2, cy, h('#2f5fb0'))
        for x, y in ((fx + 1, fy + 1), (fx + 10, fy + 2), (fx + 1, fy + 7), (fx + 10, fy + 8)):
            c.rect(x, y, 2, 1, P.OUTLINE)
            c.rect(x, y + 1, 2, 1, P.OUTLINE_SOFT)
    c.outline(P.OUTLINE)
    c.rect(0, 46, 5, 2, P.CONCRETE_DARK)
    c.hline(3, 47, 4, P.SHADOW)
    return c


def tree_pit() -> Canvas:
    """Cast-iron tree grate set into the sidewalk (drawn under a street tree)."""
    c = Canvas(T, T)
    c.rect(1, 1, 14, 14, P.METAL_DARK)
    c.rect(3, 3, 10, 10, P.SOIL_DARK)
    for i in range(1, 15, 3):
        c.vline(i, 1, 14, P.OUTLINE_SOFT)
    c.ellipse(8, 8, 3, 3, P.SOIL)
    return c


def bike_rack() -> Canvas:
    c = Canvas(2 * T, T)
    for x in range(3, 30, 6):
        c.rect(x, 6, 4, 8, P.METAL_LIGHT)
        c.rect(x + 1, 7, 2, 7, (0, 0, 0, 0))
    for x in range(3, 30, 6):
        for y in range(7, 14):
            c.clear(x + 1, y)
            c.clear(x + 2, y)
    c.outline(P.OUTLINE)
    c.hline(3, 14, 27, P.SHADOW)
    return c


def crates() -> Canvas:
    """Fruit crates outside a grocery: tangerines and apples."""
    c = Canvas(2 * T, T)
    for i, fruit in enumerate((P.SE_ORANGE, P.FLOWER_RED, P.FLOWER_YELLOW)):
        x = 1 + i * 10
        c.rect(x, 7, 9, 7, P.WOOD_LIGHT)
        c.hline(x, 10, 9, P.WOOD)
        for k in range(4):
            c.ellipse(x + 2 + k * 2, 6, 1.4, 1.4, fruit)
    c.outline(P.OUTLINE)
    c.hline(1, 15, 30, P.SHADOW)
    return c


def flower_pot_pair() -> Canvas:
    c = Canvas(T, T)
    for x, col in ((1, P.FLOWER_PINK), (9, P.FLOWER_YELLOW)):
        c.rect(x, 9, 6, 5, h('#c4673f'))
        c.hline(x, 9, 6, h('#d98a5f'))
        c.ellipse(x + 3, 6, 3.5, 3, P.LEAF)
        c.points([(x + 2, 5), (x + 4, 6), (x + 3, 4)], col)
    c.outline(P.OUTLINE)
    c.hline(1, 15, 14, P.SHADOW)
    return c


# -- Korean street kit: signs, bins, utilities -----------------------------------------------

DIGITS = {
    '3': ['###', '..#', '.##', '..#', '###'],
    '0': ['###', '#.#', '#.#', '#.#', '###'],
}


def _sign_pole(c: Canvas, x: int, top: int, bottom: int) -> None:
    c.rect(x, top, 2, bottom - top, P.METAL)
    c.vline(x + 1, top, bottom - top, P.METAL_DARK)


def speed_sign() -> Canvas:
    """Speed limit 30 (school zone): white disc, red ring, black digits."""
    c = Canvas(T, 2 * T)
    _sign_pole(c, 7, 12, 31)
    c.ellipse(8, 7, 6, 6, P.SE_RED)
    c.ellipse(8, 7, 4.2, 4.2, P.FLOWER_WHITE)
    for i, d in enumerate('30'):
        for y, row in enumerate(DIGITS[d]):
            for x, ch in enumerate(row):
                if ch == '#':
                    c.set(5 + i * 4 + x, 5 + y, P.OUTLINE)
    c.outline(P.OUTLINE)
    c.hline(6, 31, 5, P.SHADOW)
    return c


def school_zone_sign() -> Canvas:
    """Children protection zone (어린이 보호구역): yellow triangle with two small figures."""
    c = Canvas(T, 2 * T)
    _sign_pole(c, 7, 12, 31)
    for row in range(10):
        half = row * 7 // 10
        c.hline(8 - half - 1, 2 + row, half * 2 + 2, P.SE_RED if row in (0, 9) else P.FLOWER_YELLOW)
        c.set(8 - half - 1, 2 + row, P.SE_RED)
        c.set(8 + half, 2 + row, P.SE_RED)
    c.points([(6, 6), (6, 7), (5, 8), (7, 8), (6, 9), (9, 5), (9, 6), (9, 7), (8, 8), (10, 8), (9, 9)],
             P.OUTLINE)
    c.outline(P.OUTLINE)
    c.hline(6, 31, 5, P.SHADOW)
    return c


def crossing_sign() -> Canvas:
    """Pedestrian crossing sign (횡단보도): blue square with a walking figure on zebra bars."""
    c = Canvas(T, 2 * T)
    _sign_pole(c, 7, 12, 31)
    c.rect(2, 1, 12, 12, P.SIGN_BLUE)
    c.hline(2, 1, 12, P.SIGN_BLUE_LIGHT)
    for x in range(3, 13, 2):
        c.vline(x, 10, 2, P.FLOWER_WHITE)
    c.points([(8, 3), (8, 4), (7, 5), (8, 5), (9, 5), (8, 6), (7, 7), (9, 7), (6, 8), (10, 8)],
             P.FLOWER_WHITE)
    c.outline(P.OUTLINE)
    c.hline(6, 31, 5, P.SHADOW)
    return c


def food_waste_bin() -> Canvas:
    """Food-waste bin (음식물 쓰레기통): small yellow-green bin with a chip-card lid."""
    c = Canvas(T, T)
    body = h('#e8c23a')
    c.rect(4, 5, 8, 9, body)
    c.vline(11, 5, 9, mix(body, P.OUTLINE, 0.3))
    c.rect(3, 3, 10, 3, P.SE_GREEN)
    c.hline(3, 3, 10, h('#2fae68'))
    c.rect(6, 8, 4, 3, P.FLOWER_WHITE)
    c.set(7, 9, P.SE_GREEN)
    c.outline(P.OUTLINE)
    c.hline(4, 15, 9, P.SHADOW)
    return c


def street_bin() -> Canvas:
    """Seoul street litter bin: two slots, general waste and recyclables."""
    c = Canvas(T, T)
    c.rect(2, 4, 12, 10, P.METAL_DARK)
    c.rect(3, 5, 5, 8, h('#5d6f9a'))
    c.rect(8, 5, 5, 8, P.SE_GREEN)
    c.hline(3, 6, 4, P.OUTLINE)
    c.hline(9, 6, 3, P.OUTLINE)
    c.hline(2, 4, 12, P.METAL_LIGHT)
    c.set(5, 10, P.FLOWER_WHITE)
    c.set(10, 10, P.FLOWER_WHITE)
    c.outline(P.OUTLINE)
    c.hline(3, 15, 11, P.SHADOW)
    return c


def guardrail() -> Canvas:
    """Low pedestrian guard fence at the curb (보행자 방호울타리), 2 tiles long."""
    c = Canvas(2 * T, T)
    for x in (1, 15, 29):
        c.rect(x, 5, 2, 9, P.METAL_DARK)
    c.rect(1, 5, 30, 2, h('#e8c23a'))
    c.hline(1, 5, 30, P.FLOWER_YELLOW)
    c.hline(1, 11, 30, P.METAL)
    for x in range(4, 29, 3):
        c.vline(x, 7, 4, P.METAL)
    c.outline(P.OUTLINE)
    c.hline(2, 15, 29, P.SHADOW)
    return c


def banner_stand() -> Canvas:
    """Public banner frame (현수막 게시대) with a community notice, 2 tiles wide."""
    c = Canvas(2 * T, 2 * T)
    for x in (2, 28):
        c.rect(x, 4, 2, 27, P.METAL)
        c.vline(x + 1, 4, 27, P.METAL_DARK)
    c.rect(4, 6, 24, 10, P.FLOWER_WHITE)
    c.rect(4, 6, 24, 2, P.SIGN_BLUE_LIGHT)
    c.hline(6, 10, 18, P.OUTLINE_SOFT)
    c.hline(6, 12, 12, P.SE_RED)
    c.hline(4, 15, 24, P.TILE_SHADOW)
    c.outline(P.OUTLINE)
    c.hline(2, 31, 28, P.SHADOW)
    return c


def elec_cabinet() -> Canvas:
    """KEPCO ground switchgear box (지상 개폐기): grey-green steel cabinet."""
    c = Canvas(T, T)
    body = h('#8fa39a')
    c.rect(2, 3, 12, 11, body)
    c.hline(2, 3, 12, mix(body, P.FRAME, 0.4))
    c.vline(8, 4, 10, mix(body, P.OUTLINE, 0.35))
    c.rect(4, 6, 3, 2, P.FLOWER_YELLOW)  # warning sticker
    c.set(5, 6, P.OUTLINE)
    c.set(10, 9, P.METAL_DARK)
    c.hline(2, 13, 12, mix(body, P.OUTLINE, 0.35))
    c.outline(P.OUTLINE)
    c.hline(3, 15, 12, P.SHADOW)
    return c


def telecom_cabinet() -> Canvas:
    """Slim telecom box (통신 함체), beige with vents."""
    c = Canvas(T, T)
    body = h('#d9cfb8')
    c.rect(4, 2, 8, 12, body)
    c.vline(11, 2, 12, mix(body, P.OUTLINE, 0.25))
    for y in range(4, 9, 2):
        c.hline(5, y, 5, mix(body, P.OUTLINE, 0.3))
    c.rect(5, 10, 3, 2, P.SIGN_BLUE_LIGHT)
    c.outline(P.OUTLINE)
    c.hline(5, 15, 8, P.SHADOW)
    return c


def pad_transformer() -> Canvas:
    """Pad-mounted transformer (지상 변압기) on a concrete plinth, 2 tiles wide."""
    c = Canvas(2 * T, T)
    c.rect(1, 11, 30, 4, P.CONCRETE)
    c.hline(1, 11, 30, P.CONCRETE_LIGHT)
    body = h('#6f9a84')
    c.rect(3, 2, 26, 10, body)
    c.hline(3, 2, 26, mix(body, P.FRAME, 0.45))
    for x in range(5, 28, 3):
        c.vline(x, 4, 5, mix(body, P.OUTLINE, 0.3))
    c.rect(13, 4, 6, 4, P.FLOWER_YELLOW)
    c.points([(15, 5), (16, 6), (15, 7)], P.OUTLINE)
    c.outline(P.OUTLINE)
    c.hline(2, 15, 29, P.SHADOW)
    return c


# -- street food (분식, 포장마차) --------------------------------------------------------------


def tteokbokki_stall() -> Canvas:
    """Street snack stall: orange tarp roof, a big pan of red tteokbokki and fish-cake skewers."""
    c = Canvas(2 * T, 2 * T)
    tarp, tarp_dark = h('#e8792f'), h('#c25f22')
    # counter
    c.rect(2, 16, 28, 13, P.METAL_LIGHT)
    c.hline(2, 16, 28, P.FRAME)
    c.rect(3, 22, 26, 6, h('#c8343c'))
    c.hline(3, 22, 26, h('#e0585f'))
    # pan of tteokbokki and the fish-cake (오뎅) pot
    c.ellipse(10, 15, 7, 3, P.METAL_DARK)
    c.ellipse(10, 15, 6, 2, h('#d8342c'))
    for x in (6, 8, 11, 13):
        c.hline(x, 15, 2, h('#f2a07a'))
    c.rect(19, 12, 9, 4, P.METAL)
    for x in (20, 23, 26):
        c.vline(x, 8, 5, P.WOOD_LIGHT)
        c.rect(x - 1, 11, 3, 2, P.SAND)
    # tarp roof on poles
    c.rect(0, 2, 32, 6, tarp)
    c.hline(0, 2, 32, h('#f59a55'))
    for x in range(0, 32, 4):
        c.rect(x, 7, 2, 2, tarp_dark)
    c.vline(1, 8, 21, P.METAL_DARK)
    c.vline(30, 8, 21, P.METAL_DARK)
    c.outline(P.OUTLINE)
    c.hline(2, 31, 29, P.SHADOW)
    return c


def hotteok_cart() -> Canvas:
    """Hotteok cart: white cart with a griddle, a red-striped umbrella overhead."""
    c = Canvas(T, 2 * T)
    c.ellipse(8, 4, 7.5, 3.5, P.SE_RED)
    for x in range(2, 15, 4):
        c.vline(x, 2, 4, P.FLOWER_WHITE)
    c.vline(8, 7, 10, P.METAL_DARK)
    c.rect(1, 16, 14, 11, P.FLOWER_WHITE)
    c.hline(1, 16, 14, P.METAL_DARK)
    c.rect(2, 14, 12, 2, P.OUTLINE_SOFT)
    for x in (3, 7, 11):
        c.rect(x, 14, 2, 1, h('#d9a05b'))
    c.rect(3, 20, 10, 3, P.SE_RED)
    c.ellipse(4, 28, 2, 2, P.OUTLINE)
    c.ellipse(12, 28, 2, 2, P.OUTLINE)
    c.outline(P.OUTLINE)
    c.hline(2, 31, 13, P.SHADOW)
    return c


def pojangmacha() -> Canvas:
    """Pojangmacha: orange-red tent with clear plastic sides, lit from inside (3x2 tiles)."""
    c = Canvas(3 * T, 2 * T)
    tent, tent_dark, tent_light = h('#e0583a'), h('#b8432c'), h('#f07a5a')
    c.rect(1, 1, 46, 9, tent)
    c.hline(1, 1, 46, tent_light)
    for x in range(3, 46, 6):
        c.vline(x, 2, 8, tent_dark)
    # plastic walls with the warm interior showing through
    c.rect(2, 10, 44, 18, P.GLASS_LIT)
    c.hline(2, 10, 44, P.GLASS_LIT_DARK)
    for x in range(2, 47, 11):
        c.vline(x, 10, 18, mix(tent, P.FRAME, 0.4))
    # tables, stools and a glowing bulb
    for x in (8, 30):
        c.rect(x, 18, 10, 3, h('#c8343c'))
        c.rect(x - 2, 22, 3, 3, h('#2f6fb3'))
        c.rect(x + 9, 22, 3, 3, h('#2f6fb3'))
        c.points([(x + 3, 17), (x + 6, 17)], h('#3fae68'))  # soju bottles
    c.set(24, 12, P.LAMP_LIGHT)
    c.set(24, 11, P.OUTLINE_SOFT)
    c.rect(19, 24, 10, 4, tent_dark)  # door flap rolled up
    c.hline(1, 28, 46, tent_dark)
    c.outline(P.OUTLINE)
    c.hline(2, 31, 45, P.SHADOW)
    return c


def drink_stand() -> Canvas:
    """Drink stand: a cooler box of canned drinks under a small parasol."""
    c = Canvas(T, 2 * T)
    c.ellipse(8, 5, 7.5, 3.5, h('#3fbfa0'))
    c.hline(1, 5, 15, h('#2e9476'))
    c.vline(8, 8, 10, P.METAL_DARK)
    c.rect(2, 17, 12, 10, P.SIGN_BLUE_LIGHT)
    c.hline(2, 17, 12, P.FLOWER_WHITE)
    for i, col in enumerate((P.SE_RED, P.FLOWER_YELLOW, P.SE_GREEN, P.FLOWER_WHITE)):
        c.rect(3 + i * 3, 15, 2, 2, col)
    c.rect(4, 21, 8, 3, P.FLOWER_WHITE)
    c.outline(P.OUTLINE)
    c.hline(3, 31, 11, P.SHADOW)
    return c


def plastic_stools() -> Canvas:
    """Two plastic stools and a low folding table, the kind outside every snack bar."""
    c = Canvas(T, T)
    c.rect(4, 5, 8, 3, P.METAL_LIGHT)
    c.hline(4, 7, 8, P.METAL_DARK)
    c.rect(5, 8, 1, 5, P.OUTLINE_SOFT)
    c.rect(10, 8, 1, 5, P.OUTLINE_SOFT)
    for x, col in ((0, h('#2f6fb3')), (11, P.SE_RED)):
        c.rect(x, 9, 5, 3, col)
        c.hline(x, 9, 5, mix(col, P.FRAME, 0.4))
        c.rect(x, 12, 1, 2, mix(col, P.OUTLINE, 0.4))
        c.rect(x + 4, 12, 1, 2, mix(col, P.OUTLINE, 0.4))
    c.hline(1, 14, 14, P.SHADOW)
    return c


def parcels() -> Canvas:
    """Delivery boxes stacked by a door (택배)."""
    c = Canvas(T, T)
    box, box_dark, tape = h('#c99a5e'), h('#a77c46'), h('#e9dcc0')
    c.rect(2, 7, 8, 7, box)
    c.vline(9, 7, 7, box_dark)
    c.hline(2, 9, 8, tape)
    c.rect(9, 9, 6, 5, box)
    c.vline(14, 9, 5, box_dark)
    c.rect(4, 3, 6, 4, h('#dcb57a'))
    c.hline(4, 4, 6, tape)
    c.rect(11, 11, 2, 1, P.FLOWER_WHITE)
    c.outline(P.OUTLINE)
    c.hline(2, 15, 13, P.SHADOW)
    return c


def kickboard(color: Color) -> Canvas:
    """Shared electric kick-scooter parked on its stand."""
    c = Canvas(T, T)
    dark = mix(color, P.OUTLINE, 0.45)
    c.rect(3, 11, 9, 2, color)
    c.hline(3, 13, 9, dark)
    c.rect(11, 3, 2, 9, P.OUTLINE_SOFT)
    c.rect(9, 2, 6, 2, P.OUTLINE)
    c.set(11, 5, color)
    c.rect(2, 12, 3, 3, P.OUTLINE)
    c.rect(11, 12, 3, 3, P.OUTLINE)
    c.set(3, 13, P.METAL)
    c.set(12, 13, P.METAL)
    c.hline(2, 15, 12, P.SHADOW)
    return c


def info_board() -> Canvas:
    """Neighbourhood map board (안내도) on two legs."""
    c = Canvas(T, 2 * T)
    c.rect(3, 14, 2, 17, P.METAL_DARK)
    c.rect(11, 14, 2, 17, P.METAL_DARK)
    c.rect(1, 2, 14, 13, P.SIGN_BLUE)
    c.rect(2, 4, 12, 10, P.GRASS_LIGHT)
    c.hline(2, 8, 12, P.FLOWER_WHITE)
    c.vline(7, 4, 10, P.FLOWER_WHITE)
    c.rect(9, 5, 3, 2, P.ROOF_GREY_LIGHT)
    c.rect(3, 10, 3, 3, P.ROOF_GREY_LIGHT)
    c.set(10, 11, P.SE_RED)  # you are here
    c.hline(1, 2, 14, P.SIGN_BLUE_LIGHT)
    c.outline(P.OUTLINE)
    c.hline(2, 31, 12, P.SHADOW)
    return c


def street_clock() -> Canvas:
    """Post clock on a green pole, as in small squares and park entrances."""
    c = Canvas(T, 3 * T)
    c.rect(7, 12, 2, 34, h('#2f6e4b'))
    c.vline(8, 12, 34, h('#245a3d'))
    c.rect(5, 44, 6, 3, h('#2f6e4b'))
    c.ellipse(8, 7, 6, 6, h('#2f6e4b'))
    c.ellipse(8, 7, 4.5, 4.5, P.FLOWER_WHITE)
    c.vline(8, 4, 4, P.OUTLINE)
    c.hline(8, 7, 3, P.OUTLINE)
    c.set(8, 2, P.HOTEL_GOLD)
    c.outline(P.OUTLINE)
    c.hline(5, 47, 7, P.SHADOW)
    return c


def garden_fence() -> Canvas:
    """Low white picket fence around a planting bed, 2 tiles long."""
    c = Canvas(2 * T, T)
    c.rect(0, 8, 32, 2, P.FLOWER_WHITE)
    c.hline(0, 10, 32, P.TILE_SHADOW)
    for x in range(1, 32, 5):
        c.rect(x, 4, 3, 10, P.FLOWER_WHITE)
        c.vline(x + 2, 5, 9, P.TILE_SHADOW)
        c.set(x + 1, 3, P.FLOWER_WHITE)
        c.vline(x - 1, 4, 10, P.OUTLINE_SOFT)
        c.hline(x, 14, 3, P.OUTLINE_SOFT)
    c.hline(0, 15, 32, P.SHADOW_SOFT)
    return c


def big_pots() -> Canvas:
    """Glazed pots with a fig and a chilli plant by an entrance."""
    c = Canvas(T, T)
    c.rect(1, 9, 6, 5, h('#5d6f9a'))
    c.hline(1, 9, 6, h('#7488b4'))
    c.ellipse(4, 5, 3.5, 4, P.LEAF_DARK)
    c.ellipse(3.5, 4, 2, 2, P.LEAF)
    c.rect(9, 10, 6, 4, h('#8a5a3a'))
    c.hline(9, 10, 6, h('#a86f48'))
    c.vline(12, 4, 6, P.LEAF_DARK)
    c.points([(10, 6), (14, 5), (11, 4), (13, 8)], P.LEAF)
    c.points([(10, 7), (14, 6)], P.FLOWER_RED)
    c.outline(P.OUTLINE)
    c.hline(1, 15, 14, P.SHADOW)
    return c


def laundry_rack() -> Canvas:
    """Folding clothes rack set out in the sun (빨래 건조대)."""
    c = Canvas(T, T)
    c.line(1, 13, 4, 4, P.METAL_DARK)
    c.line(14, 13, 11, 4, P.METAL_DARK)
    c.hline(3, 4, 10, P.METAL)
    c.hline(2, 8, 12, P.METAL)
    for x, col, hh in ((4, P.CURTAINS[0], 4), (7, P.FLOWER_WHITE, 5), (10, P.SIGN_BLUE_LIGHT, 3)):
        c.rect(x, 5, 2, hh, col)
    c.rect(3, 9, 3, 3, P.CURTAINS[2])
    c.rect(9, 9, 3, 2, P.FLOWER_WHITE)
    c.outline(P.OUTLINE)
    c.hline(2, 15, 12, P.SHADOW_SOFT)
    return c


# -- greenery ---------------------------------------------------------------------------------


def pine() -> Canvas:
    """Korean red pine (소나무): leaning reddish trunk under flat, cloud-like tiers (1x2)."""
    c = Canvas(T, 2 * T)
    trunk, trunk_dark = h('#b0644a'), h('#8a4a36')
    c.rect(7, 18, 3, 12, trunk)
    c.vline(9, 18, 12, trunk_dark)
    c.rect(6, 22, 2, 2, trunk)  # a bend in the trunk
    c.line(9, 17, 12, 14, trunk_dark)
    dark, mid, light = h('#1f7a5c'), P.GRASS_DARK, h('#3fb48a')
    for cx, cy, rx, ry in ((8, 6, 6.5, 3.5), (5, 12, 4.5, 3), (11.5, 14, 4, 2.5), (8, 19, 5.5, 2.5)):
        c.ellipse(cx, cy, rx, ry, dark)
        c.ellipse(cx - 0.5, cy - 1, rx - 1, ry - 1, mid)
        c.hline(int(cx - rx / 2), int(cy - ry + 1), max(2, int(rx)), light)
    c.outline(P.OUTLINE)
    c.hline(4, 31, 9, P.SHADOW)
    return c


def cherry_tree() -> Canvas:
    """Cherry tree (벚나무) in late bloom: pink crown flecked with fresh leaves (1x2)."""
    c = Canvas(T, 2 * T)
    rng = random.Random('cherry')
    c.rect(7, 20, 3, 10, h('#6e4a52'))
    c.vline(9, 20, 10, h('#543843'))
    c.ellipse(8, 12, 7.5, 9, h('#e98aa6'))
    c.ellipse(7, 9, 5.5, 6, h('#f6b5c7'))
    for _ in range(24):
        x, y = rng.randrange(1, 16), rng.randrange(4, 21)
        if c.get(x, y)[3]:
            c.set(x, y, rng.choice((P.FLOWER_WHITE, h('#d06d8c'), P.LEAF)))
    c.outline(P.OUTLINE)
    for x in (3, 12, 6):
        c.set(x, 30, h('#f6b5c7'))  # petals on the ground
    c.hline(5, 31, 8, P.SHADOW)
    return c


def azalea() -> Canvas:
    """Clipped azalea bush (철쭉) in magenta bloom."""
    c = Canvas(T, T)
    rng = random.Random('azalea')
    c.ellipse(8, 9, 7, 5, P.LEAF_DARK)
    c.ellipse(8, 8, 6, 4, h('#d4487f'))
    for _ in range(14):
        x, y = rng.randrange(2, 15), rng.randrange(5, 13)
        if c.get(x, y)[3]:
            c.set(x, y, rng.choice((h('#f07aa8'), P.LEAF, h('#b23468'))))
    c.outline(P.OUTLINE)
    c.hline(3, 15, 11, P.SHADOW)
    return c


def rocks() -> Canvas:
    """Decorative garden stones (조경석) with a tuft of grass."""
    c = Canvas(T, T)
    c.ellipse(6, 9, 5.5, 4.5, P.STONE_DARK)
    c.ellipse(5, 8, 4, 3, P.STONE)
    c.ellipse(4, 7, 2, 1.5, P.STONE_LIGHT)
    c.ellipse(12, 11, 3.5, 3, P.CONCRETE_DARK)
    c.ellipse(11.5, 10.5, 2, 1.5, P.STONE)
    c.outline(P.OUTLINE)
    c.points([(1, 14), (2, 13), (3, 14), (9, 14), (14, 14), (15, 13)], P.GRASS_LIGHT)
    c.hline(2, 15, 13, P.SHADOW_SOFT)
    return c


def shrub_round() -> Canvas:
    """Clipped boxwood ball in a square planter."""
    c = Canvas(T, T)
    c.rect(3, 10, 10, 4, P.CONCRETE)
    c.hline(3, 10, 10, P.CONCRETE_LIGHT)
    c.ellipse(8, 7, 5, 4.5, P.GRASS_DARK)
    c.ellipse(7, 6, 3.5, 3, P.GRASS)
    c.set(6, 4, P.GRASS_LIGHT)
    c.outline(P.OUTLINE)
    c.hline(4, 15, 9, P.SHADOW)
    return c


# -- recoloured Kenney cars ------------------------------------------------------------------
# Korean streets are mostly white, silver and black cars; the Kenney sheet only has red ones,
# so its red body ramp is swapped for other paints (same pixels, same CC0 art).

KENNEY_SHEET = Path(__file__).resolve().parent / 'vendor' / 'kenney-rpg-urban' / 'tilemap_packed.png'
CAR_RED = [(220, 97, 93), (194, 80, 77), (165, 66, 64), (116, 44, 52)]
CAR_PAINTS = {
    'white': [(236, 238, 245), (214, 216, 229), (186, 188, 206), (122, 120, 145)],
    'silver': [(196, 200, 214), (172, 176, 194), (146, 150, 170), (98, 100, 122)],
    'black': [(88, 90, 108), (70, 72, 90), (56, 58, 74), (36, 36, 50)],
    'blue': [(110, 150, 206), (88, 126, 184), (68, 102, 158), (44, 62, 104)],
}
CAR_TILES = {'side': [[447, 448], [474, 475]], 'front': [[449], [476]], 'back': [[452], [479]]}


def kenney_car(view: str, paint: str) -> Canvas:
    sheet = Image.open(KENNEY_SHEET).convert('RGBA')
    grid = CAR_TILES[view]
    c = Canvas(len(grid[0]) * T, len(grid) * T)
    swap = {red: new for red, new in zip(CAR_RED, CAR_PAINTS[paint])}
    for r, row in enumerate(grid):
        for col, idx in enumerate(row):
            sx, sy = (idx % 27) * T, (idx // 27) * T
            for y in range(T):
                for x in range(T):
                    px = sheet.getpixel((sx + x, sy + y))
                    if px[3]:
                        rgb = swap.get(px[:3], px[:3])
                        c.px[col * T + x, r * T + y] = (*rgb, px[3])
    return c


# -- more everyday details -------------------------------------------------------------------


def shoes() -> Canvas:
    """Shoes left outside a ground-floor door, and a slipper pair."""
    c = Canvas(T, T)
    for x, y, col in ((2, 11, P.FLOWER_WHITE), (5, 12, P.FLOWER_WHITE), (9, 11, h('#2f6fb3')),
                      (12, 12, h('#2f6fb3'))):
        c.rect(x, y, 3, 2, col)
        c.set(x, y + 2, P.OUTLINE_SOFT)
        c.set(x + 1, y + 2, P.OUTLINE_SOFT)
    c.rect(6, 8, 2, 2, P.SE_RED)
    c.rect(9, 8, 2, 2, P.SE_RED)
    return c


def notice_board() -> Canvas:
    """Apartment notice board (게시판) with pinned flyers, 1x2 tiles."""
    c = Canvas(T, 2 * T)
    c.rect(3, 14, 2, 17, P.WOOD_DARK)
    c.rect(11, 14, 2, 17, P.WOOD_DARK)
    c.rect(1, 3, 14, 12, P.WOOD)
    c.rect(2, 4, 12, 10, h('#c9a874'))
    for x, y, w, hh, col in ((3, 5, 4, 5, P.FLOWER_WHITE), (8, 5, 5, 3, P.FLOWER_YELLOW),
                             (8, 9, 4, 4, h('#a8c8e8')), (3, 11, 4, 2, P.FLOWER_PINK)):
        c.rect(x, y, w, hh, col)
    c.hline(1, 2, 14, P.WOOD_DARK)
    c.outline(P.OUTLINE)
    c.hline(2, 31, 12, P.SHADOW)
    return c


def flyer_stand() -> Canvas:
    """Free newspaper and flyer rack by a shop door."""
    c = Canvas(T, T)
    c.rect(4, 3, 8, 11, P.METAL_DARK)
    for y, col in ((4, P.FLOWER_WHITE), (7, P.FLOWER_YELLOW), (10, h('#a8c8e8'))):
        c.rect(5, y, 6, 2, col)
        c.hline(5, y + 2, 6, P.OUTLINE_SOFT)
    c.outline(P.OUTLINE)
    c.hline(4, 15, 9, P.SHADOW)
    return c


def parking_sign() -> Canvas:
    """Blue 'P' parking sign on a post."""
    c = Canvas(T, 2 * T)
    c.rect(7, 12, 2, 19, P.METAL)
    c.vline(8, 12, 19, P.METAL_DARK)
    c.rect(3, 2, 10, 10, P.SIGN_BLUE)
    c.hline(3, 2, 10, P.SIGN_BLUE_LIGHT)
    c.points([(6, 4), (7, 4), (8, 4), (6, 5), (9, 5), (6, 6), (7, 6), (8, 6), (6, 7), (6, 8), (6, 9)],
             P.FLOWER_WHITE)
    c.outline(P.OUTLINE)
    c.hline(6, 31, 5, P.SHADOW)
    return c


def car_bollards() -> Canvas:
    """Pair of yellow-and-black parking bollards with a chain between them."""
    c = Canvas(T, T)
    for x in (2, 12):
        c.rect(x, 5, 3, 9, P.PAINT_YELLOW)
        for y in (7, 10):
            c.hline(x, y, 3, P.OUTLINE)
        c.hline(x, 5, 3, h('#f6dd8a'))
    for x in range(5, 12):
        c.set(x, 7 + (1 if 7 <= x <= 9 else 0), P.METAL_DARK)
    c.outline(P.OUTLINE)
    c.hline(2, 15, 13, P.SHADOW)
    return c


def vending_coffee() -> Canvas:
    """Coffee vending machine (커피 자판기): brown front, cup slot, glowing buttons (1x2)."""
    c = Canvas(T, 2 * T)
    body = h('#7a4a2b')
    c.rect(2, 3, 12, 27, body)
    c.hline(2, 3, 12, h('#a9673b'))
    c.rect(3, 5, 10, 9, P.CAFE_CREAM)
    c.ellipse(8, 9, 3, 3, h('#5a3a2a'))
    c.set(7, 8, P.CAFE_CREAM)
    for y in (16, 18, 20):
        for x in (4, 7, 10):
            c.set(x, y, P.LAMP_LIGHT)
    c.rect(5, 23, 6, 4, P.INTERIOR)
    c.rect(7, 25, 2, 2, P.FLOWER_WHITE)
    c.outline(P.OUTLINE)
    c.hline(2, 31, 13, P.SHADOW)
    return c


def brick_planter() -> Canvas:
    """Long brick planter with mixed flowers, set against a wall (2x1)."""
    c = Canvas(2 * T, T)
    rng = random.Random('planter')
    c.rect(1, 9, 30, 6, P.BRICK)
    for y in (10, 12):
        for x in range(1 + (y % 4), 31, 4):
            c.hline(x, y, 3, P.BRICK_DARK)
    c.hline(1, 9, 30, P.BRICK_LIGHT)
    c.rect(2, 6, 28, 3, P.LEAF_DARK)
    for x in range(2, 30):
        top = rng.randrange(3, 7)
        c.vline(x, top, 7 - top, rng.choice((P.LEAF, P.GRASS, P.LEAF_DARK)))
        if rng.random() < 0.35:
            c.set(x, top, rng.choice((P.FLOWER_PINK, P.FLOWER_YELLOW, P.FLOWER_WHITE, P.FLOWER_PURPLE)))
    c.outline(P.OUTLINE)
    c.hline(2, 15, 29, P.SHADOW)
    return c


def hydrangea() -> Canvas:
    """Hydrangea shrub (수국) with blue-violet heads."""
    c = Canvas(T, T)
    c.ellipse(8, 9, 7, 5, P.LEAF_DARK)
    c.ellipse(8, 8, 6, 4, P.GRASS)
    for x, y in ((4, 7), (9, 6), (12, 9), (6, 10)):
        c.ellipse(x, y, 2, 1.6, h('#8a9ee8'))
        c.set(x, y - 1, h('#b8c4f4'))
    c.outline(P.OUTLINE)
    c.hline(3, 15, 11, P.SHADOW)
    return c


def grass_tuft() -> Canvas:
    """Ornamental grass clump with a few wild flowers (no collision)."""
    c = Canvas(T, T)
    rng = random.Random('tuft')
    for x in range(3, 13):
        top = rng.randrange(5, 10)
        c.vline(x, top, 13 - top, P.GRASS_LIGHT if x % 2 else P.LEAF_DARK)
    c.points([(5, 6), (10, 7), (8, 5)], P.FLOWER_YELLOW)
    c.hline(3, 13, 10, P.SHADOW_SOFT)
    return c


def _round_tree(crown: Color, dark: Color, light: Color, trunk_h: int, rx: float, ry: float,
                seed: str, fleck: Sequence[Color] = ()) -> Canvas:
    c = Canvas(T, 2 * T)
    rng = random.Random(seed)
    top = 31 - trunk_h
    c.rect(7, top, 3, trunk_h, h('#7a5a48'))
    c.vline(9, top, trunk_h, h('#5d4436'))
    cy = top - ry + 3
    c.ellipse(8, cy, rx, ry, dark)
    c.ellipse(7.5, cy - 1, rx - 1.2, ry - 1.2, crown)
    c.ellipse(6, cy - ry / 2, rx / 2.5, ry / 3, light)
    for _ in range(10):
        x, y = rng.randrange(1, 16), rng.randrange(max(0, int(cy - ry)), int(cy + ry))
        if c.get(x, y)[3] and fleck:
            c.set(x, y, rng.choice(list(fleck)))
    c.outline(P.OUTLINE)
    c.hline(4, 31, 9, P.SHADOW)
    return c


def ginkgo() -> Canvas:
    """Ginkgo (은행나무), Seoul's street tree: narrow upright crown in yellow-green."""
    return _round_tree(h('#9fcf5a'), h('#6fa043'), h('#c9e57a'), 9, 5, 10, 'ginkgo',
                       (h('#e5d45a'), h('#6fa043')))


def zelkova() -> Canvas:
    """Zelkova (느티나무): broad, airy crown in deep green, the village shade tree."""
    return _round_tree(h('#3f9a6a'), h('#2c7552'), h('#5cba84'), 8, 7.5, 9, 'zelkova',
                       (h('#2c7552'), h('#5cba84')))


def maple() -> Canvas:
    """Japanese maple (단풍나무) in red leaf, a small ornamental tree."""
    return _round_tree(h('#d0503f'), h('#a03a33'), h('#e87a5a'), 10, 6, 7, 'maple',
                       (h('#f0a05a'), h('#a03a33')))


CUSTOM: Dict[str, Tuple[Callable[[], Canvas], str, List[Tuple[int, int]]]] = {
    # name: (draw, layer, solid cells relative to the stamp's top-left)
    'pole': (utility_pole, 'Decorations', [(0, 2)]),
    'tub0': (lambda: tub_planter(0), 'Nature', [(0, 0)]),
    'tub1': (lambda: tub_planter(1), 'Nature', [(0, 0)]),
    'tub2': (lambda: tub_planter(2), 'Nature', [(0, 0)]),
    'scooter': (scooter, 'Decorations', [(0, 0)]),
    'bike_blue': (lambda: bicycle(P.SIGN_BLUE_LIGHT), 'Decorations', []),
    'bike_mint': (lambda: bicycle(h('#3fbfa0')), 'Decorations', []),
    'cafe_table': (cafe_table, 'Decorations', [(0, 0)]),
    'store_table': (store_table, 'Decorations', [(0, 1)]),
    'a_board': (a_board, 'Decorations', []),
    'bench': (bench, 'Decorations', [(0, 0), (1, 0)]),
    'vending': (vending, 'Decorations', [(0, 1)]),
    'recycling': (recycling, 'Decorations', [(0, 0), (1, 0)]),
    'postbox': (postbox, 'Decorations', [(0, 0)]),
    'bollard': (bollard, 'Decorations', [(0, 0)]),
    'cone': (cone, 'Decorations', []),
    'street_sign': (street_sign, 'Decorations', [(0, 1)]),
    'ped_signal': (ped_signal, 'Decorations', [(0, 1)]),
    'bus_stop': (bus_stop, 'Decorations', [(0, 1), (1, 1), (2, 1)]),
    'slide': (slide, 'Decorations', [(0, 1), (1, 1)]),
    'swing': (swing, 'Decorations', [(0, 1), (1, 1)]),
    'gym': (gym, 'Decorations', [(0, 1), (1, 1)]),
    'flag_kr': (lambda: flag_pole(P.FLOWER_WHITE, P.FLOWER_WHITE, taegeuk=True), 'Decorations', [(0, 2)]),
    'flag_navy': (lambda: flag_pole(P.HOTEL_NAVY, P.HOTEL_GOLD), 'Decorations', [(0, 2)]),
    'flag_white': (lambda: flag_pole(P.FLOWER_WHITE, P.HOTEL_NAVY), 'Decorations', [(0, 2)]),
    'bike_rack': (bike_rack, 'Decorations', [(0, 0), (1, 0)]),
    'crates': (crates, 'Decorations', [(0, 0), (1, 0)]),
    'flower_pots': (flower_pot_pair, 'Nature', []),
    # signs, bins, street furniture
    'sign_30': (speed_sign, 'Decorations', [(0, 1)]),
    'sign_school': (school_zone_sign, 'Decorations', [(0, 1)]),
    'sign_crossing': (crossing_sign, 'Decorations', [(0, 1)]),
    'food_bin': (food_waste_bin, 'Decorations', [(0, 0)]),
    'street_bin': (street_bin, 'Decorations', [(0, 0)]),
    'guardrail': (guardrail, 'Decorations', [(0, 0), (1, 0)]),
    'banner': (banner_stand, 'Decorations', [(0, 1), (1, 1)]),
    # power and telecom
    'elec_box': (elec_cabinet, 'Decorations', [(0, 0)]),
    'telecom_box': (telecom_cabinet, 'Decorations', [(0, 0)]),
    'transformer': (pad_transformer, 'Decorations', [(0, 0), (1, 0)]),
    # street food
    'tteokbokki': (tteokbokki_stall, 'Decorations', [(0, 1), (1, 1)]),
    'hotteok': (hotteok_cart, 'Decorations', [(0, 1)]),
    'pojangmacha': (pojangmacha, 'Decorations', [(0, 1), (1, 1), (2, 1)]),
    'drinks': (drink_stand, 'Decorations', [(0, 1)]),
    'stools': (plastic_stools, 'Decorations', []),
    # everyday life
    'parcels': (parcels, 'Decorations', []),
    'kick_green': (lambda: kickboard(h('#3fae68')), 'Decorations', []),
    'kick_purple': (lambda: kickboard(h('#8a6fd0')), 'Decorations', []),
    'info_board': (info_board, 'Decorations', [(0, 1)]),
    'clock': (street_clock, 'Decorations', [(0, 2)]),
    'fence': (garden_fence, 'Nature', []),
    'big_pots': (big_pots, 'Nature', []),
    'laundry_rack': (laundry_rack, 'Decorations', []),
    # greenery
    'pine': (pine, 'Nature', [(0, 1)]),
    'cherry': (cherry_tree, 'Nature', [(0, 1)]),
    'azalea': (azalea, 'Nature', [(0, 0)]),
    'rocks': (rocks, 'Nature', []),
    'boxwood': (shrub_round, 'Nature', [(0, 0)]),
    # recoloured Kenney cars (CC0)
    **{f'car_{paint}_{view}': ((lambda v=view, pt=paint: kenney_car(v, pt)), 'Decorations',
                               [(0, 1), (1, 1)] if view == 'side' else [(0, 0), (0, 1)])
       for paint in CAR_PAINTS for view in CAR_TILES},
    # everyday details
    'shoes': (shoes, 'Decorations', []),
    'notice_board': (notice_board, 'Decorations', [(0, 1)]),
    'flyers': (flyer_stand, 'Decorations', []),
    'sign_p': (parking_sign, 'Decorations', [(0, 1)]),
    'car_bollards': (car_bollards, 'Decorations', [(0, 0)]),
    'vending_coffee': (vending_coffee, 'Decorations', [(0, 1)]),
    # greenery
    'planter': (brick_planter, 'Nature', [(0, 0), (1, 0)]),
    'hydrangea': (hydrangea, 'Nature', [(0, 0)]),
    'tuft': (grass_tuft, 'Nature', []),
    'ginkgo': (ginkgo, 'Nature', [(0, 1)]),
    'zelkova': (zelkova, 'Nature', [(0, 1)]),
    'maple': (maple, 'Nature', [(0, 1)]),
}

# Kenney RPG Urban Pack stamps (tile indices in tilemap_packed.png).
KENNEY: Dict[str, Tuple[List[List[Optional[int]]], str, List[Tuple[int, int]]]] = {
    'tree_big': ([[232], [259]], 'Nature', [(0, 1)]),
    'tree_round': ([[233], [260]], 'Nature', [(0, 1)]),
    'tree_planter': ([[232], [286]], 'Nature', [(0, 1)]),
    'conifer': ([[237], [264]], 'Nature', [(0, 1)]),
    'conifer_small': ([[265]], 'Nature', [(0, 0)]),
    'bush': ([[238]], 'Nature', [(0, 0)]),
    'tree_small': ([[291]], 'Nature', [(0, 0)]),
    'tree_small2': ([[292]], 'Nature', [(0, 0)]),
    'autumn_big': ([[313], [340]], 'Nature', [(0, 1)]),
    'autumn_round': ([[314], [341]], 'Nature', [(0, 1)]),
    'autumn_small': ([[346]], 'Nature', [(0, 0)]),
    'autumn_bush': ([[319]], 'Nature', [(0, 0)]),
    'hedge3': ([[328, 329, 330]], 'Nature', [(0, 0), (1, 0), (2, 0)]),
    'hedge1': ([[331]], 'Nature', [(0, 0)]),
    'lamp': ([[164], [191]], 'Decorations', [(0, 1)]),
    'hydrant': ([[278]], 'Decorations', [(0, 0)]),
    'bin': ([[280]], 'Decorations', [(0, 0)]),
    'taxi_side': ([[393, 394], [420, 421]], 'Decorations', [(0, 1), (1, 1)]),
    'taxi_front': ([[395], [422]], 'Decorations', [(0, 0), (0, 1)]),
    'car_red_side': ([[447, 448], [474, 475]], 'Decorations', [(0, 1), (1, 1)]),
    'car_red_front': ([[449], [476]], 'Decorations', [(0, 0), (0, 1)]),
    'car_red_back': ([[452], [479]], 'Decorations', [(0, 0), (0, 1)]),
    'truck_side': ([[453, 454], [480, 481]], 'Decorations', [(0, 1), (1, 1)]),
    'truck_front': ([[399], [426]], 'Decorations', [(0, 0), (0, 1)]),
}


def custom_images() -> Dict[str, Canvas]:
    return {name: draw() for name, (draw, _layer, _solid) in CUSTOM.items()}


def build_stamps(custom_tiles: Dict[str, List[List[str]]]) -> Dict[str, Stamp]:
    """`custom_tiles` maps a custom prop name to its grid of tile keys after slicing."""
    stamps: Dict[str, Stamp] = {}
    for name, (_draw, layer, solid) in CUSTOM.items():
        stamps[name] = Stamp(name, [list(row) for row in custom_tiles[name]], layer, solid)
    for name, (grid, layer, solid) in KENNEY.items():
        cells = [[(f'k{idx}' if idx is not None else None) for idx in row] for row in grid]
        stamps[name] = Stamp(name, cells, layer, solid)
    return stamps
