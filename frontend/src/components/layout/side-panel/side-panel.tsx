import { MobilePanel } from '@/components/layout/mobile-panel/mobile-panel';
import { RailPanel } from '@/components/layout/rail-panel/rail-panel';
import { mediaQueries } from '@/config/breakpoints';
import { useMediaQuery } from '@/hooks/use-media-query';
import { useUiStore } from '@/stores/ui-store';

import type { PanelSection } from './panel-section';

interface SidePanelProps {
  sections: readonly PanelSection[];
}

/**
 * The panel around the map: an icon rail with the open section on tablets and desktops, a dock
 * and bottom sheet on phones. Which section is open lives in the UI store, so it survives
 * collapsing, closing and switching between layouts.
 */
export function SidePanel({ sections }: SidePanelProps) {
  const isCompact = useMediaQuery(mediaQueries.compact);
  const activeSection = useUiStore((state) => state.activeSection);
  const active = sections.find((section) => section.id === activeSection) ?? sections[0];

  if (!active) return null;
  return isCompact ? (
    <MobilePanel sections={sections} active={active} />
  ) : (
    <RailPanel sections={sections} active={active} />
  );
}
