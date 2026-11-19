import type { Application } from 'pixi.js';

/**
 * Keeps the renderer sized to its host element.
 *
 * Pixi's `resizeTo` only reacts to *window* resizes; the game viewport also changes size when
 * panels open or the layout switches breakpoints, so we observe the element itself.
 */
export class ViewportResizer {
  private readonly observer: ResizeObserver;
  private frame = 0;

  constructor(
    private readonly app: Application,
    private readonly host: HTMLElement,
    private readonly onResize: (width: number, height: number) => void,
  ) {
    this.observer = new ResizeObserver(() => {
      this.schedule();
    });
    this.observer.observe(host);
    this.resizeNow();
  }

  private schedule(): void {
    if (this.frame) return;
    this.frame = requestAnimationFrame(() => {
      this.frame = 0;
      this.resizeNow();
    });
  }

  resizeNow(): void {
    const width = Math.max(1, this.host.clientWidth);
    const height = Math.max(1, this.host.clientHeight);
    const { screen } = this.app.renderer;
    if (screen.width !== width || screen.height !== height) {
      this.app.renderer.resize(width, height);
    }
    this.onResize(width, height);
  }

  destroy(): void {
    if (this.frame) cancelAnimationFrame(this.frame);
    this.observer.disconnect();
  }
}
