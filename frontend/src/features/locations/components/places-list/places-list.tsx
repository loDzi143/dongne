import { Sparkles } from 'lucide-react';
import type { CSSProperties } from 'react';

import { Note } from '@/components/ui/note/note';
import type { LocationId } from '@/features/game/world/locations/location-types';
import { PlaceRow } from '@/features/locations/components/place-row/place-row';
import type { Place } from '@/features/locations/types/location-types';
import { useI18n } from '@/i18n/use-i18n';

import styles from './places-list.module.scss';

interface PlacesListProps {
  places: readonly Place[];
  currentLocation?: LocationId;
  isTransitioning?: boolean;
  onEnter?: (place: Place) => void;
  onExit?: () => void;
}

export function PlacesList({
  places,
  currentLocation = 'town',
  isTransitioning = false,
  onEnter,
  onExit,
}: PlacesListProps) {
  const { t } = useI18n();
  return (
    <div className={styles.wrap}>
      <ul className={styles.list}>
        {places.map((place, index) => (
          <li key={place.id} className={styles.item} style={{ '--i': index } as CSSProperties}>
            <PlaceRow
              place={place}
              isCurrent={currentLocation === place.id}
              disabled={isTransitioning}
              onEnter={onEnter}
              onExit={onExit}
            />
          </li>
        ))}
      </ul>
      {places.some((place) => !place.isOpen) && <Note icon={Sparkles}>{t.places.note}</Note>}
    </div>
  );
}
