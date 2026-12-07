import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

import styles from './note.module.scss';

/** A quiet one-line remark under a list, e.g. what is coming next. */
export function Note({ icon: Icon, children }: { icon: LucideIcon; children: ReactNode }) {
  return (
    <p className={styles.note}>
      <Icon className={styles.icon} aria-hidden="true" strokeWidth={2} />
      <span>{children}</span>
    </p>
  );
}
