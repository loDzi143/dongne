import { PixelIcon } from '@/components/ui/pixel-icon/pixel-icon';
import { cx } from '@/utils/class-names';

import styles from './road-sign.module.scss';

interface RoadSignProps {
  /** Korean name, the main line of the plate. */
  ko: string;
  /** Romanised or English name under it. */
  en?: string;
  size?: 'sm' | 'lg';
  /** Shows the direction arrow found on Korean road-name plates. */
  arrow?: boolean;
  className?: string;
}

/**
 * A blue Korean road-name plate (도로명판) in pixel form — the app's signature element,
 * used for the logo and for naming places.
 */
export function RoadSign({ ko, en, size = 'sm', arrow = false, className }: RoadSignProps) {
  return (
    <span className={cx(styles.sign, styles[size], className)}>
      <span className={styles.plate}>
        <span className={styles.ko} lang="ko">
          {ko}
        </span>
        {en && <span className={styles.en}>{en}</span>}
      </span>
      {arrow && <PixelIcon name="arrow" size={size === 'lg' ? 24 : 12} className={styles.arrow} />}
    </span>
  );
}
