import { Sprite, type Container } from 'pixi.js';

import { DEPTH_RANK } from '@/features/game/engine/layers/world-layers';
import type { MapProp } from '@/features/game/world/map/tiled/map-data';

import type { AmbientAssets } from '../core/ambient-assets';
import type { Animated, Rect } from '../core/ambient-types';
import { CROSSINGS, TILE, type CrossingDef, type CrossingId } from '../dotori-dong-streets';

/** cars: green for traffic · amber: traffic must stop · walk: green man · clear: all red. */
export type SignalPhase = 'cars' | 'amber' | 'walk' | 'clear';

const AMBER = 2.5;
const CLEAR = 2;

/** The phase plan of one zebra crossing. Pure timing, no drawing. */
export class CrossingSignal {
  readonly id: CrossingId;
  private readonly cycle: number;

  constructor(private readonly def: CrossingDef) {
    this.id = def.id;
    this.cycle = def.carsSeconds + AMBER + def.walkSeconds + CLEAR;
  }

  phaseAt(time: number): { phase: SignalPhase; left: number } {
    const { carsSeconds, walkSeconds, offset } = this.def;
    let t = (((time + offset) % this.cycle) + this.cycle) % this.cycle;
    if (t < carsSeconds) return { phase: 'cars', left: carsSeconds - t };
    t -= carsSeconds;
    if (t < AMBER) return { phase: 'amber', left: AMBER - t };
    t -= AMBER;
    if (t < walkSeconds) return { phase: 'walk', left: walkSeconds - t };
    return { phase: 'clear', left: CLEAR - (t - walkSeconds) };
  }
}

/**
 * Signals at the three zebra crossings. Traffic and pedestrians ask it whether they may go;
 * it always runs (cars depend on it) while the lamp overlays are a switchable 'street'
 * animation.
 */
export class TrafficSignals {
  private readonly signals = new Map<CrossingId, CrossingSignal>(
    CROSSINGS.map((def) => [def.id, new CrossingSignal(def)]),
  );
  private time = 0;

  advance(dt: number): void {
    this.time += dt;
  }

  phase(id: CrossingId): { phase: SignalPhase; left: number } {
    const signal = this.signals.get(id);
    return signal ? signal.phaseAt(this.time) : { phase: 'cars', left: Infinity };
  }

  /** Must a car this far (px) before the stop line stop? Amber: stop if there is room. */
  carsMustStop(id: CrossingId, distanceToLine: number): boolean {
    const { phase } = this.phase(id);
    if (phase === 'cars') return false;
    if (phase === 'amber') return distanceToLine > 14;
    return true;
  }

  /** May a pedestrian step onto the crossing, needing about `seconds` to get across? */
  canWalk(id: CrossingId, seconds: number): boolean {
    const { phase, left } = this.phase(id);
    return phase === 'walk' && left > seconds;
  }
}

/** Lamps of the pedestrian signal heads: red man lit while cars go, green blinks at the end. */
export class SignalLamps implements Animated {
  readonly category = 'street' as const;
  readonly bounds?: Rect;
  private readonly heads: { crossing: CrossingId; red: Sprite; greenOff: Sprite }[] = [];

  constructor(
    parent: Container,
    assets: AmbientAssets,
    props: readonly MapProp[],
    private readonly signals: TrafficSignals,
  ) {
    for (const def of CROSSINGS) {
      for (const cell of def.signals) {
        const prop = props.find(
          (p) => p.name === 'ped_signal' && p.x === cell.col * TILE && p.y === cell.row * TILE,
        );
        if (!prop) continue;
        const red = new Sprite(assets.texture('fx/signal-red-on'));
        red.position.set(prop.x + 6, prop.y + 3);
        const greenOff = new Sprite(assets.texture('fx/signal-green-off'));
        greenOff.position.set(prop.x + 6, prop.y + 9);
        for (const s of [red, greenOff]) {
          s.zIndex = prop.depth + DEPTH_RANK.actor;
          s.eventMode = 'none';
          parent.addChild(s);
        }
        this.heads.push({ crossing: def.id, red, greenOff });
      }
    }
  }

  update(): void {
    for (const head of this.heads) {
      const { phase, left } = this.signals.phase(head.crossing);
      const walking = phase === 'walk';
      head.red.visible = !walking;
      // the green man blinks for the last three seconds
      const blinkOff = walking && left < 3 && Math.floor(left * 2.5) % 2 === 0;
      head.greenOff.visible = !walking || blinkOff;
    }
  }

  setEnabled(enabled: boolean): void {
    for (const head of this.heads) {
      head.red.visible = enabled;
      head.greenOff.visible = enabled;
    }
  }

  destroy(): void {
    for (const head of this.heads) {
      head.red.destroy();
      head.greenOff.destroy();
    }
    this.heads.length = 0;
  }
}
