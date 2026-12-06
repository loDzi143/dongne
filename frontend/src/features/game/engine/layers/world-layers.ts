import { Container } from 'pixi.js';

/**
 * Draw order of the world, bottom to top. New layers are added here, not ad hoc.
 *
 * - `ground`: terrain and roads, flat under everything.
 * - `objects`: everything that stands up — buildings, props, trees, people, cats and traffic —
 *   sorted by the y of the line where it meets the ground (its `zIndex`, see `depthOf`).
 * - `atmosphere`: things in the air above the town (drifting dust).
 * - `overlay`: power lines and the debug tile grid.
 */
export const WORLD_LAYER_ORDER = ['ground', 'objects', 'atmosphere', 'overlay'] as const;

export type WorldLayerName = (typeof WORLD_LAYER_ORDER)[number];

/**
 * Sort key inside the `objects` layer. `groundY` is the world y where the thing touches the
 * ground; `rank` breaks ties so that, on the same line, map art keeps its authored order
 * (buildings, then nature, then decorations) and moving actors stand in front of it.
 */
export function depthOf(groundY: number, rank: DepthRank = DEPTH_RANK.actor): number {
  return groundY + rank;
}

export const DEPTH_RANK = {
  building: 0,
  place: 0.001,
  nature: 0.002,
  decoration: 0.003,
  /** Animated map art that replaces a prop: same rank as the art it stands in for. */
  actor: 0.005,
  /** Effects that rise from something (steam from a vent) draw over their source. */
  effect: 0.008,
} as const;

type DepthRank = (typeof DEPTH_RANK)[keyof typeof DEPTH_RANK];

/**
 * The camera-transformed world root plus one named container per layer.
 * Systems (map, characters, …) attach their display objects to a layer, never to the stage.
 */
export class WorldLayers {
  readonly root = new Container({ label: 'world' });
  private readonly layers: Record<WorldLayerName, Container>;

  constructor() {
    const entries = WORLD_LAYER_ORDER.map((name) => {
      const layer = new Container({ label: `layer:${name}` });
      // Things in front of/behind each other by the y where they stand.
      if (name === 'objects') layer.sortableChildren = true;
      this.root.addChild(layer);
      return [name, layer] as const;
    });
    this.layers = Object.fromEntries(entries) as Record<WorldLayerName, Container>;
  }

  get(name: WorldLayerName): Container {
    return this.layers[name];
  }

  destroy(): void {
    // Destroys every display object attached to any layer, including their GPU resources.
    this.root.destroy({ children: true });
  }
}
