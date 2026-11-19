import type { NeighborSummary } from '@/features/characters/types/character-types';

import styles from './neighbors-list.module.scss';

const EMPTY_SLOTS = 3;

export function NeighborsList({ neighbors }: { neighbors: readonly NeighborSummary[] }) {
  if (neighbors.length === 0) {
    return (
      <div className={styles.empty}>
        <ul className={styles.slots} aria-hidden="true">
          {Array.from({ length: EMPTY_SLOTS }, (_, index) => (
            <li key={index} className={styles.slot} />
          ))}
        </ul>
        <p className={styles.title}>No one has moved in yet</p>
        <p className={styles.text}>
          Neighbors you can talk to in Korean will appear here as they move into the block.
        </p>
      </div>
    );
  }

  return (
    <ul className={styles.list}>
      {neighbors.map((neighbor) => (
        <li key={neighbor.id} className={styles.item}>
          <span className={styles.nameKo} lang="ko">
            {neighbor.nameKo}
          </span>
          <span className={styles.nameEn}>{neighbor.nameEn}</span>
          <span className={styles.role}>{neighbor.role}</span>
        </li>
      ))}
    </ul>
  );
}
