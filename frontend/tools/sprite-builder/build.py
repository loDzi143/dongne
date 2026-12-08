"""Builds the ambient-life atlas of Dotori-dong: residents, cats, traffic, map animations, FX.

    python3 tools/sprite-builder/build.py   # from frontend/, needs Python 3.9+ and Pillow

Writes `src/assets/game/sprites/ambient.png` and `ambient.json` (PixiJS / TexturePacker hash
format with `animations` and a per-frame `anchor`) and a contact sheet to
`tools/sprite-builder/out/ambient-preview.png`. Output is deterministic. Run it after
tools/map-builder/build.py: the map animations are cut from the map's own art.
"""

from __future__ import annotations

import json
from typing import Dict, List, Tuple

from PIL import Image

from cats import build_cats
from common import OUT_DIR, PREVIEW_DIR
from player import PLAYER_SPRITE, build_player
from residents import RESIDENTS, build_residents
from scenery import build_scenery
from vehicles import build_vehicles

ATLAS_W = 1024
PAD = 2
IMAGE = 'ambient.png'
DATA = 'ambient.json'


def anchor_for(name: str, im: Image.Image) -> Tuple[float, float]:
    """Where a frame is pinned to the world: feet, paws and wheels on the ground."""
    group = name.split('/')[0]
    if group in RESIDENTS or group == PLAYER_SPRITE:
        return 0.5, 20 / im.height
    if group.startswith('cat-'):
        return 0.5, 11 / im.height
    if group in ('prop', 'feature') or name.startswith('fx/signal') or name in ('fx/pixel',) \
            or name.startswith('fx/cafe-lights'):
        return 0.0, 0.0
    if name.startswith('fx/steam'):
        return 0.5, 1.0
    if group == 'fx':
        return 0.5, 0.5
    # vehicles: centred, on the bottom of the wheels (the last fully opaque row)
    alpha = im.getchannel('A')
    lowest = max(y for y in range(im.height) if any(alpha.getpixel((x, y)) == 255 for x in range(im.width)))
    return 0.5, (lowest + 1) / im.height


def pack(frames: Dict[str, Image.Image]) -> Tuple[Image.Image, Dict[str, Tuple[int, int]]]:
    order = sorted(frames, key=lambda k: (-frames[k].height, -frames[k].width, k))
    pos: Dict[str, Tuple[int, int]] = {}
    x = y = shelf = 0
    for key in order:
        im = frames[key]
        if x + im.width + PAD > ATLAS_W:
            x, y, shelf = 0, y + shelf + PAD, 0
        pos[key] = (x, y)
        x += im.width + PAD
        shelf = max(shelf, im.height)
    height = y + shelf
    atlas = Image.new('RGBA', (ATLAS_W, height), (0, 0, 0, 0))
    for key, (px, py) in pos.items():
        atlas.paste(frames[key], (px, py))
    return atlas, pos


def preview(frames: Dict[str, Image.Image], anims: Dict[str, List[str]]) -> Image.Image:
    """Contact sheet: every animation on a row, 3x, on a sidewalk-grey background."""
    scale = 3
    rows: List[List[Image.Image]] = []
    for name in sorted(anims):
        if name.startswith('feature/'):
            continue
        rows.append([frames[k] for k in anims[name]])
    width = 1400
    placed = []
    x = y = rowh = 0
    for row in rows:
        w = sum(im.width * scale + 4 for im in row) + 12
        if x + w > width:
            x, y, rowh = 0, y + rowh + 6, 0
        for im in row:
            placed.append((im, x, y))
            x += im.width * scale + 4
            rowh = max(rowh, im.height * scale)
        x += 12
    out = Image.new('RGBA', (width, y + rowh + 4), (195, 189, 208, 255))
    for im, px, py in placed:
        out.alpha_composite(im.resize((im.width * scale, im.height * scale), Image.NEAREST), (px, py))
    return out


def build() -> None:
    frames: Dict[str, Image.Image] = {}
    anims: Dict[str, List[str]] = {}
    for f, a in (build_player(), build_residents(), build_cats(), build_vehicles()):
        frames.update(f)
        anims.update(a)
    f, a, _ = build_scenery()
    frames.update(f)
    anims.update(a)

    atlas, pos = pack(frames)
    data = {
        'frames': {},
        'animations': {k: anims[k] for k in sorted(anims)},
        'meta': {
            'app': 'tools/sprite-builder/build.py',
            'image': IMAGE,
            'format': 'RGBA8888',
            'size': {'w': atlas.width, 'h': atlas.height},
            'scale': 1,
        },
    }
    for key in sorted(frames):
        im = frames[key]
        x, y = pos[key]
        ax, ay = anchor_for(key, im)
        data['frames'][key] = {
            'frame': {'x': x, 'y': y, 'w': im.width, 'h': im.height},
            'rotated': False,
            'trimmed': False,
            'spriteSourceSize': {'x': 0, 'y': 0, 'w': im.width, 'h': im.height},
            'sourceSize': {'w': im.width, 'h': im.height},
            'anchor': {'x': round(ax, 4), 'y': round(ay, 4)},
        }
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    PREVIEW_DIR.mkdir(parents=True, exist_ok=True)
    atlas.save(OUT_DIR / IMAGE, optimize=True)
    (OUT_DIR / DATA).write_text(json.dumps(data, separators=(',', ':')) + '\n')
    preview(frames, anims).save(PREVIEW_DIR / 'ambient-preview.png')
    print(json.dumps({'frames': len(frames), 'animations': len(anims), 'atlas': list(atlas.size)}))


if __name__ == '__main__':
    build()
