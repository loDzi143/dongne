import { useEffect, type ReactNode } from 'react';

import { SIDE_PANEL_ID } from '@/components/navigation/nav-items';
import { PixelButton } from '@/components/ui/pixel-button/pixel-button';
import { PixelIcon } from '@/components/ui/pixel-icon/pixel-icon';
import type { PixelIconName } from '@/components/ui/pixel-icon/pixel-icon-shapes';
import { mediaQueries } from '@/config/breakpoints';
import { useMediaQuery } from '@/hooks/use-media-query';
import { useUiStore, type PanelId } from '@/stores/ui-store';
import { cx } from '@/utils/class-names';

import styles from './side-panel.module.scss';

export interface SidePanelSection {
  id: PanelId;
  label: string;
  icon: PixelIconName;
  content: ReactNode;
}

interface SidePanelProps {
  sections: readonly SidePanelSection[];
}

/**
 * Docked panel on wide screens; a floating drawer (medium) or bottom sheet (compact) otherwise.
 * One element for every layout, so content state is not lost when the window is resized.
 */
export function SidePanel({ sections }: SidePanelProps) {
  const isWide = useMediaQuery(mediaQueries.wide);
  const activePanel = useUiStore((state) => state.activePanel);
  const isPanelOpen = useUiStore((state) => state.isPanelOpen);
  const openPanel = useUiStore((state) => state.openPanel);
  const closePanel = useUiStore((state) => state.closePanel);

  const isVisible = isWide || isPanelOpen;
  const active = sections.find((section) => section.id === activePanel) ?? sections[0];

  useEffect(() => {
    if (isWide || !isPanelOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closePanel();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [isWide, isPanelOpen, closePanel]);

  if (!active) return null;

  return (
    <aside
      id={SIDE_PANEL_ID}
      className={cx(styles.panel, isVisible && styles.open)}
      aria-label="Neighbourhood"
      inert={!isVisible}
    >
      <div className={styles.header}>
        <div className={styles.tabs} role="tablist" aria-label="Panel sections">
          {sections.map((section) => {
            const selected = section.id === active.id;
            return (
              <button
                key={section.id}
                type="button"
                role="tab"
                id={`${SIDE_PANEL_ID}-tab-${section.id}`}
                aria-selected={selected}
                aria-controls={`${SIDE_PANEL_ID}-section-${section.id}`}
                tabIndex={selected ? 0 : -1}
                className={cx(styles.tab, selected && styles.selected)}
                onClick={() => {
                  openPanel(section.id);
                }}
              >
                <PixelIcon name={section.icon} size={24} />
                {section.label}
              </button>
            );
          })}
        </div>
        {!isWide && (
          <PixelButton iconOnly icon="close" aria-label="Close panel" onClick={closePanel} />
        )}
      </div>

      <div
        className={styles.body}
        role="tabpanel"
        id={`${SIDE_PANEL_ID}-section-${active.id}`}
        aria-labelledby={`${SIDE_PANEL_ID}-tab-${active.id}`}
      >
        {active.content}
      </div>
    </aside>
  );
}
