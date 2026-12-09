import { PointerController } from './pointer-controller';

function pointerEvent(type: string, x: number, y: number, pointerId = 1): Event {
  const event = new MouseEvent(type, { clientX: x, clientY: y, button: 0, bubbles: true });
  Object.defineProperty(event, 'pointerId', { value: pointerId });
  Object.defineProperty(event, 'pointerType', { value: 'mouse' });
  return event;
}

describe('PointerController', () => {
  it('emits click on a tap without drag and pans without click when dragged past threshold', () => {
    const el = document.createElement('div');
    el.setPointerCapture = () => undefined;
    el.getBoundingClientRect = () => ({ left: 10, top: 20, width: 400, height: 300 }) as DOMRect;

    const clicks: { x: number; y: number }[] = [];
    const pans: { dx: number; dy: number }[] = [];
    const controller = new PointerController(el, {
      pan: (dx, dy) => pans.push({ dx, dy }),
      zoomSteps: () => undefined,
      pinch: () => undefined,
      currentScale: () => 2,
      click: (p) => clicks.push(p),
    });

    // Clean click with 2 px jitter: fires click, no pan.
    el.dispatchEvent(pointerEvent('pointerdown', 110, 120));
    el.dispatchEvent(pointerEvent('pointermove', 112, 120));
    el.dispatchEvent(pointerEvent('pointerup', 112, 120));
    expect(clicks).toEqual([{ x: 102, y: 100 }]);
    expect(pans).toHaveLength(0);

    // Drag 20 px: fires pan, no click.
    el.dispatchEvent(pointerEvent('pointerdown', 110, 120));
    el.dispatchEvent(pointerEvent('pointermove', 130, 120));
    el.dispatchEvent(pointerEvent('pointerup', 130, 120));
    expect(clicks).toHaveLength(1);
    expect(pans.length).toBeGreaterThan(0);

    controller.destroy();
  });

  it('keeps +/- zoom keys active while leaving WASD/arrows to player movement', () => {
    const el = document.createElement('div');
    const zooms: number[] = [];
    const pans: number[] = [];
    const controller = new PointerController(el, {
      pan: () => pans.push(1),
      zoomSteps: (steps) => zooms.push(steps),
      pinch: () => undefined,
      currentScale: () => 2,
    });

    el.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp' }));
    el.dispatchEvent(new KeyboardEvent('keydown', { key: 'w' }));
    expect(pans).toHaveLength(0);

    el.dispatchEvent(new KeyboardEvent('keydown', { key: '+' }));
    el.dispatchEvent(new KeyboardEvent('keydown', { key: '-' }));
    expect(zooms).toEqual([1, -1]);

    controller.destroy();
  });

  it('reports a resting pointer and clears it when the pointer leaves', () => {
    const el = document.createElement('div');
    el.getBoundingClientRect = () => ({ left: 0, top: 0, width: 200, height: 100 }) as DOMRect;
    const hovers: ({ x: number; y: number } | null)[] = [];
    const controller = new PointerController(el, {
      pan: () => undefined,
      zoomSteps: () => undefined,
      pinch: () => undefined,
      currentScale: () => 1,
      hover: (point) => hovers.push(point),
    });

    el.dispatchEvent(pointerEvent('pointermove', 30, 40));
    el.dispatchEvent(new Event('pointerleave'));
    expect(hovers).toEqual([{ x: 30, y: 40 }, null]);

    controller.destroy();
  });
});
