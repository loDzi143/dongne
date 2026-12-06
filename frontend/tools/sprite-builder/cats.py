"""Street cats (길고양이): three coats, side view facing left (the game mirrors them for right).

Poses: sitting (with a look round and a tail flick), washing a paw, lying down breathing,
and a four-frame walk. Cells are 16 x 12 with the paws on row 10 and a shadow on row 11.

    O outline  f fur  F fur shade  s stripe / patch  w white  e eye  n nose
"""

from __future__ import annotations

from typing import Dict, List, Tuple

from PIL import Image

from common import Color, h

CELL_W, CELL_H = 16, 12

POSES: Dict[str, List[str]] = {
    'sit': [
        '................',
        '..O.O...........',
        '.OfOfO..........',
        '.OfffO..........',
        'OefefO..........',
        'OwnwfFO.........',
        '.OwwfsfO........',
        '.OwffsffO.......',
        '.OwfffsfFO......',
        '.OwffffFsFO.OO..',
        '.OwOwOOFFFOOfO..',
        '..O.O..OOOOOO...',
    ],
    'sit-look': [
        '................',
        '.O...O..........',
        '.OfOfOO.........',
        'OfffffO.........',
        'OefffeO.........',
        'OwfnfwO.........',
        '.OwwfsfO........',
        '.OwffsffO.......',
        '.OwfffsfFO......',
        '.OwffffFsFO.OO..',
        '.OwOwOOFFFOOfO..',
        '..O.O..OOOOOO...',
    ],
    'sit-tail': [
        '................',
        '..O.O...........',
        '.OfOfO..........',
        '.OfffO..........',
        'OefefO..........',
        'OwnwfFO.........',
        '.OwwfsfO........',
        '.OwffsffO....O..',
        '.OwfffsfFO..OfO.',
        '.OwffffFsFO.OfO.',
        '.OwOwOOFFFOOOfO.',
        '..O.O..OOOOOOO..',
    ],
    'wash-0': [
        '................',
        '................',
        '..O.O...........',
        '.OfOfO..........',
        '.OfffO..........',
        'OKfefO..........',
        'OwnwfFO.........',
        'OwwOwfsfO.......',
        '.OwwffsfFO......',
        '.OwfffFsFO.OO...',
        '.OwOOOFFFOOfO...',
        '..O...OOOOOO....',
    ],
    'wash-1': [
        '................',
        '..O.O...........',
        '.OfOfO..........',
        '.OfffO..........',
        'OKfKfO..........',
        'OwOwfFO.........',
        'OwwnOsfO........',
        '.OwwfsffO.......',
        '.OwffsfFO.......',
        '.OwfffFsFO.OO...',
        '.OwOOOFFFOOfO...',
        '..O...OOOOOO....',
    ],
    'lie-0': [
        '................',
        '................',
        '................',
        '................',
        '..O.O...........',
        '.OfOfO..........',
        '.OfffOOOOOOO....',
        'OKfKfOsffsffOO..',
        'OwnwfsffsffFFfO.',
        'OwwwffffffFFFfO.',
        '.OwwwOOFFFOOOO..',
        '..OOO..OOOO.....',
    ],
    'lie-1': [
        '................',
        '................',
        '................',
        '................',
        '..O.O...........',
        '.OfOfO..........',
        '.OfffOOOOOOOO...',
        'OKfKfOsffsfffOO.',
        'OwnwfsffsffFFfO.',
        'OwwwffffffFFFfO.',
        '.OwwwOOFFFOOOO..',
        '..OOO..OOOO.....',
    ],
    'walk-0': [
        '................',
        '................',
        '................',
        '.O.O............',
        'OfOfO.......O...',
        'OfffOOOOOOOOfO..',
        'efefsffsffsfOO..',
        'nwfFfffffffFO...',
        'OwwffffffffFO...',
        '.OwFOOOOOFFO....',
        '.OO.O...O.OO....',
        '................',
    ],
    'walk-1': [
        '................',
        '................',
        '................',
        '.O.O........O...',
        'OfOfO......OfO..',
        'OfffOOOOOOOOO...',
        'efefsffsffsfO...',
        'nwfFfffffffFO...',
        'OwwffffffffFO...',
        '.OwOFOOOOFOO....',
        '..OO.O..OO.O....',
        '................',
    ],
    'walk-2': [
        '................',
        '................',
        '................',
        '.O.O............',
        'OfOfO.......OO..',
        'OfffOOOOOOOOfO..',
        'efefsffsffsfOO..',
        'nwfFfffffffFO...',
        'OwwffffffffFO...',
        '.OFwOOOOOOFO....',
        '..O.OO..OOO.....',
        '................',
    ],
    'walk-3': [
        '................',
        '................',
        '................',
        '.O.O........O...',
        'OfOfO......OfO..',
        'OfffOOOOOOOOO...',
        'efefsffsffsfO...',
        'nwfFfffffffFO...',
        'OwwffffffffFO...',
        '.OOwFOOOOFOO....',
        '.O..OO.OO..O....',
        '................',
    ],
}

# A cat's face reaches the left edge of the walk frames: the outline is added there.
_EDGE_FIX = {'walk-0', 'walk-1', 'walk-2', 'walk-3'}

COATS: Dict[str, Dict[str, Color]] = {
    # 치즈냥이: orange tabby with a white chest
    'cheese': {'f': h('#f0a04a'), 'F': h('#cf7f33'), 's': h('#d9853a'), 'w': h('#fbf3e6')},
    # 턱시도: black and white
    'tuxedo': {'f': h('#3b3846'), 'F': h('#2a2833'), 's': h('#3b3846'), 'w': h('#f4f2f6')},
    # 고등어: grey mackerel tabby
    'mackerel': {'f': h('#9a9cae'), 'F': h('#7a7c90'), 's': h('#5f6176'), 'w': h('#eceaf2')},
}

BASE: Dict[str, Color] = {
    'O': h('#3d3852'),
    'e': h('#9ad04a'),
    'n': h('#f08a9a'),
    'K': h('#3d3852'),  # closed eye
}


def _fix_edge(rows: List[str]) -> List[str]:
    """Walk frames are drawn against the left edge; move them in and close the face outline."""
    out = []
    for row in rows:
        shifted = '.' + row[:-1]
        if shifted[1] in 'en':
            shifted = 'O' + shifted[1:]
        out.append(shifted)
    return out


def render_pose(rows: List[str], coat: Dict[str, Color]) -> Image.Image:
    assert len(rows) == CELL_H, len(rows)
    im = Image.new('RGBA', (CELL_W, CELL_H), (0, 0, 0, 0))
    px = im.load()
    # ground shadow under the body
    xs = [x for row in rows[-3:] for x, ch in enumerate(row) if ch != '.']
    if xs:
        for x in range(min(xs) + 1, max(xs)):
            px[x, CELL_H - 1] = (42, 36, 64, 55)
    colors = {**BASE, **coat}
    for y, row in enumerate(rows):
        assert len(row) == CELL_W, (row, len(row))
        for x, ch in enumerate(row):
            if ch == '.':
                continue
            px[x, y] = colors[ch]
    return im


def build_cats() -> Tuple[Dict[str, Image.Image], Dict[str, List[str]]]:
    frames: Dict[str, Image.Image] = {}
    anims: Dict[str, List[str]] = {}
    for coat_name, coat in COATS.items():
        for pose, rows in POSES.items():
            if pose in _EDGE_FIX:
                rows = _fix_edge(rows)
            frames[f'cat-{coat_name}/{pose}'] = render_pose(rows, coat)
        k = lambda p: f'cat-{coat_name}/{p}'  # noqa: E731
        anims[f'cat-{coat_name}/sit'] = [k('sit')] * 6 + [k('sit-tail'), k('sit'), k('sit-tail')]
        anims[f'cat-{coat_name}/look'] = [k('sit-look')]
        anims[f'cat-{coat_name}/wash'] = [k('wash-0'), k('wash-1'), k('wash-0'), k('wash-1'), k('wash-1')]
        anims[f'cat-{coat_name}/lie'] = [k('lie-0'), k('lie-0'), k('lie-1'), k('lie-1')]
        anims[f'cat-{coat_name}/walk'] = [k('walk-0'), k('walk-1'), k('walk-2'), k('walk-3')]
    return frames, anims
