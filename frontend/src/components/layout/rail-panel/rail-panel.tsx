import { PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { useEffect } from 'react';

import { SectionView } from '@/components/layout/section-view/section-view';
import type { PanelSection } from '@/components/layout/side-panel/panel-section';
import { LanguageSwitch } from '@/components/navigation/language-switch/language-switch';
import { SectionNav } from '@/components/navigation/section-nav/section-nav';
import { ThemeSwitch } from '@/components/navigation/theme-switch/theme-switch';
import { IconButton } from '@/components/ui/icon-button/icon-button';
import { appConfig } from '@/config/app-config';
import { mediaQueries } from '@/config/breakpoints';
import { useMediaQuery } from '@/hooks/use-media-query';
import { useI18n } from '@/i18n/use-i18n';
import { useUiStore } from '@/stores/ui-store';
import { cx } from '@/utils/class-names';

import styles from './rail-panel.module.scss';

const CONTENT_ID = 'side-panel-content';

interface RailPanelProps {
  sections: readonly PanelSection[];
  active: PanelSection;
}

/**
 * Tablet and desktop panel: an icon rail that is always there, and the open section beside it.
 * Collapsing leaves only the rail; on desktop the map grows into the space, on tablets the
 * section floats over the map instead of squeezing it.
 */
export function RailPanel({ sections, active }: RailPanelProps) {
  const expanded = useUiStore((state) => state.isPanelExpanded);
  const activateSection = useUiStore((state) => state.activateSection);
  const togglePanel = useUiStore((state) => state.togglePanel);
  const isDocked = useMediaQuery(mediaQueries.wide);
  const { t } = useI18n();

  // On tablets the open section covers part of the map; Escape puts it away.
  useEffect(() => {
    if (isDocked || !expanded) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') togglePanel();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [isDocked, expanded, togglePanel]);

  return (
    <aside className={cx(styles.panel, expanded && styles.expanded)} aria-label={t.panel.label}>
      <nav className={styles.rail} aria-label={t.panel.sections}>
        <div className={styles.brand} lang="ko" title={appConfig.name}>
          {appConfig.nameKo}
        </div>
        <SectionNav
          variant="rail"
          label={t.panel.sections}
          sections={sections}
          activeId={expanded ? active.id : null}
          onSelect={activateSection}
          controls={CONTENT_ID}
        />
        <div className={styles.footer}>
          <ThemeSwitch orientation="vertical" />
          <LanguageSwitch orientation="vertical" />
          <IconButton
            icon={expanded ? PanelLeftClose : PanelLeftOpen}
            label={expanded ? t.panel.collapse : t.panel.expand}
            aria-expanded={expanded}
            aria-controls={CONTENT_ID}
            onClick={togglePanel}
          />
        </div>
      </nav>

      <div className={styles.drawer} inert={!expanded}>
        <div className={styles.card}>
          <SectionView id={CONTENT_ID} section={active} />
        </div>
      </div>
    </aside>
  );
}
