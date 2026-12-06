"""Street traffic of Dotori-dong, drawn to the map's scale, outline and palette.

Every vehicle has a side view facing east (the game mirrors it for west) with wheel-turn
frames, and most have a front view (driving south, towards the viewer) and a back view
(driving north). The maeul bus has door frames for its stop; bicycles pedal.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Callable, Dict, List, Tuple

from PIL import Image

from common import P, Color, h, mix  # noqa: I001  (common puts the map builder on sys.path)
from canvas import Canvas  # noqa: E402

TIRE = h('#2a2833')
TIRE_LIGHT = h('#4a4858')
HUB = P.METAL_LIGHT
HEADLIGHT = h('#fff3c4')
TAILLIGHT = h('#e0434f')
GLASS = P.GLASS_DARK
GLASS_TOP = P.GLASS
SHADOW = (42, 36, 64, 70)
SHADOW_SOFT = (42, 36, 64, 35)

Ramp = Tuple[Color, Color, Color]  # base, dark, light


def ramp(base: str) -> Ramp:
    c = h(base)
    return c, mix(c, P.OUTLINE, 0.28), mix(c, h('#ffffff'), 0.35)


PAINTS: Dict[str, Ramp] = {
    'white': (h('#eceef5'), h('#b9bccd'), h('#ffffff')),
    'silver': (h('#b8bccc'), h('#8e92a6'), h('#dadde8')),
    'black': (h('#4a4a5c'), h('#33333f'), h('#6c6c80')),
    'mint': ramp('#7fcdb8'),
    'blue': ramp('#4f7fd0'),
    'taxi': (h('#f39234'), h('#c96e22'), h('#ffb768')),
    'porter': ramp('#3f74c9'),
    'bus': (h('#3aa35c'), h('#2a7e45'), h('#62c47e')),
    'red': ramp('#d9473f'),
}


def _wheel(c: Canvas, cx: int, cy: int, phase: int, r: float = 2.6) -> None:
    c.ellipse(cx, cy, r, r, TIRE)
    c.set(cx, cy, HUB)
    # a bright spot that travels round the hub as the wheel turns
    spot = [(0, -1), (1, 0), (0, 1), (-1, 0)][phase % 4]
    c.set(cx + spot[0], cy + spot[1], TIRE_LIGHT)


def _shadow_under(c: Canvas, x0: int, x1: int, y: int) -> None:
    for x in range(x0, x1):
        c.set(x, y, SHADOW)
    for x in range(x0 + 1, x1 - 1):
        c.set(x, y + 1, SHADOW_SOFT)


def _finish(c: Canvas, ground: int, x0: int, x1: int) -> Canvas:
    body = Canvas(c.w, c.h)
    body.im.alpha_composite(c.im)
    body.px = body.im.load()
    body.outline(P.OUTLINE)
    out = Canvas(c.w, c.h + 2)
    _shadow_under(out, x0, x1, ground)
    out.im.alpha_composite(body.im)
    out.px = out.im.load()
    return out


# -- cars ------------------------------------------------------------------------------------


@dataclass
class CarModel:
    length: int
    cabin: Tuple[int, int]  # x range of the passenger cabin on the side view
    body_top: int  # first row of the side panel
    roof: int  # first row of the roof
    paint: str
    taxi_sign: bool = False


CARS: Dict[str, CarModel] = {
    'sedan': CarModel(30, (8, 21), 9, 3, 'white'),
    'hatch': CarModel(26, (4, 17), 9, 3, 'mint'),
    'suv': CarModel(30, (5, 22), 8, 1, 'black'),
    'taxi': CarModel(30, (8, 21), 9, 3, 'taxi', taxi_sign=True),
}


def car_side(m: CarModel, phase: int) -> Canvas:
    base, dark, light = PAINTS[m.paint]
    L = m.length
    c = Canvas(L + 2, 19)
    top = m.body_top
    # side panel and the hood / boot seen from above
    c.rect(1, top, L - 1, 14 - top, base)
    c.hline(1, 13, L - 1, dark)
    c.rect(m.cabin[1], top - 2, L - m.cabin[1] - 1, 2, light)  # bonnet
    c.rect(2, top - 2, m.cabin[0] - 2, 2, light)  # boot
    # cabin: roof, then the side windows below it, a pillar between the doors
    cx0, cx1 = m.cabin
    c.rect(cx0 + 1, m.roof, cx1 - cx0 - 2, 2, light)
    c.rect(cx0, m.roof + 2, cx1 - cx0, top - m.roof - 2, GLASS)
    c.hline(cx0 + 1, m.roof + 2, cx1 - cx0 - 2, GLASS_TOP)
    mid = (cx0 + cx1) // 2
    c.vline(mid, m.roof + 2, top - m.roof - 2, base)
    c.set(cx1, m.roof + 2, base)  # windscreen rake
    c.set(cx0 - 1, top - 1, base)
    # doors, handle, lights
    c.vline(mid, top, 13 - top, dark)
    c.set(mid + 3, top + 1, dark)
    c.set(mid - 3, top + 1, dark)
    c.rect(L - 1, top + 1, 1, 2, HEADLIGHT)
    c.rect(1, top + 1, 1, 2, TAILLIGHT)
    c.hline(2, top, L - 3, light)
    if m.taxi_sign:
        c.rect(mid - 2, m.roof - 2, 5, 2, h('#fff0a8'))
        c.set(mid, m.roof - 1, h('#3a6fc8'))
    # wheels with dark arches
    for wx in (6, L - 6):
        c.ellipse(wx, 13, 3.6, 2.6, P.OUTLINE)
        _wheel(c, wx, 14, phase)
    return _finish(c, 17, 2, L)


def car_front(m: CarModel, facing: str) -> Canvas:
    """`facing` 'down' shows the front (driving south), 'up' the back (driving north)."""
    base, dark, light = PAINTS[m.paint]
    tall = m.paint == 'black' and m.roof < 3
    c = Canvas(18, 25)
    y0 = 2 if tall else 3
    if facing == 'down':
        c.rect(3, y0, 12, 6, light)  # roof
        c.rect(2, y0 + 6, 14, 3, GLASS)  # windscreen
        c.hline(3, y0 + 6, 12, GLASS_TOP)
        c.rect(2, y0 + 9, 14, 6, base)  # bonnet
        c.hline(3, y0 + 9, 12, light)
        c.rect(1, y0 + 15, 16, 4, dark)  # front face
        c.rect(2, y0 + 15, 3, 2, HEADLIGHT)
        c.rect(13, y0 + 15, 3, 2, HEADLIGHT)
        c.rect(6, y0 + 16, 6, 2, P.OUTLINE_SOFT)  # grille
        c.rect(7, y0 + 18, 4, 1, h('#f4f2f6'))  # plate
    else:
        c.rect(3, y0, 12, 4, light)  # bonnet, far away
        c.rect(3, y0 + 4, 12, 2, GLASS)  # windscreen from behind
        c.rect(2, y0 + 6, 14, 6, light)  # roof
        c.rect(2, y0 + 12, 14, 3, GLASS)  # rear window
        c.hline(3, y0 + 12, 12, GLASS_TOP)
        c.rect(1, y0 + 15, 16, 4, base)  # boot lid and rear
        c.rect(2, y0 + 15, 3, 2, TAILLIGHT)
        c.rect(13, y0 + 15, 3, 2, TAILLIGHT)
        c.rect(7, y0 + 17, 4, 1, h('#f4f2f6'))
        c.hline(1, y0 + 18, 16, dark)
    c.set(0, y0 + 7, base)  # mirrors
    c.set(17, y0 + 7, base)
    if m.taxi_sign:
        c.rect(6, y0 - 2, 6, 2, h('#fff0a8'))
        c.hline(7, y0 - 1, 4, h('#3a6fc8'))
    c.rect(1, y0 + 19, 3, 2, TIRE)
    c.rect(14, y0 + 19, 3, 2, TIRE)
    return _finish(c, y0 + 21, 2, 16)


# -- the porter truck ---------------------------------------------------------------------------


def porter_side(phase: int) -> Canvas:
    base, dark, light = PAINTS['porter']
    L = 34
    c = Canvas(L + 2, 21)
    # flat cargo bed with low grey drop sides and boxes
    c.rect(1, 11, L - 13, 4, P.METAL)
    c.hline(1, 11, L - 13, P.METAL_LIGHT)
    c.hline(1, 14, L - 13, P.METAL_DARK)
    for bx, by, bw, bh in ((3, 5, 7, 6), (10, 7, 6, 4), (16, 4, 5, 7)):
        c.rect(bx, by, bw, bh, h('#d0a46a'))
        c.hline(bx, by, bw, h('#e4c08c'))
        c.vline(bx + bw // 2, by, bh, h('#b08450'))
    # cab-over front: tall box with a big windscreen
    cx = L - 12
    c.rect(cx, 3, 12, 12, base)
    c.rect(cx, 1, 11, 2, light)  # roof
    c.rect(cx + 6, 4, 5, 5, GLASS)  # windscreen
    c.hline(cx + 6, 4, 5, GLASS_TOP)
    c.rect(cx + 1, 4, 4, 4, GLASS)  # door window
    c.vline(cx + 5, 3, 12, dark)
    c.hline(cx, 14, 12, dark)
    c.rect(L - 1, 10, 1, 2, HEADLIGHT)
    c.hline(cx, 11, 12, h('#f4f2f6'))  # white bumper band
    c.rect(1, 12, 1, 2, TAILLIGHT)
    for wx in (6, L - 5):
        c.ellipse(wx, 14, 3.6, 2.6, P.OUTLINE)
        _wheel(c, wx, 15, phase)
    return _finish(c, 18, 2, L)


def porter_front(facing: str) -> Canvas:
    base, dark, light = PAINTS['porter']
    c = Canvas(18, 30)
    if facing == 'down':
        # boxes on the bed peek over the cab roof
        c.rect(4, 1, 10, 4, h('#d0a46a'))
        c.hline(4, 1, 10, h('#e4c08c'))
        c.rect(2, 5, 14, 3, light)  # cab roof
        c.rect(2, 8, 14, 6, GLASS)
        c.hline(3, 8, 12, GLASS_TOP)
        c.rect(1, 14, 16, 8, base)
        c.hline(1, 18, 16, h('#f4f2f6'))
        c.rect(2, 15, 3, 2, HEADLIGHT)
        c.rect(13, 15, 3, 2, HEADLIGHT)
        c.rect(7, 20, 4, 1, h('#f4f2f6'))
        c.rect(1, 22, 3, 3, TIRE)
        c.rect(14, 22, 3, 3, TIRE)
        ground = 25
    else:
        c.rect(2, 1, 14, 3, light)  # cab roof, far away
        c.rect(2, 4, 14, 2, base)
        c.rect(1, 6, 16, 14, P.METAL)  # bed seen from above
        c.frame(1, 6, 16, 14, P.METAL_DARK)
        for bx, by in ((3, 8), (9, 9), (4, 13)):
            c.rect(bx, by, 6, 5, h('#d0a46a'))
            c.hline(bx, by, 6, h('#e4c08c'))
        c.rect(1, 20, 16, 3, P.METAL_DARK)  # tailgate
        c.rect(1, 20, 2, 2, TAILLIGHT)
        c.rect(15, 20, 2, 2, TAILLIGHT)
        c.rect(1, 23, 3, 2, TIRE)
        c.rect(14, 23, 3, 2, TIRE)
        ground = 25
    c.set(0, 9, base)
    c.set(17, 9, base)
    return _finish(c, ground, 2, 16)


# -- the maeul bus (마을버스) -------------------------------------------------------------------

BUS_L = 50


def bus_side(phase: int, doors: int = 0) -> Canvas:
    """Green neighbourhood minibus. `doors`: 0 shut, 1 half open, 2 open."""
    base, dark, light = PAINTS['bus']
    L = BUS_L
    c = Canvas(L + 2, 25)
    c.rect(1, 3, L - 1, 17, base)
    c.rect(2, 1, L - 4, 2, light)  # roof
    c.rect(14, 0, 10, 2, P.METAL_LIGHT)  # roof air conditioner
    c.hline(14, 0, 10, h('#ffffff'))
    # window band with pillars
    c.rect(3, 5, L - 8, 6, GLASS)
    c.hline(3, 5, L - 8, GLASS_TOP)
    for px in range(9, L - 6, 7):
        c.vline(px, 5, 6, base)
    # windscreen and destination sign up front
    c.rect(L - 5, 4, 4, 8, GLASS)
    c.rect(L - 12, 3, 8, 2, P.OUTLINE)
    for k in range(L - 11, L - 5, 2):
        c.set(k, 3, h('#ffb347'))
    # yellow band and the route number plate
    c.hline(1, 13, L - 1, h('#f5d04c'))
    c.rect(6, 14, 7, 4, h('#f4f2f6'))
    c.hline(7, 15, 2, base)
    c.hline(10, 15, 2, base)
    c.hline(7, 16, 5, base)
    c.hline(1, 19, L - 1, dark)
    # doors: front (by the driver) and middle
    for dx in (L - 11, 22):
        if doors == 0:
            c.rect(dx, 5, 5, 13, GLASS)
            c.vline(dx + 2, 5, 13, P.METAL_LIGHT)
            c.frame(dx, 5, 5, 13, dark)
        else:
            c.rect(dx, 5, 5, 13, P.INTERIOR)
            c.rect(dx, 15, 5, 3, P.INTERIOR_LIGHT)  # step
            if doors == 1:
                c.rect(dx, 5, 2, 13, GLASS)
                c.rect(dx + 3, 5, 2, 13, GLASS)
            else:
                c.vline(dx, 5, 13, GLASS)
                c.vline(dx + 4, 5, 13, GLASS)
            c.frame(dx, 5, 5, 13, dark)
    c.rect(L - 1, 15, 1, 2, HEADLIGHT)
    c.rect(1, 15, 1, 2, TAILLIGHT)
    for wx in (9, L - 15):
        c.ellipse(wx, 19, 4.2, 3, P.OUTLINE)
        _wheel(c, wx, 20, phase, r=3.0)
    return _finish(c, 23, 2, L)


# -- delivery scooter and bicycle --------------------------------------------------------------

RIDER_JACKET = h('#2f3a63')
HELMET = h('#f4f2f6')
VISOR = h('#3d3852')
SKIN = h('#ffd3a8')
BOX = h('#e0434f')
BOX_LIGHT = h('#f06a6f')


def scooter_side(phase: int, rider: bool = True) -> Canvas:
    """Delivery scooter (배달 오토바이) with a top box, a rider in a helmet."""
    c = Canvas(22, 21)
    body = h('#f4f2f6')
    body_dark = h('#c9c6d6')
    # top box behind the seat
    c.rect(1, 5, 7, 7, BOX)
    c.hline(1, 5, 7, BOX_LIGHT)
    c.rect(3, 7, 3, 2, h('#ffffff'))
    # frame: rear body, footboard, leg shield, front fork and handlebars
    c.rect(3, 12, 8, 3, body)
    c.hline(3, 14, 8, body_dark)
    c.rect(9, 14, 6, 1, P.OUTLINE_SOFT)
    c.rect(15, 8, 3, 7, body)
    c.vline(18, 7, 8, P.METAL_DARK)
    c.rect(16, 5, 3, 2, P.OUTLINE_SOFT)
    c.set(19, 9, HEADLIGHT)
    c.rect(4, 11, 6, 1, P.OUTLINE_SOFT)  # seat
    if rider:
        # helmet, jacket, arm forward, knee and boot on the footboard
        c.ellipse(11, 3, 2.6, 2.6, HELMET)
        c.rect(12, 2, 2, 2, VISOR)
        c.rect(9, 5, 5, 6, RIDER_JACKET)
        c.hline(13, 7, 4, RIDER_JACKET)
        c.set(17, 6, SKIN)
        c.rect(10, 11, 5, 2, h('#3d3a48'))
        c.rect(13, 13, 2, 1, h('#2a2833'))
    for wx in (5, 17):
        _wheel(c, wx, 16, phase, r=2.6)
    return _finish(c, 19, 2, 20)


def scooter_front(facing: str) -> Canvas:
    c = Canvas(12, 22)
    body = h('#f4f2f6')
    if facing == 'down':
        c.rect(3, 0, 6, 3, BOX)  # box behind, over the shoulders
        c.ellipse(5.5, 4, 2.6, 2.6, HELMET)
        c.rect(4, 4, 4, 2, VISOR)
        c.rect(3, 7, 6, 5, RIDER_JACKET)
        c.hline(1, 9, 10, P.OUTLINE_SOFT)  # handlebars
        c.rect(4, 11, 4, 5, body)
        c.rect(5, 12, 2, 1, HEADLIGHT)
        c.rect(5, 16, 2, 4, TIRE)
        c.rect(2, 12, 2, 3, h('#3d3a48'))
        c.rect(8, 12, 2, 3, h('#3d3a48'))
    else:
        c.ellipse(5.5, 2.5, 2.6, 2.6, HELMET)
        c.rect(3, 4, 6, 4, RIDER_JACKET)
        c.hline(1, 5, 10, P.OUTLINE_SOFT)
        c.rect(2, 7, 8, 7, BOX)
        c.hline(2, 7, 8, BOX_LIGHT)
        c.rect(4, 9, 4, 2, h('#ffffff'))
        c.rect(4, 14, 4, 2, body)
        c.set(5, 15, TAILLIGHT)
        c.set(6, 15, TAILLIGHT)
        c.rect(5, 16, 2, 4, TIRE)
    return _finish(c, 20, 3, 9)


def bicycle_side(phase: int, shirt: Color, hair: Color, frame_color: Color) -> Canvas:
    """A cyclist; `phase` 0-3 turns the spokes and the pedals."""
    c = Canvas(20, 21)
    # wheels: thin rims with two spokes that rotate
    for wx in (4, 15):
        c.ellipse(wx, 15, 3.6, 3.6, TIRE)
        c.ellipse(wx, 15, 2.4, 2.4, (0, 0, 0, 0))
        for y in range(12, 19):
            for x in range(wx - 3, wx + 4):
                if c.get(x, y) == (0, 0, 0, 0) and (x - wx) ** 2 + (y - 15) ** 2 <= 6:
                    c.px[x, y] = (0, 0, 0, 0)
        spokes = [((0, -2), (0, 2)), ((-2, -1), (2, 1)), ((-2, 0), (2, 0)), ((-2, 1), (2, -1))][phase % 4]
        for sx, sy in spokes:
            c.set(wx + sx, 15 + sy, P.METAL_DARK)
        c.set(wx, 15, P.METAL_LIGHT)
    # frame
    c.line(4, 15, 8, 11, frame_color)
    c.line(8, 11, 14, 11, frame_color)
    c.line(9, 15, 14, 11, frame_color)
    c.line(4, 15, 9, 15, frame_color)
    c.line(14, 11, 15, 15, frame_color)
    c.vline(14, 8, 3, P.METAL_DARK)
    c.hline(13, 8, 3, P.OUTLINE_SOFT)
    c.hline(7, 10, 3, P.OUTLINE_SOFT)  # saddle
    # rider: head, back leaning forward, arm to the bars, pedalling legs
    c.ellipse(10, 2.5, 2.2, 2.2, hair)
    c.rect(11, 2, 2, 2, SKIN)
    c.rect(8, 5, 4, 5, shirt)
    c.line(11, 6, 14, 8, shirt)
    c.set(14, 8, SKIN)
    pants = h('#3d3a48')
    front = [(11, 12), (10, 14), (9, 16), (10, 14)][phase % 4]
    back = [(8, 14), (10, 16), (11, 13), (9, 12)][phase % 4]
    c.line(9, 10, front[0], front[1], pants)
    c.line(9, 10, back[0], back[1], mix(pants, P.OUTLINE, 0.3))
    return _finish(c, 19, 1, 19)


# -- registry ----------------------------------------------------------------------------------


def build_vehicles() -> Tuple[Dict[str, Image.Image], Dict[str, List[str]]]:
    frames: Dict[str, Image.Image] = {}
    anims: Dict[str, List[str]] = {}

    def add(name: str, anim: str, draws: List[Callable[[], Canvas]]) -> None:
        keys = []
        for i, draw in enumerate(draws):
            key = f'{name}/{anim}-{i}' if len(draws) > 1 else f'{name}/{anim}'
            frames[key] = draw().im
            keys.append(key)
        anims[f'{name}/{anim}'] = keys

    for name, model in CARS.items():
        add(f'car-{name}', 'side', [lambda m=model, p=p: car_side(m, p) for p in range(4)])
        add(f'car-{name}', 'down', [lambda m=model: car_front(m, 'down')])
        add(f'car-{name}', 'up', [lambda m=model: car_front(m, 'up')])
    add('porter', 'side', [lambda p=p: porter_side(p) for p in range(4)])
    add('porter', 'down', [lambda: porter_front('down')])
    add('porter', 'up', [lambda: porter_front('up')])
    add('bus', 'side', [lambda p=p: bus_side(p) for p in range(4)])
    add('bus', 'doors', [lambda d=d: bus_side(0, d) for d in (0, 1, 2)])
    add('scooter', 'side', [lambda p=p: scooter_side(p) for p in range(4)])
    add('scooter', 'down', [lambda: scooter_front('down')])
    add('scooter', 'up', [lambda: scooter_front('up')])
    for name, shirt, hair, frame in (('bike-a', h('#f5d04c'), h('#3a3442'), h('#3fbfa0')),
                                     ('bike-b', h('#e0434f'), h('#6a4a3a'), h('#4f7fd0'))):
        add(name, 'side', [lambda p=p, s=shirt, hr=hair, f=frame: bicycle_side(p, s, hr, f) for p in range(4)])
    return frames, anims
