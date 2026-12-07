import type { ReactNode } from 'react';

import type { NavSection } from '@/components/navigation/section-nav/section-nav';

/** One section of the side panel: how it appears in navigation and what it shows. */
export interface PanelSection extends NavSection {
  /** Korean name, shown next to the title. */
  titleKo: string;
  /** One line under the title, e.g. how many places there are. */
  subtitle?: string;
  content: ReactNode;
}
