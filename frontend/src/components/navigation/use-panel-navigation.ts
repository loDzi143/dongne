import { mediaQueries } from '@/config/breakpoints';
import { useMediaQuery } from '@/hooks/use-media-query';
import { useUiStore, type PanelId } from '@/stores/ui-store';

/**
 * Shared behaviour of panel nav buttons. On wide screens the panel is always docked, so a
 * button just switches sections; on smaller screens it opens and closes the drawer.
 */
export function usePanelNavigation() {
  const isWide = useMediaQuery(mediaQueries.wide);
  const activePanel = useUiStore((state) => state.activePanel);
  const isPanelOpen = useUiStore((state) => state.isPanelOpen);
  const openPanel = useUiStore((state) => state.openPanel);
  const togglePanel = useUiStore((state) => state.togglePanel);
  const closePanel = useUiStore((state) => state.closePanel);

  return {
    /** Whether panel buttons act as toggles. On wide screens the panel has its own tabs. */
    isToggle: !isWide,
    /** The drawer is covering the map, so "Town" should not look current. */
    isDrawerOpen: !isWide && isPanelOpen,
    isPressed: (panel: PanelId) => !isWide && isPanelOpen && activePanel === panel,
    activate: (panel: PanelId) => {
      if (isWide) openPanel(panel);
      else togglePanel(panel);
    },
    /** Going back to the map closes the drawer on small screens. */
    showMap: closePanel,
  };
}
