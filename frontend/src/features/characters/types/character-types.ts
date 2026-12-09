import type { LocationId } from '@/features/game/world/locations/location-types';
import type { Localized } from '@/i18n/language';

/**
 * Who a resident is, as the interface presents them. Keyed by the NPC's id in
 * `NPC_DEFINITIONS`, so the profile and the person walking around the map are the same entity.
 */
export interface CharacterProfile {
  /** Family name first, as in Korean. */
  nameKo: string;
  /** The name in the interface language's script, family name first. */
  nameLocalized: Localized;
  /** What they do, in a few words. */
  role: Localized;
  /** One or two sentences about their character and interests. */
  bio: Localized;
}

/** A resident of the district: the NPC on the map joined with their profile. */
export interface Character extends CharacterProfile {
  /** The NPC id (`NpcDefinition.id`). Dialogue and other interactions will be keyed by it. */
  id: string;
  /** Atlas prefix of the NPC's sprite frames, used for the avatar. */
  sprite: string;
  /** Whether the player can start a conversation. Every current resident can. */
  canTalk: boolean;
  /** The place they can be found in. Town residents use `'town'`. */
  home: LocationId;
}
