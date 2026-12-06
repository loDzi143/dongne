"""Code-drawn Korean buildings in 3/4 top-down view.

Every building is one image: the roof seen from above at the top, the south facade below it.
Images are whole tiles wide and tall, plus a SHADOW strip on the right that falls on the
ground. Light comes from the upper left. Nothing here draws readable text: place names are
rendered by the game, not baked into the art; shop signs carry ordinary Korean trade words.
"""

from __future__ import annotations

import random
from dataclasses import dataclass, field
from typing import Callable, Dict, List, Optional, Sequence, Tuple

import hangul as HG
import palette as P
from canvas import Canvas, Color, mix

T = 16
FLOOR = 16
SHADOW_W = 4

Ramp = Tuple[Color, Color, Color]  # base, dark, light


@dataclass
class Building:
    name: str
    image: Canvas
    w: int  # tiles
    h: int  # tiles
    door: Tuple[int, int]  # px, relative to the image's top-left: where you would walk in
    kind: str = 'building'
    props: Dict[str, object] = field(default_factory=dict)


# -- shared parts ----------------------------------------------------------------------------


def note(c: Canvas, kind: str, x: int, y: int, w: int = 0, h: int = 0, **extra: object) -> None:
    """Records where an animatable detail was drawn (px, relative to the canvas).

    The map export turns these into the hidden `Features` layer so the game can line its
    animations (steam, laundry, curtains, shop lights, doors) up with the art. Drawing is
    unaffected.
    """
    features = c.__dict__.setdefault('features', [])
    features.append({'kind': kind, 'x': x, 'y': y, 'w': w, 'h': h, **extra})


def _finish(body: Canvas, extra_right: int = SHADOW_W) -> Canvas:
    """Outlines the silhouette and adds a soft shadow falling to the right (east)."""
    body.outline(P.OUTLINE)
    out = Canvas(body.w + extra_right, body.h)
    out.__dict__['features'] = list(body.__dict__.get('features', []))
    for y in range(body.h):
        for x in range(body.w):
            c = body.get(x, y)
            if c[3]:
                out.px[x, y] = c
    # shadow: a band to the east of the silhouette, starting a few px down (sun from upper left)
    for y in range(6, body.h):
        right = -1
        for x in range(body.w - 1, -1, -1):
            if body.get(x, y)[3]:
                right = x
                break
        if right < 0:
            continue
        for dx in range(1, extra_right + 1):
            if body.get(right + dx, y)[3] == 0:
                out.set(right + dx, y, P.SHADOW if dx < extra_right else P.SHADOW_SOFT)
    return out


def flat_roof(c: Canvas, x: int, y: int, w: int, h: int, ramp: Ramp, rng: random.Random) -> None:
    base, dark, light = ramp
    c.rect(x, y, w, h, base)
    # waterproof coating: soft brush strokes
    for _ in range(w * h // 40):
        sx, sy = x + rng.randrange(3, max(4, w - 6)), y + rng.randrange(3, max(4, h - 3))
        c.hline(sx, sy, rng.randrange(3, 7), light)
    for _ in range(w * h // 70):
        sx, sy = x + rng.randrange(3, max(4, w - 4)), y + rng.randrange(3, max(4, h - 3))
        c.hline(sx, sy, rng.randrange(2, 5), dark)
    # parapet ring and its shadow on the roof (north and west inner sides)
    c.frame(x, y, w, h, P.PARAPET)
    c.frame(x + 1, y + 1, w - 2, h - 2, P.PARAPET)
    c.hline(x + 2, y + 2, w - 4, P.PARAPET_SHADOW)
    c.vline(x + 2, y + 2, h - 4, P.PARAPET_SHADOW)
    c.hline(x, y, w, P.METAL_LIGHT)
    # drain in the lower right corner
    c.rect(x + w - 5, y + h - 5, 2, 2, dark)


def parapet_face(c: Canvas, x: int, y: int, w: int) -> None:
    c.hline(x, y, w, P.PARAPET)
    c.hline(x, y + 1, w, P.PARAPET_FACE)
    c.hline(x, y + 2, w, P.PARAPET_SHADOW)


def brick_wall(c: Canvas, x: int, y: int, w: int, h: int, ramp: Ramp, rng: random.Random) -> None:
    base, dark, light = ramp
    c.rect(x, y, w, h, base)
    # Kenney-style brick hints: short darker and lighter dashes on a 3px course grid
    for row in range(0, h, 3):
        for _ in range(max(1, w // 9)):
            bx = x + rng.randrange(0, max(1, w - 3))
            c.hline(bx, y + row + rng.randrange(0, 2), rng.choice((2, 3)), rng.choice((dark, dark, light)))


def tile_wall(c: Canvas, x: int, y: int, w: int, h: int, base: Color, joint: Color, light: Color,
              cell_w: int = 8, cell_h: int = 4) -> None:
    c.rect(x, y, w, h, base)
    for yy in range(y, y + h):
        for xx in range(x, x + w):
            if (yy - y) % cell_h == cell_h - 1 or (xx - x) % cell_w == cell_w - 1:
                c.set(xx, yy, joint)
            elif (yy - y) % cell_h == 0 and (xx - x) % cell_w < cell_w - 2:
                c.set(xx, yy, light)


def window(c: Canvas, x: int, y: int, w: int, h: int, rng: random.Random, kind: str = 'slide',
           curtain: Optional[Color] = None, lit: bool = False, frame: Color = P.FRAME) -> None:
    """Aluminium sliding window: light frame, two panes, sill shadow."""
    glass, glass_light, glass_dark = (
        (P.GLASS_LIT, P.GLASS_LIT_LIGHT, P.GLASS_LIT_DARK) if lit else (P.GLASS, P.GLASS_LIGHT, P.GLASS_DARK)
    )
    c.rect(x, y, w, h, frame)
    c.rect(x + 1, y + 1, w - 2, h - 2, glass)
    c.hline(x + 1, y + 1, w - 2, glass_light)
    c.hline(x + 1, y + h - 2, w - 2, glass_dark)
    if kind in ('slide', 'bars', 'curtain', 'quad', 'grille'):
        mid = x + w // 2
        c.vline(mid, y + 1, h - 2, frame)
    if kind == 'quad':
        c.hline(x + 1, y + h // 2, w - 2, frame)
    # diagonal shine
    for i in range(min(3, h - 3)):
        c.set(x + 2 + i, y + h - 3 - i, P.GLASS_SHINE if not lit else P.GLASS_LIT_LIGHT)
    if curtain is not None:
        half = w // 2
        cx = x + 1 if rng.random() < 0.5 else x + half + 1
        c.rect(cx, y + 1, half - 1, h - 2, curtain)
        c.vline(cx + half - 2, y + 1, h - 2, mix(curtain, P.INTERIOR, 0.3))
        if kind not in ('bars', 'grille'):
            note(c, 'curtain', cx, y + 1, half - 1, h - 2)
    if kind == 'bars':
        for bx in range(x + 1, x + w - 1, 2):
            c.vline(bx, y + 1, h - 2, P.BARS)
        c.hline(x, y + h // 2, w, P.BARS)
    elif kind == 'grille':
        # decorative window guard (방범창): a frame with a diamond in each half
        c.frame(x, y, w, h, P.BARS)
        for half in (x + w // 4, x + 3 * w // 4):
            cy = y + h // 2
            c.points([(half, cy - 2), (half - 1, cy - 1), (half + 1, cy - 1), (half - 2, cy),
                      (half + 2, cy), (half - 1, cy + 1), (half + 1, cy + 1), (half, cy + 2)], P.BARS)
    # sill
    c.hline(x - 1, y + h, w + 2, P.PARAPET)
    c.hline(x, y + h + 1, w, P.SHADOW_DEEP)


def ac_unit(c: Canvas, x: int, y: int) -> None:
    """Outdoor AC unit hanging on a bracket, fan grille on the front."""
    c.rect(x, y, 7, 5, P.METAL_LIGHT)
    c.frame(x, y, 7, 5, P.METAL_DARK)
    c.ellipse(x + 4.5, y + 2.5, 1.6, 1.6, P.METAL_DARK)
    c.set(x + 1, y + 1, P.METAL_DARK)
    c.hline(x + 1, y + 5, 5, P.SHADOW_DEEP)


def water_tank(c: Canvas, x: int, y: int, blue: bool = False) -> None:
    body = P.SIGN_BLUE_LIGHT if blue else P.WATER_TANK
    dark = P.SIGN_BLUE if blue else P.WATER_TANK_DARK
    c.rect(x, y + 3, 10, 7, body)
    c.vline(x, y + 3, 7, dark)
    c.vline(x + 9, y + 3, 7, dark)
    c.hline(x, y + 6, 10, dark)
    c.ellipse(x + 5, y + 3, 5, 2.5, mix(body, P.FRAME, 0.4))
    c.ellipse(x + 5, y + 3, 2, 1, dark)
    c.vline(x + 1, y + 10, 2, P.METAL_DARK)
    c.vline(x + 8, y + 10, 2, P.METAL_DARK)


def styro_garden(c: Canvas, x: int, y: int, rng: random.Random) -> None:
    """Rooftop vegetable boxes (옥상 텃밭): white styrofoam crates with greens."""
    c.rect(x, y, 6, 4, P.FLOWER_WHITE)
    c.hline(x, y + 3, 6, P.TILE_SHADOW)
    for i in range(0, 6, 2):
        c.set(x + i, y - 1, P.LEAF_DARK)
        c.set(x + i + 1, y, P.LEAF)
        c.set(x + i, y, P.GRASS_LIGHT)
    if rng.random() < 0.5:
        c.set(x + 2, y - 1, P.FLOWER_RED)  # chilli peppers


def laundry(c: Canvas, x: int, y: int, w: int, rng: random.Random) -> None:
    c.vline(x, y, 7, P.METAL_DARK)
    c.vline(x + w, y, 7, P.METAL_DARK)
    c.hline(x, y + 1, w, P.METAL)
    cx = x + 2
    while cx < x + w - 2:
        col = rng.choice(P.CURTAINS + [P.SE_GREEN, P.SIGN_BLUE_LIGHT])
        cw = rng.choice((2, 3))
        chh = rng.choice((3, 4))
        c.rect(cx, y + 2, cw, chh, col)
        cx += cw + 1
    note(c, 'laundry', x + 1, y + 2, w - 1, 4)


def door(c: Canvas, x: int, y: int, w: int, h: int, kind: str = 'glass') -> None:
    c.rect(x - 1, y - 1, w + 2, h + 1, P.CONCRETE_DARK)
    if kind == 'glass':
        c.rect(x, y, w, h, P.METAL_LIGHT)
        c.rect(x + 1, y + 1, w - 2, h - 2, P.GLASS_DARK)
        c.hline(x + 1, y + 1, w - 2, P.GLASS)
        c.vline(x + w // 2, y, h, P.METAL_LIGHT)
        c.set(x + w // 2 - 1, y + h // 2, P.METAL_DARK)
    elif kind == 'metal':
        c.rect(x, y, w, h, h_('#7b6a62'))
        c.frame(x, y, w, h, h_('#5f504a'))
        c.set(x + w - 2, y + h // 2, P.LAMP)
    elif kind == 'wood':
        c.rect(x, y, w, h, P.WOOD)
        c.frame(x, y, w, h, P.WOOD_DEEP)
        c.rect(x + 2, y + 2, w - 4, h // 2 - 1, P.GLASS_LIT)
        c.set(x + w - 2, y + h // 2 + 1, P.HOTEL_GOLD)


def h_(value: str) -> Color:
    from canvas import hex_color

    return hex_color(value)


def canopy(c: Canvas, x: int, y: int, w: int, color: Color = P.METAL_LIGHT, style: str = 'flat') -> None:
    """Entrance canopy: flat steel, translucent polycarbonate, a little tiled roof or glass."""
    if style == 'poly':
        c.rect(x, y - 1, w, 3, h_('#9fd8c6'))
        c.hline(x, y - 1, w, h_('#c9efe2'))
        for k in range(x + 2, x + w, 4):
            c.vline(k, y - 1, 3, h_('#7bbfa9'))
        c.hline(x, y + 2, w, P.SHADOW_DEEP)
    elif style == 'tile':
        ramp = HOUSE_ROOFS['terracotta']
        c.rect(x - 1, y - 1, w + 2, 3, ramp[0])
        c.hline(x - 1, y - 1, w + 2, ramp[2])
        for k in range(x - 1, x + w + 1, 3):
            c.set(k, y + 1, ramp[1])
        c.hline(x - 1, y + 2, w + 2, P.SHADOW_DEEP)
    elif style == 'glass':
        c.rect(x, y, w, 2, P.GLASS_LIGHT)
        c.hline(x, y, w, P.GLASS_SHINE)
        c.set(x + 1, y + 2, P.METAL_DARK)
        c.set(x + w - 2, y + 2, P.METAL_DARK)
        c.line(x + 1, y + 2, x - 1, y + 5, P.METAL_DARK)
        c.line(x + w - 2, y + 2, x + w, y + 5, P.METAL_DARK)
    else:
        c.rect(x, y, w, 2, color)
        c.hline(x, y, w, P.FRAME)
        c.hline(x, y + 2, w, P.SHADOW_DEEP)


def number_plate(c: Canvas, x: int, y: int) -> None:
    """Blue address plate next to the entrance (도로명 주소판)."""
    c.rect(x, y, 4, 3, P.SIGN_BLUE)
    c.hline(x + 1, y + 1, 2, P.FLOWER_WHITE)


def gas_pipe(c: Canvas, x: int, y0: int, y1: int, branches: Sequence[int]) -> None:
    """Yellow gas pipe running down the facade, a branch into each floor."""
    c.vline(x, y0, y1 - y0, P.GAS_PIPE)
    c.vline(x + 1, y0, y1 - y0, P.GAS_PIPE_DARK)
    for by in branches:
        c.hline(x - 3, by, 3, P.GAS_PIPE)
        c.set(x - 3, by + 1, P.GAS_PIPE_DARK)
        c.set(x + 2, by, P.GAS_PIPE_DARK)


def glyphs(c: Canvas, x: int, y: int, w: int, color: Color, rng: random.Random) -> None:
    """Abstract sign lettering: blocky marks, deliberately not readable text."""
    cx = x
    while cx + 3 <= x + w:
        pattern = rng.choice(GLYPHS)
        for gy, row in enumerate(pattern):
            for gx, ch in enumerate(row):
                if ch == '#':
                    c.set(cx + gx, y + gy, color)
        cx += 4


GLYPHS = [
    ['#.#', '###', '#.#', '.#.'],
    ['##.', '.#.', '###', '#.#'],
    ['###', '#..', '###', '..#'],
    ['#.#', '#.#', '###', '.#.'],
    ['.#.', '###', '.#.', '###'],
    ['###', '.#.', '#.#', '###'],
]


def plant_pot(c: Canvas, x: int, y: int, rng: random.Random, big: bool = False) -> None:
    pot = rng.choice([P.WOOD_LIGHT, h_('#c4673f'), P.FLOWER_WHITE, P.CONCRETE])
    if big:
        c.rect(x, y + 5, 6, 4, pot)
        c.hline(x, y + 8, 6, mix(pot, P.OUTLINE, 0.35))
        c.ellipse(x + 3, y + 3, 4, 3.5, P.LEAF)
        c.ellipse(x + 2.5, y + 2.5, 2.5, 2, P.LEAF_LIGHT)
        c.points([(x + 1, y + 5), (x + 5, y + 4)], P.LEAF_DARK)
    else:
        c.rect(x, y + 3, 4, 3, pot)
        c.hline(x, y + 5, 4, mix(pot, P.OUTLINE, 0.35))
        c.rect(x, y, 4, 3, P.LEAF)
        c.set(x + 1, y, P.LEAF_LIGHT)
        c.set(x + 3, y + 1, P.LEAF_DARK)


def car_front(c: Canvas, x: int, y: int, color: Color) -> None:
    """A parked car seen from the front, for villa pilotis."""
    dark = mix(color, P.OUTLINE, 0.4)
    c.rect(x, y + 4, 14, 6, color)
    c.rect(x + 2, y, 10, 5, color)
    c.rect(x + 3, y + 1, 8, 3, P.GLASS_DARK)
    c.hline(x + 3, y + 1, 8, P.GLASS)
    c.hline(x, y + 9, 14, dark)
    c.rect(x + 1, y + 6, 2, 1, P.LAMP_LIGHT)
    c.rect(x + 11, y + 6, 2, 1, P.LAMP_LIGHT)
    c.rect(x + 5, y + 7, 4, 1, P.OUTLINE_SOFT)
    c.rect(x + 1, y + 10, 2, 2, P.OUTLINE)
    c.rect(x + 11, y + 10, 2, 2, P.OUTLINE)


# -- villa (빌라) -----------------------------------------------------------------------------

BRICKS: Dict[str, Ramp] = {
    'red': (P.BRICK, P.BRICK_DARK, P.BRICK_LIGHT),
    'brown': (P.BRICK2, P.BRICK2_DARK, P.BRICK2_LIGHT),
    'tan': (P.BRICK3, P.BRICK3_DARK, P.BRICK3_LIGHT),
}
ROOFS: Dict[str, Ramp] = {
    'green': (P.ROOF_GREEN, P.ROOF_GREEN_DARK, P.ROOF_GREEN_LIGHT),
    'grey': (P.ROOF_GREY, P.ROOF_GREY_DARK, P.ROOF_GREY_LIGHT),
    'terra': (P.ROOF_TERRA, P.ROOF_TERRA_DARK, P.ROOF_TERRA_LIGHT),
    'blue': (P.ROOF_BLUE, P.ROOF_BLUE_DARK, P.ROOF_BLUE_LIGHT),
}


# -- facade materials and details ------------------------------------------------------------

WALLS: Dict[str, Ramp] = {
    'render-white': (P.RENDER_WHITE, P.RENDER_WHITE_DARK, P.RENDER_WHITE_LIGHT),
    'render-beige': (P.RENDER_BEIGE, P.RENDER_BEIGE_DARK, P.RENDER_BEIGE_LIGHT),
    'stone': (P.STONE, P.STONE_DARK, P.STONE_LIGHT),
    'paint-mint': (P.PAINT_MINT, P.PAINT_MINT_DARK, P.PAINT_MINT_LIGHT),
    'paint-peach': (P.PAINT_PEACH, P.PAINT_PEACH_DARK, P.PAINT_PEACH_LIGHT),
    'paint-sky': (P.PAINT_SKY, P.PAINT_SKY_DARK, P.PAINT_SKY_LIGHT),
}


def render_wall(c: Canvas, x: int, y: int, w: int, h: int, ramp: Ramp, rng: random.Random) -> None:
    """Stucco or painted render: flat colour, a few trowel marks and faint rain streaks."""
    base, dark, light = ramp
    c.rect(x, y, w, h, base)
    for _ in range(w * h // 60):
        c.set(x + rng.randrange(w), y + rng.randrange(h), light if rng.random() < 0.6 else dark)
    for _ in range(max(1, w // 24)):
        sx = x + rng.randrange(2, max(3, w - 2))
        c.vline(sx, y + 3, rng.randrange(3, 7), mix(base, dark, 0.5))


def stone_wall(c: Canvas, x: int, y: int, w: int, h: int, ramp: Ramp, rng: random.Random) -> None:
    """Granite cladding panels (화강석): large slabs in slightly different greys."""
    base, dark, light = ramp
    c.rect(x, y, w, h, base)
    for row, yy in enumerate(range(y, y + h, 6)):
        off = 0 if row % 2 == 0 else 6
        for xx in range(x - off, x + w, 12):
            tone = rng.choice((base, base, light, mix(base, dark, 0.35)))
            c.rect(max(x, xx), yy, min(11, x + w - max(x, xx)), min(5, y + h - yy), tone)
        c.hline(x, min(yy + 5, y + h - 1), w, dark)


def facade(c: Canvas, material: str, x: int, y: int, w: int, h: int, rng: random.Random) -> Ramp:
    """Paints a facade in one material and returns its ramp (for floor lines and trims)."""
    if material.startswith('brick'):
        ramp = BRICKS[material.split(':')[1] if ':' in material else 'red']
        brick_wall(c, x, y, w, h, ramp, rng)
    elif material == 'stone':
        ramp = WALLS['stone']
        stone_wall(c, x, y, w, h, ramp, rng)
    else:
        ramp = WALLS[material]
        render_wall(c, x, y, w, h, ramp, rng)
    return ramp


def crown(c: Canvas, W: int, roof_d: int, ramp: Ramp) -> None:
    """Mansard trim (망사르드): a band of roof tiles around a flat roof, steepest at the front."""
    base, dark, light = ramp
    band = 7
    # front slope, seen almost face-on: rows of tiles getting darker towards the eaves
    for i in range(band):
        col = light if i < 2 else base if i < 5 else dark
        c.hline(0, roof_d - band + i, W, col)
    for x in range(0, W, 3):
        for yy in range(roof_d - band + 1, roof_d - 1, 2):
            c.set(x + (yy // 2) % 2, yy, dark)
    c.hline(0, roof_d - band - 1, W, P.METAL_LIGHT)  # ridge cap
    # side and back slopes, seen from above: thin strips
    for strip in range(4):
        col = light if strip == 0 else base
        c.vline(strip, 0, roof_d - band, col)
        c.vline(W - 1 - strip, 0, roof_d - band, dark if strip == 0 else base)
        c.hline(0, strip, W, light if strip == 0 else base)
    c.hline(4, 4, W - 8, dark)
    c.vline(4, 4, roof_d - band - 5, dark)
    c.hline(0, roof_d - 1, W, P.SHADOW_DEEP)


def downspout(c: Canvas, x: int, y0: int, y1: int) -> None:
    """Rain pipe (선홈통) from the parapet to the ground, with brackets and a shoe."""
    c.rect(x - 1, y0, 4, 2, P.DOWNSPOUT)
    c.vline(x, y0 + 2, y1 - y0 - 3, P.DOWNSPOUT)
    c.vline(x + 1, y0 + 2, y1 - y0 - 3, P.DOWNSPOUT_DARK)
    for by in range(y0 + 8, y1 - 3, 12):
        c.hline(x - 1, by, 4, P.METAL_DARK)
    c.rect(x, y1 - 2, 3, 1, P.DOWNSPOUT_DARK)


def wall_dish(c: Canvas, x: int, y: int) -> None:
    """Small satellite dish on a wall bracket."""
    c.hline(x + 4, y + 3, 2, P.METAL_DARK)
    c.ellipse(x + 2, y + 2, 2.5, 2.5, P.FLOWER_WHITE)
    c.set(x + 1, y + 1, P.METAL_LIGHT)
    c.set(x + 2, y + 2, P.METAL_DARK)
    c.set(x + 3, y + 4, P.WATER_TANK_DARK)


def mailboxes(c: Canvas, x: int, y: int, cols: int = 3) -> None:
    """Bank of apartment mailboxes (우편함) by the entrance."""
    w = cols * 3 + 1
    c.rect(x, y, w, 7, P.METAL)
    c.frame(x, y, w, 7, P.METAL_DARK)
    for i in range(cols):
        for j in range(2):
            c.hline(x + 1 + i * 3, y + 2 + j * 3, 2, P.OUTLINE_SOFT)


def meter_box(c: Canvas, x: int, y: int) -> None:
    """Grey electricity meter box (계량기함) with a little window."""
    c.rect(x, y, 6, 7, P.CONCRETE_LIGHT)
    c.frame(x, y, 6, 7, P.CONCRETE_DARK)
    c.rect(x + 1, y + 2, 4, 2, P.GLASS_DARK)
    c.set(x + 2, y + 2, P.GLASS_SHINE)
    c.vline(x + 3, y + 7, 3, P.OUTLINE_SOFT)  # cable into the ground


def cctv(c: Canvas, x: int, y: int) -> None:
    c.hline(x, y, 2, P.METAL_DARK)
    c.rect(x + 1, y + 1, 4, 2, P.FLOWER_WHITE)
    c.set(x + 4, y + 2, P.OUTLINE)


def facade_cable(c: Canvas, x0: int, x1: int, y: int, drops: Sequence[int]) -> None:
    """Telecom cable clipped along the facade under the parapet, dropping into a few windows."""
    for x in range(x0, x1):
        sag = 1 if ((x - x0) // 9) % 2 else 0
        c.set(x, y + sag, P.OUTLINE)
    for dx in drops:
        c.vline(dx, y + 1, 5, P.OUTLINE)
        c.set(dx, y + 6, P.METAL_DARK)


def ext_stairs(c: Canvas, x: int, y_top: int, y_bottom: int, w: int = 14) -> None:
    """Steel exterior stair (철제 계단) climbing the facade to the rooftop room."""
    steps = (y_bottom - y_top) // 3
    for i in range(steps):
        sy = y_bottom - 3 - i * 3
        sx = x + (i * (w - 5)) // max(1, steps - 1)
        c.rect(sx, sy, 5, 1, P.METAL_DARK)
        c.set(sx, sy + 1, P.SHADOW_DEEP)
    # stringer and handrail
    c.line(x, y_bottom - 1, x + w - 1, y_top + 1, P.OUTLINE_SOFT)
    c.line(x, y_bottom - 6, x + w - 1, y_top - 4, P.METAL_DARK)
    c.vline(x, y_bottom - 6, 6, P.METAL_DARK)


def open_balcony(c: Canvas, x: int, y: int, w: int, rng: random.Random) -> None:
    """Open balcony: a recess with plants or laundry behind a painted steel railing."""
    c.rect(x, y + 2, w, 11, P.INTERIOR)
    c.hline(x, y + 2, w, P.SHADOW_DEEP)
    window(c, x + 2, y + 3, w - 4, 7, rng, 'slide',
           curtain=rng.choice(P.CURTAINS) if rng.random() < 0.6 else None)
    if rng.random() < 0.5:
        laundry(c, x + 1, y + 3, w - 3, rng)
    else:
        for k in range(x + 2, x + w - 3, 5):
            plant_pot(c, k, y + 6, rng)
    rail = rng.choice([P.FRAME, P.OUTLINE_SOFT, h_('#4b8a6a')])
    c.hline(x - 1, y + 9, w + 2, rail)
    c.hline(x - 1, y + 13, w + 2, rail)
    for rx in range(x, x + w, 2):
        c.vline(rx, y + 10, 3, rail)
    c.hline(x - 1, y + 14, w + 2, P.SHADOW_DEEP)


def airing_blanket(c: Canvas, x: int, y: int, rng: random.Random) -> None:
    """A quilt (이불) folded over a balcony railing to air in the sun."""
    col = rng.choice([h_('#f1b089'), h_('#d9a3c7'), h_('#a8c8e8'), h_('#f6e0a8')])
    note(c, 'quilt', x, y, 10, 7)
    c.rect(x, y, 10, 6, col)
    c.hline(x, y, 10, mix(col, P.FLOWER_WHITE, 0.4))
    for k in range(x + 1, x + 10, 3):
        c.set(k, y + 3, mix(col, P.OUTLINE, 0.25))
    c.hline(x, y + 6, 10, P.SHADOW_DEEP)


def roof_deck(c: Canvas, x: int, y: int, rng: random.Random) -> None:
    """Small rooftop terrace: timber deck, a plastic table with two chairs and a parasol."""
    c.rect(x, y, 18, 12, P.DECK)
    for k in range(y + 2, y + 12, 3):
        c.hline(x, k, 18, P.DECK_DARK)
    c.ellipse(x + 9, y + 5, 3, 2, P.FLOWER_WHITE)
    c.rect(x + 3, y + 5, 3, 3, h_('#2f6fb3'))
    c.rect(x + 13, y + 5, 3, 3, h_('#2f6fb3'))
    col = rng.choice([P.SE_RED, h_('#3fbfa0'), P.FLOWER_YELLOW])
    c.ellipse(x + 9, y + 2, 5, 2.5, col)
    c.hline(x + 5, y + 2, 9, mix(col, P.FLOWER_WHITE, 0.4))
    c.frame(x, y, 18, 12, P.WOOD_DARK)


def vent_turbine(c: Canvas, x: int, y: int) -> None:
    """Spinning roof ventilator (무동력 흡출기): a silver dome on a short neck."""
    note(c, 'vent', x, y, 7, 7)
    c.rect(x + 1, y + 4, 4, 3, P.METAL_DARK)
    c.ellipse(x + 3, y + 3, 3, 3, P.METAL_LIGHT)
    for k in range(x + 1, x + 6, 2):
        c.vline(k, y + 1, 4, P.METAL)
    c.set(x + 3, y, P.FRAME)


def tv_antenna(c: Canvas, x: int, y: int) -> None:
    c.vline(x + 4, y, 10, P.METAL_DARK)
    for i, half in enumerate((4, 3, 2)):
        c.hline(x + 4 - half, y + 1 + i * 2, half * 2 + 1, P.METAL_DARK)
    c.rect(x + 3, y + 10, 3, 1, P.OUTLINE_SOFT)


def roof_garden(c: Canvas, x: int, y: int, rng: random.Random, w: int = 16) -> None:
    """Raised rooftop bed (옥상정원) edged with timber, mixed greens and a few flowers."""
    c.rect(x, y, w, 9, P.WOOD)
    c.rect(x + 1, y + 1, w - 2, 6, P.SOIL)
    for k in range(x + 1, x + w - 1):
        c.set(k, y + 1 + rng.randrange(0, 3), rng.choice((P.LEAF, P.LEAF_DARK, P.GRASS_LIGHT)))
        if rng.random() < 0.5:
            c.set(k, y + 4 + rng.randrange(0, 2), rng.choice((P.LEAF, P.GRASS)))
    for _ in range(3):
        c.set(x + rng.randrange(2, w - 2), y + rng.randrange(2, 6),
              rng.choice((P.FLOWER_RED, P.FLOWER_YELLOW, P.FLOWER_PINK)))
    c.hline(x, y + 8, w, P.WOOD_DARK)


def hangul(c: Canvas, x: int, y: int, text: str, color: Color, vertical: bool = False,
           shadow: Optional[Color] = None) -> None:
    """Sign lettering from the Galmuri bitmaps (see hangul.py)."""
    if vertical:
        for i, ch in enumerate(text):
            glyph = HG.GLYPHS[ch]
            gx = x + (11 - len(glyph[0])) // 2
            for gy, row in enumerate(glyph):
                for k, on in enumerate(row):
                    if on == '#':
                        if shadow is not None:
                            c.set(gx + k + 1, y + i * 12 + gy + 1, shadow)
                        c.set(gx + k, y + i * 12 + gy, color)
        return
    mask = HG.text_mask(text)
    for gy, row in enumerate(mask):
        for k, on in enumerate(row):
            if on:
                if shadow is not None and not (k + 1 < len(row) and row[k + 1]):
                    c.set(x + k + 1, y + gy, shadow)
                c.set(x + k, y + gy, color)


def _bay_plan(rng: random.Random, bays: int, balcony: str = 'enclosed') -> List[str]:
    """Splits a facade into 16 px bays: windows, balconies (enclosed or open), blank wall."""
    plan: List[str] = []
    i = 0
    while i < bays:
        left = bays - i
        r = rng.random()
        if left >= 2 and r < 0.38:
            kind = balcony if balcony != 'mixed' else rng.choice(('enclosed', 'open'))
            plan += ['open', 'open+'] if kind == 'open' else ['balc', 'balc+']
            i += 2
        elif r < 0.8:
            plan.append('win')
            i += 1
        else:
            plan.append('wall')
            i += 1
    if 'win' not in plan and bays > 1:
        plan[-1] = 'win'
    return plan


def _rooftop(c: Canvas, rng: random.Random, x: int, y: int, w: int, h: int,
             items: Sequence[str]) -> None:
    """Rooftop clutter inside the parapet. (x, y, w, h) is the roof's inner area."""
    cursor = x + 2
    if 'hut' in items and w >= 40 and h >= 26:
        hut_w = rng.choice((26, 30, 34))
        hx = x + w - hut_w - 3 if rng.random() < 0.5 else x + 3
        hut(c, hx, y + 1, hut_w, rng)
        if hx < x + w // 2:
            cursor = hx + hut_w + 3
    else:
        hx = -1
    slots = [i for i in items if i != 'hut']
    rng.shuffle(slots)
    for item in slots:
        if cursor > x + w - 12:
            break
        if hx >= 0 and hx <= cursor + 12 and cursor <= hx + 34:
            cursor = hx + 37
            if cursor > x + w - 12:
                break
        oy = y + rng.randrange(2, max(3, h - 13))
        if item == 'tank':
            water_tank(c, cursor, oy, blue=rng.random() < 0.3)
            cursor += 13
        elif item == 'ac':
            ac_unit(c, cursor, oy + 4)
            if rng.random() < 0.6:
                ac_unit(c, cursor, oy + 10)
            cursor += 10
        elif item == 'pots':
            styro_garden(c, cursor, oy + 5, rng)
            styro_garden(c, cursor + 7, oy + 5, rng)
            cursor += 15
        elif item == 'laundry':
            laundry(c, cursor, oy + 1, 12, rng)
            cursor += 16
        elif item == 'solar':
            c.rect(cursor, oy + 2, 12, 8, P.HOTEL_NAVY)
            for gx in range(cursor + 3, cursor + 12, 3):
                c.vline(gx, oy + 2, 8, P.HOTEL_NAVY_LIGHT)
            c.hline(cursor, oy + 6, 12, P.HOTEL_NAVY_LIGHT)
            c.hline(cursor, oy + 10, 12, P.SHADOW_DEEP)
            cursor += 15
        elif item == 'vent':
            vent_turbine(c, cursor, oy + 3)
            if rng.random() < 0.5:
                vent_turbine(c, cursor + 7, oy + 4)
                cursor += 7
            cursor += 9
        elif item == 'antenna':
            tv_antenna(c, cursor, oy)
            cursor += 11
        elif item == 'garden':
            roof_garden(c, cursor, oy + 1, rng)
            cursor += 19
        elif item == 'deck':
            roof_deck(c, cursor, oy, rng)
            cursor += 21
        elif item == 'dish':
            c.ellipse(cursor + 3, oy + 5, 3, 3, P.FLOWER_WHITE)
            c.ellipse(cursor + 3, oy + 5, 1.2, 1.2, P.METAL_DARK)
            cursor += 9


def hut(c: Canvas, x: int, y: int, w: int, rng: random.Random) -> None:
    """Rooftop room (옥탑방): its own little roof and a front with a door and window."""
    roof_col = rng.choice([h_('#5d7bb0'), h_('#7a8aa6'), P.ROOF_GREEN_DARK])
    c.rect(x, y, w, 6, roof_col)
    c.hline(x, y, w, mix(roof_col, P.FRAME, 0.4))
    for gx in range(x + 2, x + w, 4):
        c.vline(gx, y + 1, 5, mix(roof_col, P.OUTLINE, 0.25))
    c.rect(x, y + 6, w, 13, P.TILE_WHITE)
    c.hline(x, y + 6, w, P.SHADOW_DEEP)
    door(c, x + 3, y + 9, 6, 10, 'metal')
    window(c, x + w - 13, y + 9, 9, 6, rng, 'slide', curtain=rng.choice(P.CURTAINS))
    c.frame(x - 1, y - 1, w + 2, 21, P.OUTLINE_SOFT)


def villa(seed: str, w: int, floors: int, brick: str = 'red', roof: str = 'green',
          roof_tiles: int = 2, piloti: bool = False,
          rooftop: Sequence[str] = ('tank', 'ac', 'pots'),
          wall: Optional[str] = None, ground_wall: Optional[str] = None,
          crown_roof: Optional[str] = None, balcony: str = 'enclosed',
          frame: Color = P.FRAME, details: Sequence[str] = (),
          windows: str = 'slide', entrance: str = 'flat', rail: str = 'dots') -> Building:
    """Multi-family villa (다세대 빌라).

    `wall` is the facade material ('brick:red', 'render-white', 'stone', 'paint-mint'…), with
    an optional different `ground_wall` (two-tone facades). `crown_roof` adds a mansard trim in
    one of HOUSE_ROOFS. `balcony` is 'enclosed', 'open' or 'mixed'. `details` picks extras:
    downspout, dish, mailbox, cctv, cable, stairs, airing. `windows` ('slide', 'quad',
    'grille'), `entrance` (canopy: flat, poly, tile, glass) and `rail` (dots, glass, bars) vary
    the smaller parts so neighbouring villas don't look stamped from one mould.
    """
    rng = random.Random(seed)
    W = w * T
    roof_d = roof_tiles * T
    H = roof_d + floors * FLOOR
    c = Canvas(W, H)
    flat_roof(c, 0, 0, W, roof_d, ROOFS[roof], rng)
    if crown_roof:
        crown(c, W, roof_d, HOUSE_ROOFS[crown_roof])
        _rooftop(c, rng, 6, 6, W - 12, roof_d - 14, [i for i in rooftop if i != 'hut'])
    else:
        _rooftop(c, rng, 3, 3, W - 6, roof_d - 6, rooftop)

    fy = roof_d
    material = wall or f'brick:{brick}'
    ramp = facade(c, material, 0, fy, W, floors * FLOOR, rng)
    if ground_wall:
        facade(c, ground_wall, 0, fy + (floors - 1) * FLOOR, W, FLOOR, rng)
        c.hline(0, fy + (floors - 1) * FLOOR, W, P.PARAPET)
    if not crown_roof:
        parapet_face(c, 0, fy, W)
    else:
        c.hline(0, fy, W, ramp[1])

    bays = w
    plan = _bay_plan(rng, bays, balcony)
    if 'stairs' in details:
        plan[-1] = 'wall'
    pipe_bay = rng.randrange(bays)
    door_x = 0
    for f in range(floors):
        y = fy + f * FLOOR
        ground = f == floors - 1
        if not ground:
            c.hline(0, y + FLOOR - 1, W, ramp[1])
            _upper_floor(c, rng, plan, y, f, frame, skip_last='stairs' in details,
                         windows=windows, rail=rail)
        else:
            door_x = _villa_ground(c, rng, plan, y, W, piloti, details, entrance)
    # gas pipe
    px = pipe_bay * T + 14
    if plan[pipe_bay] not in ('balc', 'open') and not ('stairs' in details and pipe_bay == bays - 1):
        gas_pipe(c, px, fy + 3, H - 3, [fy + f * FLOOR + 8 for f in range(floors)])
    if 'cable' in details:
        drops = [i * T + 3 for i, b in enumerate(plan) if b == 'win'][:2]
        facade_cable(c, 1, W - 1, fy + 3, drops)
    if 'dish' in details:
        walls = [i for i, b in enumerate(plan) if b == 'wall'] or [0]
        bx = walls[0] * T
        wall_dish(c, bx + 9 if walls != [0] else bx + 1, fy + 3)
    if 'downspout' in details:
        downspout(c, W - 3 if 'stairs' not in details else 1, fy + 1, H - 1)
    if 'stairs' in details:
        ext_stairs(c, (w - 1) * T + 1, fy + 2, H - 2, 14)
    if 'airing' in details:
        balconies = [i for i, b in enumerate(plan) if b in ('balc', 'open')]
        if balconies:
            bx = balconies[0] * T + 4
            airing_blanket(c, bx, fy + FLOOR * min(1, floors - 2) + 8, random.Random(seed + 'air'))
    # plinth
    c.hline(0, H - 2, W, P.CONCRETE)
    c.hline(0, H - 1, W, P.CONCRETE_DARK)
    img = _finish(c)
    return Building(seed, img, w, H // T, (door_x + 4, H), 'villa')


def _upper_floor(c: Canvas, rng: random.Random, plan: List[str], y: int, floor_index: int,
                 frame: Color = P.FRAME, skip_last: bool = False, windows: str = 'slide',
                 rail: str = 'dots') -> None:
    for i, bay in enumerate(plan):
        x = i * T
        if skip_last and i == len(plan) - 1:
            continue
        if bay == 'win':
            window(c, x + 3, y + 4, 10, 8, rng, windows,
                   curtain=rng.choice(P.CURTAINS) if rng.random() < 0.55 else None, frame=frame)
            if rng.random() < 0.25:
                # flower box under the window
                c.rect(x + 3, y + 13, 10, 2, P.WOOD_DARK)
                for k in range(x + 4, x + 12, 2):
                    c.set(k, y + 12, rng.choice((P.LEAF, P.FLOWER_RED, P.FLOWER_PINK, P.LEAF_DARK)))
        elif bay == 'open':
            open_balcony(c, x + 2, y, 2 * T - 4, rng)
        elif bay == 'balc':
            # enclosed balcony spanning two bays: glass box with a railing in front
            bx, bw = x + 2, 2 * T - 4
            c.rect(bx, y + 2, bw, 12, frame)
            c.rect(bx + 1, y + 3, bw - 2, 8, P.GLASS)
            c.hline(bx + 1, y + 3, bw - 2, P.GLASS_LIGHT)
            for mx in range(bx + 7, bx + bw - 1, 7):
                c.vline(mx, y + 3, 8, frame)
            # what's on the balcony: laundry or plants behind the glass
            if rng.random() < 0.5:
                for k in range(3):
                    c.rect(bx + 3 + k * 4, y + 5, 2, 3, rng.choice(P.CURTAINS))
            else:
                for k in range(3):
                    c.rect(bx + 2 + k * 8, y + 8, 3, 3, P.LEAF)
            if rail == 'glass':
                c.rect(bx - 1, y + 10, bw + 2, 4, P.GLASS_LIGHT)
                c.hline(bx - 1, y + 10, bw + 2, P.METAL_LIGHT)
                for rx in range(bx + 4, bx + bw, 8):
                    c.vline(rx, y + 11, 3, P.METAL_DARK)
            elif rail == 'bars':
                c.hline(bx - 1, y + 10, bw + 2, P.OUTLINE_SOFT)
                for rx in range(bx - 1, bx + bw + 1, 2):
                    c.vline(rx, y + 11, 3, P.OUTLINE_SOFT)
            else:
                c.rect(bx - 1, y + 11, bw + 2, 3, P.PARAPET)
                c.hline(bx - 1, y + 13, bw + 2, P.PARAPET_SHADOW)
                for rx in range(bx, bx + bw, 3):
                    c.set(rx, y + 12, P.METAL_DARK)
            c.hline(bx, y + 14, bw, P.SHADOW_DEEP)
        elif bay == 'wall':
            r = rng.random()
            if r < 0.5:
                ac_unit(c, x + 4, y + 6)
            elif r < 0.65:
                ac_unit(c, x + 1, y + 6)
                ac_unit(c, x + 8, y + 8)
            else:
                window(c, x + 5, y + 4, 6, 5, rng, 'fixed', frame=frame)


def _villa_ground(c: Canvas, rng: random.Random, plan: List[str], y: int, W: int, piloti: bool,
                  details: Sequence[str] = (), entrance: str = 'flat') -> int:
    bays = len(plan)
    entry_bay = rng.randrange(bays - (1 if 'stairs' in details else 0))
    if piloti:
        # open-ground-floor parking (필로티): dark void, columns, parked cars
        c.rect(0, y + 1, W, FLOOR - 3, P.INTERIOR)
        c.hline(0, y + 1, W, P.SHADOW_DEEP)
        c.hline(0, y + 2, W, P.INTERIOR_LIGHT)
        for i in range(bays):
            if i == entry_bay:
                continue
            if rng.random() < 0.6:
                car_front(c, i * T + 1, y + 2, rng.choice([P.FLOWER_WHITE, P.METAL, h_('#2c2f3a'), P.SE_RED]))
            elif rng.random() < 0.5:
                # parked bicycle against the back wall
                c.line(i * T + 4, y + 11, i * T + 11, y + 11, P.METAL_DARK)
                c.ellipse(i * T + 4, y + 11, 2, 2, P.OUTLINE_SOFT)
                c.ellipse(i * T + 11, y + 11, 2, 2, P.OUTLINE_SOFT)
        for cx in list(range(0, W, 2 * T)) + [W - 3]:
            c.rect(cx, y, 3, FLOOR - 2, P.CONCRETE_LIGHT)
            c.vline(cx + 2, y, FLOOR - 2, P.CONCRETE_DARK)
        ex = entry_bay * T + 4
        c.rect(ex - 1, y + 1, 10, FLOOR - 3, P.TILE_WHITE)
        door(c, ex, y + 3, 8, 11, 'glass')
        number_plate(c, ex + 9, y + 3) if ex + 13 < W else None
        if 'mailbox' in details and ex - 12 >= 3:
            mailboxes(c, ex - 12, y + 5)
        if 'cctv' in details:
            cctv(c, ex + 2, y + 1)
        return ex
    util_bay = -1
    if 'mailbox' in details:
        util_bay = entry_bay + 1 if entry_bay + 1 < bays - (1 if 'stairs' in details else 0) else entry_bay - 1
    for i, bay in enumerate(plan):
        x = i * T
        if i == entry_bay:
            # entrance steps, canopy and door differ per building
            c.rect(x + 2, y + 13, 12, 2, P.CONCRETE_LIGHT)
            c.hline(x + 2, y + 14, 12, P.CONCRETE_DARK)
            canopy(c, x + 1, y + 1, 14, style=entrance)
            door(c, x + 4, y + 4, 8, 9, 'wood' if entrance == 'tile' else 'glass')
            number_plate(c, x + 12, y + 5) if x + 16 <= W else None
            if 'cctv' in details:
                cctv(c, x + 10, y + 3)
        elif i == util_bay:
            mailboxes(c, x + 1, y + 5)
            meter_box(c, x + 10, y + 3)
        elif 'stairs' in details and i == bays - 1:
            continue
        elif bay in ('win', 'balc', 'balc+', 'open', 'open+'):
            window(c, x + 3, y + 3, 10, 7, rng, 'bars')
        else:
            if rng.random() < 0.5:
                c.rect(x + 3, y + 6, 10, 7, P.CONCRETE)  # meter box / mail slots
                for mx in range(x + 4, x + 12, 3):
                    c.rect(mx, y + 7, 2, 2, P.METAL_DARK)
    return entry_bay * T + 4


# -- commercial strip (상가) -------------------------------------------------------------------


def shops(seed: str, w: int, floors: int, shop_widths: Sequence[int], roof_tiles: int = 2,
          names: Sequence[str] = (), signs: Sequence[Tuple[Color, Color]] = (),
          blade: Optional[str] = None, roof: str = 'grey',
          rooftop: Sequence[str] = ('ac', 'tank', 'ac', 'dish')) -> Building:
    """Neighbourhood commercial building (근린상가): shops below, offices and academies above.

    Each shop gets a signboard (간판) with its trade written in Hangul (`names`), in the
    colours `signs` (background, letters); `blade` adds a vertical sign for an upstairs business.
    """
    rng = random.Random(seed)
    W = w * T
    roof_d = roof_tiles * T
    H = roof_d + floors * FLOOR + 4
    H = ((H + T - 1) // T) * T  # the extra height goes to the shopfronts
    c = Canvas(W, H)
    flat_roof(c, 0, 0, W, roof_d, ROOFS[roof], rng)
    _rooftop(c, rng, 3, 3, W - 6, roof_d - 6, rooftop)
    fy = roof_d
    tile_wall(c, 0, fy, W, H - fy, P.TILE_WHITE, P.TILE_GREY, P.FRAME)
    parapet_face(c, 0, fy, W)
    # upper floors: wide windows with stickers from the businesses upstairs (학원, 사무실)
    for f in range(floors - 1):
        y = fy + 3 + f * FLOOR
        film = rng.choice(P.SIGN_COLORS)[0]
        for b in range(w):
            x = b * T
            window(c, x + 2, y + 2, 12, 9, rng, 'slide',
                   curtain=None, lit=rng.random() < 0.15)
            if rng.random() < 0.45:
                # window film lettering: a coloured strip across the bottom of the glass
                c.rect(x + 3, y + 8, 10, 2, film)
                for k in range(x + 4, x + 12, 2):
                    c.set(k, y + 8, P.FLOWER_WHITE)
        c.hline(0, y + FLOOR - 1, W, P.TILE_SHADOW)
    # vertical blade sign on the left edge for an upstairs business
    if blade:
        blade_bg, blade_fg = rng.choice(P.SIGN_COLORS)
        bh = len(blade) * 12 + 3
        c.rect(1, fy + 4, 13, bh, blade_bg)
        c.frame(1, fy + 4, 13, bh, P.OUTLINE_SOFT)
        c.hline(2, fy + 5, 11, mix(blade_bg, P.FRAME, 0.35))
        hangul(c, 2, fy + 6, blade, blade_fg, vertical=True)
        c.vline(14, fy + 6, bh - 4, P.SHADOW_DEEP)
    # ground floor shops
    gy0 = fy + 3 + (floors - 1) * FLOOR
    band = 13
    x = 0
    door_x = 0
    for i, sw in enumerate(shop_widths):
        sx, swp = x, sw * T
        if i < len(signs):
            bg, fg = signs[i]
        else:
            bg, fg = P.SIGN_COLORS[(rng.randrange(len(P.SIGN_COLORS)))]
        # signboard band (간판): light edge on top, shadow below, the trade in Hangul
        c.rect(sx + 1, gy0, swp - 2, band, bg)
        c.hline(sx + 1, gy0, swp - 2, mix(bg, P.FRAME, 0.35))
        c.hline(sx + 1, gy0 + band - 1, swp - 2, mix(bg, P.OUTLINE, 0.3))
        c.hline(sx + 1, gy0 + band, swp - 2, P.SHADOW_DEEP)
        name = names[i] if i < len(names) else ''
        if name and HG.text_width(name) <= swp - 6:
            tw = HG.text_width(name)
            hangul(c, sx + (swp - tw) // 2, gy0 + 1, name, fg)
        else:
            glyphs(c, sx + 4, gy0 + 4, min(swp - 8, 20), fg, rng)
        # storefront
        top = gy0 + band + 1
        c.rect(sx + 1, top, swp - 2, H - top - 2, P.METAL_DARK)
        c.rect(sx + 2, top + 1, swp - 4, H - top - 4, P.GLASS_LIT)
        c.hline(sx + 2, top + 1, swp - 4, P.GLASS_LIT_LIGHT)
        # interior hints: shelves, counter
        for k in range(sx + 4, sx + swp - 4, 3):
            c.vline(k, top + 3, 3, rng.choice([P.FLOWER_RED, P.SIGN_BLUE_LIGHT, P.LEAF, P.WOOD_LIGHT]))
        dx = sx + swp // 2 - 4 if sw > 1 else sx + 4
        door(c, dx, top + 1, 8, H - top - 3, 'glass')
        if i == 0:
            door_x = dx
        x += swp
    c.hline(0, H - 2, W, P.CONCRETE)
    c.hline(0, H - 1, W, P.CONCRETE_DARK)
    img = _finish(c)
    return Building(seed, img, w, H // T, (door_x + 4, H), 'shops')


# -- detached house (단독주택) ------------------------------------------------------------------

HOUSE_ROOFS: Dict[str, Ramp] = {
    'slate': (h_('#5d6f9a'), h_('#4a5a82'), h_('#7488b4')),
    'terracotta': (h_('#b8603e'), h_('#954a2e'), h_('#cf7a55')),
    'green': (h_('#4b8a6a'), h_('#3a6e54'), h_('#5ea47f')),
}


def house(seed: str, w: int, roof: str = 'slate', wall: Color = P.RENDER_CREAM,
          gate: Color = P.SIGN_BLUE, fence: str = 'brick:red') -> Building:
    """Single-storey house with a hipped tile roof and a walled front yard with a blue gate."""
    rng = random.Random(seed)
    W = w * T
    roof_h = 30
    wall_h = 16
    yard_h = 12
    fence_h = 6
    H = roof_h + wall_h + yard_h + fence_h
    H = ((H + T - 1) // T) * T
    yard_h = H - roof_h - wall_h - fence_h
    c = Canvas(W, H)
    base, dark, light = HOUSE_ROOFS[roof]
    inset = 6
    # walls first (the roof overhangs them)
    wx0, wx1 = inset - 2, W - inset + 2
    c.rect(wx0, roof_h - 2, wx1 - wx0, wall_h + 2, wall)
    c.hline(wx0, roof_h + wall_h - 1, wx1 - wx0, P.RENDER_CREAM_DARK)
    # hipped roof: trapezoid, ridge at the top
    for yy in range(roof_h):
        t = yy / (roof_h - 1)
        side = int(round((1 - t) * (inset + 6)))
        x0, x1 = max(0, side - 2), W - max(0, side - 2)
        for xx in range(x0, x1):
            col = base
            if yy % 3 == 2:
                col = dark
            elif yy % 3 == 0:
                col = light if (xx + yy // 3 * 2) % 5 != 0 else base
            elif (xx + (yy // 3) * 3) % 6 == 0:
                col = dark
            c.set(xx, yy, col)
        # hip lines
        c.set(x0, yy, dark)
        c.set(x1 - 1, yy, dark)
    ridge_y = 1
    c.rect(inset + 6, ridge_y, W - 2 * (inset + 6), 2, light)
    c.hline(inset + 6, ridge_y + 2, W - 2 * (inset + 6), dark)
    # eave shadow on the wall
    c.hline(wx0, roof_h, wx1 - wx0, P.SHADOW_DEEP)
    c.hline(wx0, roof_h + 1, wx1 - wx0, P.SHADOW)
    # windows and door on the front wall
    door_x = wx0 + (wx1 - wx0) // 2 - 4 + rng.choice((-12, 12)) if w >= 5 else wx0 + 4
    door(c, door_x, roof_h + 4, 8, wall_h - 5, 'wood')
    for wx in range(wx0 + 4, wx1 - 12, 14):
        if abs(wx - door_x) < 12:
            continue
        window(c, wx, roof_h + 4, 10, 7, rng, 'bars' if rng.random() < 0.5 else 'slide',
               curtain=rng.choice(P.CURTAINS))
    # yard
    yy0 = roof_h + wall_h
    c.rect(0, yy0, W, yard_h, P.LOT)
    for _ in range(W // 6):
        c.set(rng.randrange(W), yy0 + rng.randrange(yard_h), P.LOT_JOINT)
    # jangdokdae: soy-sauce crocks in the yard
    jx = W - 22 if door_x < W // 2 else 6
    for k in range(3):
        cx = jx + k * 5
        c.ellipse(cx + 2, yy0 + 5, 2.5, 3, h_('#6b3f2a'))
        c.hline(cx, yy0 + 3, 5, h_('#8a5638'))
        c.set(cx + 1, yy0 + 3, h_('#a8704c'))
    plant_pot(c, door_x + 10, yy0 + 2, rng, big=True)
    # front wall with blue iron gate
    fy = H - fence_h
    facade(c, fence, 0, fy, W, fence_h, rng)
    c.hline(0, fy, W, P.PARAPET)
    c.hline(0, fy + 1, W, P.PARAPET_SHADOW)
    gx = door_x - 2
    c.rect(gx, fy - 3, 12, fence_h + 3, gate)
    for bx in range(gx + 1, gx + 12, 2):
        c.vline(bx, fy - 2, fence_h + 1, mix(gate, P.FRAME, 0.35))
    c.hline(gx, fy - 3, 12, P.FRAME)
    # side walls of the yard
    c.rect(0, yy0, 2, yard_h, P.BRICK)
    c.rect(W - 2, yy0, 2, yard_h, P.BRICK)
    img = _finish(c)
    return Building(seed, img, w, H // T, (gx + 6, H), 'house')


# -- officetel / small apartment ----------------------------------------------------------------


def officetel(seed: str, w: int, floors: int, roof_tiles: int = 2) -> Building:
    rng = random.Random(seed)
    W = w * T
    roof_d = roof_tiles * T
    H = roof_d + floors * FLOOR
    c = Canvas(W, H)
    flat_roof(c, 0, 0, W, roof_d, ROOFS['grey'], rng)
    _rooftop(c, rng, 3, 3, W - 6, roof_d - 6, ['solar', 'ac', 'tank'])
    fy = roof_d
    tile_wall(c, 0, fy, W, H - fy, h_('#d9d6e3'), P.TILE_GREY, P.FRAME, cell_w=16, cell_h=8)
    parapet_face(c, 0, fy, W)
    # vertical accent column in warm brick
    col_x = (w // 2) * T - 4
    brick_wall(c, col_x, fy + 3, 8, H - fy - 3, BRICKS['tan'], rng)
    for f in range(floors - 1):
        y = fy + 3 + f * FLOOR
        for b in range(w):
            x = b * T
            if x <= col_x < x + T:
                continue
            window(c, x + 2, y + 2, 12, 8, rng, 'slide',
                   curtain=rng.choice(P.CURTAINS) if rng.random() < 0.5 else None,
                   lit=rng.random() < 0.1)
            # little balcony railing
            c.hline(x + 1, y + 11, 14, P.METAL_DARK)
            for rx in range(x + 1, x + 15, 2):
                c.set(rx, y + 12, P.METAL)
    gy = fy + 3 + (floors - 1) * FLOOR
    c.rect(0, gy, W, H - gy, P.CONCRETE_LIGHT)
    c.hline(0, gy, W, P.SHADOW_DEEP)
    ex = col_x - 4
    canopy(c, ex - 4, gy + 1, 24)
    door(c, ex, gy + 4, 16, H - gy - 6, 'glass')
    for b in range(w):
        x = b * T
        if abs(x - ex) < 20:
            continue
        window(c, x + 2, gy + 4, 12, 7, rng, 'bars')
    c.hline(0, H - 1, W, P.CONCRETE_DARK)
    img = _finish(c)
    return Building(seed, img, w, H // T, (ex + 8, H), 'officetel')


# -- the cafe (카페) ---------------------------------------------------------------------------


def cafe(seed: str = 'cafe') -> Building:
    """Two-storey corner cafe: white-painted brick, dark-wood shopfront with tall glazing,
    striped green awning, arched upper windows with flower boxes and a rooftop terrace."""
    rng = random.Random(seed)
    w = 7
    W = w * T
    roof_d = 2 * T
    H = 6 * T
    c = Canvas(W, H)
    # rooftop terrace: wooden deck, parasols, string lights
    c.rect(0, 0, W, roof_d, P.DECK)
    for yy in range(0, roof_d, 4):
        c.hline(0, yy, W, P.DECK_DARK)
        c.hline(0, yy + 1, W, P.DECK_LIGHT)
    c.frame(0, 0, W, roof_d, P.CAFE_WHITE)
    c.frame(1, 1, W - 2, roof_d - 2, P.CAFE_WHITE_DARK)
    for px in (14, 54, 92):
        # parasol seen from above with a table beneath
        c.ellipse(px, 15, 9, 7, P.CAFE_CREAM)
        for k in range(-8, 9, 4):
            c.line(px, 15, px + k, 9 if k else 8, P.CAFE_WHITE_DARK)
        c.ellipse(px, 15, 1.5, 1.5, P.CAFE_GREEN)
        c.hline(px - 7, 21, 14, P.SHADOW_DEEP)
    for px in (33, 73):
        plant_pot(c, px - 3, 6, rng, big=True)
    # string lights zig-zag between the parasols
    for xx in range(3, W - 3):
        yy = 4 + abs(((xx // 6) % 2) * 6 - (xx % 6)) // 2
        c.set(xx, yy, P.OUTLINE_SOFT)
        if xx % 4 == 0:
            c.set(xx, yy + 1, P.LAMP_LIGHT)
    fy = roof_d
    # upper floor: white-painted brick
    brick_wall(c, 0, fy, W, H - fy, (P.CAFE_WHITE, P.CAFE_WHITE_DARK, h_('#faf7f1')), rng)
    parapet_face(c, 0, fy, W)
    for i in range(3):
        x = 10 + i * 34
        _arched_window(c, x, fy + 4, 16, 12)
        note(c, 'shop-window', x + 1, fy + 4, 14, 8)
        # flower box under each window
        c.rect(x - 1, fy + 16, 18, 3, P.WOOD)
        for k in range(0, 18, 2):
            c.set(x - 1 + k, fy + 15, rng.choice([P.FLOWER_RED, P.FLOWER_PINK, P.LEAF]))
        c.hline(x - 1, fy + 19, 18, P.SHADOW_DEEP)
    # hanging round sign with a coffee cup (no text)
    note(c, 'hanging-sign', W - 12, fy + 22, 12, 11)
    c.hline(W - 12, fy + 22, 10, P.OUTLINE)
    c.ellipse(W - 6, fy + 27, 5, 5, P.CAFE_GREEN)
    c.ellipse(W - 6, fy + 27, 4, 4, P.CAFE_CREAM)
    _cup(c, W - 9, fy + 25, P.CAFE_GREEN)
    # brass wall lamps between the windows
    for lx in (34, 68):
        c.rect(lx + 4, fy + 9, 2, 3, P.HOTEL_GOLD_DARK)
        c.set(lx + 4, fy + 12, P.LAMP_LIGHT)
        c.set(lx + 5, fy + 12, P.LAMP_LIGHT)
    # awning: green and cream stripes, scalloped edge
    ay = fy + 26
    for xx in range(2, W - 14):
        stripe = P.CAFE_GREEN if (xx // 4) % 2 == 0 else P.CAFE_CREAM
        c.vline(xx, ay, 5, stripe)
        if (xx % 4) in (1, 2):
            c.set(xx, ay + 5, stripe)
    c.hline(2, ay, W - 16, P.CAFE_GREEN_LIGHT)
    # ground floor: dark wood frame, tall warm windows with tables and pendant lamps inside
    gy = ay + 6
    c.rect(0, gy, W, H - gy, P.WOOD_DEEP)
    door_x = W - 26
    for x0, x1 in ((3, 41), (44, door_x - 3)):
        note(c, 'shop-window', x0, gy + 1, x1 - x0, H - gy - 4)
        c.rect(x0, gy + 1, x1 - x0, H - gy - 4, P.GLASS_LIT)
        c.hline(x0, gy + 1, x1 - x0, P.GLASS_LIT_DARK)
        for mx in range(x0 + 12, x1, 13):
            c.vline(mx, gy + 1, H - gy - 4, P.WOOD_DEEP)
        for lx in range(x0 + 5, x1 - 2, 9):
            c.vline(lx, gy + 1, 2, P.OUTLINE_SOFT)
            c.set(lx, gy + 3, P.LAMP_LIGHT)
            c.rect(lx - 2, gy + 7, 5, 1, P.WOOD)  # table
            c.set(lx - 2, gy + 8, P.WOOD_DARK)
            c.set(lx + 2, gy + 8, P.WOOD_DARK)
        c.points([(x0 + 2, gy + 2), (x0 + 3, gy + 3)], P.GLASS_LIT_LIGHT)
    door(c, door_x, gy + 1, 9, H - gy - 3, 'wood')
    note(c, 'steam', door_x + 16, gy + 2)  # the espresso bar is behind the menu board
    note(c, 'string-lights', 3, 4, W - 6, 4)
    c.rect(door_x + 11, gy + 2, 11, 7, P.WOOD)  # small menu board by the door
    c.frame(door_x + 11, gy + 2, 11, 7, P.WOOD_DEEP)
    for k in range(3):
        c.hline(door_x + 13, gy + 4 + k * 2 - 1 + 1, 7, P.CAFE_CREAM if k != 1 else P.FLOWER_WHITE)
    c.hline(0, H - 2, W, P.WOOD_DARK)
    c.hline(0, H - 1, W, P.OUTLINE_SOFT)
    img = _finish(c)
    return Building('cafe', img, w, H // T, (door_x + 4, H), 'cafe')


def _arched_window(c: Canvas, x: int, y: int, w: int, h: int) -> None:
    c.rect(x, y + 3, w, h - 3, P.WOOD_DEEP)
    c.rect(x + 2, y + 1, w - 4, 2, P.WOOD_DEEP)
    c.rect(x + 1, y + 4, w - 2, h - 5, P.GLASS_LIT)
    c.rect(x + 3, y + 2, w - 6, 2, P.GLASS_LIT)
    c.vline(x + w // 2, y + 2, h - 3, P.WOOD_DEEP)
    c.hline(x + 1, y + 8, w - 2, P.WOOD_DEEP)
    c.set(x + 2, y + 5, P.GLASS_LIT_LIGHT)
    c.set(x + 3, y + 4, P.GLASS_LIT_LIGHT)


def _cup(c: Canvas, x: int, y: int, col: Color) -> None:
    c.rect(x, y + 1, 5, 4, col)
    c.set(x + 5, y + 2, col)
    c.set(x + 5, y + 3, col)
    c.points([(x + 1, y - 1), (x + 3, y - 1), (x + 2, y - 2)], col)


# -- the convenience store (7-Eleven) -----------------------------------------------------------


def seven_eleven(seed: str = 'seven-eleven') -> Building:
    """Corner convenience store on the ground floor of a two-storey building.
    White fascia with the orange, green and red brand stripes, a tall bright glass front with
    shelves of products, sliding doors in green frames, posters and an ATM sign."""
    rng = random.Random(seed)
    w = 7
    W = w * T
    roof_d = 2 * T
    H = 6 * T
    c = Canvas(W, H)
    flat_roof(c, 0, 0, W, roof_d, ROOFS['green'], rng)
    _rooftop(c, rng, 3, 3, W - 6, roof_d - 6, ['tank', 'ac', 'ac', 'laundry'])
    fy = roof_d
    tile_wall(c, 0, fy, W, H - fy, P.TILE_GREY, P.TILE_SHADOW, P.TILE_WHITE, cell_w=8, cell_h=8)
    parapet_face(c, 0, fy, W)
    _upper_floor(c, rng, ['win', 'win', 'balc', 'balc+', 'win', 'wall', 'win'], fy + 2, 0)
    # store fascia: white band, orange / green / red stripes
    sy = fy + 19
    note(c, 'shop-sign', 0, sy, W, 12)
    c.rect(0, sy, W, 12, P.SE_WHITE)
    c.hline(0, sy, W, P.FRAME)
    c.rect(0, sy + 2, W, 2, P.SE_ORANGE)
    c.rect(0, sy + 5, W, 2, P.SE_GREEN)
    c.rect(0, sy + 8, W, 2, P.SE_RED)
    c.hline(0, sy + 11, W, P.SE_GREEN_DARK)
    # logo plate: white square, green border, orange bar and a "7"-like mark
    lx = 5
    c.rect(lx, sy - 2, 15, 15, P.SE_GREEN)
    c.rect(lx + 1, sy - 1, 13, 13, P.SE_WHITE)
    c.rect(lx + 3, sy + 1, 9, 2, P.SE_ORANGE)
    c.rect(lx + 8, sy + 3, 3, 2, P.SE_RED)
    c.rect(lx + 7, sy + 5, 3, 2, P.SE_RED)
    c.rect(lx + 6, sy + 7, 3, 3, P.SE_GREEN)
    c.hline(lx, sy + 13, 15, P.SHADOW_DEEP)
    # glass front
    gy = sy + 12
    c.rect(0, gy, W, H - gy, P.SE_GREEN_DARK)
    c.rect(2, gy + 1, W - 4, H - gy - 4, h_('#e9f6fb'))
    note(c, 'shop-window', 2, gy + 1, W - 4, H - gy - 4)
    c.hline(2, gy + 1, W - 4, P.FRAME)
    door_x = W // 2 - 4
    # shelves of products and the counter behind the glass
    for yy in (gy + 4, gy + 9, gy + 14):
        for xx in range(4, W - 4):
            if door_x - 1 <= xx <= door_x + 17:
                continue
            c.set(xx, yy, rng.choice([P.SE_RED, P.SE_ORANGE, P.SIGN_BLUE_LIGHT, P.LEAF, P.FLOWER_YELLOW,
                                      P.FLOWER_WHITE, P.FLOWER_PINK]))
            c.set(xx, yy + 1, P.METAL)
            if rng.random() < 0.5:
                c.set(xx, yy - 1, rng.choice([P.SE_RED, P.FLOWER_YELLOW, P.SIGN_BLUE_LIGHT]))
    c.rect(4, gy + 18, 18, 3, P.METAL_DARK)  # counter
    c.hline(4, gy + 18, 18, P.METAL_LIGHT)
    for mx in (24, 36, 84, 96):
        c.vline(mx, gy + 1, H - gy - 4, P.SE_GREEN_DARK)
    # posters on the glass
    c.rect(W - 22, gy + 3, 7, 9, P.SE_ORANGE)
    c.rect(W - 21, gy + 4, 5, 3, P.SE_WHITE)
    c.rect(W - 21, gy + 8, 3, 1, P.SE_WHITE)
    c.rect(27, gy + 3, 6, 8, P.SIGN_BLUE_LIGHT)
    c.rect(28, gy + 4, 4, 2, P.SE_WHITE)
    # automatic sliding doors with a green frame and a mat
    note(c, 'sliding-door', door_x + 1, gy + 2, 16, H - gy - 5)
    c.rect(door_x, gy + 1, 18, H - gy - 3, P.SE_GREEN)
    c.rect(door_x + 1, gy + 2, 7, H - gy - 5, P.GLASS_LIGHT)
    c.rect(door_x + 10, gy + 2, 7, H - gy - 5, P.GLASS_LIGHT)
    c.vline(door_x + 9, gy + 2, H - gy - 5, P.SE_GREEN_DARK)
    c.points([(door_x + 2, gy + 5), (door_x + 3, gy + 4), (door_x + 4, gy + 3),
              (door_x + 11, gy + 5), (door_x + 12, gy + 4), (door_x + 13, gy + 3)], P.GLASS_SHINE)
    c.rect(door_x + 4, gy + 7, 10, 2, P.SE_WHITE)  # "open" sticker band
    c.hline(0, H - 2, W, P.CONCRETE)
    c.hline(0, H - 1, W, P.CONCRETE_DARK)
    img = _finish(c)
    return Building('seven-eleven', img, w, H // T, (door_x + 9, H), 'store')


# -- the hotel (호텔) ---------------------------------------------------------------------------


def hotel(seed: str = 'hotel') -> Building:
    """Six-storey boutique hotel: warm stone wings around a navy glass centre bay, gold trim,
    a porte-cochere canopy over the entrance, flags and a lit vertical blade with stars."""
    rng = random.Random(seed)
    w = 12
    W = w * T
    roof_d = 3 * T
    floors = 6
    H = roof_d + floors * FLOOR + 8
    H = ((H + T - 1) // T) * T
    c = Canvas(W, H)
    flat_roof(c, 0, 0, W, roof_d, ROOFS['grey'], rng)
    # rooftop: plant room, cooling units, water tanks, a small garden corner
    c.rect(70, 6, 52, 20, P.CONCRETE)
    c.rect(70, 6, 52, 7, P.CONCRETE_LIGHT)
    c.frame(70, 6, 52, 20, P.CONCRETE_DARK)
    for k in range(4):
        c.ellipse(80 + k * 12, 18, 4, 3, P.METAL_DARK)
        c.ellipse(80 + k * 12, 18, 2, 1.5, P.INTERIOR)
    water_tank(c, 130, 10)
    water_tank(c, 143, 10)
    for k in range(4):
        ac_unit(c, 12 + k * 10, 30)
    c.rect(160, 8, 24, 30, P.GRASS)
    for k in range(5):
        c.ellipse(165 + (k % 3) * 7, 14 + (k // 3) * 12, 3.5, 3, P.LEAF)
    c.frame(160, 8, 24, 30, P.PARAPET_FACE)
    fy = roof_d
    # facade: stone wings
    c.rect(0, fy, W, H - fy, P.HOTEL_STONE)
    for yy in range(fy, H, 4):
        c.hline(0, yy, W, P.HOTEL_STONE_DARK)
    for yy in range(fy + 2, H, 8):
        for xx in range(0, W, 12):
            c.vline(xx + (6 if (yy // 4) % 2 else 0), yy, 2, P.HOTEL_STONE_DARK)
    parapet_face(c, 0, fy, W)
    c.hline(0, fy + 3, W, P.HOTEL_GOLD)
    # navy glass centre bay
    bx0, bx1 = 64, 128
    c.rect(bx0, fy + 3, bx1 - bx0, H - fy - 3, P.HOTEL_NAVY)
    c.vline(bx0, fy + 3, H - fy - 3, P.HOTEL_GOLD)
    c.vline(bx1 - 1, fy + 3, H - fy - 3, P.HOTEL_GOLD)
    for f in range(floors - 1):
        y = fy + 6 + f * FLOOR
        for xx in range(bx0 + 3, bx1 - 3, 10):
            lit = rng.random() < 0.3
            c.rect(xx, y, 8, 11, P.GLASS_LIT if lit else P.GLASS_DARK)
            c.hline(xx, y, 8, P.GLASS_LIT_LIGHT if lit else P.GLASS)
            c.set(xx + 1, y + 2, P.GLASS_SHINE)
        c.hline(bx0, y + 12, bx1 - bx0, P.HOTEL_NAVY_LIGHT)
        # stone wings: deep-set windows with small iron balconies
        for xx in list(range(6, bx0 - 8, 19)) + list(range(bx1 + 6, W - 8, 19)):
            lit = rng.random() < 0.25
            c.rect(xx - 1, y - 1, 12, 12, P.HOTEL_STONE_DARK)
            window(c, xx, y, 10, 9, rng, 'slide', curtain=P.CAFE_CREAM if rng.random() < 0.5 else None,
                   lit=lit)
            c.hline(xx - 2, y + 10, 14, P.HOTEL_NAVY)
            for rx in range(xx - 2, xx + 12, 2):
                c.set(rx, y + 11, P.HOTEL_NAVY_LIGHT)
    # vertical blade sign with stars, right side (no text)
    sx = W - 9
    c.rect(sx, fy + 8, 7, 66, P.HOTEL_NAVY)
    c.frame(sx, fy + 8, 7, 66, P.HOTEL_GOLD)
    for k in range(5):
        _star(c, sx + 3, fy + 16 + k * 12, P.LAMP_LIGHT)
    # ground floor: lobby glazing and gold trim
    gy = fy + 6 + (floors - 1) * FLOOR
    c.rect(0, gy - 2, W, 2, P.HOTEL_GOLD_DARK)
    c.rect(2, gy + 1, W - 4, H - gy - 3, P.GLASS_LIT)
    for mx in range(14, W - 2, 14):
        c.vline(mx, gy + 1, H - gy - 3, P.HOTEL_NAVY)
    for lx in range(8, W - 4, 22):
        c.ellipse(lx, gy + 4, 2, 1.5, P.LAMP_LIGHT)  # chandeliers
    # canopy (porte-cochere) over the entrance, on two gold posts
    cx0, cx1 = 52, 140
    c.rect(cx0, gy - 4, cx1 - cx0, 5, P.HOTEL_NAVY)
    c.hline(cx0, gy - 4, cx1 - cx0, P.HOTEL_NAVY_LIGHT)
    c.hline(cx0, gy + 1, cx1 - cx0, P.HOTEL_GOLD)
    for k in range(cx0 + 3, cx1 - 3, 6):
        c.set(k, gy - 2, P.LAMP_LIGHT)
    c.rect(cx0 + 2, gy + 2, 2, H - gy - 3, P.HOTEL_GOLD)
    c.rect(cx1 - 4, gy + 2, 2, H - gy - 3, P.HOTEL_GOLD)
    # revolving door
    dx = W // 2 - 9
    c.rect(dx, gy + 3, 18, H - gy - 4, P.HOTEL_GOLD_DARK)
    c.rect(dx + 1, gy + 4, 16, H - gy - 6, P.GLASS_LIGHT)
    c.vline(dx + 9, gy + 4, H - gy - 6, P.HOTEL_GOLD)
    c.line(dx + 2, gy + 5, dx + 16, H - 4, P.HOTEL_GOLD)
    # topiary in planters either side
    for tx in (dx - 16, dx + 24):
        c.rect(tx, H - 7, 8, 5, P.HOTEL_NAVY)
        c.hline(tx, H - 7, 8, P.HOTEL_GOLD)
        c.ellipse(tx + 4, H - 11, 4, 4, P.LEAF_DARK)
        c.ellipse(tx + 3.5, H - 12, 2.5, 2.5, P.LEAF)
    c.hline(0, H - 1, W, P.HOTEL_STONE_DARK)
    img = _finish(c)
    return Building('hotel', img, w, H // T, (dx + 9, H), 'hotel')


def _star(c: Canvas, x: int, y: int, col: Color) -> None:
    c.points([(x, y - 2), (x, y - 1), (x - 2, y), (x - 1, y), (x, y), (x + 1, y), (x + 2, y),
              (x, y + 1), (x - 1, y + 2), (x + 1, y + 2)], col)


# -- park pavilion (정자) ---------------------------------------------------------------------


def pavilion(seed: str = 'pavilion') -> Building:
    """Traditional open pavilion: curved dark tile roof, painted beams, raised wooden floor."""
    rng = random.Random(seed)
    w = 4
    W = w * T
    H = 3 * T
    c = Canvas(W, H)
    roof = h_('#4f5566')
    roof_dark = h_('#3b4050')
    roof_light = h_('#6a7184')
    # roof with upturned eaves
    for yy in range(4, 26):
        t = (yy - 4) / 21
        inset = int(round((1 - t) * 12))
        x0, x1 = inset, W - inset
        for xx in range(x0, x1):
            col = roof if yy % 3 else roof_dark
            if yy % 3 == 1 and (xx + yy) % 4 == 0:
                col = roof_light
            c.set(xx, yy, col)
    c.rect(12, 2, W - 24, 3, roof_light)
    c.hline(12, 4, W - 24, roof_dark)
    # upturned corners
    c.points([(0, 23), (1, 24), (W - 1, 23), (W - 2, 24), (0, 22), (W - 1, 22)], roof_light)
    c.hline(0, 26, W, P.SHADOW_DEEP)
    # dancheong-painted beam
    c.rect(4, 26, W - 8, 3, h_('#3f8a6b'))
    for xx in range(4, W - 4, 4):
        c.set(xx, 27, h_('#c8343c'))
        c.set(xx + 2, 27, P.FLOWER_WHITE)
    # posts and floor
    for px in (6, W - 8):
        c.rect(px, 29, 2, 13, h_('#a8432f'))
    c.rect(2, 38, W - 4, 4, P.WOOD_LIGHT)
    c.hline(2, 38, W - 4, h_('#e0a06b'))
    for xx in range(3, W - 3, 4):
        c.vline(xx, 39, 3, P.WOOD)
    c.rect(4, 42, W - 8, 5, P.WOOD_DARK)
    for px in (5, 20, 42, W - 7):
        c.rect(px, 42, 2, 5, P.CONCRETE)
    img = _finish(c, extra_right=3)
    return Building('pavilion', img, w, H // T, (W // 2, H), 'pavilion')


BUILDERS: Dict[str, Callable[..., Building]] = {
    'villa': villa,
    'shops': shops,
    'house': house,
    'officetel': officetel,
    'cafe': cafe,
    'seven_eleven': seven_eleven,
    'hotel': hotel,
    'pavilion': pavilion,
}
