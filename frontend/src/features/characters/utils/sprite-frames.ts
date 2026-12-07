export interface FrameRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface SpriteAtlas {
  width: number;
  height: number;
  frames: ReadonlyMap<string, FrameRect>;
}

interface AtlasJson {
  frames: Record<string, { frame: FrameRect }>;
  meta: { size: { w: number; h: number } };
}

let atlas: Promise<SpriteAtlas> | null = null;

/**
 * Frame rectangles of the ambient sprite atlas, loaded on first use. The JSON is the same
 * module the game engine loads, so the browser fetches it once for both.
 */
export function loadSpriteAtlas(): Promise<SpriteAtlas> {
  atlas ??= import('@/assets/game/sprites/ambient.json?raw').then(({ default: raw }) => {
    const data = JSON.parse(raw) as AtlasJson;
    const frames = new Map<string, FrameRect>();
    for (const [name, { frame }] of Object.entries(data.frames)) frames.set(name, frame);
    return { width: data.meta.size.w, height: data.meta.size.h, frames };
  });
  return atlas;
}

/** The front-facing standing frame of a resident's sprite. */
export function portraitFrameName(sprite: string): string {
  return `${sprite}/stand-down`;
}
