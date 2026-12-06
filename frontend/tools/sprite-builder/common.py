"""Shared paths, colour helpers and the map palette for the sprite builder."""

from __future__ import annotations

import sys
from pathlib import Path
from typing import Tuple

HERE = Path(__file__).resolve().parent
FRONTEND = HERE.parent.parent
MAP_BUILDER = HERE.parent / 'map-builder'
sys.path.insert(0, str(MAP_BUILDER))

import palette as P  # noqa: E402  (the map's palette, so sprites share its ramps)

KENNEY_SHEET = MAP_BUILDER / 'vendor' / 'kenney-rpg-urban' / 'tilemap_packed.png'
MAP_DIR = FRONTEND / 'src' / 'assets' / 'game' / 'maps' / 'dotori-dong'
OUT_DIR = FRONTEND / 'src' / 'assets' / 'game' / 'sprites'
PREVIEW_DIR = HERE / 'out'

Color = Tuple[int, int, int, int]


def h(value: str, alpha: int = 255) -> Color:
    value = value.lstrip('#')
    return (int(value[0:2], 16), int(value[2:4], 16), int(value[4:6], 16), alpha)


def mix(a: Color, b: Color, t: float) -> Color:
    return (
        round(a[0] + (b[0] - a[0]) * t),
        round(a[1] + (b[1] - a[1]) * t),
        round(a[2] + (b[2] - a[2]) * t),
        255,
    )


def shade(c: Color, t: float = 0.22) -> Color:
    """A darker, slightly cooler step of a colour (towards the map's outline violet)."""
    return mix(c, P.OUTLINE, t)


__all__ = ['P', 'Color', 'h', 'mix', 'shade', 'KENNEY_SHEET', 'MAP_DIR', 'OUT_DIR', 'PREVIEW_DIR']
