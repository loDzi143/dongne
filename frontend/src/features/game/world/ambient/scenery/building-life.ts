import { Sprite, type Container, type Texture } from 'pixi.js';

import type { Point } from '@/features/game/types/game-types';
import type { MapFeature } from '@/features/game/world/map/tiled/map-data';

import type { AmbientAssets } from '../core/ambient-assets';
import { intersects, type Animated, type FrameContext, type Rect } from '../core/ambient-types';
import { between, chance, hash01, type Random } from '../core/random';

/** Share of curtains that ever stir; most windows are shut. */
const CURTAIN_SHARE = 0.3;
/** Drawn over the building's own art, under anything standing on or in front of it. */
const FACADE_RANK = 0.0005;

type Motion =
  /** Loops all the time, at its own pace (laundry, quilts, the swinging cafe sign). */
  | { kind: 'loop'; fps: number; phase: number; still: number }
  /** Mostly still; now and then shows its other frame for a moment (a curtain in a draught). */
  | { kind: 'gust'; wait: number; showing: number }
  /** Opens while someone is at it (the 7-Eleven's automatic door). */
  | { kind: 'door'; open: number; door: Point }
  /** Slow breathing glow (shop windows, the 7-Eleven sign). */
  | { kind: 'glow'; base: number; depth: number; period: number; phase: number; flicker: number };

interface Piece {
  bounds: Rect;
  sprite: Sprite;
  frames: Texture[];
  motion: Motion;
}

/**
 * Small signs of life on the buildings: laundry and airing quilts flapping, a curtain stirring,
 * the cafe's hanging sign swinging and its string lights twinkling, warm light in the shop
 * windows, the 7-Eleven sign glowing and its automatic door sliding open for customers.
 *
 * Every piece is positioned from the map's hidden Features layer, so it lines up with the art.
 */
export class BuildingLife implements Animated {
  readonly category = 'buildings' as const;
  private readonly pieces: Piece[] = [];

  constructor(
    parent: Container,
    assets: AmbientAssets,
    features: readonly MapFeature[],
    buildingBottom: (name: string) => number | undefined,
    private readonly isAnyoneNear: (point: Point, radius: number) => boolean,
    private readonly random: Random,
  ) {
    const add = (feature: MapFeature, frames: Texture[], motion: Motion, at?: Point): Sprite => {
      const sprite = new Sprite(frames[0]);
      sprite.label = `feature:${feature.kind}`;
      sprite.eventMode = 'none';
      sprite.position.set(at?.x ?? feature.x, at?.y ?? feature.y);
      const bottom = buildingBottom(feature.building) ?? feature.y + feature.height;
      sprite.zIndex = bottom + FACADE_RANK;
      parent.addChild(sprite);
      this.pieces.push({
        bounds: {
          x: sprite.x,
          y: sprite.y,
          width: Math.max(1, sprite.width),
          height: Math.max(1, sprite.height),
        },
        sprite,
        frames,
        motion,
      });
      return sprite;
    };

    for (const f of features) {
      const name = `feature/${String(f.id)}`;
      switch (f.kind) {
        case 'laundry':
        case 'quilt':
          if (assets.has(name)) {
            add(f, assets.animation(name), {
              kind: 'loop',
              fps: between(random, [2.5, 4]),
              phase: random.next() * 10,
              still: between(random, [1, 4]),
            });
          }
          break;
        case 'hanging-sign':
          if (assets.has(name)) {
            add(f, assets.animation(name), { kind: 'loop', fps: 2.4, phase: 0, still: 2.5 });
          }
          break;
        case 'curtain':
          if (assets.has(name) && hash01(f.id * 7 + 3) < CURTAIN_SHARE) {
            add(f, assets.animation(name), {
              kind: 'gust',
              wait: between(random, [2, 14]),
              showing: 0,
            });
          }
          break;
        case 'sliding-door':
          if (assets.has(name)) {
            add(f, assets.animation(name), {
              kind: 'door',
              open: 0,
              door: { x: f.x + f.width / 2, y: f.y + f.height + 3 },
            });
          }
          break;
        case 'string-lights':
          add(
            f,
            assets.animation('fx/cafe-lights'),
            { kind: 'loop', fps: 0.8, phase: 0, still: 0 },
            {
              x: f.x - 3,
              y: f.y - 4,
            },
          );
          break;
        case 'shop-window':
        case 'shop-sign': {
          const sign = f.kind === 'shop-sign';
          const sprite = add(f, [assets.texture('fx/pixel')], {
            kind: 'glow',
            base: sign ? 0.16 : 0.1,
            depth: sign ? 0.05 : 0.06,
            period: between(random, [5, 9]),
            phase: random.next() * 10,
            flicker: 0,
          });
          sprite.width = f.width;
          sprite.height = f.height;
          sprite.tint = sign ? 0xffffff : 0xffd98a;
          sprite.blendMode = 'add';
          sprite.alpha = 0;
          break;
        }
        default:
          break;
      }
    }
  }

  update(ctx: FrameContext): void {
    const { dt, time, view } = ctx;
    for (const piece of this.pieces) {
      const m = piece.motion;
      // the door keeps its state off screen (it must be shut when you scroll back)
      if (m.kind !== 'door' && !intersects(piece.bounds, view)) continue;
      switch (m.kind) {
        case 'loop': {
          const n = piece.frames.length;
          const cycle = n / m.fps + m.still;
          const t = (time + m.phase) % cycle;
          this.show(piece, t < n / m.fps ? Math.floor(t * m.fps) : 0);
          break;
        }
        case 'gust':
          if (m.showing > 0) {
            m.showing -= dt;
            if (m.showing <= 0) {
              m.wait = 4 + this.random.next() * 12;
              this.show(piece, 0);
            }
          } else {
            m.wait -= dt;
            if (m.wait <= 0) {
              m.showing = 0.5 + this.random.next() * 1.2;
              this.show(piece, 1);
            }
          }
          break;
        case 'door': {
          const wanted = this.isAnyoneNear(m.door, 20) ? 1 : 0;
          // opens in half a second, closes a little slower
          m.open = wanted > m.open ? Math.min(1, m.open + dt * 2) : Math.max(0, m.open - dt * 1.4);
          this.show(piece, Math.round(m.open * (piece.frames.length - 1)));
          break;
        }
        case 'glow': {
          // a slow breathing, and once in a long while a fluorescent flicker
          if (m.flicker > 0) m.flicker -= dt;
          else if (chance(this.random, dt * 0.02)) m.flicker = 0.25;
          const breathe = Math.sin(((time + m.phase) / m.period) * Math.PI * 2);
          const flicker = m.flicker > 0 && Math.floor(m.flicker * 20) % 2 === 0 ? -0.08 : 0;
          piece.sprite.alpha = Math.max(0, m.base + m.depth * breathe + flicker);
          break;
        }
      }
    }
  }

  setEnabled(enabled: boolean): void {
    for (const piece of this.pieces) {
      if (piece.motion.kind === 'glow') piece.sprite.visible = enabled;
      else this.show(piece, 0);
    }
  }

  destroy(): void {
    for (const piece of this.pieces) piece.sprite.destroy();
    this.pieces.length = 0;
  }

  private show(piece: Piece, index: number): void {
    const texture = piece.frames[Math.min(piece.frames.length - 1, Math.max(0, index))];
    if (texture && piece.sprite.texture !== texture) piece.sprite.texture = texture;
  }
}
