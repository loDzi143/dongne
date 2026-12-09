import { useState } from 'react';

import { useI18n } from '@/i18n/use-i18n';
import { cx } from '@/utils/class-names';

import { DUBEOLSIK_ROWS, type DubeolsikKey } from './dubeolsik';
import styles from './korean-keyboard.module.scss';
import { PressButton } from './press-button';

interface KoreanKeyboardProps {
  disabled?: boolean;
  /** Phone key height and letter size. Also used when the dialogue window is 450px or narrower. */
  narrow?: boolean;
  onInsert: (symbol: string) => void;
  onBackspace: () => void;
  onEnter: () => void;
}

/** Compact 두벌식 keyboard. Composition and sending stay with the caller. */
export function KoreanKeyboard({
  disabled = false,
  narrow = false,
  onInsert,
  onBackspace,
  onEnter,
}: KoreanKeyboardProps) {
  const { t } = useI18n();
  const [shifted, setShifted] = useState(false);
  const top = DUBEOLSIK_ROWS[0];
  const middle = DUBEOLSIK_ROWS[1];
  const lower = DUBEOLSIK_ROWS[2];

  const typeSymbol = (symbol: string) => {
    onInsert(symbol);
    setShifted(false);
  };

  if (!top || !middle || !lower) return null;

  return (
    <div
      className={cx(styles.keyboard, narrow && styles.narrow)}
      lang="ko"
      role="group"
      aria-label={t.dialogue.keyboard}
    >
      <div className={styles.row}>
        {top.map((item) => (
          <LetterKey
            key={item.id}
            item={item}
            shifted={shifted}
            disabled={disabled}
            onType={typeSymbol}
          />
        ))}
        <PressButton
          className={cx(styles.key, styles.wide)}
          aria-label={t.dialogue.backspace}
          title={t.dialogue.backspace}
          disabled={disabled}
          onPress={onBackspace}
        >
          <span className={styles.face} lang="en">
            backspace
          </span>
        </PressButton>
      </div>

      <div className={styles.row}>
        {middle.map((item) => (
          <LetterKey
            key={item.id}
            item={item}
            shifted={shifted}
            disabled={disabled}
            onType={typeSymbol}
          />
        ))}
        <PressButton
          className={cx(styles.key, styles.wide)}
          aria-label={t.dialogue.send}
          title={t.dialogue.send}
          disabled={disabled}
          onPress={onEnter}
        >
          <span className={styles.face} lang="en">
            {'< enter'}
          </span>
        </PressButton>
      </div>

      <div className={styles.row}>
        <PressButton
          className={cx(styles.key, styles.wide, shifted && styles.shiftOn)}
          aria-label={t.dialogue.shift}
          title={t.dialogue.shift}
          aria-pressed={shifted}
          disabled={disabled}
          onPress={() => {
            setShifted((on) => !on);
          }}
        >
          <span className={styles.face} lang="en">
            shift
          </span>
        </PressButton>
        {lower.map((item) => (
          <LetterKey
            key={item.id}
            item={item}
            shifted={shifted}
            disabled={disabled}
            onType={typeSymbol}
          />
        ))}
        <PressButton
          className={styles.key}
          disabled={disabled}
          onPress={() => {
            typeSymbol('?');
          }}
        >
          ?
        </PressButton>
      </div>

      <div className={styles.row}>
        <PressButton
          className={cx(styles.key, styles.space)}
          aria-label={t.dialogue.space}
          disabled={disabled}
          onPress={() => {
            typeSymbol(' ');
          }}
        />
      </div>
    </div>
  );
}

function LetterKey({
  item,
  shifted,
  disabled,
  onType,
}: {
  item: DubeolsikKey;
  shifted: boolean;
  disabled: boolean;
  onType: (symbol: string) => void;
}) {
  const symbol = shifted ? item.shifted : item.normal;
  return (
    <PressButton
      className={styles.key}
      disabled={disabled}
      onPress={() => {
        onType(symbol);
      }}
    >
      {symbol}
    </PressButton>
  );
}
