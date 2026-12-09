import type { Character } from '@/features/characters/types/character-types';

import { talkAvailability } from './dialogue-availability';

const minjun = {
  id: 'student-minjun',
  home: 'town',
  canTalk: true,
} as Character;

const barista = {
  id: 'barista-jiseong',
  home: 'cafe',
  canTalk: true,
} as Character;

describe('talkAvailability', () => {
  it('offers a neighbour even when they are in another place', () => {
    expect(talkAvailability(minjun, 'idle', null)).toBe('ready');
    expect(talkAvailability(barista, 'idle', null)).toBe('ready');
  });

  it('marks the active neighbour and blocks everyone else', () => {
    expect(talkAvailability(minjun, 'approaching', minjun.id)).toBe('approaching');
    expect(talkAvailability(minjun, 'dialogue', minjun.id)).toBe('talking');
    expect(talkAvailability(barista, 'dialogue', minjun.id)).toBe('busy');
  });
});
