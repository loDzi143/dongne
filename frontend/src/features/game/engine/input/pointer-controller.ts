import type { Point } from '@/features/game/types/game-types';

import { getPinchState, wheelToZoomSteps, type PinchState } from './gestures';

/** What the input layer asks the engine to do. Keeps input independent from the camera. */
export interface CameraIntents {
  pan(dx: number, dy: number): void;
  zoomSteps(steps: number, anchor: Point): void;
  /** Absolute zoom request from a pinch, relative to the zoom at gesture start. */
  pinch(scaleFactor: number, anchor: Point, gestureStartScale: number): void;
  currentScale(): number;
  /** A clean single-pointer tap/click on the canvas (local CSS px), when no drag occurred. */
  click?(point: Point): void;
  /** Pointer resting on the canvas. Null when it leaves. Not fired while dragging. */
  hover?(point: Point | null): void;
}

/** Movement (CSS px) before a single pointer press turns from a click/tap into a map drag. */
const DRAG_THRESHOLD = 6;

/**
 * Mouse, touch, pen and zoom-key input for the game canvas.
 * Uses Pointer Events so one code path serves every input type.
 */
export class PointerController {
  private readonly pointers = new Map<number, Point>();
  private pinchStart: (PinchState & { scale: number }) | null = null;
  private lastPinchCenter: Point | null = null;
  private tapOrigin: { pointerId: number; point: Point } | null = null;
  private dragged = false;
  private readonly abort = new AbortController();

  constructor(
    private readonly element: HTMLElement,
    private readonly intents: CameraIntents,
  ) {
    const { signal } = this.abort;
    element.addEventListener('pointerdown', this.onPointerDown, { signal });
    element.addEventListener('pointermove', this.onPointerMove, { signal });
    element.addEventListener('pointermove', this.onHoverMove, { signal });
    element.addEventListener('pointerleave', this.onHoverLeave, { signal });
    element.addEventListener('pointerup', this.onPointerUp, { signal });
    element.addEventListener('pointercancel', this.onPointerCancel, { signal });
    element.addEventListener('lostpointercapture', this.onPointerCancel, { signal });
    element.addEventListener('wheel', this.onWheel, { signal, passive: false });
    element.addEventListener('keydown', this.onKeyDown, { signal });
  }

  destroy(): void {
    this.abort.abort();
    this.pointers.clear();
    this.tapOrigin = null;
  }

  private localPoint(event: PointerEvent | WheelEvent): Point {
    const rect = this.element.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  private readonly onHoverMove = (event: PointerEvent): void => {
    if (this.pointers.size > 0 || event.pointerType === 'touch') return;
    this.intents.hover?.(this.localPoint(event));
  };

  private readonly onHoverLeave = (): void => {
    this.intents.hover?.(null);
  };

  private readonly onPointerDown = (event: PointerEvent): void => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    this.element.setPointerCapture(event.pointerId);
    const point = this.localPoint(event);
    this.pointers.set(event.pointerId, point);
    if (this.pointers.size === 1) {
      this.tapOrigin = { pointerId: event.pointerId, point };
      this.dragged = false;
    } else {
      // Multi-touch gesture (pinch): never emit a click on release.
      this.tapOrigin = null;
      this.dragged = true;
      this.element.dataset.dragging = 'true';
    }
    this.resetPinch();
  };

  private readonly onPointerMove = (event: PointerEvent): void => {
    const previous = this.pointers.get(event.pointerId);
    if (!previous) return;
    const point = this.localPoint(event);
    this.pointers.set(event.pointerId, point);

    const [first, second] = [...this.pointers.values()];
    if (first && second && this.pinchStart) {
      const pinch = getPinchState(first, second);
      if (this.lastPinchCenter) {
        this.intents.pan(
          pinch.center.x - this.lastPinchCenter.x,
          pinch.center.y - this.lastPinchCenter.y,
        );
      }
      this.lastPinchCenter = pinch.center;
      if (this.pinchStart.distance > 0) {
        this.intents.pinch(
          pinch.distance / this.pinchStart.distance,
          pinch.center,
          this.pinchStart.scale,
        );
      }
      return;
    }

    if (!this.dragged && this.tapOrigin?.pointerId === event.pointerId) {
      const origin = this.tapOrigin;
      const moved = Math.hypot(point.x - origin.point.x, point.y - origin.point.y);
      if (moved < DRAG_THRESHOLD) return;
      this.dragged = true;
      this.element.dataset.dragging = 'true';
      // Pan from the original press point so there is no sudden jump past the threshold.
      this.intents.pan(point.x - origin.point.x, point.y - origin.point.y);
      return;
    }

    this.intents.pan(point.x - previous.x, point.y - previous.y);
  };

  private readonly onPointerUp = (event: PointerEvent): void => {
    const wasTap =
      !this.dragged &&
      this.tapOrigin !== null &&
      this.tapOrigin.pointerId === event.pointerId &&
      this.pointers.size === 1;
    const point = this.localPoint(event);
    if (!this.pointers.delete(event.pointerId)) return;
    if (this.pointers.size === 0) {
      delete this.element.dataset.dragging;
      this.tapOrigin = null;
      this.dragged = false;
    }
    this.resetPinch();
    if (wasTap) {
      this.intents.click?.(point);
    }
  };

  private readonly onPointerCancel = (event: PointerEvent): void => {
    if (!this.pointers.delete(event.pointerId)) return;
    if (this.pointers.size === 0) {
      delete this.element.dataset.dragging;
      this.tapOrigin = null;
      this.dragged = false;
    }
    this.resetPinch();
  };

  private resetPinch(): void {
    const [first, second] = [...this.pointers.values()];
    if (first && second) {
      this.pinchStart = { ...getPinchState(first, second), scale: this.intents.currentScale() };
      this.lastPinchCenter = this.pinchStart.center;
    } else {
      this.pinchStart = null;
      this.lastPinchCenter = null;
    }
  }

  private readonly onWheel = (event: WheelEvent): void => {
    event.preventDefault();
    const steps = wheelToZoomSteps(event.deltaY);
    if (steps !== 0) this.intents.zoomSteps(steps, this.localPoint(event));
  };

  private readonly onKeyDown = (event: KeyboardEvent): void => {
    const center = { x: this.element.clientWidth / 2, y: this.element.clientHeight / 2 };
    const handled = this.handleKey(event.key, center);
    if (handled) event.preventDefault();
  };

  private handleKey(key: string, center: Point): boolean {
    switch (key) {
      case '+':
      case '=':
        this.intents.zoomSteps(1, center);
        return true;
      case '-':
      case '_':
        this.intents.zoomSteps(-1, center);
        return true;
      default:
        return false;
    }
  }
}
