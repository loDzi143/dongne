import { CHARACTER_PROFILES } from '@/features/characters/data/character-profiles';
import type { Character, CharacterProfile } from '@/features/characters/types/character-types';
import type { NpcDefinition } from '@/features/game/world/ambient/npcs/npc-types';

/**
 * Joins the NPCs that live on the map with their profiles, in map order. NPCs without a profile
 * are left out rather than shown nameless (a test makes sure that never happens).
 */
export function getCharacters(
  npcs: readonly NpcDefinition[],
  profiles: Readonly<Record<string, CharacterProfile>> = CHARACTER_PROFILES,
): Character[] {
  return npcs.flatMap((npc) => {
    const profile = profiles[npc.id];
    if (!profile) return [];
    return [{ ...profile, id: npc.id, sprite: npc.sprite, canTalk: npc.kind === 'interactive' }];
  });
}
