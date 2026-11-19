import type { ReactNode } from 'react';

import { RoadSign } from '@/components/ui/road-sign/road-sign';

import styles from './sign-screen.module.scss';

interface SignScreenProps {
  signKo: string;
  signEn: string;
  title: string;
  children: ReactNode;
  action: ReactNode;
}

/** Full-screen message built around a road sign. Used for dead ends and failures. */
export function SignScreen({ signKo, signEn, title, children, action }: SignScreenProps) {
  return (
    <main className={styles.screen}>
      <div className={styles.post}>
        <RoadSign ko={signKo} en={signEn} size="lg" />
        <span className={styles.pole} aria-hidden="true" />
      </div>
      <h1 className={styles.title}>{title}</h1>
      <div className={styles.body}>{children}</div>
      <div className={styles.action}>{action}</div>
    </main>
  );
}
