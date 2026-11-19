import { parseBoolean, parseEnv } from './env';

describe('parseBoolean', () => {
  it.each([
    ['true', true],
    ['1', true],
    [' YES ', true],
    ['false', false],
    ['0', false],
    ['nonsense', false],
  ])('parses %j as %s', (input, expected) => {
    expect(parseBoolean(input)).toBe(expected);
  });

  it('uses the fallback for empty values', () => {
    expect(parseBoolean(undefined, true)).toBe(true);
    expect(parseBoolean('  ', true)).toBe(true);
  });
});

describe('parseEnv', () => {
  it('reads known variables', () => {
    expect(parseEnv({ MODE: 'development', DEV: true, VITE_ENGINE_DEBUG: 'true' })).toEqual({
      mode: 'development',
      isDev: true,
      engineDebug: true,
    });
  });

  it('falls back to safe production defaults', () => {
    expect(parseEnv({})).toEqual({ mode: 'production', isDev: false, engineDebug: false });
  });
});
