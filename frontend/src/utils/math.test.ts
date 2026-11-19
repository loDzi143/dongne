import { clamp, snapToDevicePixel } from './math';

describe('clamp', () => {
  it('keeps values inside the range', () => {
    expect(clamp(5, 0, 10)).toBe(5);
    expect(clamp(-1, 0, 10)).toBe(0);
    expect(clamp(11, 0, 10)).toBe(10);
  });

  it('returns the midpoint when the range is inverted', () => {
    expect(clamp(3, 10, 0)).toBe(5);
  });
});

describe('snapToDevicePixel', () => {
  it('snaps to the device pixel grid', () => {
    expect(snapToDevicePixel(10.3, 1)).toBe(10);
    expect(snapToDevicePixel(10.3, 2)).toBe(10.5);
  });
});
