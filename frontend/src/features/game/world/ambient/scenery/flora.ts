import { Sprite, type Container, type Texture } from 'pixi.js';

import { DEPTH_RANK } from '@/features/game/engine/layers/world-layers';
import { MAP_LAYERS, type MapProp } from '@/features/game/world/map/tiled/map-data';

import type { AmbientAssets } from '../core/ambient-assets';
import { intersects, type Animated, type FrameContext, type Rect } from '../core/ambient-types';
import { between, chance, hash01, pick, type Random } from '../core/random';

const FLAGS = new Set(['flag_kr', 'flag_navy', 'flag_white']);
/** Share of trees that sway; the rest stand still so the park does not look like it boils. */
const TREE_SHARE = 0.7;
const MAX_LEAVES = 10;

function isTree(name: string): boolean {
  return !['bush', 'azalea', 'hydrangea', 'tuft', 'flower_pots'].includes(name) && !FLAGS.has(name);
}

function leafFor(name: string): string {
  if (name.startsWith('autumn') || name === 'maple') return 'fx/leaf-autumn';
  if (name === 'ginkgo') return 'fx/leaf-ginkgo';
  if (name === 'cherry') return 'fx/petal';
  return 'fx/leaf-green';
}

interface Swayer {
  prop: MapProp;
  sprite: Sprite;
  frames: Texture[];
  /** The map's own tiles of this prop, hidden while the animated copy is shown. */
  originals: Sprite[];
  flag: boolean;
  /** Seconds per sway cycle, and where in it this one starts. */
  period: number;
  phase: number;
  /** Seconds of stillness between gusts (plants only). */
  rest: number;
}

interface Leaf {
  sprite: Sprite;
  frames: Texture[];
  x: number;
  y: number;
  ground: number;
  vy: number;
  sway: number;
  t: number;
  /** Where in its flutter it starts, so no two leaves flutter in step. */
  phase: number;
  /** Seconds left lying on the ground before fading. */
  lie: number;
}

/**
 * Trees, bushes and flowers sway a pixel in the breeze, each out of step with the next; flags
 * flutter; now and then a leaf (or a cherry petal) drifts down from a tree in view.
 *
 * Swaying uses frames cut from the map's own art (tools/sprite-builder/scenery.py), shown in
 * place of the prop's tiles, so at rest the map looks exactly as authored.
 */
export class Flora implements Animated {
  readonly category = 'flora' as const;
  private readonly swayers: Swayer[] = [];
  private readonly leaves: Leaf[] = [];
  private readonly trees: Swayer[] = [];
  private nextLeaf = 2;
  private enabled = true;

  constructor(
    private readonly parent: Container,
    private readonly assets: AmbientAssets,
    props: readonly MapProp[],
    spritesOf: (prop: MapProp) => Sprite[],
    private readonly random: Random,
  ) {
    for (const prop of props) {
      const name = `prop/${prop.name}`;
      if (!assets.has(name)) continue;
      const flag = FLAGS.has(prop.name);
      const tree = isTree(prop.name);
      if (tree && hash01(prop.id) > TREE_SHARE) continue;
      const frames = assets.animation(name);
      const sprite = new Sprite(frames[0]);
      sprite.label = `flora:${prop.name}`;
      sprite.eventMode = 'none';
      sprite.position.set(prop.x, prop.y);
      const rank = prop.layer === MAP_LAYERS.nature ? DEPTH_RANK.nature : DEPTH_RANK.decoration;
      sprite.zIndex = prop.depth + rank;
      parent.addChild(sprite);
      const originals = spritesOf(prop);
      for (const o of originals) o.visible = false;
      const swayer: Swayer = {
        prop,
        sprite,
        frames,
        originals,
        flag,
        period: flag
          ? between(random, [0.7, 1])
          : tree
            ? between(random, [3.2, 4.6])
            : between(random, [2.4, 3.6]),
        phase: random.next() * 10,
        rest: flag ? 0 : tree ? between(random, [0, 2]) : between(random, [1, 4]),
      };
      this.swayers.push(swayer);
      if (!flag && tree) this.trees.push(swayer);
    }
  }

  update(ctx: FrameContext): void {
    const { time, view, dt } = ctx;
    for (const s of this.swayers) {
      if (!intersects(s.prop, view)) continue;
      // one sway cycle (rest, lean, rest, lean back), then a still spell
      const cycle = s.period + s.rest;
      const t = (time + s.phase) % cycle;
      const index =
        t < s.period ? Math.floor((t / s.period) * s.frames.length) % s.frames.length : 0;
      const texture = s.frames[index];
      if (texture && s.sprite.texture !== texture) s.sprite.texture = texture;
    }
    this.updateLeaves(dt, view);
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    for (const s of this.swayers) {
      const first = s.frames[0];
      if (first) s.sprite.texture = first;
    }
    if (!enabled) for (const leaf of this.leaves) leaf.sprite.visible = false;
  }

  destroy(): void {
    for (const s of this.swayers) {
      for (const o of s.originals) if (!o.destroyed) o.visible = true;
      s.sprite.destroy();
    }
    for (const leaf of this.leaves) leaf.sprite.destroy();
    this.swayers.length = 0;
    this.leaves.length = 0;
  }

  private updateLeaves(dt: number, view: Rect): void {
    this.nextLeaf -= dt;
    if (this.nextLeaf <= 0 && this.enabled) {
      this.nextLeaf = between(this.random, [1.2, 3.5]);
      const visible = this.trees.filter((t) => intersects(t.prop, view));
      if (visible.length > 0) this.spawnLeaf(pick(this.random, visible).prop);
    }
    for (const leaf of this.leaves) {
      if (!leaf.sprite.visible) continue;
      leaf.t += dt;
      if (leaf.y < leaf.ground) {
        leaf.y = Math.min(leaf.ground, leaf.y + leaf.vy * dt);
        leaf.x += Math.sin((leaf.t + leaf.phase) * 2.2) * leaf.sway * dt;
        const frame = leaf.frames[Math.floor((leaf.t + leaf.phase) * 5) % leaf.frames.length];
        if (frame) leaf.sprite.texture = frame;
        // fades in where it comes loose from the canopy
        leaf.sprite.alpha = Math.min(1, leaf.t * 3);
      } else {
        leaf.lie -= dt;
        leaf.sprite.alpha = Math.max(0, Math.min(1, leaf.lie));
        if (leaf.lie <= 0) leaf.sprite.visible = false;
      }
      leaf.sprite.position.set(Math.round(leaf.x), Math.round(leaf.y));
    }
  }

  private spawnLeaf(tree: MapProp): void {
    let leaf = this.leaves.find((l) => !l.sprite.visible);
    if (!leaf) {
      if (this.leaves.length >= MAX_LEAVES) return;
      leaf = {
        sprite: new Sprite(),
        frames: [],
        x: 0,
        y: 0,
        ground: 0,
        vy: 0,
        sway: 0,
        t: 0,
        phase: 0,
        lie: 0,
      };
      leaf.sprite.eventMode = 'none';
      leaf.sprite.label = 'leaf';
      leaf.sprite.anchor.set(0.5);
      this.parent.addChild(leaf.sprite);
      this.leaves.push(leaf);
    }
    leaf.frames = this.assets.animation(leafFor(tree.name));
    leaf.x = tree.x + 3 + this.random.next() * (tree.width - 6);
    leaf.y = tree.y + 4 + this.random.next() * tree.height * 0.4;
    leaf.ground = tree.depth - 2 + this.random.next() * 10;
    leaf.vy = between(this.random, [7, 12]);
    leaf.sway = between(this.random, [6, 12]) * (chance(this.random, 0.5) ? 1 : -1);
    leaf.t = 0;
    leaf.phase = this.random.next() * 3;
    leaf.lie = between(this.random, [2, 4]);
    leaf.sprite.alpha = 0;
    leaf.sprite.visible = true;
    // drifts in front of its tree, and lies on the ground where it lands
    leaf.sprite.zIndex = leaf.ground + DEPTH_RANK.effect;
  }
}
