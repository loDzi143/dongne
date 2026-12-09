import { History, MessageCircle } from 'lucide-react';
import { useId } from 'react';

import { Button } from '@/components/ui/button/button';
import { CharacterAvatar } from '@/features/characters/components/character-avatar/character-avatar';
import type { Character } from '@/features/characters/types/character-types';
import type { TalkAvailability } from '@/features/dialogue/dialogue-availability';
import { useI18n } from '@/i18n/use-i18n';
import { cx } from '@/utils/class-names';

import styles from './character-card.module.scss';

interface CharacterCardProps {
  character: Character;
  talkState?: TalkAvailability;
  /** Name of the neighbour the hero is already walking to or talking with. */
  partnerName?: string;
  onTalk?: (character: Character) => void;
  onHistory?: (character: Character) => void;
}

/** A resident: their sprite, Korean name, a line about them, and Talk / history. */
export function CharacterCard({
  character,
  talkState = 'ready',
  partnerName,
  onTalk,
  onHistory,
}: CharacterCardProps) {
  const { t, localize } = useI18n();
  const historyTipId = useId();
  const talkTipId = useId();
  const name = localize(character.nameLocalized);
  const engaged = talkState === 'approaching' || talkState === 'talking';
  const talkText =
    talkState === 'approaching'
      ? t.dialogue.approaching
      : talkState === 'talking'
        ? t.dialogue.inProgress
        : t.characters.talk;
  const talkLabel =
    talkState === 'approaching'
      ? t.dialogue.approachingLabel(name)
      : talkState === 'talking'
        ? t.dialogue.inProgressLabel(name)
        : talkState === 'away'
          ? t.dialogue.awayLabel(name)
          : t.characters.talkLabel(name);
  const talkTitle = partnerName
    ? t.dialogue.inProgressLabel(partnerName)
    : talkState === 'away'
      ? t.dialogue.away
      : talkState === 'busy'
        ? t.dialogue.busy
        : undefined;
  return (
    <article
      className={cx(styles.card, engaged && styles.talking, onHistory && styles.openable)}
      data-npc-id={character.id}
      data-talk-state={talkState}
      onClick={() => onHistory?.(character)}
    >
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
        <div className={styles.actions}>
          <span className={styles.tipHost}>
            <button
              type="button"
              className={styles.history}
              aria-label={t.dialogue.historyLabel(name)}
              aria-describedby={historyTipId}
              onClick={(event) => {
                event.stopPropagation();
                onHistory?.(character);
              }}
            >
              <History strokeWidth={2} />
            </button>
            <span id={historyTipId} role="tooltip" className={styles.tip}>
              {t.dialogue.historyTip}
            </span>
          </span>
          <span className={cx(styles.tipHost, styles.tipEnd)}>
            <span
              className={styles.talk}
              onClick={(event) => {
                event.stopPropagation();
              }}
            >
              <Button
                size="sm"
                icon={MessageCircle}
                disabled={talkState !== 'ready' || !character.canTalk || !onTalk}
                aria-label={talkLabel}
                aria-describedby={talkTitle ? talkTipId : undefined}
                onClick={(event) => {
                  event.stopPropagation();
                  onTalk?.(character);
                }}
              >
                {talkText}
              </Button>
            </span>
            {talkTitle ? (
              <span id={talkTipId} role="tooltip" className={styles.tip}>
                {talkTitle}
              </span>
            ) : null}
          </span>
        </div>
      </div>
    </article>
  );
}
