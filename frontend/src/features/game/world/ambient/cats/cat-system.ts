import type { Container } from 'pixi.js';

import type { AmbientAssets } from '../core/ambient-assets';
import type { Animated, FrameContext } from '../core/ambient-types';
import type { Random } from '../core/random';
import type { WalkGrid } from '../core/walk-grid';
import { Cat } from './cat';
import type { CatDefinition } from './cat-definitions';

export class CatSystem implements Animated {
  readonly category = 'cats' as const;
  private readonly cats: Cat[];

  constructor(
    parent: Container,
    assets: AmbientAssets,
    definitions: readonly CatDefinition[],
    grid: WalkGrid,
    random: Random,
  ) {
    this.cats = definitions.map((def) => new Cat(def, assets, parent, grid, random));
  }

  update(ctx: FrameContext): void {
    for (const cat of this.cats) cat.update(ctx.dt);
  }

  setEnabled(enabled: boolean): void {
    for (const cat of this.cats) cat.setVisible(enabled);
  }

  destroy(): void {
    for (const cat of this.cats) cat.destroy();
    this.cats.length = 0;
  }
}
