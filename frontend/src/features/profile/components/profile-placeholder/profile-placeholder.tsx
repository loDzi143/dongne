import { UserRound } from 'lucide-react';

import { useI18n } from '@/i18n/use-i18n';

import styles from './profile-placeholder.module.scss';

/** Stand-in for the player's profile until there is something to show in it. */
export function ProfilePlaceholder() {
  const { t } = useI18n();
  return (
    <div className={styles.placeholder}>
      <div className={styles.avatar} aria-hidden="true">
        <UserRound strokeWidth={1.75} />
      </div>
      <p className={styles.badge}>{t.comingSoon}</p>
      <h3 className={styles.title}>{t.profile.heading}</h3>
      <p className={styles.text}>{t.profile.text}</p>
      <p className={styles.ko} lang="ko">
        곧 만나요!
      </p>
    </div>
  );
}
