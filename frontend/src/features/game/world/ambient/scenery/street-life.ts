import { Sprite, type Container } from 'pixi.js';

import { DEPTH_RANK } from '@/features/game/engine/layers/world-layers';
import type { MapProp } from '@/features/game/world/map/tiled/map-data';

import type { AmbientAssets } from '../core/ambient-assets';
import { intersects, type Animated, type FrameContext, type Rect } from '../core/ambient-types';
import { between, type Random } from '../core/random';

interface Light {
  sprite: Sprite;
  bounds: Rect;
  /** Blink pattern: seconds on/off and a slow alpha for the panel glow. */
  kind: 'panel' | 'blink';
  period: number;
  phase: number;
}

/**
 * Street furniture that hums along: the vending machines' lit panels breathe and their
 * selection lights blink, and the street lamps' glass catches a little light now and then.
 */
export class StreetLife implements Animated {
  readonly category = 'street' as const;
  private readonly lights: Light[] = [];

  constructor(parent: Container, assets: AmbientAssets, props: readonly MapProp[], random: Random) {
    const pixel = assets.texture('fx/pixel');
    const add = (
      prop: MapProp,
      x: number,
      y: number,
      w: number,
      h: number,
      tint: number,
      kind: Light['kind'],
    ): void => {
      const sprite = new Sprite(pixel);
      sprite.eventMode = 'none';
      sprite.label = `street:${prop.name}`;
      sprite.position.set(prop.x + x, prop.y + y);
      sprite.width = w;
      sprite.height = h;
      sprite.tint = tint;
      sprite.blendMode = 'add';
      sprite.alpha = 0;
      sprite.zIndex = prop.depth + DEPTH_RANK.effect;
      parent.addChild(sprite);
      this.lights.push({
        sprite,
        bounds: { x: prop.x, y: prop.y, width: prop.width, height: prop.height },
        kind,
        period: kind === 'blink' ? between(random, [0.8, 1.6]) : between(random, [4, 7]),
        phase: random.next() * 10,
      });
    };
    for (const prop of props) {
      if (prop.name === 'vending' || prop.name === 'vending_coffee') {
        // the lit display and a blinking "selected" lamp
        add(prop, 3, 6, 10, 10, 0xd8f0ff, 'panel');
        add(prop, 11, 19, 2, 1, 0x9dffb0, 'blink');
      } else if (prop.name === 'lamp') {
        add(prop, 5, 1, 6, 4, 0xfff2c0, 'panel');
      }
    }
  }

  update(ctx: FrameContext): void {
    for (const light of this.lights) {
      if (!intersects(light.bounds, ctx.view)) continue;
      const t = (ctx.time + light.phase) / light.period;
      light.sprite.alpha =
        light.kind === 'blink'
          ? t % 1 < 0.55
            ? 0.75
            : 0
          : 0.08 + 0.06 * Math.sin(t * Math.PI * 2);
    }
  }

  setEnabled(enabled: boolean): void {
    for (const light of this.lights) light.sprite.visible = enabled;
  }

  destroy(): void {
    for (const light of this.lights) light.sprite.destroy();
    this.lights.length = 0;
  }
}
