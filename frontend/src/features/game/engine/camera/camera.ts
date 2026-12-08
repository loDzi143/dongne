import type { Point, Size } from '@/features/game/types/game-types';
import { clamp, snapToDevicePixel } from '@/utils/math';

export interface CameraOptions {
  /** World size in world pixels. */
  worldSize: Size;
  /**
   * Smallest/largest zoom in CSS pixels per world pixel. Below one device pixel per world
   * pixel the zoom moves in exact 1/k steps, so the art is sampled on a regular grid.
   */
  minScale: number;
  maxScale: number;
}

/** Valid device levels are whole numbers ≥ 1, or 1/k below that. */
function levelAtMost(deviceScale: number): number {
  if (deviceScale >= 1) return Math.floor(deviceScale);
  return 1 / Math.ceil(1 / deviceScale);
}

function levelAtLeast(deviceScale: number): number {
  if (deviceScale >= 1) return Math.ceil(deviceScale);
  return 1 / Math.max(1, Math.floor(1 / deviceScale));
}

function nearestLevel(deviceScale: number): number {
  if (deviceScale >= 1) return Math.round(deviceScale);
  return 1 / Math.max(1, Math.round(1 / deviceScale));
}

export interface CameraTransform {
  scale: number;
  x: number;
  y: number;
}

/**
 * Pure 2D camera for pixel art. Knows nothing about PixiJS so it can be unit tested.
 *
 * Zoom is stored as a *device-pixel* level: one world pixel always covers a whole number of
 * physical pixels (or exactly 1/2, 1/3… of one when zoomed far out), so pixel art never
 * shimmers or gets uneven pixel widths — even on 1.5× or 2.625× displays.
 */
export class Camera {
  /** World-space point shown at the viewport centre. */
  private center: Point;
  private worldSize: Size;
  private level = 1;
  private viewport: Size = { width: 0, height: 0 };
  private resolution = 1;
  private readonly options: CameraOptions;

  constructor(options: CameraOptions) {
    this.options = options;
    this.worldSize = { ...options.worldSize };
    this.center = { x: this.worldSize.width / 2, y: this.worldSize.height / 2 };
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
    return levelAtLeast(this.options.minScale * this.resolution);
  }

  private get maxLevel(): number {
    return Math.max(this.minLevel, levelAtMost(this.options.maxScale * this.resolution));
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

  /** The largest level at which the whole world fits inside the viewport. */
  fitLevel(): number {
    const { width, height } = this.worldSize;
    if (this.viewport.width <= 0 || this.viewport.height <= 0) return this.minLevel;
    const cssScale = Math.min(this.viewport.width / width, this.viewport.height / height);
    return clamp(levelAtMost(cssScale * this.resolution), this.minLevel, this.maxLevel);
  }

  /** Shows the whole world, centred. Returns true if the zoom changed. */
  fit(): boolean {
    const previousLevel = this.level;
    this.level = this.fitLevel();
    this.centerOn({
      x: this.worldSize.width / 2,
      y: this.worldSize.height / 2,
    });
    return previousLevel !== this.level;
  }

  /**
   * Switches the camera to a new world size (e.g. entering an interior or returning to town).
   * Optionally refits or applies a target CSS scale and centres on a point. Returns true if zoom changed.
   */
  setWorldSize(
    worldSize: Size,
    options: { refit?: boolean; scale?: number; center?: Point } = {},
  ): boolean {
    const previousScale = this.scale;
    this.worldSize = { ...worldSize };
    if (options.scale !== undefined) {
      this.level = clamp(
        nearestLevel(options.scale * this.resolution),
        this.minLevel,
        this.maxLevel,
      );
    } else if (options.refit) {
      this.level = this.fitLevel();
    } else {
      this.level = clamp(this.level, this.minLevel, this.maxLevel);
    }
    this.center = options.center
      ? { ...options.center }
      : { x: this.worldSize.width / 2, y: this.worldSize.height / 2 };
    this.clampCenter();
    return previousScale !== this.scale;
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
    let level = this.level;
    for (let i = 0; i < Math.abs(steps); i += 1) {
      level = steps > 0 ? this.stepUp(level) : this.stepDown(level);
    }
    return this.setLevel(level, anchor);
  }

  /** Multiplies the zoom (e.g. from a pinch gesture), snapped to the nearest valid level. */
  zoomToScale(scale: number, anchor?: Point): boolean {
    return this.setLevel(nearestLevel(scale * this.resolution), anchor);
  }

  screenToWorld(screen: Point): Point {
    return {
      x: this.center.x + (screen.x - this.viewport.width / 2) / this.scale,
      y: this.center.y + (screen.y - this.viewport.height / 2) / this.scale,
    };
  }

  /** The part of the world currently on screen, in world pixels. */
  getViewRect(): { x: number; y: number; width: number; height: number } {
    const { scale } = this;
    const width = this.viewport.width / scale;
    const height = this.viewport.height / scale;
    return { x: this.center.x - width / 2, y: this.center.y - height / 2, width, height };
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

  private stepUp(level: number): number {
    if (level < 1) return 1 / (Math.round(1 / level) - 1);
    // From the fractional range, land on 1 CSS px first, then move in whole CSS pixels.
    if (level < this.levelStep) return this.levelStep;
    return level + this.levelStep;
  }

  private stepDown(level: number): number {
    if (level <= 1) return 1 / (Math.round(1 / level) + 1);
    if (level <= this.levelStep) return 1;
    return level - this.levelStep;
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
    const { width, height } = this.worldSize;
    this.center = {
      x: clamp(this.center.x, halfW, width - halfW),
      y: clamp(this.center.y, halfH, height - halfH),
    };
  }
}
