import { useEffect, useState } from 'react';

import { cx } from '@/utils/class-names';

import { formatSeoulTime } from './format-seoul-time';
import styles from './seoul-clock.module.scss';

/** Local time in Seoul — the neighbourhood runs on Korean time. */
export function SeoulClock({ className }: { className?: string }) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => {
      setNow(new Date());
    }, 15_000);
    return () => {
      window.clearInterval(id);
    };
  }, []);

  return (
    <p className={cx(styles.clock, className)}>
      <span className={styles.label}>Seoul</span>
      <time className={styles.time} dateTime={now.toISOString()}>
        {formatSeoulTime(now)}
      </time>
    </p>
  );
}
