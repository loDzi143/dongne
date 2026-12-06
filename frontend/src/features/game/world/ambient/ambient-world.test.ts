import { DOTORI_DONG_MAP } from '@/features/game/world/map/dotori-dong';
import { CollisionGrid } from '@/features/game/world/map/tiled/map-data';

import { createWalkGrid } from './ambient-world';
import { CAT_DEFINITIONS } from './cats/cat-definitions';
import { type AMBIENT_CATEGORIES } from './core/ambient-types';
import { AnimationSystem } from './core/animation-system';
import type { Cell } from './core/walk-grid';
import { NPC_DEFINITIONS } from './npcs/npc-definitions';

const grid = createWalkGrid({ collision: CollisionGrid.fromMap(DOTORI_DONG_MAP.map) });

/** A path may wind round props, but not go round the block (or across the road for nothing). */
function expectDirectWay(from: Cell, to: Cell, label: string): void {
  const path = grid.findPath(from, to);
  expect(path, label).not.toBeNull();
  const straight = Math.abs(from.col - to.col) + Math.abs(from.row - to.row);
  expect(path?.length ?? 0, label).toBeLessThanOrEqual(straight * 1.6 + 6);
}

describe('Dotori-dong residents', () => {
  it('are ten, all ambient for now, with unique ids', () => {
    expect(NPC_DEFINITIONS).toHaveLength(10);
    expect(new Set(NPC_DEFINITIONS.map((d) => d.id)).size).toBe(10);
    expect(NPC_DEFINITIONS.every((d) => d.kind === 'ambient')).toBe(true);
  });

  it.each(NPC_DEFINITIONS.filter((d) => d.behavior !== 'sit').map((d) => [d.id, d] as const))(
    '%s walks a route on open ground with direct ways between stops',
    (_id, def) => {
      for (const w of def.route)
        expect(grid.isWalkable(w.col, w.row), `${def.id} ${String(w.col)},${String(w.row)}`).toBe(
          true,
        );
      const legs = def.route.map((w, i) => [w, def.route[(i + 1) % def.route.length]] as const);
      const used = def.routeMode === 'loop' ? legs : legs.slice(0, -1);
      for (const [a, b] of used)
        if (b) expectDirectWay(a, b, `${def.id} ${String(a.col)},${String(a.row)}`);
    },
  );

  it('only use the animations they have', () => {
    for (const def of NPC_DEFINITIONS) {
      for (const w of def.route) {
        if (w.action === 'phone' || w.action === 'sweep')
          expect(def.animations).toContain(w.action);
      }
      if (def.behavior === 'sit') expect(def.seat).toBeDefined();
    }
  });
});

describe('Dotori-dong cats', () => {
  it.each(CAT_DEFINITIONS.map((d) => [d.id, d] as const))(
    '%s rests on open ground near its spots',
    (_id, def) => {
      for (const s of def.spots) expect(grid.isWalkable(s.col, s.row)).toBe(true);
      for (const s of def.spots.slice(1)) {
        const first = def.spots[0];
        if (first) expectDirectWay(first, s, def.id);
      }
    },
  );
});

describe('AnimationSystem', () => {
  it('steps things once per frame, skips switched-off categories and off-screen visuals', () => {
    const system = new AnimationSystem();
    const calls: string[] = [];
    const make = (
      name: string,
      category: (typeof AMBIENT_CATEGORIES)[number],
      bounds?: { x: number; y: number; width: number; height: number },
    ) => ({
      category,
      bounds,
      enabled: true,
      update: () => calls.push(name),
      setEnabled(e: boolean) {
        this.enabled = e;
      },
      destroy: () => undefined,
    });
    const npc = system.add(make('npc', 'npcs'));
    system.add(make('tree', 'flora', { x: 500, y: 500, width: 16, height: 16 }));
    system.update(1 / 60, { x: 0, y: 0, width: 100, height: 100 });
    expect(calls).toEqual(['npc']);
    system.setEnabled('npcs', false);
    expect(npc.enabled).toBe(false);
    system.update(1 / 60, { x: 480, y: 480, width: 100, height: 100 });
    expect(calls).toEqual(['npc', 'tree']);
  });
});
