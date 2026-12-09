import { MessageCircleHeart } from 'lucide-react';
import type { CSSProperties } from 'react';

import { Note } from '@/components/ui/note/note';
import { CharacterCard } from '@/features/characters/components/character-card/character-card';
import type { Character } from '@/features/characters/types/character-types';
import { talkAvailability } from '@/features/dialogue/dialogue-availability';
import type { DialoguePhase } from '@/features/dialogue/dialogue-types';
import { useI18n } from '@/i18n/use-i18n';

import styles from './characters-list.module.scss';

interface CharactersListProps {
  characters: readonly Character[];
  phase?: DialoguePhase;
  activeNpcId?: string | null;
  onTalk?: (character: Character) => void;
  onHistory?: (character: Character) => void;
}

export function CharactersList({
  characters,
  phase = 'idle',
  activeNpcId = null,
  onTalk,
  onHistory,
}: CharactersListProps) {
  const { t, localize } = useI18n();
  const partner = characters.find((character) => character.id === activeNpcId);
  const partnerName = phase !== 'idle' && partner ? localize(partner.nameLocalized) : undefined;
  return (
    <div className={styles.wrap}>
      <Note icon={MessageCircleHeart}>{t.characters.note}</Note>
      <ul className={styles.list}>
        {characters.map((character, index) => (
          <li
            key={character.id}
            className={styles.item}
            style={{ '--i': Math.min(index, 8) } as CSSProperties}
          >
            <CharacterCard
              character={character}
              talkState={talkAvailability(character, phase, activeNpcId)}
              partnerName={partnerName}
              onTalk={onTalk}
              onHistory={onHistory}
            />
          </li>
        ))}
      </ul>
    </div>
  );
}
