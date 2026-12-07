import type { ReactNode } from 'react';

import type { PanelSection } from '@/components/layout/side-panel/panel-section';
import { cx } from '@/utils/class-names';

import styles from './section-view.module.scss';

interface SectionViewProps {
  section: PanelSection;
  /** Tighter header for the bottom sheet, where the tabs already name the section. */
  compact?: boolean;
  id?: string;
  /** Controls shown at the end of the title row, e.g. theme and language on phones. */
  action?: ReactNode;
}

/** Title and scrolling content of the open panel section. Re-animates when the section changes. */
export function SectionView({ section, compact = false, id, action }: SectionViewProps) {
  return (
    <section
      id={id}
      key={section.id}
      className={cx(styles.view, compact && styles.compact)}
      aria-labelledby={`${section.id}-title`}
    >
      <header className={styles.header}>
        <div className={styles.headerRow}>
          <div className={styles.titleRow}>
            <h2 id={`${section.id}-title`} className={styles.title}>
              {section.label}
            </h2>
            <span className={styles.titleKo} lang="ko">
              {section.titleKo}
            </span>
          </div>
          {action}
        </div>
        {section.subtitle && <p className={styles.subtitle}>{section.subtitle}</p>}
      </header>
      <div className={styles.body}>{section.content}</div>
    </section>
  );
}
