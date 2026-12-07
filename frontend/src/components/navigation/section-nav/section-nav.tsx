import type { LucideIcon } from 'lucide-react';
import { useRef, type CSSProperties, type KeyboardEvent } from 'react';

import type { PanelSectionId } from '@/stores/ui-store';
import { cx } from '@/utils/class-names';

import styles from './section-nav.module.scss';

export interface NavSection {
  id: PanelSectionId;
  label: string;
  icon: LucideIcon;
}

interface SectionNavProps {
  sections: readonly NavSection[];
  /** Highlighted section, or null to highlight none (the dock while the sheet is closed). */
  activeId: PanelSectionId | null;
  onSelect: (id: PanelSectionId) => void;
  /**
   * - `rail`: vertical icons with captions beside the panel (tablet, desktop)
   * - `tabs`: segmented control inside the bottom sheet (phones); a real tablist
   * - `dock`: floating pill over the map that opens the sheet (phones)
   */
  variant: 'rail' | 'tabs' | 'dock';
  /** Accessible name of the group. */
  label: string;
  /** id of the element the buttons show (the panel or sheet body). */
  controls?: string;
}

/** The three-way switch between panel sections, in the shape each layout needs. */
export function SectionNav({
  sections,
  activeId,
  onSelect,
  variant,
  label,
  controls,
}: SectionNavProps) {
  const listRef = useRef<HTMLDivElement>(null);
  const isTabs = variant === 'tabs';
  const activeIndex = sections.findIndex((section) => section.id === activeId);

  // Tablist keyboard model: arrows move between tabs and select them.
  const onKeyDown = (event: KeyboardEvent) => {
    if (!isTabs || activeIndex < 0) return;
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const next = sections[(activeIndex + step + sections.length) % sections.length];
    if (!next) return;
    onSelect(next.id);
    listRef.current?.querySelector<HTMLButtonElement>(`[data-section="${next.id}"]`)?.focus();
  };

  const style = {
    '--count': sections.length,
    '--index': Math.max(activeIndex, 0),
  } as CSSProperties;

  return (
    <div
      ref={listRef}
      className={cx(styles.nav, styles[variant])}
      role={isTabs ? 'tablist' : 'group'}
      aria-label={label}
      style={style}
      onKeyDown={onKeyDown}
    >
      {isTabs && activeIndex >= 0 && <span className={styles.thumb} aria-hidden="true" />}
      {sections.map(({ id, label: itemLabel, icon: Icon }) => {
        const active = id === activeId;
        return (
          <button
            key={id}
            type="button"
            data-section={id}
            className={cx(styles.item, active && styles.active)}
            onClick={() => {
              onSelect(id);
            }}
            aria-controls={controls}
            {...(isTabs
              ? { role: 'tab', 'aria-selected': active, tabIndex: active ? 0 : -1 }
              : { 'aria-current': active ? 'true' : undefined })}
          >
            <span className={styles.iconWrap}>
              <Icon className={styles.icon} aria-hidden="true" strokeWidth={active ? 2.25 : 2} />
            </span>
            <span className={styles.label}>{itemLabel}</span>
          </button>
        );
      })}
    </div>
  );
}
