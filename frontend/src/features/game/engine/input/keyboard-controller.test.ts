import { KeyboardController } from './keyboard-controller';

describe('KeyboardController', () => {
  it('supports WASD and arrow keys via physical key codes and normalizes diagonals', () => {
    const kb = new KeyboardController(window);

    // Russian layout pressing W+D emits Cyrillic key values with KeyW/KeyD codes.
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ц', code: 'KeyW' }));
    expect(kb.getVector()).toEqual({ x: 0, y: -1 });

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'в', code: 'KeyD' }));
    const diag = kb.getVector();
    expect(Math.hypot(diag.x, diag.y)).toBeCloseTo(1, 5);
    expect(diag.x).toBeGreaterThan(0);
    expect(diag.y).toBeLessThan(0);

    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW' }));
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyD' }));
    expect(kb.getVector()).toEqual({ x: 0, y: 0 });

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', code: 'ArrowLeft' }));
    expect(kb.getVector()).toEqual({ x: -1, y: 0 });

    kb.destroy();
  });

  it('ignores keys typed inside input fields or with modifier keys', () => {
    const kb = new KeyboardController(window);
    const input = document.createElement('input');
    document.body.appendChild(input);

    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'w', code: 'KeyW', bubbles: true }));
    expect(kb.getVector()).toEqual({ x: 0, y: 0 });

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'a', code: 'KeyA', ctrlKey: true }));
    expect(kb.getVector()).toEqual({ x: 0, y: 0 });

    input.remove();
    kb.destroy();
  });

  it('releases stuck keys when the window loses focus', () => {
    const kb = new KeyboardController(window);
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'ArrowDown' }));
    expect(kb.isActive()).toBe(true);

    window.dispatchEvent(new Event('blur'));
    expect(kb.isActive()).toBe(false);
    expect(kb.getVector()).toEqual({ x: 0, y: 0 });

    kb.destroy();
  });
});
