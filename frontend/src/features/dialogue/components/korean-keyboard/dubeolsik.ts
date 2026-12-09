export interface DubeolsikKey {
  /** Unshifted jamo. Also the stable React key. */
  id: string;
  normal: string;
  shifted: string;
}

function key(normal: string, shifted = normal): DubeolsikKey {
  return { id: normal, normal, shifted };
}

/**
 * Standard two-set layout (두벌식), letter keys only.
 * Shift, Backspace, space and Enter are drawn by the keyboard component.
 * Shift changes only the pairs that have a shifted jamo on a physical keyboard.
 */
export const DUBEOLSIK_ROWS: readonly (readonly DubeolsikKey[])[] = [
  [
    key('ㅂ', 'ㅃ'),
    key('ㅈ', 'ㅉ'),
    key('ㄷ', 'ㄸ'),
    key('ㄱ', 'ㄲ'),
    key('ㅅ', 'ㅆ'),
    key('ㅛ'),
    key('ㅕ'),
    key('ㅑ'),
    key('ㅐ', 'ㅒ'),
    key('ㅔ', 'ㅖ'),
  ],
  [
    key('ㅁ'),
    key('ㄴ'),
    key('ㅇ'),
    key('ㄹ'),
    key('ㅎ'),
    key('ㅗ'),
    key('ㅓ'),
    key('ㅏ'),
    key('ㅣ'),
  ],
  [key('ㅋ'), key('ㅌ'), key('ㅊ'), key('ㅍ'), key('ㅠ'), key('ㅜ'), key('ㅡ')],
];
