import { CHARACTER_PROFILES } from '@/features/characters/data/character-profiles';
import type { Character, CharacterProfile } from '@/features/characters/types/character-types';
import { NPC_DEFINITIONS } from '@/features/game/world/ambient/npcs/npc-definitions';
import type { NpcKind } from '@/features/game/world/ambient/npcs/npc-types';
import {
  INTERIOR_DEFINITIONS,
  INTERIOR_NPC_DEFINITIONS,
} from '@/features/game/world/locations/location-registry';
import type { LocationId } from '@/features/game/world/locations/location-types';

const spriteById = new Map<string, string>(
  [...NPC_DEFINITIONS, ...INTERIOR_NPC_DEFINITIONS].map((npc) => [npc.id, npc.sprite]),
);

/** Atlas prefix for a resident's portrait, outdoors or behind a counter. */
export function characterSprite(id: string): string | undefined {
  return spriteById.get(id);
}

function homeOf(id: string): LocationId {
  for (const interior of INTERIOR_DEFINITIONS) {
    if (interior.npcs.some((npc) => npc.id === id)) return interior.id;
  }
  return 'town';
}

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
    return [
      {
        ...profile,
        id: npc.id,
        sprite: npc.sprite,
        canTalk: true,
        home: homeOf(npc.id),
      },
    ];
  });
}
