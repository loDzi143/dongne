import type { Application } from 'pixi.js';

import type { GameEngineOptions, WorldPalette, ZoomInfo } from '@/features/game/types/game-types';
import { LotGrid } from '@/features/game/world/map/lot-grid';

import { Camera } from './camera/camera';
import { PointerController } from './input/pointer-controller';
import { WorldLayers } from './layers/world-layers';
import { ViewportResizer } from './renderer/viewport-resizer';

type ZoomListener = (zoom: ZoomInfo) => void;

/**
 * Owns everything inside the canvas: layers, camera, input and world content.
 *
 * It receives an already initialised PixiJS Application (created by @pixi/react) and never
 * imports React. The UI talks to it through public methods and listens via `onZoomChange`.
 * High-frequency state (camera position, animations) stays in here.
 */
export class GameEngine {
  private readonly layers = new WorldLayers();
  private readonly camera: Camera;
  private readonly input: PointerController;
  private readonly resizer: ViewportResizer;
  private readonly lot: LotGrid;
  private readonly listeners = new Set<ZoomListener>();
  private dirty = true;
  private hasFitted = false;
  private destroyed = false;

  constructor(
    private readonly app: Application,
    host: HTMLElement,
    private readonly options: GameEngineOptions,
  ) {
    const { tileSize, cols, rows } = options.world;
    this.camera = new Camera({
      worldSize: { width: cols * tileSize, height: rows * tileSize },
      minScale: 1,
      maxScale: 8,
      // About 12 tiles across the shorter side of the screen: readable on phones and desktops.
      preferredVisibleWorldPixels: tileSize * 12,
    });

    this.lot = new LotGrid(options.world, options.palette);
    this.lot.setGridVisible(options.showGrid);
    this.layers.get('ground').addChild(this.lot.ground, this.lot.grid);
    app.stage.addChild(this.layers.root);

    // Make the map reachable and operable from the keyboard.
    const { canvas } = app;
    canvas.tabIndex = 0;
    canvas.setAttribute('role', 'application');
    canvas.setAttribute(
      'aria-label',
      'Town map. Use arrow keys to look around, plus and minus to zoom.',
    );

    this.input = new PointerController(app.canvas, {
      pan: (dx, dy) => {
        this.camera.panBy(dx, dy);
        this.dirty = true;
      },
      zoomSteps: (steps, anchor) => {
        this.applyZoom(this.camera.zoomBy(steps, anchor));
      },
      pinch: (factor, anchor, startScale) => {
        this.applyZoom(this.camera.zoomToScale(startScale * factor, anchor));
      },
      currentScale: () => this.camera.scale,
    });

    this.resizer = new ViewportResizer(app, host, (width, height) => {
      const refit = !this.hasFitted;
      this.hasFitted = true;
      const zoomChanged = this.camera.setViewport({ width, height }, app.renderer.resolution, {
        refit,
      });
      this.dirty = true;
      if (zoomChanged || refit) this.emitZoom();
      this.log('resize', { width, height, scale: this.camera.scale });
    });

    app.ticker.add(this.update);
    this.log('created');
  }

  /** Notifies when the zoom level or its limits change. Returns an unsubscribe function. */
  onZoomChange(listener: ZoomListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  getZoom(): ZoomInfo {
    return {
      scale: this.camera.scale,
      canZoomIn: this.camera.canZoomIn,
      canZoomOut: this.camera.canZoomOut,
    };
  }

  zoomIn(): void {
    this.applyZoom(this.camera.zoomBy(1));
  }

  zoomOut(): void {
    this.applyZoom(this.camera.zoomBy(-1));
  }

  /** Re-centres the camera on the middle of the world at the default zoom for this screen. */
  resetView(): void {
    const { tileSize, cols, rows } = this.options.world;
    this.camera.zoomToScale(this.camera.fitLevel() / this.app.renderer.resolution);
    this.camera.centerOn({ x: (cols * tileSize) / 2, y: (rows * tileSize) / 2 });
    this.dirty = true;
    this.emitZoom();
  }

  setGridVisible(visible: boolean): void {
    this.lot.setGridVisible(visible);
  }

  setPalette(palette: WorldPalette): void {
    this.app.renderer.background.color = palette.background;
    this.lot.redraw(palette);
  }

  /** Releases listeners and display objects. The Application itself is owned by @pixi/react. */
  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.app.ticker.remove(this.update);
    this.input.destroy();
    this.resizer.destroy();
    this.listeners.clear();
    this.layers.root.removeFromParent();
    this.lot.destroy();
    this.layers.destroy();
    this.log('destroyed');
  }

  private readonly update = (): void => {
    if (!this.dirty) return;
    this.dirty = false;
    const { scale, x, y } = this.camera.getTransform();
    this.layers.root.scale.set(scale);
    this.layers.root.position.set(x, y);
  };

  private applyZoom(changed: boolean): void {
    if (!changed) return;
    this.dirty = true;
    this.emitZoom();
  }

  private emitZoom(): void {
    const zoom = this.getZoom();
    for (const listener of this.listeners) listener(zoom);
  }

  private log(message: string, details?: Record<string, unknown>): void {
    if (!this.options.debug) return;
    console.info(`[dongne:engine] ${message}`, details ?? '');
  }
}
