import type { Container } from 'pixi.js';

import type { Point } from '@/features/game/types/game-types';

import type { AmbientAssets } from '../core/ambient-assets';
import type { Animated, FrameContext } from '../core/ambient-types';
import { Npc, type NpcWorld } from './npc';
import type { NpcDefinition } from './npc-types';

/**
 * All background residents. People keep living while off screen (so the town is never frozen
 * where you are not looking); only drawing is skipped for them.
 */
export class NpcSystem implements Animated {
  readonly category = 'npcs' as const;
  readonly npcs: Npc[] = [];
  private enabled = true;

  constructor(
    parent: Container,
    assets: AmbientAssets,
    definitions: readonly NpcDefinition[],
    world: Omit<NpcWorld, 'others'>,
  ) {
    const full: NpcWorld = { ...world, others: () => this.npcs };
    for (const def of definitions) this.npcs.push(new Npc(def, assets, parent, full));
  }

  /** Is anyone (visible) within `radius` px of `point`? Used by the 7-Eleven's sliding door. */
  isAnyoneNear(point: Point, radius: number): boolean {
    return this.npcs.some(
      (npc) => npc.present && Math.hypot(npc.pos.x - point.x, npc.pos.y - point.y) <= radius,
    );
  }

  update(ctx: FrameContext): void {
    for (const npc of this.npcs) npc.update(ctx.dt);
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    for (const npc of this.npcs) npc.setVisible(enabled);
  }

  get isEnabled(): boolean {
    return this.enabled;
  }

  destroy(): void {
    for (const npc of this.npcs) npc.destroy();
    this.npcs.length = 0;
  }
}
