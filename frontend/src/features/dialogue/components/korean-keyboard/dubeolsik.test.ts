import { DUBEOLSIK_ROWS } from './dubeolsik';

describe('DUBEOLSIK_ROWS', () => {
  it('is the ten, nine and seven letter rows of a two-set keyboard', () => {
    expect(DUBEOLSIK_ROWS.map((row) => row.length)).toEqual([10, 9, 7]);
  });

  it('shifts only the doubled consonants and the two compound vowels', () => {
    const changed = DUBEOLSIK_ROWS.flat()
      .filter((item) => item.normal !== item.shifted)
      .map((item) => [item.normal, item.shifted]);
    expect(changed).toEqual([
      ['ㅂ', 'ㅃ'],
      ['ㅈ', 'ㅉ'],
      ['ㄷ', 'ㄸ'],
      ['ㄱ', 'ㄲ'],
      ['ㅅ', 'ㅆ'],
      ['ㅐ', 'ㅒ'],
      ['ㅔ', 'ㅖ'],
    ]);
  });

  it('uses hangul jamo and nothing else', () => {
    for (const item of DUBEOLSIK_ROWS.flat()) {
      expect(item.normal).toMatch(/^\p{Script=Hangul}$/u);
      expect(item.shifted).toMatch(/^\p{Script=Hangul}$/u);
    }
  });
});
