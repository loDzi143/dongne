import type { ReactNode } from 'react';

import { BottomTabBar } from '@/components/navigation/bottom-tab-bar/bottom-tab-bar';
import { TopBar } from '@/components/navigation/top-bar/top-bar';

import styles from './app-shell.module.scss';

interface AppShellProps {
  /** The main stage, normally the game viewport. */
  children: ReactNode;
  /** Side panel; docked on wide screens, a drawer or bottom sheet on smaller ones. */
  panel?: ReactNode;
  /**
   * Header, tab bar and panel. When false only the main stage is rendered, edge to edge; the
   * hidden parts are not mounted, so nothing runs in the background.
   */
  chrome?: boolean;
}

export function AppShell({ children, panel, chrome = true }: AppShellProps) {
  if (!chrome) {
    return (
      <div className={styles.bare}>
        <main className={styles.main}>{children}</main>
      </div>
    );
  }

  return (
    <div className={styles.shell}>
      <TopBar />
      <div className={styles.stage}>
        <main className={styles.main}>{children}</main>
        {panel}
      </div>
      <BottomTabBar />
    </div>
  );
}
