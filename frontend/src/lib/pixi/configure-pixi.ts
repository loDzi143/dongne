import { TextureStyle } from 'pixi.js';

let configured = false;

/**
 * Global PixiJS defaults for pixel art. Must run before any texture is created.
 * Nearest-neighbour sampling keeps sprites crisp at any zoom level.
 */
export function configurePixi(): void {
  if (configured) return;
  TextureStyle.defaultOptions.scaleMode = 'nearest';
  configured = true;
}
