import { getPinchState, wheelToZoomSteps } from './gestures';

describe('getPinchState', () => {
  it('returns the midpoint and distance of two pointers', () => {
    expect(getPinchState({ x: 0, y: 0 }, { x: 6, y: 8 })).toEqual({
      center: { x: 3, y: 4 },
      distance: 10,
    });
  });
});

describe('wheelToZoomSteps', () => {
  it('maps wheel direction to a single zoom step', () => {
    expect(wheelToZoomSteps(-120)).toBe(1);
    expect(wheelToZoomSteps(3)).toBe(-1);
    expect(wheelToZoomSteps(0)).toBe(0);
  });
});
