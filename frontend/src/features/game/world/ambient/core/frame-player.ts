import type { Sprite, Texture } from 'pixi.js';

/**
 * Steps a sprite through animation frames from the shared update (no per-sprite ticker,
 * unlike AnimatedSprite). Applies each frame's anchor, so a sprite can switch between
 * animations whose frames are pinned differently.
 */
export class FramePlayer {
  private frames: readonly Texture[] = [];
  private frameTime = 0.2;
  private elapsed = 0;
  private index = 0;
  private loop = true;
  private finished = false;
  private current: readonly Texture[] | null = null;

  constructor(readonly sprite: Sprite) {}

  /**
   * Plays `frames` at `fps`. Re-playing the running animation keeps its place. With `sync`,
   * switching to another animation of the same length (the same walk cycle facing another
   * way) carries on from the same frame and time, so the step does not restart.
   */
  play(
    frames: readonly Texture[],
    fps: number,
    options: { loop?: boolean; from?: number; sync?: boolean } = {},
  ): void {
    const same = this.current === frames;
    this.frameTime = 1 / Math.max(0.01, fps);
    this.loop = options.loop ?? true;
    if (same && options.from === undefined) return;
    const carryOn =
      options.sync === true &&
      options.from === undefined &&
      this.current !== null &&
      frames.length === this.frames.length;
    this.current = frames;
    this.frames = frames;
    if (carryOn) {
      this.finished = false;
      this.apply();
      return;
    }
    this.index = Math.min(frames.length - 1, Math.max(0, options.from ?? 0));
    this.elapsed = 0;
    this.finished = false;
    this.apply();
  }

  /** Shows one frame and stops (for frames chosen by distance, like turning wheels). */
  show(frames: readonly Texture[], index: number): void {
    this.current = frames;
    this.frames = frames;
    this.finished = true;
    const next = ((index % frames.length) + frames.length) % frames.length;
    if (next !== this.index || this.sprite.texture !== frames[next]) {
      this.index = next;
      this.apply();
    }
  }

  get done(): boolean {
    return this.finished;
  }

  get frameIndex(): number {
    return this.index;
  }

  update(dt: number): void {
    if (this.finished || this.frames.length < 2) return;
    this.elapsed += dt;
    while (this.elapsed >= this.frameTime) {
      this.elapsed -= this.frameTime;
      if (this.index + 1 < this.frames.length) {
        this.index += 1;
      } else if (this.loop) {
        this.index = 0;
      } else {
        this.finished = true;
        this.elapsed = 0;
        break;
      }
    }
    this.apply();
  }

  private apply(): void {
    const texture = this.frames[this.index];
    if (!texture || this.sprite.texture === texture) return;
    this.sprite.texture = texture;
    const anchor = texture.defaultAnchor;
    if (anchor) this.sprite.anchor.set(anchor.x, anchor.y);
    else this.sprite.anchor.set(0, 0);
  }
}
