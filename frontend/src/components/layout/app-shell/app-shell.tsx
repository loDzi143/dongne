import type { ReactNode } from 'react';

import { cx } from '@/utils/class-names';

import styles from './app-shell.module.scss';

interface AppShellProps {
  /** The main stage, normally the game viewport. */
  children: ReactNode;
  /** Side panel: a rail beside the map on wider screens, a dock and bottom sheet on phones. */
  panel?: ReactNode;
  /**
   * The interface around the map. When false only the main stage is rendered, edge to edge;
   * the panel is not mounted, so nothing runs in the background.
   */
  chrome?: boolean;
}

export function AppShell({ children, panel, chrome = true }: AppShellProps) {
  return (
    <div className={cx(styles.shell, !chrome && styles.bare)}>
      {chrome && panel}
      <main className={styles.main}>{children}</main>
    </div>
  );
}
