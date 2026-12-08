import { Graphics, type Application } from 'pixi.js';

import type {
  GameEngineOptions,
  MapDescription,
  Point,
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
import { crossingAt, isRoad } from '@/features/game/world/ambient/dotori-dong-streets';
import type { Npc } from '@/features/game/world/ambient/npcs/npc';
import { PlaceLabels } from '@/features/game/world/labels/place-labels';
import { LotGrid } from '@/features/game/world/map/lot-grid';
import type { MapPlace } from '@/features/game/world/map/tiled/map-data';
import { TiledMapView } from '@/features/game/world/map/tiled/tiled-map-view';
import { DestinationMarker } from '@/features/game/world/player/destination-marker';
import { PlayerController } from '@/features/game/world/player/player-controller';
import { PlayerNavigation } from '@/features/game/world/player/player-navigation';
import type { InteractionListener } from '@/features/game/world/player/player-types';
import { PlayerView } from '@/features/game/world/player/player-view';

import { Camera } from './camera/camera';
import { KeyboardController } from './input/keyboard-controller';
import { PointerController } from './input/pointer-controller';
import { WorldLayers } from './layers/world-layers';
import { ViewportResizer } from './renderer/viewport-resizer';

type ZoomListener = (zoom: ZoomInfo) => void;

/** Central open sidewalk on 도토리로, right beside the west zebra crossing. */
const PLAYER_SPAWN_CELL = { col: 31, row: 24 } as const;
const PLAYER_SPEED = 52;
const CAMERA_FOLLOW_RATE = 6;
const NPC_HIT_HALF_W = 8;
const NPC_HIT_TOP = 20;
const NPC_HIT_BOTTOM = 3;

/**
 * Owns everything inside the canvas: layers, camera, input, player and world content.
 *
 * It receives an already initialised PixiJS Application (created by @pixi/react) and never
 * imports React. The UI talks to it through public methods and listens via `onZoomChange` and
 * `onPlayerInteraction`. High-frequency state (camera, player, animations) stays in here.
 */
export class GameEngine {
  private readonly layers = new WorldLayers();
  private readonly camera: Camera;
  private readonly input: PointerController;
  private readonly keyboard: KeyboardController;
  private readonly resizer: ViewportResizer;
  private readonly lot: LotGrid;
  private readonly map: TiledMapView;
  private readonly labels: PlaceLabels;
  private readonly listeners = new Set<ZoomListener>();
  private readonly interactionListeners = new Set<InteractionListener>();
  /** Clips the world to the map, so traffic entering or leaving is cut at the edge. */
  private readonly edgeMask: Graphics;
  private ambient: AmbientWorld | null = null;
  private ambientAssets: AmbientAssets | null = null;
  private playerNav: PlayerNavigation | null = null;
  private player: PlayerController | null = null;
  private playerView: PlayerView | null = null;
  private destinationMarker: DestinationMarker | null = null;
  private joystickInput: Point = { x: 0, y: 0 };
  private followPlayer = false;
  /** Categories switched off by the UI (or reduced motion) before the ambient world loaded. */
  private readonly ambientOff = new Set<AmbientCategory>();
  private readonly reducedMotion: MediaQueryList | null;
  private dirty = true;
  private hasFitted = false;
  private description: MapDescription = {
    title: 'Town map of Dotori-dong.',
    places: (names) => `Places: ${names}.`,
    controls: 'Use WASD or arrow keys to walk, click the map to move, plus and minus to zoom.',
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
        this.followPlayer = false;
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
      click: (point) => {
        this.handleMapClick(point);
      },
    });
    this.keyboard = new KeyboardController();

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

  /** Notifies when the player reaches an interactive NPC or building entrance. */
  onPlayerInteraction(listener: InteractionListener): () => void {
    this.interactionListeners.add(listener);
    return () => this.interactionListeners.delete(listener);
  }

  /** Sets the normalized virtual-joystick input vector (from mobile touch controls). */
  setJoystickInput(vector: Point): void {
    this.joystickInput = { x: vector.x, y: vector.y };
  }

  /** Current player feet position in world pixels (null while assets are still loading). */
  getPlayerPosition(): Point | null {
    return this.player ? this.player.position : null;
  }

  /** Walks the player to a free world point using A* pathfinding. */
  movePlayerToPoint(worldPoint: Point): boolean {
    if (!this.player) return false;
    const started = this.player.moveToPoint(worldPoint);
    if (started) this.followPlayer = true;
    return started;
  }

  /** Walks the player to the entrance of a named place (cafe, hotel, 7-Eleven…). */
  movePlayerToPlace(placeId: string): boolean {
    const place = this.map.places.find((p) => p.id === placeId);
    if (!place) return false;
    return this.walkToPlace(place);
  }

  /** Walks the player up to a visible resident on the map. */
  movePlayerToNpc(npcId: string): boolean {
    const npc = this.ambient?.npcs.npcs.find((n) => n.id === npcId && n.present);
    if (!npc) return false;
    return this.walkToNpc(npc);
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
    this.followPlayer = false;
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
    this.playerView?.destroy();
    this.playerView = null;
    this.destinationMarker?.destroy();
    this.destinationMarker = null;
    this.player = null;
    this.playerNav = null;
    this.ambient?.destroy();
    this.ambient = null;
    this.ambientAssets?.destroy();
    this.ambientAssets = null;
    if (this.options.debug) delete (window as { dongne?: unknown }).dongne;
    this.keyboard.destroy();
    this.input.destroy();
    this.resizer.destroy();
    this.listeners.clear();
    this.interactionListeners.clear();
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
      this.initPlayer(assets);
      this.ambient = new AmbientWorld({
        map: this.map,
        assets,
        objects: this.layers.get('objects'),
        atmosphere: this.layers.get('atmosphere'),
        isPlayerNear: (point, radius) => {
          const p = this.player?.position;
          return p !== undefined && Math.hypot(p.x - point.x, p.y - point.y) <= radius;
        },
      });
      for (const category of this.ambientOff) this.ambient.setEnabled(category, false);
      if (this.options.debug) (window as { dongne?: unknown }).dongne = this;
      this.log('ambient life started', { ...this.ambient.animation.count() });
    } catch (error) {
      // The town still works without its residents.
      console.error('[dongne:engine] ambient life could not be started', error);
    }
  }

  private initPlayer(assets: AmbientAssets): void {
    const nav = new PlayerNavigation({
      collision: this.map.collision,
      props: this.map.props,
      tileSize: this.options.world.tileSize,
      isRoad,
      crossingAt,
    });
    const spawnCell = nav.findNearestWalkableCell(PLAYER_SPAWN_CELL) ?? { col: 0, row: 0 };
    const spawn = nav.cellToWorld(spawnCell);

    const player = new PlayerController(nav, {
      spawn,
      speed: PLAYER_SPEED,
      facing: 'down',
    });
    player.onInteraction((target) => {
      for (const listener of this.interactionListeners) listener(target);
      this.log('player arrived at target', {
        kind: target.kind,
        id: target.kind === 'place' ? target.place.id : target.npcId,
      });
    });

    const reduce = this.reducedMotion?.matches ?? false;
    const view = new PlayerView(assets, this.layers.get('objects'));
    view.setReducedMotion(reduce);
    view.sync(player.snapshot(), 0, player.moveSpeed);

    const marker = new DestinationMarker(this.layers.get('ground'));
    marker.setReducedMotion(reduce);

    this.playerNav = nav;
    this.player = player;
    this.playerView = view;
    this.destinationMarker = marker;
  }

  private handleMapClick(screenPoint: Point): void {
    if (!this.player || !this.playerNav) return;
    const worldPoint = this.camera.screenToWorld(screenPoint);

    const npc = this.findNpcAt(worldPoint);
    if (npc) {
      this.walkToNpc(npc);
      return;
    }

    const place = this.findPlaceAt(worldPoint);
    if (place) {
      this.walkToPlace(place);
      return;
    }

    this.movePlayerToPoint(worldPoint);
  }

  private findNpcAt(worldPoint: Point): Npc | null {
    const npcs = this.ambient?.npcs.npcs;
    if (!npcs) return null;
    let hit: Npc | null = null;
    let bestDist = Infinity;
    for (const npc of npcs) {
      if (!npc.present) continue;
      const inX = Math.abs(worldPoint.x - npc.pos.x) <= NPC_HIT_HALF_W;
      const inY =
        worldPoint.y >= npc.pos.y - NPC_HIT_TOP && worldPoint.y <= npc.pos.y + NPC_HIT_BOTTOM;
      if (!inX || !inY) continue;
      const dist = Math.hypot(worldPoint.x - npc.pos.x, worldPoint.y - (npc.pos.y - 9));
      if (dist < bestDist) {
        bestDist = dist;
        hit = npc;
      }
    }
    return hit;
  }

  private findPlaceAt(worldPoint: Point): MapPlace | null {
    for (const place of this.map.places) {
      const { x, y, width, height } = place.bounds;
      if (
        worldPoint.x >= x &&
        worldPoint.x <= x + width &&
        worldPoint.y >= y &&
        worldPoint.y <= y + height
      ) {
        return place;
      }
    }
    return null;
  }

  private walkToPlace(place: MapPlace): boolean {
    if (!this.player || !this.playerNav) return false;
    const doorTarget = this.resolveApproachPoint(place.door);
    if (!doorTarget) return false;
    const started = this.player.moveToPoint(doorTarget, { kind: 'place', place });
    if (started) this.followPlayer = true;
    return started;
  }

  private walkToNpc(npc: Npc): boolean {
    if (!this.player || !this.playerNav) return false;
    const approach = this.resolveApproachPoint(npc.pos);
    if (!approach) return false;
    const started = this.player.moveToPoint(approach, {
      kind: 'npc',
      npcId: npc.id,
      position: { ...npc.pos },
    });
    if (started) this.followPlayer = true;
    return started;
  }

  private resolveApproachPoint(point: Point): Point | null {
    if (!this.playerNav) return null;
    const direct = this.playerNav.clampPointInsideWalkableCell(point);
    if (direct) return direct;
    const cell = this.playerNav.findNearestWalkableCell(this.playerNav.worldToCell(point), 4);
    return cell ? this.playerNav.cellToWorld(cell) : null;
  }

  private readonly applyReducedMotion = (): void => {
    const reduce = this.reducedMotion?.matches ?? false;
    for (const category of AMBIENT_CATEGORIES) {
      if (REDUCED_MOTION_OFF.includes(category)) this.setAmbientEnabled(category, !reduce);
    }
    this.playerView?.setReducedMotion(reduce);
    this.destinationMarker?.setReducedMotion(reduce);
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
    const dt = ticker.deltaMS / 1000;
    if (this.player && this.playerView && this.destinationMarker) {
      const kb = this.keyboard.getVector();
      const manual = {
        x: kb.x + this.joystickInput.x,
        y: kb.y + this.joystickInput.y,
      };
      this.player.setManualInput(manual);
      if (Math.hypot(manual.x, manual.y) > 0.01) {
        this.followPlayer = true;
      }
      this.player.update(dt);
      const snapshot = this.player.snapshot();
      this.playerView.sync(snapshot, dt, this.player.moveSpeed);
      this.destinationMarker.update(snapshot.destination, dt);
      this.updateCameraFollow(snapshot.position, dt);
    }

    if (this.ambient) {
      const view = this.camera.getViewRect();
      const margin = 32;
      this.ambient.update(dt, {
        x: view.x - margin,
        y: view.y - margin,
        width: view.width + margin * 2,
        height: view.height + margin * 2,
      });
    }
    if (!this.dirty) return;
    this.present();
  };

  private updateCameraFollow(target: Point, dt: number): void {
    if (!this.followPlayer || !this.player) return;
    const current = this.camera.position;
    const clampedDt = Math.min(0.05, Math.max(0, dt));
    const factor = 1 - Math.exp(-CAMERA_FOLLOW_RATE * clampedDt);
    const next = {
      x: current.x + (target.x - current.x) * factor,
      y: current.y + (target.y - current.y) * factor,
    };
    this.camera.centerOn(next);
    const after = this.camera.position;
    if (Math.hypot(after.x - current.x, after.y - current.y) > 0.05) {
      this.dirty = true;
    } else if (!this.player.isMoving) {
      // Camera has settled (or is clamped against the world edge while idle).
      this.followPlayer = false;
    }
  }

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
