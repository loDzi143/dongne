import { DoorOpen } from 'lucide-react';
import type { CSSProperties } from 'react';

import { Button } from '@/components/ui/button/button';
import { PLACE_KIND_STYLES } from '@/features/locations/data/places';
import type { Place } from '@/features/locations/types/location-types';
import { useI18n } from '@/i18n/use-i18n';

import styles from './place-row.module.scss';

interface PlaceRowProps {
  place: Place;
  onEnter?: (place: Place) => void;
}

/** One place in the list: icon, English and Korean name, and the (for now inactive) Enter button. */
export function PlaceRow({ place, onEnter }: PlaceRowProps) {
  const { icon: Icon, tint } = PLACE_KIND_STYLES[place.kind];
  const canEnter = place.isOpen && Boolean(onEnter);
  const { t, localize } = useI18n();
  const name = localize(place.name);

  return (
    <article className={styles.row} style={{ '--tint': tint } as CSSProperties}>
      <span className={styles.icon} aria-hidden="true">
        <Icon strokeWidth={2} />
      </span>
      <div className={styles.names}>
        <h3 className={styles.name}>{name}</h3>
        <p className={styles.nameKo} lang="ko">
          {place.nameKo}
        </p>
      </div>
      <Button
        size="sm"
        icon={DoorOpen}
        disabled={!canEnter}
        aria-label={t.places.enterLabel(name)}
        title={canEnter ? undefined : t.comingSoon}
        onClick={() => onEnter?.(place)}
      >
        {t.places.enter}
      </Button>
    </article>
  );
}
