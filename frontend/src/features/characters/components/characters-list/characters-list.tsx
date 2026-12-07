import { MessageCircleHeart } from 'lucide-react';
import type { CSSProperties } from 'react';

import { Note } from '@/components/ui/note/note';
import { CharacterCard } from '@/features/characters/components/character-card/character-card';
import type { Character } from '@/features/characters/types/character-types';
import { useI18n } from '@/i18n/use-i18n';

import styles from './characters-list.module.scss';

interface CharactersListProps {
  characters: readonly Character[];
  onTalk?: (character: Character) => void;
}

export function CharactersList({ characters, onTalk }: CharactersListProps) {
  const { t } = useI18n();
  return (
    <div className={styles.wrap}>
      {characters.some((character) => !character.canTalk) && (
        <Note icon={MessageCircleHeart}>{t.characters.note}</Note>
      )}
      <ul className={styles.list}>
        {characters.map((character, index) => (
          <li
            key={character.id}
            className={styles.item}
            style={{ '--i': Math.min(index, 8) } as CSSProperties}
          >
            <CharacterCard character={character} onTalk={onTalk} />
          </li>
        ))}
      </ul>
    </div>
  );
}
