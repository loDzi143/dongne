import { RoadSign } from '@/components/ui/road-sign/road-sign';
import type { LocationSummary } from '@/features/locations/types/location-types';

import styles from './location-card.module.scss';

/** What the player is looking at. Shows an empty state until a place is selected. */
export function LocationCard({ location }: { location: LocationSummary | null }) {
  if (!location) {
    return (
      <div className={styles.empty}>
        <p className={styles.title}>No place selected</p>
        <p className={styles.text}>Tap a building on the map to see who works and lives there.</p>
      </div>
    );
  }

  return (
    <article className={styles.card}>
      <RoadSign ko={location.nameKo} en={location.nameEn} size="lg" arrow />
      <h2 className={styles.title}>{location.nameEn}</h2>
      <p className={styles.text}>{location.description}</p>
    </article>
  );
}
