import { Sprite, type Container, type Texture } from 'pixi.js';

import { DEPTH_RANK } from '@/features/game/engine/layers/world-layers';
import type { Point } from '@/features/game/types/game-types';

import type { AmbientAssets } from '../core/ambient-assets';
import { directionOf, type Direction } from '../core/ambient-types';
import { FramePlayer } from '../core/frame-player';
import { between, chance, pick, type Random } from '../core/random';
import type { Cell, WalkGrid } from '../core/walk-grid';
import { TILE, type CrossingId } from '../dotori-dong-streets';
import type { TrafficSignals } from '../traffic/traffic-signals';
import type { NpcAction, NpcDefinition, Waypoint } from './npc-types';

/** What a resident needs to know about the world around them. */
export interface NpcWorld {
  grid: WalkGrid;
  signals: TrafficSignals;
  random: Random;
  /** World point of a place's door, for residents who go inside. */
  doorOf(placeId: string): Point | null;
  /** Everyone else, to keep from walking into each other. */
  others(): readonly Npc[];
}

type State =
  | { kind: 'pause'; left: number; action: NpcAction; lookIn: number }
  | { kind: 'walk' }
  | { kind: 'wait-signal'; crossing: CrossingId }
  | { kind: 'blocked'; left: number }
  | { kind: 'inside'; left: number }
  | { kind: 'sit'; left: number; reading: boolean };

const DIRECTIONS: readonly Direction[] = ['down', 'left', 'right', 'up'];
/** Feet stand a little below a tile's middle, so people look like they stand on it. */
const FEET_Y = 11;

/** Feet position of a tile, world px. */
export function cellPoint(cell: Cell): Point {
  return { x: cell.col * TILE + TILE / 2, y: cell.row * TILE + FEET_Y };
}

/**
 * One background resident: a sprite and a small state machine (walk, pause, look around, use a
 * phone, sweep, sit, pop into a shop, wait for the green man). Movement follows paths from the
 * walk grid; timings are randomised per resident so nobody moves in step with anyone else.
 */
export class Npc {
  readonly sprite: Sprite;
  private readonly player: FramePlayer;
  private readonly anims = new Map<string, Texture[]>();
  pos: Point;
  private dir: Direction = 'down';
  private state: State;
  private routeIndex = 0;
  private routeStep = 1;
  private path: Point[] = [];
  private pathCells: Cell[] = [];
  private pathIndex = 0;
  private hidden = false;
  /** 0..1: fades out going into a shop and back in coming out. */
  private opacity = 1;
  /** False while the 'npcs' category is switched off. */
  private shown = true;
  private exiting = false;
  /** Frozen in place for a conversation. The route resumes from the same step afterwards. */
  private dialogueHold = false;
  /** Small personal offset so two people on one route do not tread the same pixel line. */
  private readonly offset: Point;
  private readonly idleFps: number;
  private readonly pace: number;

  constructor(
    readonly def: NpcDefinition,
    assets: AmbientAssets,
    parent: Container,
    private readonly world: NpcWorld,
  ) {
    const { random } = world;
    this.sprite = new Sprite();
    this.sprite.label = `npc:${def.id}`;
    this.sprite.eventMode = 'none';
    this.player = new FramePlayer(this.sprite);
    for (const name of this.animationNames()) {
      if (assets.has(name)) this.anims.set(name, assets.animation(name));
    }
    this.offset = {
      x: Math.round(between(random, [-2, 2])),
      y: Math.round(between(random, [-1, 2])),
    };
    this.idleFps = between(random, [1.6, 2.6]);
    this.pace = between(random, [0.9, 1.1]);
    this.routeIndex = Math.floor(random.next() * def.route.length);
    const start = def.route[this.routeIndex] ?? def.route[0];
    this.pos = start ? this.cellPos(start) : { x: 0, y: 0 };
    if (def.behavior === 'sit' && def.seat) {
      this.pos = { ...def.seat };
      this.state = { kind: 'sit', left: between(random, def.pause), reading: true };
    } else {
      this.state = this.arrive(start, between(random, [0.5, 3]));
    }
    this.dir = start?.facing ?? pick(random, DIRECTIONS);
    parent.addChild(this.sprite);
    this.draw(0);
  }

  get id(): string {
    return this.def.id;
  }

  /** Visible on the street (not inside a shop). */
  get present(): boolean {
    return !this.hidden;
  }

  get moving(): boolean {
    return this.state.kind === 'walk' && !this.dialogueHold;
  }

  get direction(): Direction {
    return this.dir;
  }

  /** Stops the route where they stand. A walking pose switches to idle; a seated pose stays. */
  holdDialogue(): void {
    this.dialogueHold = true;
  }

  setFacing(direction: Direction): void {
    this.dir = direction;
  }

  /** Continues the route that was in progress when the conversation started. */
  releaseDialogue(): void {
    this.dialogueHold = false;
  }

  setVisible(visible: boolean): void {
    this.shown = visible;
    this.sprite.visible = visible && this.opacity > 0;
  }

  update(dt: number): void {
    if (this.dialogueHold) {
      this.drawHeld(dt);
      return;
    }
    const s = this.state;
    switch (s.kind) {
      case 'sit':
        s.left -= dt;
        if (s.left <= 0) {
          const reading = !s.reading;
          this.state = {
            kind: 'sit',
            reading,
            left: reading
              ? between(this.world.random, this.def.pause)
              : between(this.world.random, [4, 8]),
          };
        }
        break;
      case 'pause':
        s.left -= dt;
        if (s.action === 'look-around') {
          s.lookIn -= dt;
          if (s.lookIn <= 0) {
            this.dir = pick(
              this.world.random,
              DIRECTIONS.filter((d) => d !== this.dir),
            );
            s.lookIn = between(this.world.random, [1.2, 2.6]);
          }
        }
        if (s.left <= 0) this.leave();
        break;
      case 'inside':
        s.left -= dt;
        if (s.left <= 0) {
          // step back out of the door onto the waypoint, then carry on
          this.hidden = false;
          this.dir = 'down';
          const waypoint = this.def.route[this.routeIndex];
          this.path = waypoint ? [this.cellPos(waypoint)] : [];
          this.pathCells = [];
          this.pathIndex = 0;
          this.exiting = true;
          this.state = { kind: 'walk' };
        }
        break;
      case 'blocked':
        s.left -= dt;
        if (!this.someoneAhead()) this.state = { kind: 'walk' };
        else if (s.left <= 0) this.turnBack();
        break;
      case 'wait-signal': {
        const seconds = (4 * TILE) / (this.def.speed * this.pace) + 1;
        if (this.world.signals.canWalk(s.crossing, seconds)) this.state = { kind: 'walk' };
        break;
      }
      case 'walk':
        this.walk(dt);
        break;
    }
    this.draw(dt);
  }

  destroy(): void {
    this.sprite.destroy();
  }

  // -- movement -------------------------------------------------------------------------------

  private walk(dt: number): void {
    const target = this.path[this.pathIndex];
    if (!target) {
      this.reachWaypoint();
      return;
    }
    // about to step onto a zebra crossing: wait for the green man
    const cell = this.pathCells[this.pathIndex];
    const here = this.currentCell();
    if (cell) {
      const crossing = this.world.grid.crossingAt(cell.col, cell.row) as CrossingId | null;
      if (crossing && !this.world.grid.crossingAt(here.col, here.row)) {
        const seconds = (4 * TILE) / (this.def.speed * this.pace) + 1;
        if (!this.world.signals.canWalk(crossing, seconds)) {
          this.state = { kind: 'wait-signal', crossing };
          this.dir = directionOf(target.x - this.pos.x, target.y - this.pos.y, this.dir);
          return;
        }
      }
    }
    if (this.someoneAhead()) {
      this.state = { kind: 'blocked', left: between(this.world.random, [1.5, 3]) };
      return;
    }
    // now and then stop for a moment (not on the road)
    if (
      this.def.midStopChance > 0 &&
      !this.world.grid.crossingAt(here.col, here.row) &&
      chance(this.world.random, this.def.midStopChance * dt)
    ) {
      this.state = {
        kind: 'pause',
        left: between(this.world.random, [1, 2.5]),
        action: chance(this.world.random, 0.5) ? 'look-around' : 'idle',
        lookIn: 0.6,
      };
      this.resumeAfterPause = true;
      return;
    }
    const dx = target.x - this.pos.x;
    const dy = target.y - this.pos.y;
    const dist = Math.hypot(dx, dy);
    const step = this.def.speed * this.pace * dt;
    this.dir = directionOf(dx, dy, this.dir);
    if (dist <= step) {
      this.pos = { ...target };
      this.pathIndex += 1;
    } else {
      this.pos = { x: this.pos.x + (dx / dist) * step, y: this.pos.y + (dy / dist) * step };
    }
  }

  /** Set by a mid-walk stop: after the pause, carry on along the same path. */
  private resumeAfterPause = false;

  private leave(): void {
    if (this.resumeAfterPause) {
      this.resumeAfterPause = false;
      this.state = { kind: 'walk' };
      return;
    }
    const { route, routeMode, turnBackChance } = this.def;
    if (route.length < 2) {
      this.state = this.arrive(route[0], between(this.world.random, this.def.pause));
      return;
    }
    if (chance(this.world.random, turnBackChance)) this.routeStep = -this.routeStep;
    let next = this.routeIndex + this.routeStep;
    if (next < 0 || next >= route.length) {
      if (routeMode === 'loop') next = (next + route.length) % route.length;
      else {
        this.routeStep = -this.routeStep;
        next = this.routeIndex + this.routeStep;
      }
    }
    this.goTo(next);
  }

  private goTo(index: number): void {
    const target = this.def.route[index];
    if (!target) return;
    const from = this.currentCell();
    const cells = this.world.grid.findPath(from, target);
    this.routeIndex = index;
    if (!cells || cells.length < 2) {
      this.state = this.arrive(target, between(this.world.random, this.def.pause));
      return;
    }
    this.pathCells = cells.slice(1);
    this.path = this.pathCells.map((c) => this.cellPos(c));
    this.pathIndex = 0;
    this.state = { kind: 'walk' };
  }

  private turnBack(): void {
    this.routeStep = -this.routeStep;
    const { route, routeMode } = this.def;
    let back = this.routeIndex + this.routeStep;
    if (back < 0 || back >= route.length) {
      back = routeMode === 'loop' ? (back + route.length) % route.length : this.routeIndex;
    }
    this.goTo(back);
  }

  private reachWaypoint(): void {
    if (this.exiting) {
      this.exiting = false;
      this.leave();
      return;
    }
    const waypoint = this.def.route[this.routeIndex];
    if (waypoint?.action === 'enter' && this.def.enters) {
      const door = this.world.doorOf(this.def.enters);
      if (door && Math.hypot(door.x - this.pos.x, door.y - this.pos.y) > 1.5) {
        // the last few steps up to the door itself
        this.path = [door];
        this.pathCells = [];
        this.pathIndex = 0;
        if (Math.hypot(door.x - this.pos.x, door.y - this.pos.y) < 24) return;
      }
      this.hidden = true;
      this.state = {
        kind: 'inside',
        left: between(this.world.random, waypoint.pause ?? this.def.pause),
      };
      return;
    }
    this.state = this.arrive(
      waypoint,
      between(this.world.random, waypoint?.pause ?? this.def.pause),
    );
  }

  private arrive(waypoint: Waypoint | undefined, seconds: number): State {
    if (waypoint?.facing) this.dir = waypoint.facing;
    const action = waypoint?.action === 'enter' ? 'idle' : (waypoint?.action ?? 'idle');
    if ((action === 'phone' || action === 'sweep') && !this.def.animations.includes(action)) {
      return { kind: 'pause', left: seconds, action: 'idle', lookIn: 0 };
    }
    if (action === 'phone' || action === 'sweep') this.dir = waypoint?.facing ?? 'down';
    return { kind: 'pause', left: seconds, action, lookIn: between(this.world.random, [0.8, 2]) };
  }

  /** Another resident within a step ahead in the walking direction. */
  private someoneAhead(): boolean {
    const target = this.path[this.pathIndex];
    if (!target) return false;
    const dx = target.x - this.pos.x;
    const dy = target.y - this.pos.y;
    const len = Math.hypot(dx, dy) || 1;
    for (const other of this.world.others()) {
      if (other === this || !other.present) continue;
      const ox = other.pos.x - this.pos.x;
      const oy = other.pos.y - this.pos.y;
      const along = (ox * dx + oy * dy) / len;
      const lateral = Math.abs(ox * dy - oy * dx) / len;
      if (along > 0 && along < 12 && lateral < 7) return true;
    }
    return false;
  }

  private currentCell(): Cell {
    return {
      col: Math.floor(this.pos.x / TILE),
      row: Math.floor((this.pos.y - FEET_Y + TILE / 2) / TILE),
    };
  }

  private cellPos(cell: Cell): Point {
    const p = cellPoint(cell);
    return { x: p.x + this.offset.x, y: p.y + this.offset.y };
  }

  // -- drawing --------------------------------------------------------------------------------

  private animationNames(): string[] {
    const sprite = this.def.sprite;
    const out: string[] = [];
    for (const d of DIRECTIONS) out.push(`${sprite}/idle-${d}`, `${sprite}/walk-${d}`);
    for (const extra of ['phone', 'sweep', 'sit-read', 'sit-rest']) out.push(`${sprite}/${extra}`);
    return out;
  }

  private anim(name: string): Texture[] | undefined {
    return this.anims.get(`${this.def.sprite}/${name}`);
  }

  private draw(dt: number): void {
    const s = this.state;
    let frames: Texture[] | undefined;
    let fps = this.idleFps;
    if (s.kind === 'walk') {
      frames = this.anim(`walk-${this.dir}`);
      fps = (this.def.speed * this.pace) / 3.6;
    } else if (s.kind === 'sit') {
      frames = this.anim(s.reading ? 'sit-read' : 'sit-rest');
      fps = 1.4;
    } else if (s.kind === 'pause' && (s.action === 'phone' || s.action === 'sweep')) {
      frames = this.anim(s.action);
      fps = s.action === 'sweep' ? 3.2 : 1.5;
    }
    frames ??= this.anim(`idle-${this.dir}`);
    if (frames) {
      this.player.play(frames, fps, { sync: s.kind === 'walk' });
      this.player.update(dt);
    }
    // through the shop door: a quick fade, never a pop
    const goal = this.hidden ? 0 : 1;
    this.opacity =
      goal > this.opacity ? Math.min(1, this.opacity + dt * 4) : Math.max(0, this.opacity - dt * 4);
    this.placeSprite();
  }

  /** Idle facing the hero, without advancing the route. A sitter keeps the bench pose. */
  private drawHeld(dt: number): void {
    if (this.state.kind !== 'sit') {
      const idle = this.anim(`idle-${this.dir}`);
      if (idle) {
        this.player.play(idle, this.idleFps);
        this.player.update(dt);
      }
    }
    this.placeSprite();
  }

  private placeSprite(): void {
    this.sprite.alpha = this.opacity;
    this.sprite.visible = this.shown && this.opacity > 0;
    this.sprite.position.set(Math.round(this.pos.x), Math.round(this.pos.y));
    const depth =
      this.def.behavior === 'sit' && this.def.seat ? this.def.seat.y + 4 : Math.round(this.pos.y);
    this.sprite.zIndex = depth + DEPTH_RANK.actor;
  }
}
