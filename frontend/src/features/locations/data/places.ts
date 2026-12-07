import { BedDouble, Coffee, Store } from 'lucide-react';

import type { Place, PlaceKind, PlaceKindStyle } from '@/features/locations/types/location-types';

/**
 * Places of Dotori-dong, in the order the list shows them. Add a place here (with a matching
 * `placeId` in the map) and it appears in the panel; the components need no changes.
 */
export const PLACES: readonly Place[] = [
  { id: 'cafe', kind: 'cafe', name: { ru: 'Кафе', en: 'Cafe' }, nameKo: '카페', isOpen: false },
  { id: 'hotel', kind: 'hotel', name: { ru: 'Отель', en: 'Hotel' }, nameKo: '호텔', isOpen: false },
  {
    id: 'seven-eleven',
    kind: 'store',
    name: { ru: 'Магазин', en: 'Store' },
    nameKo: '7-Eleven',
    isOpen: false,
  },
];

export const PLACE_KIND_STYLES: Record<PlaceKind, PlaceKindStyle> = {
  cafe: { icon: Coffee, tint: '#b8774a' },
  hotel: { icon: BedDouble, tint: '#3f63a8' },
  store: { icon: Store, tint: '#2f7a55' },
};
