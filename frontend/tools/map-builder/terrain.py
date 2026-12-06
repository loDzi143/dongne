"""Ground and road tiles, drawn on demand from a semantic key.

Each function returns a 16x16 Canvas. Patterns repeat every 16 px so neighbouring tiles join
without seams; `variant` only moves speckles and wear so large areas do not look stamped.
Edge masks are (north, east, south, west) booleans.
"""

from __future__ import annotations

import random
from typing import Sequence, Tuple

import hangul as HG
import palette as P
from canvas import Canvas, Color

T = 16
Mask = Tuple[bool, bool, bool, bool]
NO_EDGES: Mask = (False, False, False, False)


def _rng(*parts: object) -> random.Random:
    return random.Random('|'.join(str(p) for p in parts))


def _speckle(c: Canvas, rng: random.Random, colors: Sequence[Color], count: int) -> None:
    for _ in range(count):
        c.set(rng.randrange(T), rng.randrange(T), rng.choice(list(colors)))


# -- asphalt ---------------------------------------------------------------------------------


def asphalt(variant: int, gutter: Mask = NO_EDGES, alley: bool = False) -> Canvas:
    base, dark, light = (
        (P.ALLEY, P.ALLEY_DARK, P.ALLEY_LIGHT) if alley else (P.ASPHALT, P.ASPHALT_DARK, P.ASPHALT_LIGHT)
    )
    c = Canvas(T, T, base)
    rng = _rng('asphalt', alley, variant)
    _speckle(c, rng, [dark, dark, light], 14)
    if variant % 7 == 3:
        # an old patch of resurfacing
        x, y = rng.randrange(2, 8), rng.randrange(2, 8)
        c.rect(x, y, 6, 4, dark)
        c.hline(x, y, 6, light)
    if variant % 9 == 5:
        # a hairline crack
        x, y = rng.randrange(3, 12), rng.randrange(2, 6)
        for i in range(6):
            c.set(x + (i // 2) * (1 if i % 4 < 2 else -1), y + i, P.ASPHALT_GUTTER)
    n, e, s, w = gutter
    if n:
        c.hline(0, 0, T, P.ASPHALT_GUTTER)
    if s:
        c.hline(0, T - 1, T, P.ASPHALT_GUTTER)
    if w:
        c.vline(0, 0, T, P.ASPHALT_GUTTER)
    if e:
        c.vline(T - 1, 0, T, P.ASPHALT_GUTTER)
    return c


def road_marks(c: Canvas, marks: Sequence[str], gx: int, gy: int) -> None:
    """Paints road markings onto an asphalt tile. gx/gy are global tile coords for patterns."""
    for mark in marks:
        if mark == 'yel_b':  # upper half of the yellow double centre line
            c.hline(0, 14, T, P.PAINT_YELLOW)
        elif mark == 'yel_t':
            c.hline(0, 0, T, P.PAINT_YELLOW)
        elif mark == 'yel_r':
            c.vline(14, 0, T, P.PAINT_YELLOW)
        elif mark == 'yel_l':
            c.vline(0, 0, T, P.PAINT_YELLOW)
        elif mark in ('zebra_h_w', 'zebra_h_e'):
            # crossing a horizontal road: bars run along the road, stacked across it
            x0 = 2 if mark == 'zebra_h_w' else 0
            x1 = T if mark == 'zebra_h_w' else T - 2
            for y in range(T):
                if (gy * T + y) % 8 < 4:
                    worn = (gx * 7 + y * 3) % 23 == 0
                    c.hline(x0, y, x1 - x0, P.PAINT_WHITE_WORN if worn else P.PAINT_WHITE)
        elif mark in ('zebra_v_n', 'zebra_v_s'):
            y0 = 2 if mark == 'zebra_v_n' else 0
            y1 = T if mark == 'zebra_v_n' else T - 2
            for x in range(T):
                if (gx * T + x) % 8 < 4:
                    worn = (gy * 5 + x * 3) % 19 == 0
                    c.vline(x, y0, y1 - y0, P.PAINT_WHITE_WORN if worn else P.PAINT_WHITE)
        elif mark == 'stop_w':  # stop line on the west side of a tile
            c.rect(1, 0, 2, T, P.PAINT_WHITE)
        elif mark == 'stop_e':
            c.rect(T - 3, 0, 2, T, P.PAINT_WHITE)
        elif mark == 'stop_n':
            c.rect(0, 1, T, 2, P.PAINT_WHITE)
        elif mark == 'stop_s':
            c.rect(0, T - 3, T, 2, P.PAINT_WHITE)
        elif mark == 'arrow_e':
            _arrow(c, horizontal=True, forward=True)
        elif mark == 'arrow_w':
            _arrow(c, horizontal=True, forward=False)
        elif mark == 'arrow_n':
            _arrow(c, horizontal=False, forward=False)
        elif mark == 'arrow_s':
            _arrow(c, horizontal=False, forward=True)
        elif mark == 'edge_n':  # white edge line for alleys
            c.hline(0, 1, T, P.PAINT_WHITE_WORN)
        elif mark == 'edge_s':
            c.hline(0, T - 2, T, P.PAINT_WHITE_WORN)
        elif mark == 'edge_w':
            c.vline(1, 0, T, P.PAINT_WHITE_WORN)
        elif mark == 'edge_e':
            c.vline(T - 2, 0, T, P.PAINT_WHITE_WORN)
        elif mark == 'bump_h':  # speed bump across a horizontal alley (stripes)
            for y in range(3, 13):
                for x in range(T):
                    c.set(x, y, P.PAINT_YELLOW if ((x + y + gx * T) // 3) % 2 == 0 else P.PAINT_WHITE)
            c.hline(0, 2, T, P.ASPHALT_GUTTER)
            c.hline(0, 13, T, P.ASPHALT_GUTTER)
        elif mark == 'bump_v':
            for x in range(3, 13):
                for y in range(T):
                    c.set(x, y, P.PAINT_YELLOW if ((x + y + gy * T) // 3) % 2 == 0 else P.PAINT_WHITE)
            c.vline(2, 0, T, P.ASPHALT_GUTTER)
            c.vline(13, 0, T, P.ASPHALT_GUTTER)
        elif mark == 'manhole':
            c.ellipse(8, 8, 5, 5, P.ASPHALT_GUTTER)
            c.ellipse(8, 8, 4, 4, P.CONCRETE_DARK)
            for i in range(-3, 4, 2):
                c.hline(5, 8 + i, 7, P.ASPHALT_GUTTER)
        elif mark == 'drain_n':
            c.rect(4, 0, 8, 3, P.ASPHALT_GUTTER)
            for x in range(5, 12, 2):
                c.vline(x, 0, 3, P.INTERIOR)
        elif mark == 'drain_s':
            c.rect(4, T - 3, 8, 3, P.ASPHALT_GUTTER)
            for x in range(5, 12, 2):
                c.vline(x, T - 3, 3, P.INTERIOR)
        elif mark == 'tree_pit':  # cast-iron grate around a street tree
            c.rect(1, 1, 14, 14, P.METAL_DARK)
            c.rect(3, 3, 10, 10, P.SOIL_DARK)
            for i in range(1, 15, 3):
                c.vline(i, 1, 14, P.OUTLINE_SOFT)
            c.ellipse(8, 8, 3, 3, P.SOIL)
        elif mark == 'bay_top':  # parking bay: separator on the west edge, back line on top
            c.vline(0, 2, T - 2, P.PAINT_WHITE_WORN)
            c.hline(0, 2, T, P.PAINT_WHITE_WORN)
        elif mark == 'bay_bot':
            c.vline(0, 0, T - 3, P.PAINT_WHITE_WORN)
            c.set(0, T - 3, P.PAINT_WHITE)
        elif mark == 'wheel_stop':  # concrete wheel stopper at the back of a bay
            c.rect(3, 4, 10, 2, P.CONCRETE_LIGHT)
            c.hline(3, 6, 10, P.CONCRETE_DARK)
            c.set(5, 4, P.PAINT_YELLOW)
            c.set(10, 4, P.PAINT_YELLOW)
        elif mark == 'bay_dis':  # accessible bay: blue fill with a white wheelchair
            c.rect(1, 3, T - 1, T - 3, P.SIGN_BLUE)
            c.points([(8, 6), (7, 8), (8, 8), (9, 8), (8, 9), (8, 10), (9, 10), (10, 10), (10, 11),
                      (6, 10), (6, 11), (7, 12), (8, 12)], P.PAINT_WHITE)
        elif mark == 'bay_dis_b':
            c.rect(1, 0, T - 1, T - 3, P.SIGN_BLUE)
        elif mark == 'moto':  # short bay for scooters and bikes: separators and a back line
            c.vline(0, 3, T - 5, P.PAINT_WHITE_WORN)
            c.hline(0, 3, T, P.PAINT_WHITE_WORN)
            c.vline(T - 1, 3, T - 5, P.PAINT_WHITE_WORN)
        elif mark == 'hatch':  # yellow diagonal hatching: keep clear
            for y in range(T):
                for x in range(T):
                    if (x + y + gx * T + gy * T) % 6 == 0:
                        c.set(x, y, P.PAINT_YELLOW_WORN)
        elif mark == 'red':  # red school-zone surfacing (어린이 보호구역); paint stays on top
            paints = {P.PAINT_WHITE[:3], P.PAINT_WHITE_WORN[:3], P.PAINT_YELLOW[:3], P.PAINT_YELLOW_WORN[:3]}
            for y in range(T):
                for x in range(T):
                    col = c.get(x, y)
                    if col[3] == 0 or col[:3] in paints:
                        continue
                    lum = sum(col[:3]) / 3
                    c.set(x, y, P.ROAD_RED_LIGHT if lum > 104 else P.ROAD_RED if lum > 92 else P.ROAD_RED_DARK)
        elif mark.startswith('word:'):  # painted Hangul across neighbouring tiles: word:<text>:<part>
            _, text, part = mark.split(':')
            mask = HG.text_mask(text)
            width = len(mask[0])
            span = ((width + T - 1) // T) * T
            ox = (span - width) // 2 - int(part) * T
            for y, row in enumerate(mask):
                for x, on in enumerate(row):
                    if on and 0 <= ox + x < T:
                        c.set(ox + x, 2 + y, P.PAINT_WHITE_WORN if (x + y) % 9 == 0 else P.PAINT_WHITE)
        elif mark == 'slow':  # "slow" box painted in alleys: two chevrons
            c.line(4, 4, 8, 8, P.PAINT_WHITE_WORN)
            c.line(8, 8, 12, 4, P.PAINT_WHITE_WORN)
            c.line(4, 8, 8, 12, P.PAINT_WHITE_WORN)
            c.line(8, 12, 12, 8, P.PAINT_WHITE_WORN)


def _arrow(c: Canvas, horizontal: bool, forward: bool) -> None:
    def put(a: int, b: int) -> None:
        x, y = (a, b) if horizontal else (b, a)
        if not forward:
            if horizontal:
                x = T - 1 - x
            else:
                y = T - 1 - y
        c.set(x, y, P.PAINT_WHITE)

    for a in range(2, 11):
        put(a, 7)
        put(a, 8)
    for i in range(4):
        for b in range(7 - i, 9 + i):
            put(13 - i, b)


# -- paving ----------------------------------------------------------------------------------


def sidewalk(variant: int, curb: Mask, edging: Mask, gx: int, gy: int, tactile: str = '') -> Canvas:
    """Interlocking 8x4 blocks in running bond, with granite curbs facing the road."""
    c = Canvas(T, T, P.SIDEWALK)
    rng = _rng('side', variant, gx, gy)
    for y in range(T):
        row = (gy * T + y) // 4
        offset = 4 if row % 2 else 0
        for x in range(T):
            bx = (gx * T + x + offset) % 8
            by = (gy * T + y) % 4
            block_id = ((gx * T + x + offset) // 8, row)
            warm = (block_id[0] * 3 + block_id[1] * 5) % 11 == 0
            col = P.SIDEWALK_ALT if warm else P.SIDEWALK
            if bx == 0 or by == 0:
                col = P.SIDEWALK_JOINT
            elif by == 1 and bx < 7:
                col = P.SIDEWALK_LIGHT if not warm else col
            c.set(x, y, col)
    for _ in range(3):
        c.set(rng.randrange(T), rng.randrange(T), P.SIDEWALK_JOINT)
    if tactile:
        _tactile(c, tactile)
    _apply_curbs(c, curb)
    _apply_edging(c, edging)
    return c


def _tactile(c: Canvas, mode: str) -> None:
    """Yellow tactile paving: 'dots' at crossings, 'lines' along a guide route."""
    if mode == 'dots_h':
        c.rect(0, 4, T, 8, P.TACTILE)
        for y in range(5, 12, 3):
            for x in range(1, T, 3):
                c.set(x, y, P.TACTILE_DARK)
    elif mode == 'dots_v':
        c.rect(4, 0, 8, T, P.TACTILE)
        for x in range(5, 12, 3):
            for y in range(1, T, 3):
                c.set(x, y, P.TACTILE_DARK)
    elif mode == 'line_v':
        # guide blocks: raised bars running along the walking direction
        c.rect(5, 0, 6, T, P.TACTILE)
        c.vline(6, 0, T, P.TACTILE_DARK)
        c.vline(9, 0, T, P.TACTILE_DARK)
        c.hline(5, T - 1, 6, P.TACTILE_DARK)


def _apply_curbs(c: Canvas, curb: Mask) -> None:
    n, e, s, w = curb
    if s:
        c.hline(0, T - 3, T, P.CURB)
        c.hline(0, T - 2, T, P.CURB)
        c.hline(0, T - 1, T, P.CURB_SHADOW)
    if n:
        c.hline(0, 0, T, P.CURB_SHADOW)
        c.hline(0, 1, T, P.CURB)
        c.hline(0, 2, T, P.CURB)
    if e:
        c.vline(T - 3, 0, T, P.CURB)
        c.vline(T - 2, 0, T, P.CURB)
        c.vline(T - 1, 0, T, P.CURB_SHADOW)
    if w:
        c.vline(0, 0, T, P.CURB_SHADOW)
        c.vline(1, 0, T, P.CURB)
        c.vline(2, 0, T, P.CURB)


def _apply_edging(c: Canvas, edging: Mask) -> None:
    n, e, s, w = edging
    if n:
        c.hline(0, 0, T, P.EDGING_DARK)
        c.hline(0, 1, T, P.EDGING)
    if s:
        c.hline(0, T - 2, T, P.EDGING)
        c.hline(0, T - 1, T, P.EDGING_DARK)
    if w:
        c.vline(0, 0, T, P.EDGING_DARK)
        c.vline(1, 0, T, P.EDGING)
    if e:
        c.vline(T - 2, 0, T, P.EDGING)
        c.vline(T - 1, 0, T, P.EDGING_DARK)


def plaza(variant: int, edging: Mask, gx: int, gy: int) -> Canvas:
    """Large stone slabs for the hotel forecourt, laid on the diagonal grid."""
    c = Canvas(T, T, P.PLAZA)
    for y in range(T):
        for x in range(T):
            ax, ay = gx * T + x, gy * T + y
            if ax % 8 == 0 or ay % 8 == 0:
                c.set(x, y, P.PLAZA_JOINT)
            elif ((ax // 8) + (ay // 8)) % 2 == 0 and (ax % 8 == 1 or ay % 8 == 1):
                c.set(x, y, P.PLAZA_LIGHT)
    rng = _rng('plaza', variant, gx, gy)
    _speckle(c, rng, [P.PLAZA_JOINT], 2)
    _apply_edging(c, edging)
    return c


def lot(variant: int, edging: Mask, gx: int, gy: int) -> Canvas:
    """Poured concrete yard around villas: big slabs, saw cuts, stains."""
    c = Canvas(T, T, P.LOT)
    rng = _rng('lot', variant, gx, gy)
    if gx % 2 == 0:
        c.vline(0, 0, T, P.LOT_JOINT)
    if gy % 2 == 0:
        c.hline(0, 0, T, P.LOT_JOINT)
    _speckle(c, rng, [P.LOT_JOINT, P.LOT_LIGHT, P.LOT_LIGHT], 10)
    if variant % 6 == 2:
        c.ellipse(rng.randrange(4, 12), rng.randrange(4, 12), 3, 2, P.LOT_JOINT)
    _apply_edging(c, edging)
    return c


def path(variant: int, edging: Mask, gx: int, gy: int) -> Canvas:
    """Park path: warm square pavers."""
    c = Canvas(T, T, P.PATH)
    for y in range(T):
        for x in range(T):
            ax, ay = gx * T + x, gy * T + y
            if ax % 5 == 0 or ay % 5 == 0:
                c.set(x, y, P.PATH_JOINT)
            elif ax % 5 == 1 and ay % 5 != 0:
                c.set(x, y, P.PATH_LIGHT)
    _apply_edging(c, edging)
    return c


def deck(variant: int, edging: Mask, gx: int, gy: int) -> Canvas:
    """Wooden terrace boards (cafe)."""
    c = Canvas(T, T, P.DECK)
    for y in range(T):
        if (gy * T + y) % 4 == 0:
            c.hline(0, y, T, P.DECK_DARK)
        elif (gy * T + y) % 4 == 1:
            c.hline(0, y, T, P.DECK_LIGHT)
    rng = _rng('deck', gx, gy)
    for row in range(4):
        x = (gx * 5 + row * 7 + rng.randrange(4)) % T
        c.vline(x, row * 4 + 1, 3, P.DECK_DARK)
        c.set(rng.randrange(T), row * 4 + 2, P.WOOD_DARK)
    _apply_edging(c, edging)
    return c


# -- soft ground -----------------------------------------------------------------------------


def grass(variant: int, flowers: bool = False) -> Canvas:
    c = Canvas(T, T, P.GRASS)
    rng = _rng('grass', variant)
    for _ in range(9):
        x, y = rng.randrange(T), rng.randrange(1, T)
        c.set(x, y, P.GRASS_DARK)
        c.set(x, y - 1, P.GRASS_LIGHT)
    for _ in range(5):
        c.set(rng.randrange(T), rng.randrange(T), P.GRASS_DARK)
    if flowers:
        for _ in range(3):
            x, y = rng.randrange(1, T - 1), rng.randrange(1, T - 1)
            col = rng.choice([P.FLOWER_WHITE, P.FLOWER_YELLOW, P.FLOWER_PINK])
            c.set(x, y, col)
    return c


def sand(variant: int, edging: Mask) -> Canvas:
    c = Canvas(T, T, P.SAND)
    rng = _rng('sand', variant)
    _speckle(c, rng, [P.SAND_DARK, P.SAND_LIGHT, P.SAND_LIGHT], 16)
    n, e, s, w = edging
    # rubber/wood border around the sand pit
    if n:
        c.rect(0, 0, T, 2, P.WOOD)
        c.hline(0, 0, T, P.WOOD_LIGHT)
    if s:
        c.rect(0, T - 2, T, 2, P.WOOD)
        c.hline(0, T - 1, T, P.WOOD_DARK)
    if w:
        c.rect(0, 0, 2, T, P.WOOD)
        c.vline(0, 0, T, P.WOOD_LIGHT)
    if e:
        c.rect(T - 2, 0, 2, T, P.WOOD)
        c.vline(T - 1, 0, T, P.WOOD_DARK)
    return c


def flowerbed(variant: int, edging: Mask) -> Canvas:
    """Planted bed: dense low greenery with clusters of seasonal flowers, stone edging."""
    c = Canvas(T, T, P.LEAF_DARK)
    rng = _rng('bed', variant)
    for y in range(T):
        for x in range(T):
            if (x * 7 + y * 5 + variant) % 5 == 0:
                c.set(x, y, P.GRASS_DARK)
            elif (x * 3 + y * 11 + variant) % 7 == 0:
                c.set(x, y, P.LEAF)
    palettes = [
        [P.FLOWER_PINK, P.FLOWER_WHITE],
        [P.FLOWER_YELLOW, P.FLOWER_RED],
        [P.FLOWER_PURPLE, P.FLOWER_WHITE],
        [P.FLOWER_RED, P.FLOWER_YELLOW],
    ]
    cols = palettes[variant % len(palettes)]
    for _ in range(7):
        x, y = rng.randrange(2, T - 3), rng.randrange(2, T - 3)
        col = rng.choice(cols)
        c.rect(x, y, 2, 2, col)
        c.set(x, y, P.FLOWER_WHITE if col != P.FLOWER_WHITE else P.FLOWER_YELLOW)
        c.set(x + 1, y + 2, P.LEAF_DARK)
    _apply_edging(c, edging)
    return c
