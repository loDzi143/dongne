"""Background residents of Dotori-dong: ten pixel characters in four directions.

Bodies (torso, arms, legs, walk poses) come from the Kenney RPG Urban Pack (CC0) so the people
share the pack's proportions, outline weight and walk timing with the props on the map. Heads,
hair, clothes and accessories are drawn here, per direction, from small role grids:

    O outline   k/K skin/shade   e eye   m mouth   H/h hair shade/hair
    t/T top     p/P bottom       s/S shoes         c/C/w accessory colours   g glasses / phone

A frame is a 16 x 21 cell, feet on row 19, with a soft ground shadow under them.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Callable, Dict, List, Optional, Sequence, Tuple

from PIL import Image

from common import KENNEY_SHEET, Color, h, shade

CELL_W, CELL_H = 16, 21
FOOT_ROW = 19  # Kenney frames are 16x16 with feet on row 15; they are placed 4 rows down
Y_OFF = 4

Grid = Dict[Tuple[int, int], str]

# Kenney character 0 (short hair, green shirt) — the body every resident is built from.
KENNEY_BODY = 0
KENNEY_ROLES = {
    '#8d5243': 'O',
    '#c57652': 'H',
    '#dc8652': 'h',
    '#ffc999': 'k',
    '#ffc8a1': 'k',
    '#f1b089': 'K',
    '#654140': 'e',
    '#e29779': 'm',
    '#42a379': 't',
    '#369069': 'T',
    '#c5b993': 'P',
    '#d6d4aa': 'p',
}
# columns of the Kenney sheet: facing left, down, up, right; rows: stand, step A, step B
KENNEY_DIRS = {'left': 0, 'down': 1, 'up': 2}
DIRS = ('down', 'up', 'left', 'right')


def _hex(p: Tuple[int, int, int, int]) -> str:
    return '#%02x%02x%02x' % p[:3]


def kenney_body(direction: str, pose: int) -> Tuple[Grid, int]:
    """Role grid of the Kenney body for a direction and pose, and the row its head starts on."""
    sheet = Image.open(KENNEY_SHEET).convert('RGBA')
    col = 23 + KENNEY_DIRS[direction]
    row = KENNEY_BODY * 3 + pose
    grid: Grid = {}
    top = None
    for y in range(16):
        for x in range(16):
            px = sheet.getpixel((col * 16 + x, row * 16 + y))
            if px[3] == 0:
                continue
            if top is None:
                top = y
            grid[(x, y + Y_OFF)] = KENNEY_ROLES[_hex(px)]
    assert top is not None
    head_top = top + Y_OFF
    body: Grid = {}
    for (x, y), role in grid.items():
        if y < head_top + 8:
            continue  # the head is redrawn per character
        if role in ('H', 'h'):
            role = 'S' if role == 'H' else 's'  # below the head these colours are shoes
        body[(x, y)] = role
    return body, head_top


# -- heads ------------------------------------------------------------------------------------
# Rows are 10-pixel cores for columns 3..12 (the Kenney head box). `None` keeps the body.


def _core(rows: Sequence[str]) -> List[str]:
    out = []
    for r in rows:
        assert len(r) == 10, (r, len(r))
        out.append('...' + r + '...')
    return out


def _full(rows: Sequence[str]) -> List[str]:
    for r in rows:
        assert len(r) == 16, (r, len(r))
    return list(rows)


HEADS: Dict[str, Dict[str, List[str]]] = {
    'short': {
        'down': _core(['...OOOO...', '.OOOHHOOO.', 'OOHhhhhHOO', 'OHhhhhhhHO',
                       'OhKkKKkKhO', 'OhkekkekhO', 'OKkekkekKO', 'OOkkmmkkOO']),
        'up': _core(['...OOOO...', '.OOOHHOOO.', 'OOHhhhhHOO', 'OHhhhhhhHO',
                     'OhhhhhhhhO', 'OHhhhhhhHO', 'OKHHhhHHKO', 'OOkkkkkkOO']),
        'left': _core(['.OOOO.....', '.OHHOOOO..', 'OOHhhhHOO.', 'OHhhhhhHO.',
                       'OOkKkhhhO.', '.OkekHkhO.', 'OOkekKkKO.', 'OKkkkkkOO.']),
    },
    'long': {
        'down': _core(['...OOOO...', '.OOOHHOOO.', 'OOHhhhhHOO', 'OHhhhhhhHO',
                       'OhHkhhkHhO', 'OhkekkekhO', 'OHkekkekHO', 'OhKkmmkKhO'])
        + _full(['...Ohh....hhO...', '....Oh....hO....']),
        'up': _core(['...OOOO...', '.OOOHHOOO.', 'OOHhhhhHOO', 'OHhhhhhhHO',
                     'OhhhhhhhhO', 'OhhhhhhhhO', 'OHhhhhhhHO', 'OhhhhhhhhO'])
        + _full(['..OOhhhhhhhhOO..', '....OOHhhHOO....']),
        'left': _core(['.OOOO.....', 'OOHhOOOO..', 'OHhhhhHOO.', 'OHhhhhhHO.',
                       'OOhKkhhhO.', 'OOkekHkhO.', 'OKkekkkhO.', 'OOkkkkhhO.'])
        + _full(['........HhhO....', '........OhHO....']),
    },
    # tight curls (뽀글머리): one pixel of volume all round, curly texture
    'perm': {
        'down': _full(['.....OOOOOO.....', '...OOhHhHhHOO...', '..OhHhHhHhHhHO..', '..OHhHhHhHhHhO..',
                       '..OhHhHhHhHhHO..', '..OHhKkKKkKhHO..', '..OhHkekkekHhO..', '..OHOkekkekOHO..',
                       '...OOkkmmkkOO...']),
        'up': _full(['.....OOOOOO.....', '...OOhHhHhHOO...', '..OhHhHhHhHhHO..', '..OHhHhHhHhHhO..',
                     '..OhHhHhHhHhHO..', '..OHhHhHhHhHhO..', '..OhHhHhHhHhHO..', '..OOHhHhHhHhOO..',
                     '...OOkkkkkkOO...']),
        'left': _full(['.....OOOOO......', '...OOhHhHhOO....', '..OhHhHhHhHhO...', '..OHhHhHhHhHO...',
                       '..OhHhHhHhHhO...', '..OHkKkHhHhO....', '..OOkekHhHhO....', '..OOkekKhHhO....',
                       '...OKkkkkOOO....']),
    },
    'bob': {
        'down': _core(['...OOOO...', '.OOOHHOOO.', 'OOHhhhhHOO', 'OHhhhhhhHO',
                       'OhhhhhhhhO', 'OhkekkekhO', 'OHkekkekHO', 'OhKkmmkKhO']),
        'up': _core(['...OOOO...', '.OOOHHOOO.', 'OOHhhhhHOO', 'OHhhhhhhHO',
                     'OhhhhhhhhO', 'OhhhhhhhhO', 'OHhhhhhhHO', 'OOHhhhhHOO']),
        'left': _core(['.OOOO.....', 'OOHhOOOO..', 'OHhhhhHOO.', 'OHhhhhhHO.',
                       'OhhhhhhhO.', 'OOkekHhhO.', 'OKkekkHhO.', 'OOkkkOOOO.']),
    },
}


def _grid(rows: Sequence[str], top: int) -> Grid:
    g: Grid = {}
    for j, row in enumerate(rows):
        for x, ch in enumerate(row):
            if ch != '.':
                g[(x, top + j)] = ch
    return g


def _mirror(g: Grid) -> Grid:
    return {(CELL_W - 1 - x, y): r for (x, y), r in g.items()}


@dataclass
class Look:
    """How one resident looks: hair, skin, clothes and what they carry."""

    hair_style: str = 'short'
    hair: Tuple[Color, Color] = (h('#3a3340'), h('#2a2430'))  # base, shade
    skin: Tuple[Color, Color] = (h('#ffd3a8'), h('#efb48c'))
    top: Tuple[Color, Color] = (h('#42a379'), h('#369069'))
    bottom: Tuple[Color, Color] = (h('#5a7bb0'), h('#46679b'))
    shoes: Tuple[Color, Color] = (h('#f2f0f4'), h('#b9b6c6'))
    hat: Optional[str] = None  # 'cap' | 'beanie'
    hat_colors: Tuple[Color, Color] = (h('#d9473f'), h('#a83430'))
    extras: Sequence[str] = ()  # head extras: 'bun', 'ponytail', 'perm', 'bald', 'glasses', 'headphones'
    outfit: Sequence[str] = ()  # 'coat', 'skirt', 'vest', 'collar', 'stripes', 'dots', 'plaid', 'apron', 'badge'
    outfit_colors: Dict[str, Tuple[Color, Color]] = field(default_factory=dict)
    legs: Optional[Tuple[Color, Color]] = None  # tights/socks under a skirt
    carry: Sequence[str] = ()  # 'backpack', 'shoulder-bag', 'plastic-bag', 'cup', 'cane'
    carry_colors: Dict[str, Tuple[Color, Color]] = field(default_factory=dict)
    outline: Color = h('#4a3444')


def head_grid(look: Look, direction: str, top: int, blink: bool = False) -> Grid:
    base_dir = 'left' if direction == 'right' else direction
    rows = HEADS[look.hair_style][base_dir]
    g = _grid(rows, top - (1 if look.hair_style == 'perm' else 0))
    if 'bald' in look.extras:
        # thin grey hair at the sides and back, skin on top
        for (x, y), r in list(g.items()):
            if r not in ('h', 'H'):
                continue
            row = y - top
            if base_dir == 'down' and row <= 4 and 5 <= x <= 10:
                g[(x, y)] = 'k' if row < 4 else 'K'
            elif base_dir == 'up' and row <= 3 and 5 <= x <= 10:
                g[(x, y)] = 'k'
            elif base_dir == 'left' and row <= 4 and x <= 8:
                g[(x, y)] = 'k' if row < 4 else 'K'
    if 'bun' in look.extras:
        bx = 6 if base_dir in ('down', 'up') else 7
        for (dx, dy), r in _grid(['.OOOO.', 'OhhhHO', 'OHhHHO'], 0).items():
            g[(bx - 1 + dx, top - 3 + dy)] = r
    if 'ponytail' in look.extras:
        if base_dir == 'up':
            tail = _grid(['OhhO', 'OhHO', 'OHHO', '.OO.'], 0)
            for (dx, dy), r in tail.items():
                g[(6 + dx, top + 6 + dy)] = r
        elif base_dir == 'left':
            tail = _grid(['.OO.', 'OhHO', 'OhHO', '.OhO', '..O.'], 0)
            for (dx, dy), r in tail.items():
                g[(11 + dx, top + 2 + dy)] = r
        # a scrunchie where the tail is tied
        tie = (7, top + 6) if base_dir == 'up' else (12, top + 3)
        if base_dir in ('up', 'left'):
            g[tie] = 'c'
    if look.hat == 'cap':
        cap = {
            'down': ['...OOOO...', '.OOyyyyOO.', 'OyywyyyyYO', 'OYYYYYYYYO'],
            'up': ['...OOOO...', '.OOyyyyOO.', 'OyyyyyyyyO', 'OYYYwwYYYO'],
            'left': ['.OOOO.....', 'OyyyyOO...', 'OywyyyYO..', 'OYYYYYYO..'],
        }[base_dir]
        for (x, y), r in _grid(_core(cap), top).items():
            g[(x, y)] = r
        if base_dir == 'left':
            for x in (0, 1, 2):
                g[(x, top + 3)] = 'Y'
            g[(0, top + 2)] = 'O'
            g[(1, top + 2)] = 'O'
            g[(2, top + 2)] = 'O'
            g[(0, top + 4)] = 'O'
            g[(1, top + 4)] = 'O'
            g[(2, top + 4)] = 'O'
            g[(0, top + 3)] = 'O'
    if look.hat == 'beanie':
        beanie = {
            'down': ['...OOOO...', '.OOyyyyOO.', 'OyYyYyYyYO', 'OYYYYYYYYO'],
            'up': ['...OOOO...', '.OOyyyyOO.', 'OyYyYyYyYO', 'OYYYYYYYYO'],
            'left': ['.OOOO.....', 'OOyyyyOO..', 'OyYyYyYyO.', 'OYYYYYYYO.'],
        }[base_dir]
        for (x, y), r in _grid(_core(beanie), top - 1).items():
            g[(x, y)] = r
        g[(7, top - 2)] = 'O'
        g[(8, top - 2)] = 'O'
    if 'glasses' in look.extras:
        if base_dir == 'down':
            for x in (5, 7, 8, 10):
                g[(x, top + 5)] = 'G'
        elif base_dir == 'left':
            g[(4, top + 5)] = 'G'
            g[(6, top + 5)] = 'G'
            g[(7, top + 5)] = 'G'
    if 'headphones' in look.extras:
        if base_dir in ('down', 'up'):
            for x in (2, 13):
                g[(x, top + 3)] = 'O'
                g[(x, top + 6)] = 'O'
                g[(x, top + 4)] = 'y'
                g[(x, top + 5)] = 'Y'
            for x in (3, 12):
                g[(x, top + 4)] = 'y'
                g[(x, top + 5)] = 'Y'
            for x in range(4, 12):
                if g.get((x, top)) == 'O' or g.get((x, top + 1)) == 'O':
                    pass
            g[(3, top + 2)] = 'y'
            g[(12, top + 2)] = 'y'
        else:
            for (x, y) in ((7, top + 4), (8, top + 4), (7, top + 5), (8, top + 5)):
                g[(x, y)] = 'y' if y == top + 4 else 'Y'
            g[(8, top + 1)] = 'y'
            g[(8, top + 2)] = 'y'
            g[(8, top + 3)] = 'y'
    if blink:
        for (x, y), r in list(g.items()):
            if r == 'e':
                g[(x, y)] = 'K'
    if direction == 'right':
        g = _mirror(g)
    return g


# -- clothes ----------------------------------------------------------------------------------


def dress_body(look: Look, body: Grid, direction: str, head_top: int) -> Grid:
    g = dict(body)
    top = head_top + 8  # first torso row
    hips = top + 3
    base_dir = 'left' if direction == 'right' else direction
    for (x, y), r in list(g.items()):
        if 'coat' in look.outfit and r in ('p', 'P') and y == hips:
            g[(x, y)] = 't' if r == 'p' else 'T'
        if 'skirt' in look.outfit and r in ('p', 'P'):
            if y == hips:
                g[(x, y)] = 'q' if r == 'p' else 'Q'
            else:
                g[(x, y)] = 'l' if r == 'p' else 'L'
        if 'vest' in look.outfit and r in ('t', 'T') and base_dir in ('down', 'up') and 4 <= x <= 11:
            g[(x, y)] = 'v' if r == 't' else 'V'
        if 'vest' in look.outfit and r in ('t', 'T') and base_dir == 'left' and 6 <= x <= 10:
            g[(x, y)] = 'v' if r == 't' else 'V'
        if 'stripes' in look.outfit and r == 't' and (y - top) % 2 == 1:
            g[(x, y)] = 'w'
        if 'dots' in look.outfit and r in ('p', 'P') and (x + y) % 3 == 0:
            g[(x, y)] = 'd'
        if 'plaid' in look.outfit and g[(x, y)] in ('q', 'Q') and x % 2 == 0:
            g[(x, y)] = 'd'
    if 'collar' in look.outfit and base_dir == 'down':
        g[(7, top)] = 'w'
        g[(8, top)] = 'w'
        g[(7, top + 1)] = 'r'
        g[(8, top + 1)] = 'r'
    if 'apron' in look.outfit:
        if base_dir == 'down':
            for y in range(top, top + 4):
                for x in range(5, 11):
                    if g.get((x, y)) in ('t', 'T', 'v', 'V', 'p', 'P'):
                        g[(x, y)] = 'a' if x < 9 else 'A'
        elif base_dir == 'left':
            for y in range(top + 1, top + 4):
                for x in range(5, 8):
                    if g.get((x, y)) in ('t', 'T', 'p', 'P'):
                        g[(x, y)] = 'a'
    # Brass name badge on the chest. `y`/`Y` are the unused hat colours when there is no hat.
    if 'badge' in look.outfit:
        if base_dir == 'down':
            g[(10, top + 1)] = 'y'
            g[(11, top + 1)] = 'Y'
            g[(10, top + 2)] = 'O'
            g[(11, top + 2)] = 'w'
        elif base_dir == 'up':
            g[(5, top + 1)] = 'y'
            g[(5, top + 2)] = 'Y'
        elif base_dir == 'left':
            g[(9, top + 1)] = 'y'
            g[(9, top + 2)] = 'Y'
    return g


# -- accessories ------------------------------------------------------------------------------

CARRY: Dict[str, Dict[str, List[str]]] = {
    # rows are placed from the first torso row - 1
    'backpack': {
        'up': ['....OOOOOOOO....', '....OcccccCO....', '....OcCCCCcO....', '....OcCwwCcO....',
               '....OcccccCO....', '.....OOOOOO.....'],
        'left': ['................', '..........OOO...', '.........OcccO..', '.........OcCcO..',
                 '.........OcccO..', '..........OOO...'],
        'down': ['................', '.....C....C.....', '.....C....C.....'],
    },
    'big-backpack': {
        'up': ['....OOOOOOOO....', '...OcccccccCO...', '...OcCCCCCCcO...', '...OcCwwwwCcO...',
               '...OcCCCCCCcO...', '...OcccccccCO...', '....OOOOOOOO....'],
        'left': ['..........OOO...', '.........OcccO..', '.........OcCcCO.', '.........OcCcCO.',
                 '.........OcCcCO.', '.........OcccO..', '..........OOO...'],
        'down': ['....O......O....', '.....C....C.....', '.....C....C.....'],
    },
    'shoulder-bag': {
        'down': ['................', '..........C.....', '...........C....', '...........OOOO.',
                 '...........OccO.', '...........OCCO.', '...........OOOO.'],
        'up': ['................', '.....C..........', '....C...........', '.OOOO...........',
               '.OccO...........', '.OCCO...........', '.OOOO...........'],
        'left': ['................', '................', '.........OOOO...', '.........OccO...',
                 '.........OCCO...', '.........OOOO...'],
    },
    'plastic-bag': {
        'down': ['................', '................', '................', '.O..............',
                 'OwO.............', 'OwwO............', '.OO.............'],
        'up': ['................', '................', '................', '..............O.',
               '.............OwO', '............OwwO', '.............OO.'],
        'left': ['................', '................', '................', '.....O..........',
                 '....OwO.........', '....OwwO........', '.....OO.........'],
    },
    'cup': {
        'down': ['................', '.............OO.', '............OwcO', '............OccO',
                 '.............OO.'],
        'up': [],
        'left': ['................', '...OO...........', '..OwcO..........', '..OccO..........',
                 '...OO...........'],
    },
    'cane': {
        'down': ['................', '..............CO', '..............C.', '..............C.',
                 '..............C.', '..............C.', '..............C.'],
        'up': ['................', 'OC..............', '.C..............', '.C..............',
               '.C..............', '.C..............', '.C..............'],
        'left': ['................', '..OC............', '...C............', '...C............',
                 '...C............', '...C............', '...C............'],
    },
}


def carry_grid(item: str, direction: str, top: int) -> Grid:
    base_dir = 'left' if direction == 'right' else direction
    rows = CARRY[item].get(base_dir, [])
    g = _grid(rows, top - 1)
    if direction == 'right':
        g = _mirror(g)
    return g


# -- composing --------------------------------------------------------------------------------


def palette_for(look: Look, item_colors: Dict[str, Tuple[Color, Color]]) -> Callable[[str], Optional[Color]]:
    out = {
        'O': look.outline,
        'k': look.skin[0], 'K': look.skin[1], 'e': h('#3a2a30'), 'm': h('#d98a7a'),
        'h': look.hair[0], 'H': look.hair[1],
        't': look.top[0], 'T': look.top[1],
        'p': look.bottom[0], 'P': look.bottom[1],
        's': look.shoes[0], 'S': look.shoes[1],
        'g': h('#2a2430'), 'w': h('#f4f2f6'), 'r': h('#c8403f'), 'z': h('#9fe3ff'),
        'a': h('#f4f2f6'), 'A': h('#dcd6cb'), 'd': h('#f4f2f6'),
    }
    c1, c2 = look.hat_colors
    out['y'], out['Y'] = c1, c2
    out['c'], out['C'] = c1, c2
    out['G'] = h('#9d97b8')
    for key, (a, b) in look.outfit_colors.items():
        letters = {'skirt': 'qQ', 'vest': 'vV', 'pattern': 'dd', 'apron': 'aA', 'stripes': 'ww'}[key]
        out[letters[0]], out[letters[1]] = a, b
    if look.legs:
        out['l'], out['L'] = look.legs
    else:
        out['l'], out['L'] = look.skin
    if 'w' not in out:
        out['w'] = h('#f4f2f6')
    for key, (a, b) in item_colors.items():
        out[key] = a
        out[key.upper()] = b

    def color(role: str) -> Optional[Color]:
        return out.get(role)

    return color


def render(grids: Sequence[Tuple[Grid, Callable[[str], Optional[Color]]]], shadow: bool = True,
           shadow_width: int = 8) -> Image.Image:
    im = Image.new('RGBA', (CELL_W, CELL_H), (0, 0, 0, 0))
    px = im.load()
    if shadow:
        sx = (CELL_W - shadow_width) // 2
        for x in range(sx, sx + shadow_width):
            edge = x in (sx, sx + shadow_width - 1)
            px[x, FOOT_ROW] = (42, 36, 64, 40 if edge else 70)
            if not edge:
                px[x, FOOT_ROW + 1] = (42, 36, 64, 35)
    for grid, color in grids:
        for (x, y), role in grid.items():
            if not (0 <= x < CELL_W and 0 <= y < CELL_H):
                continue
            col = color(role)
            if col is not None:
                px[x, y] = col
    return im


def compose(look: Look, direction: str, pose: int, blink: bool = False,
            extra: Optional[Callable[[Grid, int], Grid]] = None,
            carry: Optional[Sequence[str]] = None) -> Image.Image:
    """One frame: Kenney body (pose 0 stand, 1/2 steps), dressed, with head and accessories."""
    base_dir = 'left' if direction == 'right' else direction
    body, head_top = kenney_body(base_dir, pose)
    if direction == 'right':
        body = _mirror(body)
    body = dress_body(look, body, direction, head_top)
    head = head_grid(look, direction, head_top, blink)
    items = list(look.carry if carry is None else carry)
    item_colors = dict(look.carry_colors)
    behind: List[Grid] = []
    front: List[Grid] = []
    for item in items:
        g = carry_grid(item, direction, head_top + 8)
        # a backpack is behind the body when we look at the front, in front of it from behind
        if item in ('backpack', 'big-backpack') and base_dir == 'down':
            front.append(g)
        elif item in ('backpack', 'big-backpack') and base_dir == 'left':
            behind.append(g)
        elif item == 'shoulder-bag' and base_dir == 'left':
            behind.append(g)
        else:
            front.append(g)
    merged: Grid = {}
    for g in behind:
        merged.update(g)
    merged.update(body)
    merged.update(head)
    for g in front:
        for k, r in g.items():
            merged[k] = r
    if extra is not None:
        merged = extra(merged, head_top)
    color = palette_for(look, item_colors)
    return render([(merged, color)])


# -- special poses ----------------------------------------------------------------------------


def sitting(look: Look, blink: bool = False, nod: bool = False, paper: int = -1) -> Image.Image:
    """Seated, facing the viewer: knees forward, shins and shoes tucked in, sat 3 px lower."""
    body, head_top = kenney_body('down', 0)
    body = dress_body(look, body, 'down', head_top)
    top = head_top + 8
    hips = top + 3
    seated: Grid = {}
    for (x, y), r in body.items():
        if y < hips:
            seated[(x, y)] = r
    # lap (thighs towards us): two rows of trousers, then shoes peeking out
    lap = ['..OOpppppppPOO..', '..OPpppppppPPO..', '...OOsOOOOsOO...', '....OsS..SsO....']
    for (x, y), r in _grid(lap, hips).items():
        seated[(x, y)] = r
    # hands rest on the lap
    seated[(3, hips)] = 'k'
    seated[(12, hips)] = 'k'
    head = head_grid(look, 'down', head_top + (1 if nod else 0), blink)
    merged = dict(seated)
    merged.update(head)
    if paper >= 0:
        # a folded newspaper held up in front of the chest
        sheet = ['..OOOOOOOOOOOO..', '..OwwwwwwwwwwO..', '..OwggwwggggwO..', '..OwwwwwwwwwwO..',
                 '..OwgggwwgggwO..', '..OOOOOOOOOOOO..']
        dx = 1 if paper == 1 else 0
        for (x, y), r in _grid(sheet, top - 1).items():
            merged[(x + dx, y)] = r
    color = palette_for(look, look.carry_colors)
    im = render([(merged, color)], shadow=False)
    # shift the sitter down so the seat line sits at the foot row's height minus 3
    out = Image.new('RGBA', (CELL_W, CELL_H), (0, 0, 0, 0))
    out.alpha_composite(im, (0, 3))
    return out


def with_phone(merged: Grid, head_top: int) -> Grid:
    """Looking at a phone held in both hands in front of the chest."""
    g = dict(merged)
    top = head_top + 8
    for (x, y) in ((7, top + 1), (8, top + 1), (7, top + 2), (8, top + 2)):
        g[(x, y)] = 'g'
    g[(7, top + 1)] = 'z'  # lit screen
    g[(6, top + 2)] = 'k'
    g[(9, top + 2)] = 'k'
    # eyes look down
    for (x, y), r in list(g.items()):
        if r == 'e' and y == head_top + 5:
            g[(x, y)] = 'K'
    return g


def broom(phase: int) -> Callable[[Grid, int], Grid]:
    """Sweeping with a long-handled broom (빗자루); the head swings across the feet."""

    def apply(merged: Grid, head_top: int) -> Grid:
        g = dict(merged)
        top = head_top + 8
        # handle from the right hand down to the broom head near the feet
        foot = top + 6
        hx = 12
        bx = (9, 12, 14)[phase]
        for i in range(6):
            t = i / 5
            x = round(hx + (bx - hx) * t)
            g[(x, top + 1 + i)] = 'C'
        for dx in (-1, 0, 1):
            g[(bx + dx, foot + 1)] = 'c'
        g[(bx, foot)] = 'c'
        g[(hx, top + 1)] = 'k'
        return g

    return apply


def brew(phase: int) -> Callable[[Grid, int], Grid]:
    """Barista making coffee: tamping, steaming milk, pouring latte, and serving a warm cup."""

    def apply(merged: Grid, head_top: int) -> Grid:
        g = dict(merged)
        top = head_top + 8
        # Slight attentive head gaze down while preparing coffee on phases 0-2.
        if phase in (0, 1, 2):
            for (x, y), r in list(g.items()):
                if r == 'e' and y == head_top + 5:
                    g[(x, y)] = 'K'
        if phase == 0:
            # Reaching slightly left with portafilter / pitcher
            g[(4, top + 1)] = 'k'
            g[(5, top + 1)] = 'G'
            g[(6, top + 1)] = 'G'
            g[(7, top + 1)] = 'C'
            g[(10, top + 2)] = 'k'
        elif phase == 1:
            # Steaming pitcher held at chest with rising milk-foam steam
            g[(6, top + 1)] = 'k'
            g[(9, top + 1)] = 'k'
            g[(7, top + 1)] = 'G'
            g[(8, top + 1)] = 'G'
            g[(7, top + 2)] = 'C'
            g[(8, top + 2)] = 'C'
            g[(7, top - 1)] = 'w'
            g[(8, top - 2)] = 'w'
        elif phase == 2:
            # Pouring steamed milk into a ceramic cup
            g[(5, top + 1)] = 'k'
            g[(6, top + 1)] = 'G'
            g[(10, top + 2)] = 'k'
            g[(8, top + 2)] = 'w'
            g[(9, top + 2)] = 'w'
            g[(8, top + 3)] = 'C'
            g[(9, top + 3)] = 'C'
            g[(7, top + 1)] = 'w'
            g[(8, top)] = 'w'
        else:
            # Warm finished coffee cup held forward with gentle steam curl
            g[(6, top + 2)] = 'k'
            g[(9, top + 2)] = 'k'
            g[(7, top + 1)] = 'w'
            g[(8, top + 1)] = 'w'
            g[(7, top + 2)] = 'c'
            g[(8, top + 2)] = 'c'
            g[(8, top)] = 'w'
            g[(7, top - 1)] = 'w'
        return g

    return apply


def scan(phase: int) -> Callable[[Grid, int], Grid]:
    """Convenience-store clerk: scan a barcode, then hold out a shopping bag."""

    def apply(merged: Grid, head_top: int) -> Grid:
        g = dict(merged)
        top = head_top + 8
        if phase in (0, 1, 2):
            for (x, y), r in list(g.items()):
                if r == 'e' and y == head_top + 5:
                    g[(x, y)] = 'K'
        if phase == 0:
            g[(5, top + 2)] = 'k'
            g[(10, top + 1)] = 'k'
            g[(11, top + 1)] = 'g'
            g[(12, top + 1)] = 'g'
            g[(12, top + 2)] = 'g'
        elif phase == 1:
            g[(5, top + 2)] = 'k'
            g[(10, top + 1)] = 'k'
            g[(11, top + 1)] = 'g'
            g[(12, top + 1)] = 'r'
            g[(13, top + 1)] = 'r'
        elif phase == 2:
            g[(5, top + 1)] = 'k'
            g[(10, top + 1)] = 'k'
            for x in range(6, 10):
                g[(x, top + 2)] = 'w'
            g[(7, top + 3)] = 'w'
            g[(8, top + 3)] = 'w'
        else:
            g[(6, top + 2)] = 'k'
            g[(9, top + 2)] = 'k'
            g[(7, top + 1)] = 'w'
            g[(8, top + 1)] = 'w'
            g[(7, top + 2)] = 'w'
            g[(8, top + 2)] = 'O'
        return g

    return apply


def desk(phase: int) -> Callable[[Grid, int], Grid]:
    """Hotel receptionist: glance at the monitor, then offer a key card."""

    def apply(merged: Grid, head_top: int) -> Grid:
        g = dict(merged)
        top = head_top + 8
        if phase in (0, 1, 2):
            for (x, y), r in list(g.items()):
                if r == 'e' and y == head_top + 5:
                    g[(x, y)] = 'K'
        if phase == 0:
            g[(5, top + 2)] = 'k'
            g[(10, top + 2)] = 'k'
            g[(6, top + 2)] = 'g'
            g[(7, top + 2)] = 'z'
            g[(8, top + 2)] = 'g'
        elif phase == 1:
            g[(6, top + 1)] = 'k'
            g[(9, top + 1)] = 'k'
            g[(7, top + 2)] = 'w'
            g[(8, top + 2)] = 'y'
        elif phase == 2:
            g[(5, top + 1)] = 'k'
            g[(10, top + 2)] = 'k'
            g[(6, top + 2)] = 'w'
            g[(7, top + 2)] = 'w'
            g[(8, top + 2)] = 'Y'
        else:
            g[(6, top + 1)] = 'k'
            g[(9, top + 1)] = 'k'
            g[(7, top + 1)] = 'w'
            g[(8, top + 1)] = 'y'
            g[(7, top + 2)] = 'w'
            g[(8, top + 2)] = 'O'
        return g

    return apply
