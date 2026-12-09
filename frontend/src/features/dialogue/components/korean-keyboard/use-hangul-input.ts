import { HangulImeInputWrapper } from 'mole-virtual-keyboard';
import { useCallback, useLayoutEffect, useRef, type RefObject } from 'react';

const MESSAGE_LIMIT = 500;

interface HangulField {
  insert: (symbol: string) => void;
  backspace: () => void;
  /** A native edit (typing, paste, deletion). Drops the virtual composition so it cannot replay. */
  onNativeChange: (value: string) => void;
  /** Forget an in-progress syllable after the field is cleared. */
  reset: () => void;
}

/**
 * Hangul composition for one text field via mole-virtual-keyboard.
 * Virtual keys call `insert` / `backspace`. A physical keyboard is left to the browser:
 * the wrapper does not listen to key events, and any native change discards its syllable
 * so the two paths cannot compose the same key twice.
 */
export function useHangulInput(
  inputRef: RefObject<HTMLInputElement | null>,
  onValue: (value: string) => void,
  /** Re-bind when the field mounts after a render that had nowhere to attach. */
  active: boolean,
  maxLength = MESSAGE_LIMIT,
): HangulField {
  const wrapperRef = useRef<HangulImeInputWrapper | null>(null);
  const applyingRef = useRef(false);

  const rebind = useCallback((): HangulImeInputWrapper | null => {
    const input = inputRef.current;
    const wrapper = input ? new HangulImeInputWrapper(input) : null;
    wrapperRef.current = wrapper;
    return wrapper;
  }, [inputRef]);

  useLayoutEffect(() => {
    const input = inputRef.current;
    if (!input) return undefined;
    wrapperRef.current = new HangulImeInputWrapper(input);
    const onCaret = () => {
      // setSelectionRange inside insert() moves the caret and can emit `select` before
      // the wrapper records the new position. Ignoring that event keeps the syllable intact.
      if (applyingRef.current) return;
      wrapperRef.current?.checkChangedSelect();
    };
    input.addEventListener('select', onCaret);
    input.addEventListener('keyup', onCaret);
    input.addEventListener('click', onCaret);
    return () => {
      input.removeEventListener('select', onCaret);
      input.removeEventListener('keyup', onCaret);
      input.removeEventListener('click', onCaret);
      wrapperRef.current = null;
    };
  }, [inputRef, active]);

  const publish = () => {
    const input = inputRef.current;
    if (input) onValue(input.value);
  };

  const insert = (symbol: string) => {
    const input = inputRef.current;
    let wrapper = wrapperRef.current;
    if (!input || !wrapper || input.disabled) return;
    applyingRef.current = true;
    try {
      ensureCaret(input);
      const snapshot = input.value;
      const start = input.selectionStart ?? snapshot.length;
      const end = input.selectionEnd ?? start;
      if (start !== end) {
        input.value = snapshot.slice(0, start) + snapshot.slice(end);
        input.setSelectionRange(start, start);
        const rebound = rebind();
        if (!rebound) return;
        wrapper = rebound;
      }
      wrapper.insert(symbol);
      if (input.value.length > maxLength) {
        input.value = snapshot;
        input.setSelectionRange(start, end);
        rebind();
        return;
      }
      publish();
    } finally {
      applyingRef.current = false;
    }
  };

  const backspace = () => {
    const input = inputRef.current;
    const wrapper = wrapperRef.current;
    if (!input || !wrapper || input.disabled) return;
    applyingRef.current = true;
    try {
      ensureCaret(input);
      const start = input.selectionStart ?? 0;
      const end = input.selectionEnd ?? start;
      if (start !== end) {
        input.value = input.value.slice(0, start) + input.value.slice(end);
        input.setSelectionRange(start, start);
        rebind();
        publish();
        return;
      }
      wrapper.backspace();
      publish();
    } finally {
      applyingRef.current = false;
    }
  };

  const onNativeChange = (value: string) => {
    if (applyingRef.current) return;
    onValue(value);
    rebind();
  };

  return { insert, backspace, onNativeChange, reset: rebind };
}

function ensureCaret(input: HTMLInputElement): void {
  const length = input.value.length;
  // inputMode none means the on-screen keyboard is ours. Focusing the field would
  // bring the system keyboard back and resize the page.
  if (document.activeElement !== input && input.inputMode !== 'none') {
    input.focus({ preventScroll: true });
  }
  if (input.selectionStart === null || input.selectionEnd === null) {
    input.setSelectionRange(length, length);
  }
}
