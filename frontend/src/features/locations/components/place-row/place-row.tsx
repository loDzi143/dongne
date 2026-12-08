import { DoorOpen, LogOut } from 'lucide-react';
import type { CSSProperties } from 'react';

import { Button } from '@/components/ui/button/button';
import { PLACE_KIND_STYLES } from '@/features/locations/data/places';
import type { Place } from '@/features/locations/types/location-types';
import { useI18n } from '@/i18n/use-i18n';
import { cx } from '@/utils/class-names';

import styles from './place-row.module.scss';

interface PlaceRowProps {
  place: Place;
  isCurrent?: boolean;
  disabled?: boolean;
  onEnter?: (place: Place) => void;
  onExit?: () => void;
}

/** One place in the list: icon, localised & Korean names, and Enter or Exit action. */
export function PlaceRow({
  place,
  isCurrent = false,
  disabled = false,
  onEnter,
  onExit,
}: PlaceRowProps) {
  const { icon: Icon, tint } = PLACE_KIND_STYLES[place.kind];
  const canEnter = place.isOpen && Boolean(onEnter) && !disabled;
  const { t, localize } = useI18n();
  const name = localize(place.name);

  return (
    <article
      className={cx(styles.row, isCurrent && styles.current)}
      style={{ '--tint': tint } as CSSProperties}
    >
      <span className={styles.icon} aria-hidden="true">
        <Icon strokeWidth={2} />
      </span>
      <div className={styles.names}>
        <div className={styles.titleLine}>
          <h3 className={styles.name}>{name}</h3>
          {isCurrent && <span className={styles.badge}>{t.places.here}</span>}
        </div>
        <p className={styles.nameKo} lang="ko">
          {place.nameKo}
        </p>
      </div>
      {isCurrent ? (
        <Button
          size="sm"
          variant="secondary"
          icon={LogOut}
          disabled={disabled || !onExit}
          aria-label={t.places.exitLabel(name)}
          onClick={() => onExit?.()}
        >
          {t.places.exit}
        </Button>
      ) : (
        <Button
          size="sm"
          icon={DoorOpen}
          disabled={!canEnter}
          aria-label={t.places.enterLabel(name)}
          title={place.isOpen ? undefined : t.comingSoon}
          onClick={() => onEnter?.(place)}
        >
          {t.places.enter}
        </Button>
      )}
    </article>
  );
}
