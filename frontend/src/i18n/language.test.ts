import { pluralRu } from './language';

describe('pluralRu', () => {
  const forms = ['место', 'места', 'мест'] as const;

  it.each([
    [1, 'место'],
    [3, 'места'],
    [5, 'мест'],
    [11, 'мест'],
    [12, 'мест'],
    [21, 'место'],
    [24, 'места'],
  ])('%i → %s', (count, expected) => {
    expect(pluralRu(count, forms)).toBe(expected);
  });
});
