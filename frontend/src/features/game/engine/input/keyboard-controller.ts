import type { Point } from '@/features/game/types/game-types';

type MoveAxisKey = 'up' | 'down' | 'left' | 'right';

/**
 * Physical key codes so WASD works identically on Latin, Cyrillic (ЙЦУКЕН) and Hangul layouts.
 */
const CODE_TO_DIR: Readonly<Record<string, MoveAxisKey>> = {
  KeyW: 'up',
  ArrowUp: 'up',
  KeyS: 'down',
  ArrowDown: 'down',
  KeyA: 'left',
  ArrowLeft: 'left',
  KeyD: 'right',
  ArrowRight: 'right',
};

const ARROW_CODES = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);

/**
 * Returns true when keyboard events belong to a form field or interactive ARIA widget where
 * WASD / arrow keys must not be hijacked for character movement.
 */
export function isTextOrWidgetTarget(target: EventTarget | null): boolean {
  if (!target || typeof target !== 'object') return false;
  const el = target as Partial<HTMLElement>;
  const tag = el.tagName?.toUpperCase();
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (el.isContentEditable) return true;
  if (typeof el.getAttribute === 'function') {
    const role = el.getAttribute('role');
    if (role === 'textbox' || role === 'searchbox' || role === 'combobox' || role === 'slider') {
      return true;
    }
  }
  if (typeof el.closest === 'function') {
    if (el.closest('[contenteditable="true"], [role="tablist"], [role="radiogroup"]')) {
      return true;
    }
  }
  return false;
}

/**
 * Tracks held WASD and arrow keys and produces a normalized 2D movement vector.
 * Releases all keys on window blur or tab hide so movement never gets stuck.
 */
export class KeyboardController {
  private readonly pressed = new Set<string>();
  private readonly abort = new AbortController();

  constructor(target: Window = window) {
    const { signal } = this.abort;
    target.addEventListener('keydown', this.onKeyDown, { signal });
    target.addEventListener('keyup', this.onKeyUp, { signal });
    target.addEventListener('blur', this.clear, { signal });
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', this.onVisibilityChange, { signal });
    }
  }

  /** Current normalized movement vector in world axes (`x` right, `y` down). */
  getVector(): Point {
    let x = 0;
    let y = 0;
    for (const code of this.pressed) {
      const dir = CODE_TO_DIR[code];
      if (dir === 'left') x -= 1;
      else if (dir === 'right') x += 1;
      else if (dir === 'up') y -= 1;
      else if (dir === 'down') y += 1;
    }
    x = Math.sign(x);
    y = Math.sign(y);
    if (x !== 0 && y !== 0) {
      return { x: x * Math.SQRT1_2, y: y * Math.SQRT1_2 };
    }
    return { x, y };
  }

  isActive(): boolean {
    return this.pressed.size > 0;
  }

  destroy(): void {
    this.abort.abort();
    this.pressed.clear();
  }

  private readonly onKeyDown = (event: KeyboardEvent): void => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (isTextOrWidgetTarget(event.target)) return;

    const dir = CODE_TO_DIR[event.code];
    if (!dir) return;

    this.pressed.add(event.code);
    if (ARROW_CODES.has(event.code)) {
      event.preventDefault();
    }
  };

  private readonly onKeyUp = (event: KeyboardEvent): void => {
    this.pressed.delete(event.code);
  };

  private readonly onVisibilityChange = (): void => {
    if (document.hidden) this.clear();
  };

  private readonly clear = (): void => {
    this.pressed.clear();
  };
}
