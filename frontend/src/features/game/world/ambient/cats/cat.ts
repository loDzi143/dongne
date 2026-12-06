import { Sprite, type Container, type Texture } from 'pixi.js';

import { DEPTH_RANK } from '@/features/game/engine/layers/world-layers';
import type { Point } from '@/features/game/types/game-types';

import type { AmbientAssets } from '../core/ambient-assets';
import { FramePlayer } from '../core/frame-player';
import { between, chance, pickWeighted, type Random } from '../core/random';
import type { Cell, WalkGrid } from '../core/walk-grid';
import { TILE } from '../dotori-dong-streets';
import type { CatDefinition } from './cat-definitions';

type Pose = 'sit' | 'look' | 'wash' | 'lie';
const POSE_FPS: Record<Pose, number> = { sit: 0.8, look: 1.2, wash: 4, lie: 0.6 };
const WALK_SPEED = 13;
/** Paws stand a little lower in the tile than people's feet: cats sit by walls, not mid-path. */
const PAW_Y = 12;

function spotPoint(cell: Cell): Point {
  return { x: cell.col * TILE + TILE / 2, y: cell.row * TILE + PAW_Y };
}

/**
 * A neighbourhood cat: lies, sits, looks about and washes, and once in a while gets up and
 * pads to another favourite spot along the walk grid.
 */
export class Cat {
  readonly sprite: Sprite;
  private readonly player: FramePlayer;
  private readonly poses = new Map<string, Texture[]>();
  private pos: Point;
  private spot = 0;
  private pose: Pose = 'lie';
  private left: number;
  private path: Point[] = [];
  private facingRight: boolean;

  constructor(
    readonly def: CatDefinition,
    assets: AmbientAssets,
    parent: Container,
    private readonly grid: WalkGrid,
    private readonly random: Random,
  ) {
    for (const pose of ['sit', 'look', 'wash', 'lie', 'walk']) {
      this.poses.set(pose, assets.animation(`cat-${def.coat}/${pose}`));
    }
    this.spot = Math.floor(random.next() * def.spots.length);
    const start = def.spots[this.spot] ?? { col: 0, row: 0 };
    this.pos = spotPoint(start);
    this.facingRight = chance(random, 0.5);
    this.left = between(random, [3, 20]);
    this.pose = chance(random, 0.6) ? 'lie' : 'sit';
    this.sprite = new Sprite();
    this.sprite.label = `cat:${def.id}`;
    this.sprite.eventMode = 'none';
    this.player = new FramePlayer(this.sprite);
    parent.addChild(this.sprite);
    this.draw(0);
  }

  update(dt: number): void {
    if (this.path.length > 0) this.walk(dt);
    else {
      this.left -= dt;
      if (this.left <= 0) this.nextPose();
    }
    this.draw(dt);
  }

  setVisible(visible: boolean): void {
    this.sprite.visible = visible;
  }

  destroy(): void {
    this.sprite.destroy();
  }

  private nextPose(): void {
    const spots = this.def.spots;
    // a lazy cat: a walk is the rare exception
    const walkWeight = spots.length > 1 && this.pose !== 'lie' ? 1 : 0;
    const next = pickWeighted<Pose | 'walk'>(this.random, [
      { weight: 5, value: 'lie' },
      { weight: 3, value: 'sit' },
      { weight: 2, value: 'look' },
      { weight: 2, value: 'wash' },
      { weight: walkWeight, value: 'walk' },
    ]);
    if (next === 'walk') {
      const target =
        (this.spot + 1 + Math.floor(this.random.next() * (spots.length - 1))) % spots.length;
      const from = spots[this.spot];
      const to = spots[target];
      const cells = from && to ? this.grid.findPath(from, to) : null;
      if (cells && cells.length > 1) {
        this.spot = target;
        this.path = cells.slice(1).map(spotPoint);
        return;
      }
      this.pose = 'sit';
    } else {
      this.pose = next;
    }
    this.left =
      this.pose === 'lie'
        ? between(this.random, [12, 30])
        : this.pose === 'wash'
          ? between(this.random, [3, 6])
          : between(this.random, [4, 10]);
    if (this.pose === 'look' && chance(this.random, 0.5)) this.facingRight = !this.facingRight;
  }

  private walk(dt: number): void {
    const target = this.path[0];
    if (!target) return;
    const dx = target.x - this.pos.x;
    const dy = target.y - this.pos.y;
    const dist = Math.hypot(dx, dy);
    const step = WALK_SPEED * dt;
    if (Math.abs(dx) > 0.5) this.facingRight = dx > 0;
    if (dist <= step) {
      this.pos = { ...target };
      this.path.shift();
      if (this.path.length === 0) {
        this.pose = 'sit';
        this.left = between(this.random, [3, 6]);
      }
    } else {
      this.pos = { x: this.pos.x + (dx / dist) * step, y: this.pos.y + (dy / dist) * step };
    }
  }

  private draw(dt: number): void {
    const walking = this.path.length > 0;
    const frames = this.poses.get(walking ? 'walk' : this.pose);
    if (frames) {
      this.player.play(frames, walking ? 6 : POSE_FPS[this.pose]);
      this.player.update(dt);
    }
    this.sprite.position.set(Math.round(this.pos.x), Math.round(this.pos.y));
    // frames face left; mirrored for right
    this.sprite.scale.x = this.facingRight ? -1 : 1;
    this.sprite.zIndex = Math.round(this.pos.y) + DEPTH_RANK.actor;
  }
}
