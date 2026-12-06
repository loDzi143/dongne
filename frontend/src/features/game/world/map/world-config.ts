import type { WorldConfig, WorldPalette } from '@/features/game/types/game-types';

/**
 * Size of the starter district, Dotori-dong (src/assets/game/maps/dotori-dong). Keep in sync with
 * the Tiled map; a unit test checks it. 16 px tiles is the art resolution.
 */
export const DEFAULT_WORLD: WorldConfig = {
  tileSize: 16,
  cols: 64,
  rows: 48,
};

/**
 * World colors per UI theme. Mirrors the --world-* tokens in src/styles/_tokens.scss;
 * the canvas cannot read CSS variables cheaply, so they are duplicated here as numbers.
 */
export const WORLD_PALETTES = {
  light: {
    background: 0xc9d3d6,
    ground: 0xa9b8a0,
    gridMinor: 0x9aab92,
    gridMajor: 0x7d9076,
  },
  dark: {
    background: 0x15132a,
    ground: 0x2a3540,
    gridMinor: 0x313e4a,
    gridMajor: 0x46566a,
  },
} as const satisfies Record<'light' | 'dark', WorldPalette>;
