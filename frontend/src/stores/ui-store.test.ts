import { useUiStore } from './ui-store';

describe('useUiStore', () => {
  beforeEach(() => {
    useUiStore.setState({ activeSection: 'places', isPanelExpanded: true, isSheetOpen: false });
  });

  it('switches sections and keeps the panel open', () => {
    useUiStore.getState().activateSection('characters');
    expect(useUiStore.getState()).toMatchObject({
      activeSection: 'characters',
      isPanelExpanded: true,
    });
  });

  it('collapses when the open section is pressed again, and reopens on the same section', () => {
    const { activateSection } = useUiStore.getState();
    activateSection('places');
    expect(useUiStore.getState().isPanelExpanded).toBe(false);

    activateSection('places');
    expect(useUiStore.getState()).toMatchObject({ activeSection: 'places', isPanelExpanded: true });
  });

  it('remembers the section while collapsed', () => {
    const { activateSection, togglePanel } = useUiStore.getState();
    activateSection('profile');
    togglePanel();
    togglePanel();
    expect(useUiStore.getState()).toMatchObject({
      activeSection: 'profile',
      isPanelExpanded: true,
    });
  });

  it('opens the sheet on a section and closes it without losing the section', () => {
    const { openSheet, closeSheet } = useUiStore.getState();
    openSheet('characters');
    expect(useUiStore.getState()).toMatchObject({ activeSection: 'characters', isSheetOpen: true });
    closeSheet();
    expect(useUiStore.getState()).toMatchObject({
      activeSection: 'characters',
      isSheetOpen: false,
    });
  });
});
