import { Assets, Spritesheet, type SpritesheetData, type Texture } from 'pixi.js';

import atlasData from '@/assets/game/sprites/ambient.json?raw';
import atlasUrl from '@/assets/game/sprites/ambient.png';

/**
 * The ambient-life atlas (tools/sprite-builder): residents, cats, traffic, animated map art
 * and effects in one texture, so all of it draws in a handful of batches.
 *
 * Frame textures carry their own anchor (feet, paws and wheels on the ground). The atlas
 * image stays in the shared Assets cache; the frame textures belong to this object.
 */
export class AmbientAssets {
  private constructor(private readonly sheet: Spritesheet) {}

  /** Resolves to null if `isCancelled()` turned true while loading. */
  static async load(isCancelled: () => boolean): Promise<AmbientAssets | null> {
    const texture = await Assets.load<Texture>(atlasUrl);
    if (isCancelled()) return null;
    const sheet = new Spritesheet(texture, JSON.parse(atlasData) as SpritesheetData);
    await sheet.parse();
    if (isCancelled()) {
      sheet.destroy(false);
      return null;
    }
    return new AmbientAssets(sheet);
  }

  has(name: string): boolean {
    return name in this.sheet.textures || name in this.sheet.animations;
  }

  texture(name: string): Texture {
    const texture = this.sheet.textures[name];
    if (!texture) throw new Error(`Ambient frame "${name}" is not in the atlas`);
    return texture;
  }

  /** Frames of an animation; a single frame name works as a one-frame animation. */
  animation(name: string): Texture[] {
    const frames = this.sheet.animations[name];
    if (frames) return frames;
    return [this.texture(name)];
  }

  destroy(): void {
    // Frame textures only; the atlas image stays cached for the next engine (StrictMode, HMR).
    this.sheet.destroy(false);
  }
}
