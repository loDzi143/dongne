import {
  bubbleDuration,
  bubbleHead,
  bubbleSides,
  isNearBottom,
  panelUsesCompactKeyboard,
  resizeDialogueWidth,
} from './dialogue-layout';

describe('dialogue layout', () => {
  it('sticks to the bottom only when the reader is already there', () => {
    expect(isNearBottom({ scrollHeight: 400, scrollTop: 280, clientHeight: 100 })).toBe(true);
    expect(isNearBottom({ scrollHeight: 400, scrollTop: 40, clientHeight: 100 })).toBe(false);
  });

  it('gives a longer line a little more time on the map, then stops', () => {
    expect(bubbleDuration('좋아요')).toBeGreaterThan(5000);
    expect(bubbleDuration('좋아요')).toBeLessThan(bubbleDuration('좋아요'.repeat(40)));
    expect(bubbleDuration('가'.repeat(200))).toBe(9000);
  });

  it('narrows the conversation down to 350px and keeps it on the map', () => {
    expect(resizeDialogueWidth({ left: 40, width: 600 }, -400, 'right', 900)).toEqual({
      x: 40,
      width: 350,
    });
    expect(resizeDialogueWidth({ left: 40, width: 600 }, 400, 'left', 900)).toEqual({
      x: 290,
      width: 350,
    });
    expect(resizeDialogueWidth({ left: 40, width: 600 }, 500, 'right', 700)).toEqual({
      x: 40,
      width: 660,
    });
    // The right edge stays put, so the window can grow only until it meets the map.
    expect(resizeDialogueWidth({ left: 40, width: 200 }, -500, 'left', 700)).toEqual({
      x: 0,
      width: 240,
    });
    expect(resizeDialogueWidth({ left: 0, width: 320 }, -80, 'right', 320)).toEqual({
      x: 0,
      width: 320,
    });
  });

  it('uses the phone key size once the window is 450px or narrower', () => {
    expect(panelUsesCompactKeyboard(450)).toBe(true);
    expect(panelUsesCompactKeyboard(350)).toBe(true);
    expect(panelUsesCompactKeyboard(451)).toBe(false);
  });

  it('puts bubbles on the outer sides, each level with its own head', () => {
    expect(bubbleSides({ x: 200 }, { x: 230 })).toEqual({ player: 'left', partner: 'right' });
    expect(bubbleSides({ x: 240 }, { x: 180 })).toEqual({ player: 'right', partner: 'left' });
    expect(bubbleHead(210, 3)).toBe(168);
    // A neighbour standing higher on the screen (smaller feet Y) gets a higher bubble.
    expect(bubbleHead(150, 3)).toBeLessThan(bubbleHead(210, 3));
  });
});
