import { CROSSINGS, isRoad, TILE } from '../dotori-dong-streets';
import { Polyline } from './polyline';
import { FLEET, ROUTES } from './traffic-routes';
import { CrossingSignal, TrafficSignals } from './traffic-signals';
import { prepareRoute } from './vehicle';

describe('Polyline', () => {
  const line = new Polyline([
    { x: 0, y: 0 },
    { x: 10, y: 0 },
    { x: 10, y: 10 },
  ]);

  it('measures and walks along its points', () => {
    expect(line.length).toBe(20);
    expect(line.at(5)).toEqual({ x: 5, y: 0 });
    expect(line.at(15)).toEqual({ x: 10, y: 5 });
    expect(line.at(99)).toEqual({ x: 10, y: 10 });
    expect(line.heading(15)).toEqual({ x: 0, y: 1 });
  });

  it('carries on in a straight line past its ends when asked', () => {
    expect(line.at(-5, true)).toEqual({ x: -5, y: 0 });
    expect(line.at(25, true)).toEqual({ x: 10, y: 15 });
    expect(line.at(-5)).toEqual({ x: 0, y: 0 });
  });

  it('projects a point to its distance along the line', () => {
    expect(line.project({ x: 12, y: 4 })).toBeCloseTo(14);
  });
});

describe('traffic signals', () => {
  it('cycles cars → amber → walk → clear', () => {
    const def = CROSSINGS[0];
    if (!def) throw new Error('no crossing');
    const signal = new CrossingSignal({ ...def, offset: 0 });
    expect(signal.phaseAt(0).phase).toBe('cars');
    expect(signal.phaseAt(def.carsSeconds + 1).phase).toBe('amber');
    expect(signal.phaseAt(def.carsSeconds + 3).phase).toBe('walk');
    expect(signal.phaseAt(def.carsSeconds + 2.5 + def.walkSeconds + 1).phase).toBe('clear');
  });

  it('only lets pedestrians start when there is time to get across', () => {
    const signals = new TrafficSignals();
    let sawWalk = false;
    for (let t = 0; t < 60; t += 0.1) {
      signals.advance(0.1);
      const { phase, left } = signals.phase('west');
      if (signals.canWalk('west', 4)) {
        sawWalk = true;
        expect(phase).toBe('walk');
        expect(left).toBeGreaterThan(4);
      }
      // cars never have green while people may walk
      if (phase === 'walk') expect(signals.carsMustStop('west', 0)).toBe(true);
    }
    expect(sawWalk).toBe(true);
  });
});

describe('traffic routes', () => {
  it('start and end off the map', () => {
    const inside = (p: { x: number; y: number }) =>
      p.x >= 0 && p.y >= 0 && p.x <= 64 * TILE && p.y <= 48 * TILE;
    for (const route of ROUTES) {
      expect(inside(route.points[0] ?? { x: 0, y: 0 }), route.id).toBe(false);
      expect(inside(route.points.at(-1) ?? { x: 0, y: 0 }), route.id).toBe(false);
    }
  });

  it('keep cars on the carriageway (except bicycles in the alley)', () => {
    for (const route of ROUTES) {
      if (route.id.startsWith('alley')) continue;
      const path = new Polyline(route.points);
      for (let s = 0; s < path.length; s += 4) {
        const p = path.at(s);
        if (p.x < 0 || p.y < 0 || p.x >= 64 * TILE || p.y >= 48 * TILE) continue;
        expect(
          isRoad(Math.floor(p.x / TILE), Math.floor(p.y / TILE)),
          `${route.id} at ${String(s)}`,
        ).toBe(true);
      }
    }
  });

  it('put stop lines and stops in driving order', () => {
    for (const def of ROUTES) {
      const route = prepareRoute(def);
      for (const line of route.stopLines) {
        expect(line.s).toBeGreaterThan(0);
        expect(line.s).toBeLessThan(route.path.length);
      }
      const stops = route.stops.map((s) => s.s);
      expect([...stops].sort((a, b) => a - b)).toEqual(stops);
    }
  });

  it('give every fleet vehicle a known route', () => {
    const ids = new Set(ROUTES.map((r) => r.id));
    for (const entry of FLEET) for (const id of entry.routes) expect(ids.has(id)).toBe(true);
  });
});
