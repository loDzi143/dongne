import { en } from './en';
import { ru } from './ru';

/** Every key path, so a text added in one language and forgotten in the other fails here. */
function keys(value: object, prefix = ''): string[] {
  return Object.entries(value).flatMap(([key, child]) =>
    child !== null && typeof child === 'object'
      ? keys(child as object, `${prefix}${key}.`)
      : [`${prefix}${key}`],
  );
}

describe('messages', () => {
  it('has the same keys in Russian and English', () => {
    expect(keys(ru).sort()).toEqual(keys(en).sort());
  });

  it('has no empty texts', () => {
    for (const messages of [ru, en]) {
      const walk = (value: unknown): void => {
        if (typeof value === 'string') expect(value.trim()).not.toBe('');
        else if (value && typeof value === 'object') Object.values(value).forEach(walk);
      };
      walk(messages);
    }
  });

  it('pluralises Russian counts', () => {
    expect(ru.places.subtitle(3, 'Доторидон')).toBe('3 места в районе Доторидон');
    expect(ru.characters.subtitle(10, 'Доторидон')).toBe('10 жителей района Доторидон');
  });
});
