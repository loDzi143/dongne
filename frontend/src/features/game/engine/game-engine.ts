import { Graphics, type Application } from 'pixi.js';

import type {
  GameEngineOptions,
  MapDescription,
  WorldPalette,
  ZoomInfo,
} from '@/features/game/types/game-types';
import { AmbientWorld } from '@/features/game/world/ambient/ambient-world';
import { AmbientAssets } from '@/features/game/world/ambient/core/ambient-assets';
import {
  AMBIENT_CATEGORIES,
  REDUCED_MOTION_OFF,
  type AmbientCategory,
} from '@/features/game/world/ambient/core/ambient-types';
import { PlaceLabels } from '@/features/game/world/labels/place-labels';
import { LotGrid } from '@/features/game/world/map/lot-grid';
import { TiledMapView } from '@/features/game/world/map/tiled/tiled-map-view';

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
  private readonly map: TiledMapView;
  private readonly labels: PlaceLabels;
  private readonly listeners = new Set<ZoomListener>();
  /** Clips the world to the map, so traffic entering or leaving is cut at the edge. */
  private readonly edgeMask: Graphics;
  private ambient: AmbientWorld | null = null;
  private ambientAssets: AmbientAssets | null = null;
  /** Categories switched off by the UI (or reduced motion) before the ambient world loaded. */
  private readonly ambientOff = new Set<AmbientCategory>();
  private readonly reducedMotion: MediaQueryList | null;
  private dirty = true;
  private hasFitted = false;
  private description: MapDescription = {
    title: 'Town map of Dotori-dong.',
    places: (names) => `Places: ${names}.`,
    controls: 'Use arrow keys to look around, plus and minus to zoom.',
  };
  private destroyed = false;

  /** Settles once the map art is on screen (or failed to load and the bare lot is shown). */
  readonly loaded: Promise<void>;

  constructor(
    private readonly app: Application,
    host: HTMLElement,
    private readonly options: GameEngineOptions,
  ) {
    const { tileSize, cols, rows } = options.world;
    this.camera = new Camera({
      worldSize: { width: cols * tileSize, height: rows * tileSize },
      // Never below one CSS pixel per art pixel: further out the town turns to noise. On screens
      // smaller than the district the map does not fit; it is explored by dragging instead.
      minScale: 1,
      maxScale: 8,
    });

    // The bare lot stays underneath as a fallback; the tile grid is drawn above the map.
    this.lot = new LotGrid(options.world, options.palette);
    this.lot.setGridVisible(options.showGrid);
    this.layers.get('ground').addChild(this.lot.ground);
    this.layers.get('overlay').addChild(this.lot.grid);
    this.map = new TiledMapView(options.map);
    if (this.map.widthPx !== cols * tileSize || this.map.heightPx !== rows * tileSize) {
      console.warn('[dongne:engine] map size differs from the world config', {
        map: [this.map.widthPx, this.map.heightPx],
        world: [cols * tileSize, rows * tileSize],
      });
    }
    // Nothing is drawn outside the district: cars and bikes slide in and out across its edge
    // instead of showing up in the margin around it.
    this.edgeMask = new Graphics({ label: 'world-edge-mask' })
      .rect(0, 0, cols * tileSize, rows * tileSize)
      .fill(0xffffff);
    this.layers.root.addChild(this.edgeMask);
    this.layers.root.mask = this.edgeMask;

    // Place names are drawn in screen space, above the zoomed world.
    this.labels = new PlaceLabels(app.renderer.resolution);
    app.stage.addChild(this.layers.root, this.labels.container);

    // Make the map reachable and operable from the keyboard.
    const { canvas } = app;
    canvas.tabIndex = 0;
    canvas.setAttribute('role', 'application');
    canvas.setAttribute('aria-label', this.describe());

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
      if (zoomChanged || refit) this.emitZoom();
      this.log('resize', { width, height, scale: this.camera.scale });
      // Apply before ViewportResizer redraws: the resize just cleared the canvas.
      this.present();
    });

    // Calm, decorative motion is off for people who ask their system for less motion.
    this.reducedMotion =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;
    this.reducedMotion?.addEventListener('change', this.applyReducedMotion);
    this.applyReducedMotion();

    app.ticker.add(this.update);
    this.loaded = this.loadMap();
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

  /** Zooms out to show the whole district, centred (the view the map opens with). */
  resetView(): void {
    this.camera.fit();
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

  /** Switches a kind of ambient life (people, cats, traffic, plants…) on or off. */
  setAmbientEnabled(category: AmbientCategory, enabled: boolean): void {
    if (enabled) this.ambientOff.delete(category);
    else this.ambientOff.add(category);
    this.ambient?.setEnabled(category, enabled);
  }

  isAmbientEnabled(category: AmbientCategory): boolean {
    return !this.ambientOff.has(category);
  }

  /** The ambient world, for debugging and tests (null until it has loaded). */
  get ambientWorld(): AmbientWorld | null {
    return this.ambient;
  }

  /** Releases listeners and display objects. The Application itself is owned by @pixi/react. */
  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.app.ticker.remove(this.update);
    this.reducedMotion?.removeEventListener('change', this.applyReducedMotion);
    this.ambient?.destroy();
    this.ambient = null;
    this.ambientAssets?.destroy();
    this.ambientAssets = null;
    if (this.options.debug) delete (window as { dongne?: unknown }).dongne;
    this.input.destroy();
    this.resizer.destroy();
    this.listeners.clear();
    this.labels.destroy();
    this.map.destroy();
    this.layers.root.mask = null;
    this.edgeMask.destroy();
    this.layers.root.removeFromParent();
    this.lot.destroy();
    this.layers.destroy();
    this.log('destroyed');
  }

  private async loadMap(): Promise<void> {
    try {
      // Both resolve to false when the engine was destroyed while loading.
      if (!(await this.map.load())) return;
      let overlayIndex = 0;
      for (const { target, container } of this.map.layers) {
        const layer = this.layers.get(target);
        if (target === 'overlay') {
          // Map overlays (power lines) sit under the engine's own overlay, the tile grid.
          layer.addChildAt(container, overlayIndex);
          overlayIndex += 1;
        } else {
          layer.addChild(container);
        }
      }
      // buildings, trees and props stand in the depth-sorted objects layer with the actors
      const objects = this.layers.get('objects');
      for (const sprite of this.map.standingSprites) objects.addChild(sprite);
      if (!(await this.labels.setPlaces(this.map.places))) return;
      this.app.canvas.setAttribute('aria-label', this.describe());
      this.dirty = true;
      this.log('map loaded', {
        places: this.map.places.map((p) => p.id),
        blockedTiles: this.map.collision.blockedCount,
      });
      await this.loadAmbient();
    } catch (error) {
      console.error('[dongne:engine] the map could not be loaded', error);
    }
  }

  private async loadAmbient(): Promise<void> {
    try {
      const assets = await AmbientAssets.load(() => this.destroyed);
      if (!assets) return;
      this.ambientAssets = assets;
      this.ambient = new AmbientWorld({
        map: this.map,
        assets,
        objects: this.layers.get('objects'),
        atmosphere: this.layers.get('atmosphere'),
      });
      for (const category of this.ambientOff) this.ambient.setEnabled(category, false);
      if (this.options.debug) (window as { dongne?: unknown }).dongne = this;
      this.log('ambient life started', { ...this.ambient.animation.count() });
    } catch (error) {
      // The town still works without its residents.
      console.error('[dongne:engine] ambient life could not be started', error);
    }
  }

  private readonly applyReducedMotion = (): void => {
    const reduce = this.reducedMotion?.matches ?? false;
    for (const category of AMBIENT_CATEGORIES) {
      if (REDUCED_MOTION_OFF.includes(category)) this.setAmbientEnabled(category, !reduce);
    }
  };

  /** Sets the language of the map's accessible description (the canvas aria-label). */
  setDescription(description: MapDescription): void {
    this.description = description;
    this.app.canvas.setAttribute('aria-label', this.describe());
  }

  private describe(): string {
    const { title, places, controls } = this.description;
    const names = this.map.places.map((p) => p.label).join(', ');
    return [title, names ? places(names) : '', controls].filter(Boolean).join(' ');
  }

  private readonly update = (ticker: { deltaMS: number }): void => {
    if (this.ambient) {
      const view = this.camera.getViewRect();
      const margin = 32;
      this.ambient.update(ticker.deltaMS / 1000, {
        x: view.x - margin,
        y: view.y - margin,
        width: view.width + margin * 2,
        height: view.height + margin * 2,
      });
    }
    if (!this.dirty) return;
    this.present();
  };

  /** Copies the camera onto the scene, for the ticker and for the redraw right after a resize. */
  private present(): void {
    this.dirty = false;
    const transform = this.camera.getTransform();
    this.layers.root.scale.set(transform.scale);
    this.layers.root.position.set(transform.x, transform.y);
    this.labels.update(transform);
  }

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
