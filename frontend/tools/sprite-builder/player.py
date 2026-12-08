"""The playable main character of Dotori-dong: distinct from all background residents.

Shares the Kenney RPG Urban Pack body proportions and outline weight with the town, so the
hero fits organically into Dotori-dong, while standing out at a glance with a warm amber jacket
(the palette's "you are here" lamp-amber accent), a cream knit scarf, a jade crossbody satchel
and a small hair tuft on top. Rendered without a baked ground shadow because `PlayerView` draws
the ground shadow and subtle animated player ring directly beneath the sprite.
"""

from __future__ import annotations

from typing import Callable, Dict, List, Optional, Tuple

from PIL import Image

from common import Color, h
from people import (
    CELL_W,
    DIRS,
    Grid,
    Look,
    _mirror,
    carry_grid,
    dress_body,
    head_grid,
    kenney_body,
    palette_for,
    render,
)

PLAYER_SPRITE = 'player'

PLAYER_LOOK = Look(
    hair_style='short',
    hair=(h('#4e3328'), h('#332019')),
    skin=(h('#ffd6ad'), h('#efb58e')),
    # Lamp-amber jacket: immediately readable against sidewalks, greenery and muted NPCs.
    top=(h('#f0a42a'), h('#cf8018')),
    bottom=(h('#36496e'), h('#263552')),
    shoes=(h('#f8f6fa'), h('#d95b4b')),
    carry=('shoulder-bag',),
    carry_colors={'c': (h('#2f9688'), h('#207066'))},
    outline=h('#3b2738'),
)

# Extra palette roles for the cream knit scarf.
SCARF_LIGHT = h('#fff4dc')
SCARF_SHADE = h('#dfd0b2')

WALK_POSES = (1, 0, 2, 0)  # step A, stand, step B, stand


def _add_tuft(g: Grid, direction: str, head_top: int) -> None:
    """Subtle wind-swept hair accent on the crown so the hero reads cleanly without a bun."""
    base_dir = 'left' if direction == 'right' else direction
    tuft: Grid = {}
    if base_dir in ('down', 'up'):
        tuft = {
            (7, head_top): 'h',
            (8, head_top): 'h',
            (7, head_top - 1): 'O',
            (8, head_top - 1): 'O',
            (9, head_top - 1): 'O',
        }
    else:
        tuft = {
            (6, head_top): 'h',
            (7, head_top): 'h',
            (5, head_top - 1): 'O',
            (6, head_top - 1): 'O',
            (7, head_top - 1): 'O',
        }
    if direction == 'right':
        tuft = _mirror(tuft)
    for pos, role in tuft.items():
        g[pos] = role


def _add_scarf(g: Grid, direction: str, head_top: int, pose: int) -> None:
    """Cream scarf wrapped around the collar with a tiny tail that sways on walk steps."""
    base_dir = 'left' if direction == 'right' else direction
    neck = head_top + 8
    sway = 1 if pose == 1 else (-1 if pose == 2 else 0)
    scarf: Grid = {}
    if base_dir == 'down':
        for x in range(5, 11):
            scarf[(x, neck)] = 'f' if x % 2 == 1 else 'F'
        # Short scarf tail hanging slightly on the hero's left side.
        scarf[(5, neck + 1)] = 'f'
        scarf[(6, neck + 1)] = 'F'
        scarf[(5 + max(0, sway), neck + 2)] = 'F'
    elif base_dir == 'up':
        for x in range(5, 11):
            scarf[(x, neck)] = 'f' if x % 2 == 0 else 'F'
        scarf[(9, neck + 1)] = 'f'
        scarf[(10, neck + 1)] = 'F'
        scarf[(10 + min(0, sway), neck + 2)] = 'F'
    else:  # left (mirrored for right)
        for x in range(5, 11):
            scarf[(x, neck)] = 'f' if x < 9 else 'F'
        # Tail flutters slightly behind the shoulder.
        scarf[(11, neck)] = 'f'
        scarf[(11, neck + 1)] = 'F'
        if pose != 0:
            scarf[(12, neck + 1)] = 'F'
    if direction == 'right':
        scarf = _mirror(scarf)
    for pos, role in scarf.items():
        if 0 <= pos[0] < CELL_W:
            g[pos] = role


def _compose_player(direction: str, pose: int, blink: bool = False) -> Image.Image:
    base_dir = 'left' if direction == 'right' else direction
    body, head_top = kenney_body(base_dir, pose)
    if direction == 'right':
        body = _mirror(body)
    body = dress_body(PLAYER_LOOK, body, direction, head_top)
    head = head_grid(PLAYER_LOOK, direction, head_top, blink)

    bag = carry_grid('shoulder-bag', direction, head_top + 8)
    merged: Grid = {}
    if base_dir == 'left':
        merged.update(bag)
    merged.update(body)
    merged.update(head)
    if base_dir != 'left':
        for k, r in bag.items():
            merged[k] = r

    _add_tuft(merged, direction, head_top)
    _add_scarf(merged, direction, head_top, pose)

    base_color = palette_for(PLAYER_LOOK, dict(PLAYER_LOOK.carry_colors))

    def color(role: str) -> Optional[Color]:
        if role == 'f':
            return SCARF_LIGHT
        if role == 'F':
            return SCARF_SHADE
        return base_color(role)

    return render([(merged, color)], shadow=False)


def build_player() -> Tuple[Dict[str, Image.Image], Dict[str, List[str]]]:
    frames: Dict[str, Image.Image] = {}
    anims: Dict[str, List[str]] = {}
    for d in DIRS:
        stand = f'{PLAYER_SPRITE}/stand-{d}'
        frames[stand] = _compose_player(d, 0)
        idle = [stand]
        if d != 'up':
            blink = f'{PLAYER_SPRITE}/blink-{d}'
            frames[blink] = _compose_player(d, 0, blink=True)
            idle = [stand, stand, stand, blink]
        anims[f'{PLAYER_SPRITE}/idle-{d}'] = idle

        walk: List[str] = []
        for i, pose in enumerate(WALK_POSES):
            if pose == 0:
                walk.append(stand)
                continue
            key = f'{PLAYER_SPRITE}/walk-{d}-{i}'
            frames[key] = _compose_player(d, pose)
            walk.append(key)
        anims[f'{PLAYER_SPRITE}/walk-{d}'] = walk
    return frames, anims
