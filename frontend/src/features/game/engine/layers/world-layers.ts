import { Container } from 'pixi.js';

/** Draw order of the world, bottom to top. New layers are added here, not ad hoc. */
export const WORLD_LAYER_ORDER = [
  'ground',
  'buildings',
  'objects',
  'characters',
  'overlay',
] as const;

export type WorldLayerName = (typeof WORLD_LAYER_ORDER)[number];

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
      // Characters walk in front of/behind each other by their y position.
      if (name === 'characters' || name === 'objects') layer.sortableChildren = true;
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
