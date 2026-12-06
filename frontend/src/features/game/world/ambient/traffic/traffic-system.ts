import type { Container } from 'pixi.js';

import type { AmbientAssets } from '../core/ambient-assets';
import { intersects, type Animated, type FrameContext } from '../core/ambient-types';
import { between, pick, type Random } from '../core/random';
import { CONFLICTS, FLEET, MAX_MOTOR_VEHICLES, ROUTES, type FleetEntry } from './traffic-routes';
import type { TrafficSignals } from './traffic-signals';
import { prepareRoute, Vehicle, type PreparedRoute } from './vehicle';

const ACCEL = 38;
const BRAKE = 110;
/** How far ahead a driver looks for the car in front, stop lines and the junction. */
const LOOKAHEAD = 90;
/** How strongly the remaining distance limits speed: v <= k * distance (a smooth stop). */
const APPROACH = 1.4;

interface FleetSlot {
  entry: FleetEntry;
  vehicle: Vehicle;
  /** Seconds until the next trip. */
  wait: number;
}

/**
 * Traffic of the district: every vehicle in the fleet, driven along its routes.
 *
 * Drivers keep their distance to whatever is ahead in their lane, stop at red signals and at
 * planned stops (bus stop, hotel, deliveries) and only enter the junction box when no crossing
 * movement is in it. Vehicles are reused between trips, and trips start at random intervals.
 */
export class TrafficSystem implements Animated {
  readonly category = 'traffic' as const;
  private readonly slots: FleetSlot[];
  private readonly routes = new Map<string, PreparedRoute>();
  private visible = true;

  constructor(
    parent: Container,
    assets: AmbientAssets,
    private readonly signals: TrafficSignals,
    private readonly random: Random,
  ) {
    for (const def of ROUTES) this.routes.set(def.id, prepareRoute(def));
    this.slots = FLEET.map((entry) => ({
      entry,
      vehicle: new Vehicle(entry.type, assets, parent),
      wait: between(random, [0, entry.every[1] * 0.6]),
    }));
  }

  /** Runs the streets for a while without drawing, so the town opens mid-day, not empty. */
  prewarm(seconds: number, step = 0.1): void {
    for (let t = 0; t < seconds; t += step) {
      this.signals.advance(step);
      this.simulate(step, null);
    }
  }

  get activeVehicles(): readonly Vehicle[] {
    return this.slots.filter((s) => s.vehicle.active).map((s) => s.vehicle);
  }

  update(ctx: FrameContext): void {
    this.simulate(ctx.dt, ctx);
  }

  setEnabled(enabled: boolean): void {
    this.visible = enabled;
    for (const { vehicle } of this.slots) if (!enabled) vehicle.sprite.visible = false;
  }

  destroy(): void {
    for (const { vehicle } of this.slots) vehicle.destroy();
    this.slots.length = 0;
  }

  private simulate(dt: number, ctx: FrameContext | null): void {
    this.spawn(dt);
    const active = this.slots.filter((s) => s.vehicle.active).map((s) => s.vehicle);
    for (const vehicle of active) this.drive(vehicle, active, dt);
    for (const vehicle of active) {
      const route = vehicle.route;
      if (!route) continue;
      const onScreen =
        ctx === null
          ? false
          : intersects(
              { x: vehicle.pos.x - 30, y: vehicle.pos.y - 30, width: 60, height: 40 },
              ctx.view,
            );
      vehicle.advance(dt, this.visible && onScreen);
      if (vehicle.s - vehicle.halfLength > route.path.length) vehicle.finish();
    }
  }

  private spawn(dt: number): void {
    let motor = this.slots.filter((s) => s.vehicle.active && !isBike(s.entry)).length;
    for (const slot of this.slots) {
      if (slot.vehicle.active) continue;
      slot.wait -= dt;
      if (slot.wait > 0) continue;
      const route = this.routes.get(pick(this.random, slot.entry.routes));
      if (!route) continue;
      if (!isBike(slot.entry) && motor >= MAX_MOTOR_VEHICLES) {
        slot.wait = 2;
        continue;
      }
      // wait while the entry is occupied by someone else
      const start = route.path.at(0);
      const blocked = this.slots.some(
        (o) =>
          o.vehicle.active &&
          Math.hypot(o.vehicle.pos.x - start.x, o.vehicle.pos.y - start.y) <
            slot.entry.type.length + o.vehicle.type.length,
      );
      if (blocked) {
        slot.wait = 1.5;
        continue;
      }
      slot.vehicle.start(route, between(this.random, [0.88, 1.1]));
      slot.wait = between(this.random, slot.entry.every);
      if (!isBike(slot.entry)) motor += 1;
    }
  }

  private drive(me: Vehicle, all: readonly Vehicle[], dt: number): void {
    const route = me.route;
    if (!route) return;
    const cruise = me.type.speed * me.pace;
    let target = cruise;

    // 1. a planned stop: pull up, wait, go on
    const stop = route.stops[me.nextStop];
    if (stop) {
      const toStop = stop.s - me.s;
      if (me.dwell > 0) {
        me.dwell -= dt;
        me.v = 0;
        me.atStop(dt);
        if (me.dwell <= 0) {
          me.nextStop += 1;
          me.leaveStop();
        }
        return;
      }
      if (toStop <= 1 && me.v < 6) {
        me.dwell = between(this.random, stop.dwell);
        me.dwellTotal = me.dwell;
        me.v = 0;
        return;
      }
      if (toStop > 0 && toStop < LOOKAHEAD) target = Math.min(target, 3 + toStop * APPROACH * 0.8);
    }

    // 2. red light ahead
    for (const line of route.stopLines) {
      const toLine = line.s - me.front;
      if (toLine < -2 || toLine > LOOKAHEAD) continue;
      if (this.signals.carsMustStop(line.crossing, toLine)) {
        target = Math.min(target, Math.max(0, toLine - 1) * APPROACH);
      }
    }

    // 3. the junction box: wait outside while a crossing movement is inside
    const box = route.junction;
    if (box && route.movement) {
      if (me.holdsJunction && me.s - me.halfLength > box.exit) me.holdsJunction = false;
      const toBox = box.enter - me.front;
      if (!me.holdsJunction && toBox > -4 && toBox < 40) {
        const conflicts = CONFLICTS[route.movement];
        const busy = all.some(
          (o) =>
            o !== me &&
            o.holdsJunction &&
            o.route?.movement &&
            conflicts.includes(o.route.movement),
        );
        if (busy) target = Math.min(target, Math.max(0, toBox - 2) * APPROACH);
        else if (toBox < 24) me.holdsJunction = true;
      }
    }

    // 4. keep a distance to whatever is ahead in my lane
    for (const other of all) {
      if (other === me) continue;
      const dx = other.pos.x - me.pos.x;
      const dy = other.pos.y - me.pos.y;
      const along = dx * me.heading.x + dy * me.heading.y;
      if (along <= 0 || along > LOOKAHEAD + other.type.length) continue;
      const lateral = Math.abs(dx * me.heading.y - dy * me.heading.x);
      if (lateral > 11) continue;
      const gap = along - me.halfLength - other.halfLength - me.type.gap;
      target = Math.min(target, Math.max(0, gap) * APPROACH + (gap > 0 ? other.v * 0.5 : 0));
    }

    // smooth acceleration, firmer braking
    if (target > me.v) me.v = Math.min(target, me.v + ACCEL * dt);
    else me.v = Math.max(target, me.v - BRAKE * dt);
  }
}

function isBike(entry: FleetEntry): boolean {
  return entry.type.id.startsWith('bike');
}
