import { CHARACTER_PROFILES } from '@/features/characters/data/character-profiles';
import { NPC_DEFINITIONS } from '@/features/game/world/ambient/npcs/npc-definitions';

import { getCharacters } from './get-characters';

describe('getCharacters', () => {
  it('gives every NPC on the map exactly one profile', () => {
    const npcIds = NPC_DEFINITIONS.map((npc) => npc.id).sort();
    expect(Object.keys(CHARACTER_PROFILES).sort()).toEqual(npcIds);
  });

  it('keeps NPC ids, sprites and map order', () => {
    const characters = getCharacters(NPC_DEFINITIONS);
    expect(characters).toHaveLength(NPC_DEFINITIONS.length);
    characters.forEach((character, index) => {
      expect(character.id).toBe(NPC_DEFINITIONS[index]?.id);
      expect(character.sprite).toBe(NPC_DEFINITIONS[index]?.sprite);
    });
  });

  it('gives every resident a unique Korean name and bio', () => {
    const characters = getCharacters(NPC_DEFINITIONS);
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
