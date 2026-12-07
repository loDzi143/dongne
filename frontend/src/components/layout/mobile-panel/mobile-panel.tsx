import { BottomSheet } from '@/components/layout/bottom-sheet/bottom-sheet';
import { SectionView } from '@/components/layout/section-view/section-view';
import type { PanelSection } from '@/components/layout/side-panel/panel-section';
import { LanguageSwitch } from '@/components/navigation/language-switch/language-switch';
import { SectionNav } from '@/components/navigation/section-nav/section-nav';
import { ThemeSwitch } from '@/components/navigation/theme-switch/theme-switch';
import { useI18n } from '@/i18n/use-i18n';
import { useUiStore } from '@/stores/ui-store';
import { cx } from '@/utils/class-names';

import styles from './mobile-panel.module.scss';

const CONTENT_ID = 'sheet-content';

interface MobilePanelProps {
  sections: readonly PanelSection[];
  active: PanelSection;
}

/** Phones: a small dock floating over the map that opens the panel as a bottom sheet. */
export function MobilePanel({ sections, active }: MobilePanelProps) {
  const isSheetOpen = useUiStore((state) => state.isSheetOpen);
  const openSheet = useUiStore((state) => state.openSheet);
  const closeSheet = useUiStore((state) => state.closeSheet);
  const selectSection = useUiStore((state) => state.selectSection);
  const { t } = useI18n();

  return (
    <>
      <div className={cx(styles.dock, isSheetOpen && styles.hidden)} inert={isSheetOpen}>
        <SectionNav
          variant="dock"
          label={t.panel.open}
          sections={sections}
          activeId={null}
          onSelect={openSheet}
        />
      </div>

      <BottomSheet
        open={isSheetOpen}
        onClose={closeSheet}
        label={t.panel.label}
        closeLabel={t.panel.close}
        header={
          <SectionNav
            variant="tabs"
            label={t.panel.sections}
            sections={sections}
            activeId={active.id}
            onSelect={selectSection}
            controls={CONTENT_ID}
          />
        }
      >
        <SectionView
          id={CONTENT_ID}
          section={active}
          compact
          action={
            <div className={styles.actions}>
              <ThemeSwitch />
              <LanguageSwitch />
            </div>
          }
        />
      </BottomSheet>
    </>
  );
}
