import { Sparkles } from 'lucide-react';
import type { CSSProperties } from 'react';

import { Note } from '@/components/ui/note/note';
import { PlaceRow } from '@/features/locations/components/place-row/place-row';
import type { Place } from '@/features/locations/types/location-types';
import { useI18n } from '@/i18n/use-i18n';

import styles from './places-list.module.scss';

interface PlacesListProps {
  places: readonly Place[];
  onEnter?: (place: Place) => void;
}

export function PlacesList({ places, onEnter }: PlacesListProps) {
  const { t } = useI18n();
  return (
    <div className={styles.wrap}>
      <ul className={styles.list}>
        {places.map((place, index) => (
          <li key={place.id} className={styles.item} style={{ '--i': index } as CSSProperties}>
            <PlaceRow place={place} onEnter={onEnter} />
          </li>
        ))}
      </ul>
      {places.some((place) => !place.isOpen) && <Note icon={Sparkles}>{t.places.note}</Note>}
    </div>
  );
}
