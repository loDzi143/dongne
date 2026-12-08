import { CHARACTER_PROFILES } from '@/features/characters/data/character-profiles';
import type { Character, CharacterProfile } from '@/features/characters/types/character-types';
import type { NpcKind } from '@/features/game/world/ambient/npcs/npc-types';

export interface CharacterNpcSource {
  id: string;
  sprite: string;
  kind: NpcKind;
}

/**
 * Joins the NPCs that live on the map (outdoors and inside places) with their profiles, in
 * authored order. NPCs without a profile are left out rather than shown nameless (a test checks).
 */
export function getCharacters(
  npcs: readonly CharacterNpcSource[],
  profiles: Readonly<Record<string, CharacterProfile>> = CHARACTER_PROFILES,
): Character[] {
  return npcs.flatMap((npc) => {
    const profile = profiles[npc.id];
    if (!profile) return [];
    return [{ ...profile, id: npc.id, sprite: npc.sprite, canTalk: npc.kind === 'interactive' }];
  });
}
