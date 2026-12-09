import { Sprite, type Container, type Texture } from 'pixi.js';

import { DEPTH_RANK } from '@/features/game/engine/layers/world-layers';
import type { Point } from '@/features/game/types/game-types';
import type { InteriorNpcDefinition } from '@/features/game/world/locations/location-types';

import type { AmbientAssets } from '../core/ambient-assets';
import type { Direction } from '../core/ambient-types';
import { FramePlayer } from '../core/frame-player';
import { between, type Random } from '../core/random';

const DIRECTIONS: readonly Direction[] = ['down', 'left', 'right', 'up'];
const IDLE_FPS = 1.8;
const DEFAULT_WORK_FPS = 2.4;

type Activity = 'idle' | 'work';

/**
 * Interior NPC (e.g. cafe barista 지성) standing at an assigned station behind a counter.
 * Cycles naturally between an idle animation and a periodic work animation (such as brewing
 * coffee), while remaining clickable and depth-sorted with interior furniture.
 */
export class InteriorNpc {
  readonly sprite: Sprite;
  readonly pos: Point;
  private readonly animPlayer: FramePlayer;
  private readonly anims = new Map<string, Texture[]>();
  private facing: Direction;
  private activity: Activity = 'idle';
  private timeLeft: number;
  private reducedMotion = false;
  /** Frozen on idle while the hero is walking up or talking. */
  private dialogueHold = false;

  constructor(
    readonly def: InteriorNpcDefinition,
    assets: AmbientAssets,
    parent: Container,
    private readonly random: Random,
  ) {
    this.pos = { ...def.position };
    this.facing = def.facing;
    this.sprite = new Sprite();
    this.sprite.label = `interior-npc:${def.id}`;
    this.sprite.eventMode = 'none';
    this.animPlayer = new FramePlayer(this.sprite);

    for (const d of DIRECTIONS) {
      const key = `${def.sprite}/idle-${d}`;
      if (assets.has(key)) this.anims.set(`idle-${d}`, assets.animation(key));
    }
    if (def.workAnimation) {
      const key = `${def.sprite}/${def.workAnimation}`;
      if (assets.has(key)) this.anims.set('work', assets.animation(key));
    }

    this.timeLeft = between(random, def.idleDuration ?? [3, 6]);
    const rx = Math.round(this.pos.x);
    const ry = Math.round(this.pos.y);
    this.sprite.position.set(rx, ry);
    this.sprite.zIndex = ry + DEPTH_RANK.actor;
    parent.addChild(this.sprite);
    this.syncAnimation(0);
  }

  get id(): string {
    return this.def.id;
  }

  get approach(): Point {
    return { ...this.def.approach };
  }

  get isWorking(): boolean {
    return this.activity === 'work';
  }

  get direction(): Direction {
    return this.facing;
  }

  /** Stops the work cycle and holds an idle pose until the conversation ends. */
  holdDialogue(): void {
    this.dialogueHold = true;
    this.activity = 'idle';
    this.syncAnimation(0);
  }

  setFacing(direction: Direction): void {
    this.facing = direction;
    this.syncAnimation(0);
  }

  releaseDialogue(): void {
    this.dialogueHold = false;
  }

  setReducedMotion(reduced: boolean): void {
    this.reducedMotion = reduced;
    if (reduced && this.activity === 'work') {
      this.activity = 'idle';
      this.syncAnimation(0);
    }
  }

  /** Called when the player walks up to interact with this NPC. */
  greetPlayer(): void {
    this.facing = 'down';
    this.activity = 'idle';
    this.timeLeft = between(this.random, this.def.idleDuration ?? [3.5, 6]);
    this.syncAnimation(0);
  }

  update(dt: number): void {
    if (this.dialogueHold) {
      this.activity = 'idle';
      this.syncAnimation(dt);
      return;
    }

    if (this.reducedMotion) {
      this.syncAnimation(0);
      return;
    }

    if (this.anims.has('work')) {
      this.timeLeft -= dt;
      if (this.timeLeft <= 0) {
        if (this.activity === 'idle') {
          this.activity = 'work';
          this.timeLeft = between(this.random, this.def.workDuration ?? [3, 4.5]);
        } else {
          this.activity = 'idle';
          this.timeLeft = between(this.random, this.def.idleDuration ?? [3.2, 5.8]);
        }
      }
    }

    this.syncAnimation(dt);
  }

  destroy(): void {
    this.sprite.removeFromParent();
    this.sprite.destroy();
  }

  private syncAnimation(dt: number): void {
    const frames =
      this.activity === 'work'
        ? (this.anims.get('work') ?? this.anims.get(`idle-${this.facing}`))
        : this.anims.get(`idle-${this.facing}`);
    if (!frames) return;
    const fps = this.activity === 'work' ? (this.def.workFps ?? DEFAULT_WORK_FPS) : IDLE_FPS;
    this.animPlayer.play(frames, fps);
    if (dt > 0) this.animPlayer.update(dt);
  }
}
