import { ArrowLeft, MessageCircle } from 'lucide-react';
import { useState } from 'react';

import { Button } from '@/components/ui/button/button';
import { Note } from '@/components/ui/note/note';
import type { Character } from '@/features/characters/types/character-types';
import { historyForNpc, useDialogueStore } from '@/features/dialogue/dialogue-store';
import type { DialogueRecord } from '@/features/dialogue/dialogue-types';
import { useI18n } from '@/i18n/use-i18n';
import { cx } from '@/utils/class-names';

import logStyles from '../dialogue-log.module.scss';
import styles from './dialogue-history.module.scss';

interface DialogueHistoryProps {
  character: Character;
  onBack: () => void;
}

function formatWhen(timestamp: number, language: string): string {
  return new Intl.DateTimeFormat(language === 'ru' ? 'ru-RU' : 'en-GB', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(timestamp);
}

/** Read-only archive of finished talks with one neighbour. */
export function DialogueHistory({ character, onBack }: DialogueHistoryProps) {
  const { t, language, localize } = useI18n();
  const history = useDialogueStore((state) => state.history);
  const activeDialogueId = useDialogueStore((state) => state.activeDialogueId);
  const records = historyForNpc(history, character.id, activeDialogueId);
  const [openId, setOpenId] = useState<string | null>(null);
  const open = records.find((record) => record.id === openId) ?? null;
  const name = localize(character.nameLocalized);

  return (
    <div className={styles.wrap}>
      <Button
        className={styles.back}
        size="sm"
        variant="ghost"
        icon={ArrowLeft}
        onClick={open ? () => { setOpenId(null); } : onBack}
      >
        {open ? t.dialogue.backToList : t.dialogue.historyBack}
      </Button>
      <div>
        <h3 className={styles.title} lang="ko">
          {character.nameKo}
        </h3>
        <p className={styles.sub}>{t.dialogue.historyTitle(name)}</p>
        {open && (
          <time className={styles.when} dateTime={new Date(open.createdAt).toISOString()}>
            {formatWhen(open.createdAt, language)}
          </time>
        )}
      </div>
      {open ? (
        <Transcript record={open} nameKo={character.nameKo} you={t.dialogue.you} />
      ) : records.length === 0 ? (
        <Note icon={MessageCircle}>{t.dialogue.historyEmpty}</Note>
      ) : (
        <ul className={styles.list}>
          {records.map((record) => (
            <li key={record.id}>
              <button type="button" className={styles.record} onClick={() => { setOpenId(record.id); }}>
                <span>{formatWhen(record.createdAt, language)}</span>
                <span className={styles.count}>{String(record.messages.length)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Transcript({
  record,
  nameKo,
  you,
}: {
  record: DialogueRecord;
  nameKo: string;
  you: string;
}) {
  return (
    <div className={cx(styles.transcript, logStyles.log)}>
      {record.messages.map((message) => {
        const fromNpc = message.sender === 'npc';
        return (
          <p
            key={message.id}
            className={cx(logStyles.line, fromNpc ? logStyles.npc : logStyles.player)}
            lang={fromNpc ? 'ko' : undefined}
          >
            <span className={logStyles.who}>{fromNpc ? nameKo : you}</span>
            {message.text}
          </p>
        );
      })}
    </div>
  );
}
