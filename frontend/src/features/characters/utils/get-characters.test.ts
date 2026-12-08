import { CHARACTER_PROFILES } from '@/features/characters/data/character-profiles';
import { NPC_DEFINITIONS } from '@/features/game/world/ambient/npcs/npc-definitions';
import { INTERIOR_NPC_DEFINITIONS } from '@/features/game/world/locations/location-registry';

import { getCharacters } from './get-characters';

const ALL_NPCS = [...NPC_DEFINITIONS, ...INTERIOR_NPC_DEFINITIONS];

describe('getCharacters', () => {
  it('gives every NPC (outdoors and inside places) exactly one profile', () => {
    const npcIds = ALL_NPCS.map((npc) => npc.id).sort();
    expect(Object.keys(CHARACTER_PROFILES).sort()).toEqual(npcIds);
  });

  it('keeps NPC ids, sprites and authored order', () => {
    const characters = getCharacters(ALL_NPCS);
    expect(characters).toHaveLength(ALL_NPCS.length);
    characters.forEach((character, index) => {
      expect(character.id).toBe(ALL_NPCS[index]?.id);
      expect(character.sprite).toBe(ALL_NPCS[index]?.sprite);
    });
  });

  it('gives every resident a unique Korean name and bio', () => {
    const characters = getCharacters(ALL_NPCS);
    expect(new Set(characters.map((c) => c.nameKo)).size).toBe(characters.length);
    for (const language of ['ru', 'en'] as const) {
      expect(new Set(characters.map((c) => c.bio[language])).size).toBe(characters.length);
      expect(new Set(characters.map((c) => c.nameLocalized[language])).size).toBe(
        characters.length,
      );
    }
    for (const { nameKo } of characters) expect(nameKo).toMatch(/^[가-힣]{3}$/);
  });

  it('only lets players talk to interactive NPCs', () => {
    const [first] = NPC_DEFINITIONS;
    if (!first) throw new Error('no NPCs');
    const [ambient] = getCharacters([first]);
    const [interactive] = getCharacters([{ ...first, kind: 'interactive' }]);
    expect(ambient?.canTalk).toBe(false);
    expect(interactive?.canTalk).toBe(true);
  });
});
