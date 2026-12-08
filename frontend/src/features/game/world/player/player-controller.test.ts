import { CollisionGrid, type MapPlace } from '@/features/game/world/map/tiled/map-data';

import { PlayerController } from './player-controller';
import { PlayerNavigation } from './player-navigation';

function createSetup(plan: readonly string[] = ['......', '......', '......', '......']) {
  const rows = plan.length;
  const cols = plan[0]?.length ?? 0;
  const collision = new CollisionGrid(cols, rows);
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      if (plan[r]?.[c] === '#') collision.block(c, r);
    }
  }
  const nav = new PlayerNavigation({ collision });
  const spawn = nav.cellToWorld({ col: 1, row: 1 });
  const player = new PlayerController(nav, { spawn, speed: 50, facing: 'down' });
  return { nav, player, spawn };
}

describe('PlayerController', () => {
  it('normalizes diagonal input so speed matches cardinal movement', () => {
    const a = createSetup();
    a.player.setManualInput({ x: 1, y: 0 });
    a.player.update(0.04);
    const cardinalDist = Math.hypot(
      a.player.position.x - a.spawn.x,
      a.player.position.y - a.spawn.y,
    );

    const b = createSetup();
    b.player.setManualInput({ x: 1, y: 1 });
    b.player.update(0.04);
    const diagDist = Math.hypot(b.player.position.x - b.spawn.x, b.player.position.y - b.spawn.y);

    expect(diagDist).toBeCloseTo(cardinalDist, 4);
  });

  it('produces consistent distance across different frame rates (delta time)', () => {
    const highFps = createSetup();
    highFps.player.setManualInput({ x: 1, y: 0 });
    for (let i = 0; i < 60; i += 1) highFps.player.update(1 / 60);

    const lowFps = createSetup();
    lowFps.player.setManualInput({ x: 1, y: 0 });
    for (let i = 0; i < 30; i += 1) lowFps.player.update(1 / 30);

    expect(highFps.player.position.x).toBeCloseTo(lowFps.player.position.x, 2);
  });

  it('switches between walk and idle and preserves last facing direction on stop', () => {
    const { player } = createSetup();
    expect(player.animationState).toBe('idle');
    expect(player.direction).toBe('down');

    player.setManualInput({ x: 0, y: -1 });
    player.update(0.02);
    expect(player.animationState).toBe('walk');
    expect(player.direction).toBe('up');

    player.setManualInput({ x: 0, y: 0 });
    player.update(0.02);
    expect(player.animationState).toBe('idle');
    expect(player.direction).toBe('up');
  });

  it('walks automatically to a clicked point, clears destination on arrival, and replaces target on new click', () => {
    const { nav, player } = createSetup();
    const first = nav.cellToWorld({ col: 4, row: 1 });
    const second = nav.cellToWorld({ col: 1, row: 3 });

    expect(player.moveToPoint(first)).toBe(true);
    expect(player.activeDestination).toEqual(first);
    player.update(0.04);
    expect(player.animationState).toBe('walk');

    // Replace active destination mid-walk.
    expect(player.moveToPoint(second)).toBe(true);
    expect(player.activeDestination).toEqual(second);

    for (let i = 0; i < 120; i += 1) player.update(1 / 60);
    expect(player.activeDestination).toBeNull();
    expect(player.animationState).toBe('idle');
    expect(Math.hypot(player.position.x - second.x, player.position.y - second.y)).toBeLessThan(1);
  });

  it('cancels automatic movement immediately when manual input begins', () => {
    const { nav, player } = createSetup();
    const target = nav.cellToWorld({ col: 4, row: 2 });
    expect(player.moveToPoint(target)).toBe(true);
    expect(player.isAutoMoving).toBe(true);

    player.setManualInput({ x: -1, y: 0 });
    expect(player.isAutoMoving).toBe(false);
    expect(player.activeDestination).toBeNull();
  });

  it('fires interaction callback and turns toward the object upon arriving at a place door', () => {
    const { nav, player } = createSetup();
    const place: MapPlace = {
      id: 'cafe',
      label: '카페',
      labelEn: 'Cafe',
      kind: 'cafe',
      bounds: { x: 32, y: 0, width: 32, height: 16 },
      door: { x: 40, y: 16 },
      labelAnchor: { x: 48, y: 0 },
    };
    const arrived: string[] = [];
    player.onInteraction((target) => {
      if (target.kind === 'place') arrived.push(target.place.id);
    });

    const standPoint = nav.cellToWorld({ col: 2, row: 1 });
    expect(player.moveToPoint(standPoint, { kind: 'place', place })).toBe(true);
    for (let i = 0; i < 60; i += 1) player.update(1 / 60);

    expect(arrived).toEqual(['cafe']);
    expect(player.direction).toBe('up');
  });

  it('blocks manual and automatic movement while locked during a location transition', () => {
    const { nav, player, spawn } = createSetup();
    const target = nav.cellToWorld({ col: 4, row: 1 });

    player.setLocked(true);
    expect(player.isLocked).toBe(true);
    expect(player.moveToPoint(target)).toBe(false);

    player.setManualInput({ x: 1, y: 0 });
    player.update(0.05);
    expect(player.position).toEqual(spawn);
    expect(player.animationState).toBe('idle');

    player.setLocked(false);
    expect(player.moveToPoint(target)).toBe(true);
  });

  it('transfers cleanly to a new navigation map with spawn position and facing', () => {
    const { player } = createSetup();
    const interior = createSetup(['####', '#..#', '#..#', '####']);
    const interiorSpawn = interior.nav.cellToWorld({ col: 1, row: 2 });

    player.transfer(interior.nav, { spawn: interiorSpawn, facing: 'up' });
    expect(player.position).toEqual(interiorSpawn);
    expect(player.direction).toBe('up');
    expect(player.isAutoMoving).toBe(false);
    expect(player.animationState).toBe('idle');
  });
});
