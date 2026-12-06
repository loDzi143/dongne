import { Sprite, type Container, type Texture } from 'pixi.js';

import { DEPTH_RANK } from '@/features/game/engine/layers/world-layers';
import type { Point } from '@/features/game/types/game-types';

import type { AmbientAssets } from '../core/ambient-assets';
import { FramePlayer } from '../core/frame-player';
import type { CrossingId } from '../dotori-dong-streets';
import { Polyline } from './polyline';
import type { Movement, StopKind, TrafficRouteDef } from './traffic-routes';
import type { VehicleType } from './vehicle-types';

/** A route measured once for a vehicle: every marker turned into a distance along the path. */
export interface PreparedRoute {
  def: TrafficRouteDef;
  path: Polyline;
  movement?: Movement;
  junction?: { enter: number; exit: number };
  stopLines: { s: number; crossing: CrossingId }[];
  stops: { s: number; kind: StopKind; dwell: readonly [number, number] }[];
}

export function prepareRoute(def: TrafficRouteDef): PreparedRoute {
  const path = new Polyline(def.points);
  return {
    def,
    path,
    movement: def.movement,
    junction: def.junction && {
      enter: path.project(def.junction.enter),
      exit: path.project(def.junction.exit),
    },
    stopLines: (def.stopLines ?? []).map((l) => ({ s: path.project(l.at), crossing: l.crossing })),
    stops: (def.stops ?? []).map((st) => ({
      s: path.project(st.at),
      kind: st.kind,
      dwell: st.dwell,
    })),
  };
}

type View = 'side' | 'down' | 'up';

/**
 * One vehicle of the fleet. Its sprite is created once and reused trip after trip; between
 * trips it is hidden. Motion (where to be, how fast) is decided by the TrafficSystem; this class
 * keeps its state and draws it: the view for its heading, turning wheels, bus doors.
 */
export class Vehicle {
  readonly sprite: Sprite;
  private readonly player: FramePlayer;
  private readonly views: Record<View, Texture[]>;
  private readonly doorFrames: Texture[] | null;
  active = false;
  route: PreparedRoute | null = null;
  /** Distance of the vehicle's middle along the route, px. */
  s = 0;
  /** Current speed, px/s. */
  v = 0;
  /** Personal pace, so two sedans never drive in lockstep. */
  pace = 1;
  nextStop = 0;
  dwell = 0;
  dwellTotal = 0;
  holdsJunction = false;
  /** Seconds a bus has been at its stop, for the door animation. */
  private stopTime = 0;
  private odometer = 0;
  /**
   * How far below the wheel line the sprite stands: 0 side-on, 6 seen from the front or back.
   * Eased by the distance driven, so a turn never makes the sprite hop.
   */
  private drop = 0;
  pos: Point = { x: 0, y: 0 };
  heading: Point = { x: 1, y: 0 };

  constructor(
    readonly type: VehicleType,
    assets: AmbientAssets,
    parent: Container,
  ) {
    const side = assets.animation(`${type.sprite}/side`);
    this.views = {
      side,
      down: type.turns ? assets.animation(`${type.sprite}/down`) : side,
      up: type.turns ? assets.animation(`${type.sprite}/up`) : side,
    };
    this.doorFrames = type.doors ? assets.animation(`${type.sprite}/doors`) : null;
    this.sprite = new Sprite();
    this.sprite.label = `vehicle:${type.id}`;
    this.sprite.eventMode = 'none';
    this.sprite.visible = false;
    this.player = new FramePlayer(this.sprite);
    this.player.show(side, 0);
    parent.addChild(this.sprite);
  }

  get halfLength(): number {
    return this.type.length / 2;
  }

  /** Front bumper's distance along the route. */
  get front(): number {
    return this.s + this.halfLength;
  }

  start(route: PreparedRoute, pace: number): void {
    this.route = route;
    this.active = true;
    this.s = -this.halfLength;
    this.v = this.type.speed * pace * 0.8;
    this.pace = pace;
    this.nextStop = 0;
    this.dwell = 0;
    this.stopTime = 0;
    this.holdsJunction = false;
    this.drop = -1;
    this.place();
  }

  finish(): void {
    this.active = false;
    this.route = null;
    this.holdsJunction = false;
    this.sprite.visible = false;
  }

  /** Moves along the route by the current speed and redraws. */
  advance(dt: number, visible: boolean): void {
    const step = this.v * dt;
    this.s += step;
    this.odometer += step;
    this.place(step);
    this.sprite.visible = visible;
  }

  /** Called every frame while standing at a planned stop. */
  atStop(dt: number): void {
    this.stopTime += dt;
    if (!this.doorFrames) return;
    // doors open over the first half second, close over the last
    const opening = Math.min(1, this.stopTime / 0.5);
    const closing = Math.min(1, Math.max(0, (this.dwellTotal - this.stopTime) / 0.5));
    const t = Math.min(opening, closing);
    this.player.show(this.doorFrames, Math.round(t * (this.doorFrames.length - 1)));
  }

  leaveStop(): void {
    this.stopTime = 0;
  }

  private place(step = 0): void {
    const route = this.route;
    if (!route) return;
    // entering and leaving, the vehicle keeps driving straight past the ends of its route
    this.pos = route.path.at(this.s, true);
    this.heading = route.path.heading(this.s);
    const { x: hx, y: hy } = this.heading;
    const view: View =
      Math.abs(hx) >= Math.abs(hy) || !this.type.turns ? 'side' : hy > 0 ? 'down' : 'up';
    if (this.stopTime === 0 || !this.doorFrames) {
      const frames = this.views[view];
      this.player.show(frames, Math.floor(this.odometer / this.type.pxPerFrame));
    }
    // front and back views stand a little below the wheel line so the turn reads as one motion
    const target = view === 'side' ? 0 : 6;
    if (this.drop < 0) this.drop = target;
    else if (this.drop < target) this.drop = Math.min(target, this.drop + step);
    else this.drop = Math.max(target, this.drop - step);
    const bottom = this.pos.y + this.drop;
    this.sprite.position.set(Math.round(this.pos.x), Math.round(bottom));
    this.sprite.scale.x = view === 'side' && hx < 0 ? -1 : 1;
    this.sprite.zIndex = Math.round(bottom) + DEPTH_RANK.actor;
  }

  destroy(): void {
    this.sprite.destroy();
  }
}
