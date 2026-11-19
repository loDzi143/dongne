import { Graphics } from 'pixi.js';

import type { WorldConfig, WorldPalette } from '@/features/game/types/game-types';

/** Every Nth tile line is drawn stronger to mark a city block. */
const BLOCK_SIZE = 8;

/**
 * Placeholder for the future tile map: an empty surveyed lot with a tile grid.
 * Lines are 1-world-pixel rectangles, so they stay razor sharp at integer zoom.
 */
export class LotGrid {
  readonly ground = new Graphics({ label: 'lot-ground' });
  readonly grid = new Graphics({ label: 'lot-grid' });

  constructor(
    private readonly world: WorldConfig,
    palette: WorldPalette,
  ) {
    this.redraw(palette);
  }

  setGridVisible(visible: boolean): void {
    this.grid.visible = visible;
  }

  redraw(palette: WorldPalette): void {
    const { tileSize, cols, rows } = this.world;
    const width = cols * tileSize;
    const height = rows * tileSize;

    this.ground.clear().rect(0, 0, width, height).fill(palette.ground);

    this.grid.clear();
    for (let col = 0; col <= cols; col += 1) {
      const major = col % BLOCK_SIZE === 0 || col === cols;
      this.grid
        .rect(Math.min(col * tileSize, width - 1), 0, 1, height)
        .fill(major ? palette.gridMajor : palette.gridMinor);
    }
    for (let row = 0; row <= rows; row += 1) {
      const major = row % BLOCK_SIZE === 0 || row === rows;
      this.grid
        .rect(0, Math.min(row * tileSize, height - 1), width, 1)
        .fill(major ? palette.gridMajor : palette.gridMinor);
    }
  }

  destroy(): void {
    this.ground.destroy();
    this.grid.destroy();
  }
}
