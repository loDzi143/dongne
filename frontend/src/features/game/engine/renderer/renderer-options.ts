import type { ApplicationOptions } from 'pixi.js';

/** PixiJS Application settings tuned for crisp, top-down pixel art. */
export function createPixelArtRendererOptions(background: number) {
  return {
    background,
    antialias: false,
    roundPixels: true,
    autoDensity: true,
    resolution: Math.max(1, Math.min(window.devicePixelRatio || 1, 3)),
    preference: 'webgl',
    powerPreference: 'low-power',
  } as const satisfies Partial<ApplicationOptions>;
}
