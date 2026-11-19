import { useUiStore } from './ui-store';

describe('useUiStore', () => {
  beforeEach(() => {
    useUiStore.setState({ activePanel: 'place', isPanelOpen: false });
  });

  it('opens a panel section', () => {
    useUiStore.getState().openPanel('neighbors');
    expect(useUiStore.getState()).toMatchObject({ activePanel: 'neighbors', isPanelOpen: true });
  });

  it('toggles the same section closed and switches between sections', () => {
    const { togglePanel } = useUiStore.getState();
    togglePanel('place');
    expect(useUiStore.getState().isPanelOpen).toBe(true);

    togglePanel('neighbors');
    expect(useUiStore.getState()).toMatchObject({ activePanel: 'neighbors', isPanelOpen: true });

    togglePanel('neighbors');
    expect(useUiStore.getState().isPanelOpen).toBe(false);
  });
});
