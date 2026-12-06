"""Tiny pixel canvas on top of Pillow. Every drawing call works in whole art pixels."""

from __future__ import annotations

from typing import Iterable, Optional, Tuple

from PIL import Image

Color = Tuple[int, int, int, int]


def hex_color(value: str, alpha: int = 255) -> Color:
    value = value.lstrip('#')
    return (int(value[0:2], 16), int(value[2:4], 16), int(value[4:6], 16), alpha)


def with_alpha(color: Color, alpha: int) -> Color:
    return (color[0], color[1], color[2], alpha)


def mix(a: Color, b: Color, t: float) -> Color:
    return (
        round(a[0] + (b[0] - a[0]) * t),
        round(a[1] + (b[1] - a[1]) * t),
        round(a[2] + (b[2] - a[2]) * t),
        255,
    )


class Canvas:
    def __init__(self, width: int, height: int, fill: Optional[Color] = None) -> None:
        self.w = width
        self.h = height
        self.im = Image.new('RGBA', (width, height), fill or (0, 0, 0, 0))
        self.px = self.im.load()

    # -- primitives -------------------------------------------------------------------------

    def get(self, x: int, y: int) -> Color:
        if 0 <= x < self.w and 0 <= y < self.h:
            return self.px[x, y]
        return (0, 0, 0, 0)

    def set(self, x: int, y: int, c: Color) -> None:
        if not (0 <= x < self.w and 0 <= y < self.h):
            return
        if c[3] == 255:
            self.px[x, y] = c
            return
        if c[3] == 0:
            return
        under = self.px[x, y]
        a = c[3] / 255
        if under[3] == 0:
            self.px[x, y] = c
            return
        out_a = a + under[3] / 255 * (1 - a)
        blend = lambda i: round((c[i] * a + under[i] * under[3] / 255 * (1 - a)) / out_a)  # noqa: E731
        self.px[x, y] = (blend(0), blend(1), blend(2), round(out_a * 255))

    def clear(self, x: int, y: int) -> None:
        if 0 <= x < self.w and 0 <= y < self.h:
            self.px[x, y] = (0, 0, 0, 0)

    def rect(self, x: int, y: int, w: int, h: int, c: Color) -> None:
        for yy in range(y, y + h):
            for xx in range(x, x + w):
                self.set(xx, yy, c)

    def hline(self, x: int, y: int, w: int, c: Color) -> None:
        self.rect(x, y, w, 1, c)

    def vline(self, x: int, y: int, h: int, c: Color) -> None:
        self.rect(x, y, 1, h, c)

    def frame(self, x: int, y: int, w: int, h: int, c: Color) -> None:
        self.hline(x, y, w, c)
        self.hline(x, y + h - 1, w, c)
        self.vline(x, y, h, c)
        self.vline(x + w - 1, y, h, c)

    def points(self, pts: Iterable[Tuple[int, int]], c: Color) -> None:
        for x, y in pts:
            self.set(x, y, c)

    def ellipse(self, cx: float, cy: float, rx: float, ry: float, c: Color) -> None:
        for yy in range(int(cy - ry) - 1, int(cy + ry) + 2):
            for xx in range(int(cx - rx) - 1, int(cx + rx) + 2):
                dx = (xx + 0.5 - cx) / rx
                dy = (yy + 0.5 - cy) / ry
                if dx * dx + dy * dy <= 1.0:
                    self.set(xx, yy, c)

    def line(self, x0: int, y0: int, x1: int, y1: int, c: Color) -> None:
        """Bresenham line, one art pixel wide."""
        dx = abs(x1 - x0)
        dy = -abs(y1 - y0)
        sx = 1 if x0 < x1 else -1
        sy = 1 if y0 < y1 else -1
        err = dx + dy
        while True:
            self.set(x0, y0, c)
            if x0 == x1 and y0 == y1:
                return
            e2 = 2 * err
            if e2 >= dy:
                err += dy
                x0 += sx
            if e2 <= dx:
                err += dx
                y0 += sy

    def paste(self, image: Image.Image, x: int, y: int) -> None:
        """Alpha-composites another image (or canvas image) at (x, y)."""
        src = image.convert('RGBA')
        sp = src.load()
        for yy in range(src.height):
            for xx in range(src.width):
                c = sp[xx, yy]
                if c[3]:
                    self.set(x + xx, y + yy, c)

    # -- whole-image passes -----------------------------------------------------------------

    def outline(self, c: Color) -> None:
        """Recolours every opaque pixel that touches transparency (4-neighbourhood)."""
        edge = []
        for y in range(self.h):
            for x in range(self.w):
                if self.px[x, y][3] == 0:
                    continue
                for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)):
                    if not (0 <= nx < self.w and 0 <= ny < self.h) or self.px[nx, ny][3] == 0:
                        edge.append((x, y))
                        break
        for x, y in edge:
            self.px[x, y] = c

    def drop_shadow(self, c: Color, dx: int, dy: int) -> None:
        """Adds a hard shadow of the current silhouette, offset by (dx, dy), behind it."""
        mask = [(x, y) for y in range(self.h) for x in range(self.w) if self.px[x, y][3] > 0]
        solid = set(mask)
        for x, y in mask:
            sx, sy = x + dx, y + dy
            if (sx, sy) not in solid and 0 <= sx < self.w and 0 <= sy < self.h:
                if self.px[sx, sy][3] == 0:
                    self.px[sx, sy] = c
