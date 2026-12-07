import type { Application } from 'pixi.js';

import { ViewportResizer } from './viewport-resizer';

describe('ViewportResizer', () => {
  const originalObserver = globalThis.ResizeObserver;

  beforeEach(() => {
    class NoopObserver {
      observe(): void {}
      disconnect(): void {}
    }
    globalThis.ResizeObserver = NoopObserver as unknown as typeof ResizeObserver;
  });

  afterEach(() => {
    globalThis.ResizeObserver = originalObserver;
  });

  function hostOf(width: number, height: number): HTMLElement {
    const host = document.createElement('div');
    Object.defineProperty(host, 'clientWidth', { get: () => width });
    Object.defineProperty(host, 'clientHeight', { get: () => height });
    return host;
  }

  it('redraws after a resize, because resizing clears the canvas', () => {
    const screen = { width: 0, height: 0 };
    const resize = vi.fn((width: number, height: number) => {
      screen.width = width;
      screen.height = height;
    });
    const render = vi.fn();
    const app = {
      renderer: { screen, resize },
      render,
    } as unknown as Application;
    const onResize = vi.fn();

    const resizer = new ViewportResizer(app, hostOf(640, 480), onResize);

    expect(resize).toHaveBeenCalledWith(640, 480);
    expect(onResize).toHaveBeenCalledWith(640, 480);
    expect(render).toHaveBeenCalledTimes(1);
    // The scene must be updated before the redraw, or the cleared frame is what gets drawn.
    expect(onResize).toHaveBeenCalledBefore(render);

    resizer.resizeNow();
    expect(render).toHaveBeenCalledTimes(1);

    resizer.destroy();
  });
});
