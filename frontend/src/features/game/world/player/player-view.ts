import { Container, Graphics, Sprite, type Texture } from 'pixi.js';

import { DEPTH_RANK } from '@/features/game/engine/layers/world-layers';
import type { AmbientAssets } from '@/features/game/world/ambient/core/ambient-assets';
import type { Direction } from '@/features/game/world/ambient/core/ambient-types';
import { FramePlayer } from '@/features/game/world/ambient/core/frame-player';

import type { PlayerAnimationState, PlayerSnapshot } from './player-types';

const DIRECTIONS: readonly Direction[] = ['down', 'up', 'left', 'right'];
const IDLE_FPS = 1.9;
const WALK_FPS_DIVISOR = 6.5;
/** Draws slightly ahead of NPCs sharing the exact same ground y line. */
const PLAYER_DEPTH_BIAS = 0.0005;

/**
 * PixiJS display object for the player character:
 * - subtle animated elliptical ground ring (no heavy glow)
 * - small soft ground shadow right under the feet
 * - depth-sorted character sprite driven by the shared `FramePlayer`
 */
export class PlayerView {
  readonly container = new Container({ label: 'player' });
  private readonly marker = new Graphics({ label: 'player:ring' });
  private readonly shadow = new Graphics({ label: 'player:shadow' });
  private readonly sprite = new Sprite({ label: 'player:sprite' });
  private readonly animPlayer: FramePlayer;
  private readonly anims = new Map<string, Texture[]>();
  private pulseTime = 0;
  private reducedMotion = false;
  private transitionOffsetY = 0;
  private transitionAlpha = 1;

  constructor(
    assets: AmbientAssets,
    parent: Container,
    private readonly spritePrefix = 'player',
  ) {
    this.container.eventMode = 'none';
    this.sprite.eventMode = 'none';
    this.animPlayer = new FramePlayer(this.sprite);

    for (const d of DIRECTIONS) {
      for (const kind of ['idle', 'walk'] as const) {
        const key = `${kind}-${d}`;
        const full = `${this.spritePrefix}/${key}`;
        if (assets.has(full)) this.anims.set(key, assets.animation(full));
      }
    }

    // Subtle warm-cream ground ring around the feet (clean, atmospheric, low contrast).
    this.marker.ellipse(0, -0.5, 6.5, 3).stroke({ color: 0xfff3d1, width: 1, alpha: 0.9 });

    // Small dark elliptical ground shadow directly underneath the shoes.
    this.shadow.ellipse(0, -0.5, 4.5, 2).fill({ color: 0x2a2440, alpha: 0.36 });

    this.container.addChild(this.marker, this.shadow, this.sprite);
    parent.addChild(this.container);
  }

  setReducedMotion(reduced: boolean): void {
    this.reducedMotion = reduced;
  }

  /** Applies a temporary vertical step offset & fade during doorway entry/exit animations. */
  setTransitionVisual(offsetY: number, alpha: number): void {
    this.transitionOffsetY = offsetY;
    this.transitionAlpha = alpha;
    this.container.alpha = alpha;
  }

  /** Moves the player display container into another scene's depth-sorted `objects` layer. */
  attachTo(parent: Container): void {
    parent.addChild(this.container);
  }

  sync(snapshot: PlayerSnapshot, dt: number, moveSpeed: number): void {
    const key = `${snapshot.state}-${snapshot.facing}`;
    const frames = this.anims.get(key) ?? this.anims.get(`idle-${snapshot.facing}`);
    if (frames) {
      const fps: Record<PlayerAnimationState, number> = {
        idle: IDLE_FPS,
        walk: moveSpeed / WALK_FPS_DIVISOR,
      };
      this.animPlayer.play(frames, fps[snapshot.state], { sync: snapshot.state === 'walk' });
      this.animPlayer.update(dt);
    }

    // Gentle breathing animation on the subtle ground ring.
    if (this.reducedMotion) {
      this.marker.alpha = 0.58;
      this.marker.scale.set(1);
    } else {
      this.pulseTime += dt;
      const wave = 0.5 + 0.5 * Math.sin(this.pulseTime * 2.6);
      this.marker.alpha = 0.44 + wave * 0.28;
      const s = 0.96 + wave * 0.08;
      this.marker.scale.set(s, s);
    }

    const rx = Math.round(snapshot.position.x);
    const ry = Math.round(snapshot.position.y + this.transitionOffsetY);
    this.container.position.set(rx, ry);
    this.container.alpha = this.transitionAlpha;
    this.container.zIndex = Math.round(snapshot.position.y) + DEPTH_RANK.actor + PLAYER_DEPTH_BIAS;
  }

  destroy(): void {
    this.container.removeFromParent();
    this.container.destroy({ children: true });
  }
}
