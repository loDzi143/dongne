import type { PixelIconName } from '@/components/ui/pixel-icon/pixel-icon-shapes';
import type { PanelId } from '@/stores/ui-store';

/** Main navigation: the town map is a route, the rest open sections of the side panel. */
export type NavItem =
  | { kind: 'route'; id: 'town'; label: string; icon: PixelIconName; to: string }
  | { kind: 'panel'; id: PanelId; label: string; icon: PixelIconName };

export const NAV_ITEMS: readonly NavItem[] = [
  { kind: 'route', id: 'town', label: 'Town', icon: 'town', to: '/' },
  { kind: 'panel', id: 'place', label: 'Place', icon: 'place' },
  { kind: 'panel', id: 'neighbors', label: 'Neighbors', icon: 'neighbors' },
];

export const SIDE_PANEL_ID = 'side-panel';
