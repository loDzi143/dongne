import { create } from 'zustand';

import { mediaQueries } from '@/config/breakpoints';

export type PanelSectionId = 'places' | 'characters' | 'profile';

interface UiState {
  /** Which section the panel shows. Kept while the panel is collapsed, closed or resized. */
  activeSection: PanelSectionId;
  /** Tablet and desktop: the panel shows its content, not only the icon rail. */
  isPanelExpanded: boolean;
  /** Phones: the bottom sheet is open over the map. */
  isSheetOpen: boolean;
  /**
   * Rail button: opens a section; pressing the section that is already open collapses the
   * panel, the way app sidebars do.
   */
  activateSection: (section: PanelSectionId) => void;
  /** Switches sections without changing whether the panel or sheet is open. */
  selectSection: (section: PanelSectionId) => void;
  togglePanel: () => void;
  openSheet: (section?: PanelSectionId) => void;
  closeSheet: () => void;
}

/** Docked by default where there is room for it; on tablets the panel would cover the map. */
function initiallyExpanded(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return true;
  return window.matchMedia(mediaQueries.wide).matches;
}

export const useUiStore = create<UiState>()((set) => ({
  activeSection: 'places',
  isPanelExpanded: initiallyExpanded(),
  isSheetOpen: false,
  activateSection: (section) => {
    set((state) =>
      state.isPanelExpanded && state.activeSection === section
        ? { isPanelExpanded: false }
        : { activeSection: section, isPanelExpanded: true },
    );
  },
  selectSection: (section) => {
    set({ activeSection: section });
  },
  togglePanel: () => {
    set((state) => ({ isPanelExpanded: !state.isPanelExpanded }));
  },
  openSheet: (section) => {
    set((state) => ({ activeSection: section ?? state.activeSection, isSheetOpen: true }));
  },
  closeSheet: () => {
    set({ isSheetOpen: false });
  },
}));
