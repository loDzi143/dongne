import type { Point } from '@/features/game/types/game-types';

import { getPinchState, wheelToZoomSteps, type PinchState } from './gestures';

/** What the input layer asks the engine to do. Keeps input independent from the camera. */
export interface CameraIntents {
  pan(dx: number, dy: number): void;
  zoomSteps(steps: number, anchor: Point): void;
  /** Absolute zoom request from a pinch, relative to the zoom at gesture start. */
  pinch(scaleFactor: number, anchor: Point, gestureStartScale: number): void;
  currentScale(): number;
}

const KEY_PAN_STEP = 48;

/**
 * Mouse, touch, pen and keyboard input for the game canvas.
 * Uses Pointer Events so one code path serves every input type.
 */
export class PointerController {
  private readonly pointers = new Map<number, Point>();
  private pinchStart: (PinchState & { scale: number }) | null = null;
  private lastPinchCenter: Point | null = null;
  private readonly abort = new AbortController();

  constructor(
    private readonly element: HTMLElement,
    private readonly intents: CameraIntents,
  ) {
    const { signal } = this.abort;
    element.addEventListener('pointerdown', this.onPointerDown, { signal });
    element.addEventListener('pointermove', this.onPointerMove, { signal });
    element.addEventListener('pointerup', this.onPointerEnd, { signal });
    element.addEventListener('pointercancel', this.onPointerEnd, { signal });
    element.addEventListener('lostpointercapture', this.onPointerEnd, { signal });
    element.addEventListener('wheel', this.onWheel, { signal, passive: false });
    element.addEventListener('keydown', this.onKeyDown, { signal });
  }

  destroy(): void {
    this.abort.abort();
    this.pointers.clear();
  }

  private localPoint(event: PointerEvent | WheelEvent): Point {
    const rect = this.element.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  private readonly onPointerDown = (event: PointerEvent): void => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    this.element.setPointerCapture(event.pointerId);
    this.pointers.set(event.pointerId, this.localPoint(event));
    this.element.dataset.dragging = 'true';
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

    this.intents.pan(point.x - previous.x, point.y - previous.y);
  };

  private readonly onPointerEnd = (event: PointerEvent): void => {
    if (!this.pointers.delete(event.pointerId)) return;
    if (this.pointers.size === 0) delete this.element.dataset.dragging;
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
      case 'ArrowUp':
      case 'w':
        this.intents.pan(0, KEY_PAN_STEP);
        return true;
      case 'ArrowDown':
      case 's':
        this.intents.pan(0, -KEY_PAN_STEP);
        return true;
      case 'ArrowLeft':
      case 'a':
        this.intents.pan(KEY_PAN_STEP, 0);
        return true;
      case 'ArrowRight':
      case 'd':
        this.intents.pan(-KEY_PAN_STEP, 0);
        return true;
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
