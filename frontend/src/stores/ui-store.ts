import { create } from 'zustand';

export type PanelId = 'place' | 'neighbors';

interface UiState {
  /** Which section the side panel shows. */
  activePanel: PanelId;
  /** Whether the panel is open on compact/medium layouts (it is always docked on wide screens). */
  isPanelOpen: boolean;
  openPanel: (panel: PanelId) => void;
  togglePanel: (panel: PanelId) => void;
  closePanel: () => void;
}

export const useUiStore = create<UiState>()((set) => ({
  activePanel: 'place',
  isPanelOpen: false,
  openPanel: (panel) => {
    set({ activePanel: panel, isPanelOpen: true });
  },
  togglePanel: (panel) => {
    set((state) =>
      state.isPanelOpen && state.activePanel === panel
        ? { isPanelOpen: false }
        : { activePanel: panel, isPanelOpen: true },
    );
  },
  closePanel: () => {
    set({ isPanelOpen: false });
  },
}));
