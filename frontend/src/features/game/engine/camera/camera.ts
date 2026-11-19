import type { Point, Size } from '@/features/game/types/game-types';
import { clamp, snapToDevicePixel } from '@/utils/math';

export interface CameraOptions {
  /** World size in world pixels. */
  worldSize: Size;
  /** Smallest/largest zoom in CSS pixels per world pixel. */
  minScale: number;
  maxScale: number;
  /** How many world pixels should fit across the viewport's shorter side by default. */
  preferredVisibleWorldPixels: number;
}

export interface CameraTransform {
  scale: number;
  x: number;
  y: number;
}

/**
 * Pure 2D camera for pixel art. Knows nothing about PixiJS so it can be unit tested.
 *
 * Zoom is stored as an integer *device-pixel* level: one world pixel always covers a whole
 * number of physical pixels, so pixel art never shimmers or gets uneven pixel widths —
 * even on 1.5× or 2.625× displays.
 */
export class Camera {
  /** World-space point shown at the viewport centre. */
  private center: Point;
  private level = 1;
  private viewport: Size = { width: 0, height: 0 };
  private resolution = 1;
  private readonly options: CameraOptions;

  constructor(options: CameraOptions) {
    this.options = options;
    this.center = { x: options.worldSize.width / 2, y: options.worldSize.height / 2 };
  }

  /** CSS pixels per world pixel. */
  get scale(): number {
    return this.level / this.resolution;
  }

  get position(): Point {
    return { ...this.center };
  }

  get canZoomIn(): boolean {
    return this.level < this.maxLevel;
  }

  get canZoomOut(): boolean {
    return this.level > this.minLevel;
  }

  private get minLevel(): number {
    return Math.max(1, Math.ceil(this.options.minScale * this.resolution));
  }

  private get maxLevel(): number {
    return Math.max(this.minLevel, Math.floor(this.options.maxScale * this.resolution));
  }

  /** Zoom step in device levels: one CSS-pixel step regardless of display density. */
  private get levelStep(): number {
    return Math.max(1, Math.round(this.resolution));
  }

  /** Updates viewport size (CSS px) and device pixel ratio. Returns true if zoom changed. */
  setViewport(viewport: Size, resolution: number, options: { refit?: boolean } = {}): boolean {
    const previousScale = this.scale;
    this.viewport = { ...viewport };
    this.resolution = resolution > 0 ? resolution : 1;
    this.level = options.refit ? this.fitLevel() : clamp(this.level, this.minLevel, this.maxLevel);
    this.clampCenter();
    return previousScale !== this.scale;
  }

  /** Zoom level that shows roughly `preferredVisibleWorldPixels` across the shorter side. */
  fitLevel(): number {
    const shortSide = Math.min(this.viewport.width, this.viewport.height);
    if (shortSide <= 0) return this.minLevel;
    const cssScale = shortSide / this.options.preferredVisibleWorldPixels;
    return clamp(Math.round(cssScale * this.resolution), this.minLevel, this.maxLevel);
  }

  panBy(screenDx: number, screenDy: number): void {
    this.center = {
      x: this.center.x - screenDx / this.scale,
      y: this.center.y - screenDy / this.scale,
    };
    this.clampCenter();
  }

  centerOn(point: Point): void {
    this.center = { ...point };
    this.clampCenter();
  }

  /** Steps zoom by `steps` (positive = in) keeping `anchor` (screen px) fixed. Returns true if changed. */
  zoomBy(steps: number, anchor?: Point): boolean {
    return this.setLevel(this.level + steps * this.levelStep, anchor);
  }

  /** Multiplies the zoom (e.g. from a pinch gesture), snapped to the nearest valid level. */
  zoomToScale(scale: number, anchor?: Point): boolean {
    return this.setLevel(Math.round(scale * this.resolution), anchor);
  }

  screenToWorld(screen: Point): Point {
    return {
      x: this.center.x + (screen.x - this.viewport.width / 2) / this.scale,
      y: this.center.y + (screen.y - this.viewport.height / 2) / this.scale,
    };
  }

  /** Transform for the world container: scale plus a device-pixel-aligned offset. */
  getTransform(): CameraTransform {
    const { scale } = this;
    return {
      scale,
      x: snapToDevicePixel(this.viewport.width / 2 - this.center.x * scale, this.resolution),
      y: snapToDevicePixel(this.viewport.height / 2 - this.center.y * scale, this.resolution),
    };
  }

  private setLevel(level: number, anchor?: Point): boolean {
    const next = clamp(level, this.minLevel, this.maxLevel);
    if (next === this.level) return false;

    const pivot = anchor ?? { x: this.viewport.width / 2, y: this.viewport.height / 2 };
    const worldBefore = this.screenToWorld(pivot);
    this.level = next;
    const worldAfter = this.screenToWorld(pivot);
    this.center = {
      x: this.center.x + (worldBefore.x - worldAfter.x),
      y: this.center.y + (worldBefore.y - worldAfter.y),
    };
    this.clampCenter();
    return true;
  }

  /** Keeps the world on screen; centres it on an axis where it is smaller than the viewport. */
  private clampCenter(): void {
    const halfW = this.viewport.width / 2 / this.scale;
    const halfH = this.viewport.height / 2 / this.scale;
    const { width, height } = this.options.worldSize;
    this.center = {
      x: clamp(this.center.x, halfW, width - halfW),
      y: clamp(this.center.y, halfH, height - halfH),
    };
  }
}
