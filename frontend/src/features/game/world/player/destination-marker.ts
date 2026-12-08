import { Container, Graphics } from 'pixi.js';

import type { Point } from '@/features/game/types/game-types';

/**
 * Small, unobtrusive ground target indicator shown where the user clicked to move.
 * Lives on the `ground` layer so buildings, trees, NPCs and the player always stand on top of it.
 */
export class DestinationMarker {
  readonly container = new Container({ label: 'player:destination' });
  private readonly ring = new Graphics();
  private readonly dot = new Graphics();
  private elapsed = 0;
  private reducedMotion = false;

  constructor(parent: Container) {
    this.container.visible = false;
    this.container.eventMode = 'none';

    this.ring.ellipse(0, 0, 5.5, 2.8).stroke({ color: 0xfff3d1, width: 1, alpha: 0.9 });
    this.dot.ellipse(0, 0, 1.5, 1).fill({ color: 0xf0a42a, alpha: 0.95 });

    this.container.addChild(this.ring, this.dot);
    parent.addChild(this.container);
  }

  setReducedMotion(reduced: boolean): void {
    this.reducedMotion = reduced;
  }

  /** Moves the destination ring into another scene's `ground` layer. */
  attachTo(parent: Container): void {
    parent.addChild(this.container);
  }

  update(destination: Point | null, dt: number): void {
    if (!destination) {
      this.container.visible = false;
      this.elapsed = 0;
      return;
    }

    if (!this.container.visible) {
      this.elapsed = 0;
      this.container.visible = true;
    }

    this.container.position.set(Math.round(destination.x), Math.round(destination.y));

    if (this.reducedMotion) {
      this.ring.alpha = 0.72;
      this.ring.scale.set(1);
      return;
    }

    this.elapsed += dt;
    const wave = 0.5 + 0.5 * Math.sin(this.elapsed * 5);
    const scale = 0.85 + wave * 0.25;
    this.ring.scale.set(scale, scale);
    this.ring.alpha = 0.45 + (1 - wave) * 0.4;
  }

  destroy(): void {
    this.container.removeFromParent();
    this.container.destroy({ children: true });
  }
}
