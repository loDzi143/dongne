import type { LucideIcon } from 'lucide-react';

import type { Localized } from '@/i18n/language';

/** What kind of place it is; decides the icon and, later, what happens inside. */
export type PlaceKind = 'cafe' | 'hotel' | 'store';

/**
 * A place in the district the player can (later) step into.
 * `id` is the `placeId` of the place's object in the Tiled map, so a list entry, the sign on the
 * map and the NPCs who go in (`NpcDefinition.enters`) all refer to the same place.
 */
export interface Place {
  id: string;
  kind: PlaceKind;
  /** Name in the interface language. */
  name: Localized;
  /** Korean name, as on the sign; never translated. */
  nameKo: string;
  /** Whether the place can be entered yet. Interiors are not built, so none can for now. */
  isOpen: boolean;
}

export interface PlaceKindStyle {
  icon: LucideIcon;
  /** A colour from the town the place's icon tile is tinted with. */
  tint: string;
}
