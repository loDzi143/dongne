import { WalkGrid } from './walk-grid';

// . open   # blocked   R road   X crossing
const PLAN = ['.....', '.#...', 'RRXRR', '.....'];

function grid(): WalkGrid {
  return new WalkGrid({
    cols: 5,
    rows: 4,
    isBlocked: (c, r) => PLAN[r]?.[c] === '#',
    isRoad: (c, r) => ['R', 'X'].includes(PLAN[r]?.[c] ?? ''),
    crossingAt: (c, r) => (PLAN[r]?.[c] === 'X' ? 'zebra' : null),
  });
}

describe('WalkGrid', () => {
  it('keeps people off buildings and the carriageway but lets them use crossings', () => {
    const g = grid();
    expect(g.isWalkable(1, 1)).toBe(false);
    expect(g.isWalkable(0, 2)).toBe(false);
    expect(g.isWalkable(2, 2)).toBe(true);
    expect(g.crossingAt(2, 2)).toBe('zebra');
    expect(g.isWalkable(-1, 0)).toBe(false);
  });

  it('finds a way across the road only over the crossing', () => {
    const path = grid().findPath({ col: 0, row: 0 }, { col: 0, row: 3 });
    expect(path).not.toBeNull();
    expect(path?.some((c) => c.col === 2 && c.row === 2)).toBe(true);
    expect(path?.every((c) => PLAN[c.row]?.[c.col] !== 'R')).toBe(true);
  });

  it('never squeezes diagonally between two blocked cells', () => {
    const path = grid().findPath({ col: 0, row: 0 }, { col: 3, row: 1 }) ?? [];
    for (let i = 1; i < path.length; i += 1) {
      const a = path[i - 1];
      const b = path[i];
      if (!a || !b || a.col === b.col || a.row === b.row) continue;
      const sideA = PLAN[a.row]?.[b.col] ?? '#';
      const sideB = PLAN[b.row]?.[a.col] ?? '#';
      expect(sideA !== '.' && sideA !== 'X' && sideB !== '.' && sideB !== 'X').toBe(false);
    }
  });

  it('returns null when there is no way', () => {
    expect(grid().findPath({ col: 0, row: 0 }, { col: 1, row: 1 })).toBeNull();
  });
});
