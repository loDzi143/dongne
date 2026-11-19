import { pixelMapToPath } from './pixel-icon-shapes';

describe('pixelMapToPath', () => {
  it('merges horizontal runs into rectangles', () => {
    expect(pixelMapToPath(['.##.', '#..#'])).toBe('M1 0h2v1h-2zM0 1h1v1h-1zM3 1h1v1h-1z');
  });

  it('returns an empty path for an empty map', () => {
    expect(pixelMapToPath(['....'])).toBe('');
  });
});
