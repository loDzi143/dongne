import { MessageCircle } from 'lucide-react';

import { Button } from '@/components/ui/button/button';
import { CharacterAvatar } from '@/features/characters/components/character-avatar/character-avatar';
import type { Character } from '@/features/characters/types/character-types';
import { useI18n } from '@/i18n/use-i18n';

import styles from './character-card.module.scss';

interface CharacterCardProps {
  character: Character;
  onTalk?: (character: Character) => void;
}

/** A resident: their sprite, Korean name, a line about them and the (for now inactive) Talk button. */
export function CharacterCard({ character, onTalk }: CharacterCardProps) {
  const canTalk = character.canTalk && Boolean(onTalk);
  const { t, localize } = useI18n();
  const name = localize(character.nameLocalized);
  return (
    <article className={styles.card} data-npc-id={character.id}>
      <div className={styles.head}>
        <CharacterAvatar sprite={character.sprite} />
        <div className={styles.names}>
          <h3 className={styles.name} lang="ko">
            {character.nameKo}
          </h3>
          <p className={styles.romanized}>{name}</p>
        </div>
      </div>
      <p className={styles.bio}>{localize(character.bio)}</p>
      <div className={styles.footer}>
        <span className={styles.role}>{localize(character.role)}</span>
        <Button
          size="sm"
          icon={MessageCircle}
          disabled={!canTalk}
          aria-label={t.characters.talkLabel(name)}
          title={canTalk ? undefined : t.comingSoon}
          onClick={() => onTalk?.(character)}
        >
          {t.characters.talk}
        </Button>
      </div>
    </article>
  );
}
