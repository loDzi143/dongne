import type { ReactNode } from 'react';

import { BottomTabBar } from '@/components/navigation/bottom-tab-bar/bottom-tab-bar';
import { TopBar } from '@/components/navigation/top-bar/top-bar';

import styles from './app-shell.module.scss';

interface AppShellProps {
  /** The main stage, normally the game viewport. */
  children: ReactNode;
  /** Side panel; docked on wide screens, a drawer or bottom sheet on smaller ones. */
  panel?: ReactNode;
}

export function AppShell({ children, panel }: AppShellProps) {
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
