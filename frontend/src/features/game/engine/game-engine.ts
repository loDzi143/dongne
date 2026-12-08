import { Graphics, type Application } from 'pixi.js';

import type {
  GameEngineOptions,
  MapDescription,
  Point,
  WorldConfig,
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
import type { InteriorNpc } from '@/features/game/world/ambient/npcs/interior-npc';
import type { Npc } from '@/features/game/world/ambient/npcs/npc';
import { PlaceLabels } from '@/features/game/world/labels/place-labels';
import { InteriorWorld } from '@/features/game/world/locations/interior-world';
import {
  INTERIORS_BY_ID,
  INTERIORS_BY_PLACE_ID,
} from '@/features/game/world/locations/location-registry';
import type {
  InteriorDefinition,
  InteriorLocationId,
  LocationId,
  LocationListener,
  LocationState,
} from '@/features/game/world/locations/location-types';
import { LotGrid } from '@/features/game/world/map/lot-grid';
import type { MapExit, MapPlace } from '@/features/game/world/map/tiled/map-data';
import { TiledMapView } from '@/features/game/world/map/tiled/tiled-map-view';
import { DestinationMarker } from '@/features/game/world/player/destination-marker';
import { PlayerController } from '@/features/game/world/player/player-controller';
import { PlayerNavigation } from '@/features/game/world/player/player-navigation';
import type { InteractionListener, InteractionTarget } from '@/features/game/world/player/player-types';
import { PlayerView } from '@/features/game/world/player/player-view';

import { Camera } from './camera/camera';
import { KeyboardController } from './input/keyboard-controller';
import { PointerController } from './input/pointer-controller';
import { WorldLayers } from './layers/world-layers';
import { ViewportResizer } from './renderer/viewport-resizer';
import { LocationTransition } from './transitions/location-transition';

type ZoomListener = (zoom: ZoomInfo) => void;

/** Central open sidewalk on 도토리로, right beside the west zebra crossing. */
const PLAYER_SPAWN_CELL = { col: 31, row: 24 } as const;
const PLAYER_SPEED = 52;
const CAMERA_FOLLOW_RATE = 6;
const NPC_HIT_HALF_W = 8;
const NPC_HIT_TOP = 20;
const NPC_HIT_BOTTOM = 3;
/** Distance (world px) within which the hero is already considered at a doorway. */
const DOOR_PROXIMITY_PX = 14;
/** Subtle pixel nudge toward the doorway during the entry/exit step animation. */
const DOOR_STEP_PX = 5;

interface InteriorScene {
  readonly def: InteriorDefinition;
  readonly layers: WorldLayers;
  readonly lot: LotGrid;
  readonly edgeMask: Graphics;
  readonly map: TiledMapView;
  readonly nav: PlayerNavigation;
  readonly life: InteriorWorld;
}

/**
 * Owns everything inside the canvas: layers, camera, input, player, scenes and world content.
 *
 * It receives an already initialised PixiJS Application (created by @pixi/react) and never
 * imports React. The UI talks to it through public methods and listens via `onZoomChange`,
 * `onLocationChange` and `onPlayerInteraction`. High-frequency state stays in here.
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
  private readonly transition = new LocationTransition();
  private readonly listeners = new Set<ZoomListener>();
  private readonly locationListeners = new Set<LocationListener>();
  private readonly interactionListeners = new Set<InteractionListener>();
  /** Clips the town world to the map, so traffic entering or leaving is cut at the edge. */
  private readonly edgeMask: Graphics;
  private ambient: AmbientWorld | null = null;
  private ambientAssets: AmbientAssets | null = null;
  private townNav: PlayerNavigation | null = null;
  private playerNav: PlayerNavigation | null = null;
  private player: PlayerController | null = null;
  private playerView: PlayerView | null = null;
  private destinationMarker: DestinationMarker | null = null;
  private joystickInput: Point = { x: 0, y: 0 };
  private followPlayer = false;

  /** Multi-location state: town stays mounted & hidden while inside an interior so all state survives. */
  private currentLocation: LocationId = 'town';
  private readonly interiorScenes = new Map<InteriorLocationId, InteriorScene>();
  private readonly loadingInteriors = new Map<InteriorLocationId, Promise<InteriorScene | null>>();
  private activePalette: WorldPalette;
  private showGrid: boolean;
  private savedTownScale: number | null = null;
  private returnOutsidePoint: Point | null = null;
  private viewportWidth = 0;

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
    this.activePalette = options.palette;
    this.showGrid = options.showGrid;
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
    app.stage.addChild(this.layers.root, this.labels.container, this.transition.curtain);

    // Make the map reachable and operable from the keyboard.
    const { canvas } = app;
    canvas.tabIndex = 0;
    canvas.setAttribute('role', 'application');
    canvas.setAttribute('aria-label', this.describe());

    this.input = new PointerController(app.canvas, {
      pan: (dx, dy) => {
        if (this.transition.isActive) return;
        this.followPlayer = false;
        this.camera.panBy(dx, dy);
        this.dirty = true;
      },
      zoomSteps: (steps, anchor) => {
        if (this.transition.isActive) return;
        this.applyZoom(this.camera.zoomBy(steps, anchor));
      },
      pinch: (factor, anchor, startScale) => {
        if (this.transition.isActive) return;
        this.applyZoom(this.camera.zoomToScale(startScale * factor, anchor));
      },
      currentScale: () => this.camera.scale,
      click: (point) => {
        this.handleMapClick(point);
      },
    });
    this.keyboard = new KeyboardController();

    this.resizer = new ViewportResizer(app, host, (width, height) => {
      this.viewportWidth = width;
      this.transition.resize(width, height);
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

  /** Notifies when the active location or transition lock changes. */
  onLocationChange(listener: LocationListener): () => void {
    this.locationListeners.add(listener);
    return () => this.locationListeners.delete(listener);
  }

  /** Notifies when the player reaches an interactive NPC, building entrance or interior exit. */
  onPlayerInteraction(listener: InteractionListener): () => void {
    this.interactionListeners.add(listener);
    return () => this.interactionListeners.delete(listener);
  }

  getLocationState(): LocationState {
    return {
      location: this.currentLocation,
      isTransitioning: this.transition.isActive,
    };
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
    if (!this.player || this.transition.isActive) return false;
    const started = this.player.moveToPoint(worldPoint);
    if (started) this.followPlayer = true;
    return started;
  }

  /**
   * Unified entry flow for interactive places (triggered both by clicking the building on the map
   * and by pressing "Enter" in the side panel).
   */
  enterPlace(placeId: string): boolean {
    if (this.destroyed || this.transition.isActive || !this.player || !this.playerNav) {
      return false;
    }

    const interior = INTERIORS_BY_PLACE_ID.get(placeId);
    if (interior) {
      // Only enter directly from the town map (also prevents re-entering the active interior).
      if (this.currentLocation !== 'town') return false;
      const place = this.map.places.find((p) => p.id === placeId);
      if (!place) return false;
      return this.approachAndEnterPlace(place, interior);
    }

    return this.movePlayerToPlace(placeId);
  }

  /**
   * Exits the current interior back to Dotori-dong.
   * When `immediate` is true (e.g. clicking the HUD/panel return button), plays the exit animation
   * straight away; otherwise walks to the doorway first if far from it.
   */
  exitInterior(options: { immediate?: boolean } = {}): boolean {
    if (this.destroyed || this.transition.isActive || !this.player || !this.playerNav) {
      return false;
    }
    const scene = this.getActiveInteriorScene();
    if (!scene) return false;

    const exit = scene.map.exits[0];
    if (options.immediate !== false || !exit) {
      this.beginExitToTown();
      return true;
    }
    return this.approachAndExit(exit);
  }

  /** Walks the player to the entrance of a named place (cafe, hotel, 7-Eleven…). */
  movePlayerToPlace(placeId: string): boolean {
    if (this.currentLocation !== 'town' || this.transition.isActive) return false;
    const place = this.map.places.find((p) => p.id === placeId);
    if (!place) return false;
    return this.walkToPlace(place);
  }

  /** Walks the player up to a visible resident on the map. */
  movePlayerToNpc(npcId: string): boolean {
    if (this.transition.isActive) return false;
    if (this.currentLocation === 'town') {
      const npc = this.ambient?.npcs.npcs.find((n) => n.id === npcId && n.present);
      if (!npc) return false;
      return this.walkToNpc(npc);
    }
    const interior = this.getActiveInteriorScene();
    const interiorNpc = interior?.life.npcs.find((n) => n.id === npcId);
    if (!interiorNpc) return false;
    return this.walkToInteriorNpc(interiorNpc);
  }

  getZoom(): ZoomInfo {
    return {
      scale: this.camera.scale,
      canZoomIn: this.camera.canZoomIn,
      canZoomOut: this.camera.canZoomOut,
    };
  }

  zoomIn(): void {
    if (this.transition.isActive) return;
    this.applyZoom(this.camera.zoomBy(1));
  }

  zoomOut(): void {
    if (this.transition.isActive) return;
    this.applyZoom(this.camera.zoomBy(-1));
  }

  /** Zooms out to show the whole current location, centred. */
  resetView(): void {
    if (this.transition.isActive) return;
    this.followPlayer = false;
    this.camera.fit();
    this.dirty = true;
    this.emitZoom();
  }

  setGridVisible(visible: boolean): void {
    this.showGrid = visible;
    this.lot.setGridVisible(visible);
    for (const scene of this.interiorScenes.values()) {
      scene.lot.setGridVisible(visible);
    }
  }

  setPalette(palette: WorldPalette): void {
    this.activePalette = palette;
    this.app.renderer.background.color = palette.background;
    this.lot.redraw(palette);
    for (const scene of this.interiorScenes.values()) {
      scene.lot.redraw(palette);
    }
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
    this.townNav = null;
    this.transition.destroy();

    for (const scene of this.interiorScenes.values()) {
      this.destroyInteriorScene(scene);
    }
    this.interiorScenes.clear();
    this.loadingInteriors.clear();

    this.ambient?.destroy();
    this.ambient = null;
    this.ambientAssets?.destroy();
    this.ambientAssets = null;
    if (this.options.debug) delete (window as { dongne?: unknown }).dongne;
    this.keyboard.destroy();
    this.input.destroy();
    this.resizer.destroy();
    this.listeners.clear();
    this.locationListeners.clear();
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
      this.attachMapToLayers(this.map, this.layers);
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

  private attachMapToLayers(map: TiledMapView, layers: WorldLayers): void {
    let overlayIndex = 0;
    for (const { target, container } of map.layers) {
      const layer = layers.get(target);
      if (target === 'overlay') {
        // Map overlays (power lines) sit under the engine's own overlay, the tile grid.
        layer.addChildAt(container, overlayIndex);
        overlayIndex += 1;
      } else {
        layer.addChild(container);
      }
    }
    // Buildings, furniture, trees and props stand in the depth-sorted objects layer with actors.
    const objects = layers.get('objects');
    for (const sprite of map.standingSprites) objects.addChild(sprite);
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
          if (this.currentLocation !== 'town') return false;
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
      this.handlePlayerArrival(target);
    });

    const reduce = this.reducedMotion?.matches ?? false;
    const view = new PlayerView(assets, this.layers.get('objects'));
    view.setReducedMotion(reduce);
    view.sync(player.snapshot(), 0, player.moveSpeed);

    const marker = new DestinationMarker(this.layers.get('ground'));
    marker.setReducedMotion(reduce);

    this.townNav = nav;
    this.playerNav = nav;
    this.player = player;
    this.playerView = view;
    this.destinationMarker = marker;
  }

  private handlePlayerArrival(target: InteractionTarget): void {
    for (const listener of this.interactionListeners) listener(target);
    this.log('player arrived at target', {
      kind: target.kind,
      id:
        target.kind === 'place'
          ? target.place.id
          : target.kind === 'exit'
            ? target.exit.id
            : target.npcId,
    });

    if (target.kind === 'place' && this.currentLocation === 'town') {
      const interior = INTERIORS_BY_PLACE_ID.get(target.place.id);
      if (interior) {
        this.beginEnterInterior(interior, target.place);
      }
      return;
    }

    if (target.kind === 'exit' && this.currentLocation !== 'town') {
      this.beginExitToTown();
      return;
    }

    if (target.kind === 'npc' && this.currentLocation !== 'town') {
      const interiorNpc = this.getActiveInteriorScene()?.life.npcs.find(
        (npc) => npc.id === target.npcId,
      );
      interiorNpc?.greetPlayer();
    }
  }

  private handleMapClick(screenPoint: Point): void {
    if (!this.player || !this.playerNav || this.transition.isActive) return;
    const worldPoint = this.camera.screenToWorld(screenPoint);

    if (this.currentLocation === 'town') {
      const npc = this.findNpcAt(worldPoint);
      if (npc) {
        this.walkToNpc(npc);
        return;
      }

      const place = this.findPlaceAt(worldPoint);
      if (place) {
        this.enterPlace(place.id);
        return;
      }

      this.movePlayerToPoint(worldPoint);
      return;
    }

    const scene = this.getActiveInteriorScene();
    if (!scene) return;

    const interiorNpc = this.findInteriorNpcAt(scene, worldPoint);
    if (interiorNpc) {
      this.walkToInteriorNpc(interiorNpc);
      return;
    }

    const exit = this.findExitAt(scene, worldPoint);
    if (exit) {
      this.approachAndExit(exit);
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

  private findInteriorNpcAt(scene: InteriorScene, worldPoint: Point): InteriorNpc | null {
    let hit: InteriorNpc | null = null;
    let bestDist = Infinity;
    for (const npc of scene.life.npcs) {
      const inX = Math.abs(worldPoint.x - npc.pos.x) <= NPC_HIT_HALF_W + 2;
      const inY =
        worldPoint.y >= npc.pos.y - NPC_HIT_TOP && worldPoint.y <= npc.pos.y + NPC_HIT_BOTTOM + 4;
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

  private findExitAt(scene: InteriorScene, worldPoint: Point): MapExit | null {
    for (const exit of scene.map.exits) {
      const { x, y, width, height } = exit.bounds;
      if (
        worldPoint.x >= x &&
        worldPoint.x <= x + width &&
        worldPoint.y >= y &&
        worldPoint.y <= y + height
      ) {
        return exit;
      }
    }
    return null;
  }

  private approachAndEnterPlace(place: MapPlace, interior: InteriorDefinition): boolean {
    if (!this.player || !this.playerNav) return false;
    const doorTarget = this.resolveApproachPoint(place.door);
    if (!doorTarget) return false;

    const pos = this.player.position;
    if (Math.hypot(pos.x - doorTarget.x, pos.y - doorTarget.y) <= DOOR_PROXIMITY_PX) {
      // Hero is already right by the door: skip unnecessary walking and enter straight away.
      this.beginEnterInterior(interior, place);
      return true;
    }

    const started = this.player.moveToPoint(doorTarget, { kind: 'place', place });
    if (started) this.followPlayer = true;
    return started;
  }

  private approachAndExit(exit: MapExit): boolean {
    if (!this.player || !this.playerNav) return false;
    const doorTarget = this.resolveApproachPoint(exit.approach);
    if (!doorTarget) return false;

    const pos = this.player.position;
    if (Math.hypot(pos.x - doorTarget.x, pos.y - doorTarget.y) <= DOOR_PROXIMITY_PX) {
      this.beginExitToTown();
      return true;
    }

    const started = this.player.moveToPoint(doorTarget, { kind: 'exit', exit });
    if (started) this.followPlayer = true;
    return started;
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

  private walkToInteriorNpc(npc: InteriorNpc): boolean {
    if (!this.player || !this.playerNav) return false;
    const approach = this.resolveApproachPoint(npc.approach);
    if (!approach) return false;
    const started = this.player.moveToPoint(approach, {
      kind: 'npc',
      npcId: npc.id,
      position: { ...npc.pos },
    });
    if (started) this.followPlayer = true;
    return started;
  }

  private resolveApproachPoint(point: Point, nav: PlayerNavigation | null = this.playerNav): Point | null {
    if (!nav) return null;
    const direct = nav.clampPointInsideWalkableCell(point);
    if (direct) return direct;
    const cell = nav.findNearestWalkableCell(nav.worldToCell(point), 4);
    return cell ? nav.cellToWorld(cell) : null;
  }

  private beginEnterInterior(interior: InteriorDefinition, place: MapPlace): void {
    if (!this.player || !this.playerView || !this.townNav || this.transition.isActive) return;

    this.player.setLocked(true);
    this.player.setFacing('up');
    this.savedTownScale = this.camera.scale;
    this.returnOutsidePoint =
      this.resolveApproachPoint({ x: place.door.x, y: place.door.y + 6 }, this.townNav) ??
      this.resolveApproachPoint(place.door, this.townNav) ??
      this.player.position;

    // Kick off interior asset loading in parallel with the short doorway step animation.
    const scenePromise = this.ensureInteriorScene(interior);

    const started = this.transition.start({
      onStepProgress: (progress) => {
        this.playerView?.setTransitionVisual(-DOOR_STEP_PX * progress, 1 - progress * 0.45);
      },
      onSwitch: async () => {
        const scene = await scenePromise;
        if (!scene || this.destroyed || !this.player || !this.playerView || !this.destinationMarker) {
          this.playerView?.setTransitionVisual(0, 1);
          return;
        }
        this.activateInteriorScene(scene);
      },
      onComplete: () => {
        if (this.destroyed || !this.player) return;
        this.playerView?.setTransitionVisual(0, 1);
        this.player.setLocked(false);
        this.emitLocationChange();
      },
    });

    if (started) {
      this.emitLocationChange();
    } else {
      this.player.setLocked(false);
    }
  }

  private beginExitToTown(): void {
    if (!this.player || !this.playerView || !this.townNav || this.transition.isActive) return;
    if (this.currentLocation === 'town') return;

    this.player.setLocked(true);
    this.player.setFacing('down');

    const started = this.transition.start({
      onStepProgress: (progress) => {
        this.playerView?.setTransitionVisual(DOOR_STEP_PX * progress, 1 - progress * 0.45);
      },
      onSwitch: () => {
        if (this.destroyed) return;
        this.activateTownScene();
      },
      onComplete: () => {
        if (this.destroyed || !this.player) return;
        this.playerView?.setTransitionVisual(0, 1);
        this.player.setLocked(false);
        this.emitLocationChange();
      },
    });

    if (started) {
      this.emitLocationChange();
    } else {
      this.player.setLocked(false);
    }
  }

  private async ensureInteriorScene(interior: InteriorDefinition): Promise<InteriorScene | null> {
    const existing = this.interiorScenes.get(interior.id);
    if (existing) return existing;

    const pending = this.loadingInteriors.get(interior.id);
    if (pending) return pending;

    const task = this.createInteriorScene(interior).finally(() => {
      this.loadingInteriors.delete(interior.id);
    });
    this.loadingInteriors.set(interior.id, task);
    return task;
  }

  private async createInteriorScene(interior: InteriorDefinition): Promise<InteriorScene | null> {
    const assets = this.ambientAssets;
    if (!assets || this.isDestroyed()) return null;

    const map = new TiledMapView(interior.map);
    const ok = await map.load();
    if (!ok || this.isDestroyed()) {
      map.destroy();
      return null;
    }

    const layers = new WorldLayers();
    layers.root.visible = false;

    const lot = new LotGrid(interior.world, this.activePalette);
    lot.setGridVisible(this.showGrid);
    layers.get('ground').addChild(lot.ground);
    layers.get('overlay').addChild(lot.grid);
    this.attachMapToLayers(map, layers);

    const width = interior.world.cols * interior.world.tileSize;
    const height = interior.world.rows * interior.world.tileSize;
    const edgeMask = new Graphics({ label: `edge-mask:${interior.id}` })
      .rect(0, 0, width, height)
      .fill(0xffffff);
    layers.root.addChild(edgeMask);
    layers.root.mask = edgeMask;

    const nav = new PlayerNavigation({
      collision: map.collision,
      props: map.props,
      tileSize: interior.world.tileSize,
    });

    const life = new InteriorWorld({
      map,
      assets,
      npcDefinitions: interior.npcs,
      ground: layers.get('ground'),
      objects: layers.get('objects'),
      atmosphere: layers.get('atmosphere'),
    });
    life.setReducedMotion(this.reducedMotion?.matches ?? false);

    // Mount below the place labels and transition curtain.
    const insertIndex = Math.max(0, this.app.stage.children.indexOf(this.labels.container));
    this.app.stage.addChildAt(layers.root, insertIndex);

    const scene: InteriorScene = { def: interior, layers, lot, edgeMask, map, nav, life };
    this.interiorScenes.set(interior.id, scene);
    return scene;
  }

  private activateInteriorScene(scene: InteriorScene): void {
    if (!this.player || !this.playerView || !this.destinationMarker) return;

    // Hide town scene without destroying it so every NPC, cat and vehicle keeps its exact state.
    this.layers.root.visible = false;
    this.labels.container.visible = false;
    for (const other of this.interiorScenes.values()) {
      other.layers.root.visible = other === scene;
    }

    this.currentLocation = scene.def.id;
    this.playerNav = scene.nav;

    const spawnSpec = scene.map.spawns[0];
    const spawnPoint =
      (spawnSpec ? this.resolveApproachPoint(spawnSpec.position, scene.nav) : null) ??
      scene.nav.cellToWorld(
        scene.nav.findNearestWalkableCell({ col: Math.floor(scene.def.world.cols / 2), row: scene.def.world.rows - 3 }) ?? {
          col: 1,
          row: 1,
        },
      );
    const facing = spawnSpec?.facing ?? 'up';

    this.player.transfer(scene.nav, { spawn: spawnPoint, facing });
    this.playerView.attachTo(scene.layers.get('objects'));
    this.playerView.setTransitionVisual(0, 1);
    this.playerView.sync(this.player.snapshot(), 0, this.player.moveSpeed);
    this.destinationMarker.attachTo(scene.layers.get('ground'));
    this.destinationMarker.update(null, 0);

    const worldSize = worldSizeOf(scene.def.world);
    this.camera.setWorldSize(worldSize, { refit: true, center: spawnPoint });
    const minInteriorScale = this.viewportWidth > 0 && this.viewportWidth < 640 ? 2 : 3;
    const interiorScale = Math.max(this.camera.scale, minInteriorScale);
    this.camera.setWorldSize(worldSize, { scale: interiorScale, center: spawnPoint });
    this.followPlayer = true;
    this.dirty = true;

    this.app.canvas.setAttribute('aria-label', this.describe());
    this.present();
    this.emitZoom();
    this.emitLocationChange();
    this.log('entered interior', { location: scene.def.id });
  }

  private activateTownScene(): void {
    if (!this.player || !this.playerView || !this.destinationMarker || !this.townNav) return;

    for (const scene of this.interiorScenes.values()) {
      scene.layers.root.visible = false;
    }
    this.layers.root.visible = true;
    this.labels.container.visible = true;

    this.currentLocation = 'town';
    this.playerNav = this.townNav;

    const outsideSpawn =
      this.returnOutsidePoint ??
      this.townNav.cellToWorld(
        this.townNav.findNearestWalkableCell(PLAYER_SPAWN_CELL) ?? { col: 0, row: 0 },
      );

    this.player.transfer(this.townNav, { spawn: outsideSpawn, facing: 'down' });
    this.playerView.attachTo(this.layers.get('objects'));
    this.playerView.setTransitionVisual(0, 1);
    this.playerView.sync(this.player.snapshot(), 0, this.player.moveSpeed);
    this.destinationMarker.attachTo(this.layers.get('ground'));
    this.destinationMarker.update(null, 0);

    const townSize = worldSizeOf(this.options.world);
    const targetScale = this.savedTownScale !== null ? Math.max(this.savedTownScale, 2) : 2;
    this.camera.setWorldSize(townSize, { scale: targetScale, center: outsideSpawn });
    this.followPlayer = true;
    this.dirty = true;

    this.app.canvas.setAttribute('aria-label', this.describe());
    this.present();
    this.emitZoom();
    this.emitLocationChange();
    this.log('returned to town', { position: outsideSpawn });
  }

  private destroyInteriorScene(scene: InteriorScene): void {
    scene.life.destroy();
    scene.map.destroy();
    scene.layers.root.mask = null;
    scene.edgeMask.destroy();
    scene.layers.root.removeFromParent();
    scene.lot.destroy();
    scene.layers.destroy();
  }

  private isDestroyed(): boolean {
    return this.destroyed;
  }

  private getActiveInteriorScene(): InteriorScene | null {
    if (this.currentLocation === 'town') return null;
    return this.interiorScenes.get(this.currentLocation) ?? null;
  }

  private getActiveLayers(): WorldLayers {
    return this.getActiveInteriorScene()?.layers ?? this.layers;
  }

  private readonly applyReducedMotion = (): void => {
    const reduce = this.reducedMotion?.matches ?? false;
    for (const category of AMBIENT_CATEGORIES) {
      if (REDUCED_MOTION_OFF.includes(category)) this.setAmbientEnabled(category, !reduce);
    }
    this.playerView?.setReducedMotion(reduce);
    this.destinationMarker?.setReducedMotion(reduce);
    this.transition.setReducedMotion(reduce);
    for (const scene of this.interiorScenes.values()) {
      scene.life.setReducedMotion(reduce);
    }
  };

  /** Sets the language of the map's accessible description (the canvas aria-label). */
  setDescription(description: MapDescription): void {
    this.description = description;
    this.app.canvas.setAttribute('aria-label', this.describe());
  }

  private describe(): string {
    const { title, places, controls } = this.description;
    if (this.currentLocation !== 'town') {
      const def = INTERIORS_BY_ID.get(this.currentLocation);
      const place = def ? this.map.places.find((p) => p.id === def.placeId) : undefined;
      return [place ? `${title} (${place.label})` : title, controls].filter(Boolean).join(' ');
    }
    const names = this.map.places.map((p) => p.label).join(', ');
    return [title, names ? places(names) : '', controls].filter(Boolean).join(' ');
  }

  private readonly update = (ticker: { deltaMS: number }): void => {
    const dt = ticker.deltaMS / 1000;
    this.transition.update(dt);

    if (this.player && this.playerView && this.destinationMarker) {
      if (!this.transition.isActive) {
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
      }

      const snapshot = this.player.snapshot();
      this.playerView.sync(snapshot, dt, this.player.moveSpeed);
      this.destinationMarker.update(this.transition.isActive ? null : snapshot.destination, dt);

      if (!this.transition.isActive) {
        this.checkInteriorExitTrigger(snapshot.position);
        this.updateCameraFollow(snapshot.position, dt);
      }
    }

    if (this.currentLocation === 'town') {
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
    } else {
      const interior = this.getActiveInteriorScene();
      if (interior) {
        const view = this.camera.getViewRect();
        interior.life.update(dt, view);
      }
    }

    if (!this.dirty) return;
    this.present();
  };

  private checkInteriorExitTrigger(pos: Point): void {
    const interior = this.getActiveInteriorScene();
    if (!interior || !this.player || this.transition.isActive) return;
    // Trigger exit when walking manually onto the doorway mat (auto-movement handles arrival via target).
    if (this.player.isAutoMoving) return;
    for (const exit of interior.map.exits) {
      const { x, y, width, height } = exit.trigger;
      if (pos.x >= x && pos.x <= x + width && pos.y >= y && pos.y <= y + height) {
        this.beginExitToTown();
        return;
      }
    }
  }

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

  /** Copies the camera onto the active scene, for the ticker and for the redraw right after a resize. */
  private present(): void {
    this.dirty = false;
    const transform = this.camera.getTransform();
    const activeLayers = this.getActiveLayers();
    activeLayers.root.scale.set(transform.scale);
    activeLayers.root.position.set(transform.x, transform.y);
    if (this.currentLocation === 'town') {
      this.labels.update(transform);
    }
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

  private emitLocationChange(): void {
    const state = this.getLocationState();
    for (const listener of this.locationListeners) listener(state);
  }

  private log(message: string, details?: Record<string, unknown>): void {
    if (!this.options.debug) return;
    console.info(`[dongne:engine] ${message}`, details ?? '');
  }
}

function worldSizeOf(world: WorldConfig): { width: number; height: number } {
  return { width: world.cols * world.tileSize, height: world.rows * world.tileSize };
}
