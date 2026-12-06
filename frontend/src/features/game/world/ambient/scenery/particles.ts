import { Sprite, type Container, type Texture } from 'pixi.js';

import { DEPTH_RANK } from '@/features/game/engine/layers/world-layers';
import type { Point } from '@/features/game/types/game-types';

import type { AmbientAssets } from '../core/ambient-assets';
import { intersects, type Animated, type FrameContext, type Rect } from '../core/ambient-types';
import { between, type Random } from '../core/random';

/** Hard cap on live puffs, whatever the number of emitters. */
const MAX_PUFFS = 24;

export interface SteamSource {
  at: Point;
  /** Depth of what it rises from (a roof vent, the cafe's coffee). */
  depth: number;
  /** Seconds between puffs. */
  every: readonly [number, number];
}

interface Emitter extends SteamSource {
  wait: number;
}

interface Puff {
  sprite: Sprite;
  x: number;
  y: number;
  vx: number;
  age: number;
  life: number;
}

/**
 * Steam from roof vents and the cafe, from one pooled set of sprites. Emitters off screen do
 * not puff, so the pool only serves what you can see.
 */
export class Steam implements Animated {
  readonly category = 'effects' as const;
  private readonly emitters: Emitter[];
  private readonly puffs: Puff[] = [];
  private readonly frames: Texture[];

  constructor(
    private readonly parent: Container,
    assets: AmbientAssets,
    sources: readonly SteamSource[],
    private readonly random: Random,
  ) {
    this.frames = assets.animation('fx/steam');
    this.emitters = sources.map((s) => ({ ...s, wait: between(random, s.every) }));
  }

  update(ctx: FrameContext): void {
    const { dt, view } = ctx;
    for (const e of this.emitters) {
      e.wait -= dt;
      if (e.wait > 0) continue;
      e.wait = between(this.random, e.every);
      if (intersects({ x: e.at.x - 8, y: e.at.y - 24, width: 16, height: 24 }, view)) this.puff(e);
    }
    for (const p of this.puffs) {
      if (!p.sprite.visible) continue;
      p.age += dt;
      if (p.age >= p.life) {
        p.sprite.visible = false;
        continue;
      }
      const k = p.age / p.life;
      p.y -= 7 * dt;
      p.x += p.vx * dt;
      const frame =
        this.frames[Math.min(this.frames.length - 1, Math.floor(k * this.frames.length))];
      if (frame && p.sprite.texture !== frame) p.sprite.texture = frame;
      p.sprite.alpha = k < 0.2 ? k * 4 : (1 - k) * 0.8 + 0.0;
      p.sprite.position.set(Math.round(p.x), Math.round(p.y));
    }
  }

  setEnabled(enabled: boolean): void {
    if (!enabled) for (const p of this.puffs) p.sprite.visible = false;
  }

  destroy(): void {
    for (const p of this.puffs) p.sprite.destroy();
    this.puffs.length = 0;
  }

  private puff(e: Emitter): void {
    let p = this.puffs.find((q) => !q.sprite.visible);
    if (!p) {
      if (this.puffs.length >= MAX_PUFFS) return;
      const sprite = new Sprite(this.frames[0]);
      sprite.anchor.set(0.5, 1);
      sprite.eventMode = 'none';
      sprite.label = 'steam';
      this.parent.addChild(sprite);
      p = { sprite, x: 0, y: 0, vx: 0, age: 0, life: 1 };
      this.puffs.push(p);
    }
    p.x = e.at.x + between(this.random, [-1, 1]);
    p.y = e.at.y;
    p.vx = between(this.random, [1, 4]);
    p.age = 0;
    p.life = between(this.random, [1.8, 2.8]);
    p.sprite.alpha = 0;
    p.sprite.visible = true;
    p.sprite.zIndex = e.depth + DEPTH_RANK.effect;
  }
}

interface Mote {
  sprite: Sprite;
  x: number;
  y: number;
  vx: number;
  vy: number;
  t: number;
  period: number;
}

/** A few specks of dust and pollen drifting in the light, always around the current view. */
export class DustMotes implements Animated {
  readonly category = 'effects' as const;
  private readonly motes: Mote[] = [];

  constructor(
    parent: Container,
    assets: AmbientAssets,
    count: number,
    private readonly random: Random,
  ) {
    const pixel = assets.texture('fx/pixel');
    for (let i = 0; i < count; i += 1) {
      const sprite = new Sprite(pixel);
      sprite.eventMode = 'none';
      sprite.label = 'dust';
      sprite.tint = 0xfff6d8;
      sprite.alpha = 0;
      parent.addChild(sprite);
      this.motes.push({ sprite, x: -1e4, y: -1e4, vx: 0, vy: 0, t: 0, period: 1 });
    }
  }

  update(ctx: FrameContext): void {
    const { dt, view } = ctx;
    for (const m of this.motes) {
      m.t += dt;
      if (m.t >= m.period || !inside(m, view)) this.respawn(m, view);
      m.x += (m.vx + Math.sin(m.t * 1.3) * 2) * dt;
      m.y += m.vy * dt;
      // fade in, hang, fade out
      const k = m.t / m.period;
      m.sprite.alpha = 0.55 * Math.sin(Math.PI * Math.min(1, Math.max(0, k)));
      m.sprite.position.set(Math.round(m.x), Math.round(m.y));
    }
  }

  setEnabled(enabled: boolean): void {
    for (const m of this.motes) m.sprite.visible = enabled;
  }

  destroy(): void {
    for (const m of this.motes) m.sprite.destroy();
    this.motes.length = 0;
  }

  private respawn(m: Mote, view: Rect): void {
    m.x = view.x + this.random.next() * view.width;
    m.y = view.y + this.random.next() * view.height;
    m.vx = between(this.random, [2, 5]);
    m.vy = between(this.random, [-2, 1.5]);
    m.t = 0;
    m.period = between(this.random, [5, 10]);
  }
}

function inside(p: Point, r: Rect): boolean {
  return p.x >= r.x && p.x < r.x + r.width && p.y >= r.y && p.y < r.y + r.height;
}
