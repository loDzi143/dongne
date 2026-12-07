import { useRef, type KeyboardEvent } from 'react';

import { LANGUAGES } from '@/i18n/language';
import { useLanguageStore } from '@/i18n/language-store';
import { useI18n } from '@/i18n/use-i18n';
import { cx } from '@/utils/class-names';

import styles from './language-switch.module.scss';

interface LanguageSwitchProps {
  /** `vertical` stacks the options to fit the icon rail. */
  orientation?: 'horizontal' | 'vertical';
  className?: string;
}

/** Two-way RU / EN switch for the interface language. */
export function LanguageSwitch({ orientation = 'horizontal', className }: LanguageSwitchProps) {
  const { language, t } = useI18n();
  const setLanguage = useLanguageStore((state) => state.setLanguage);
  const groupRef = useRef<HTMLDivElement>(null);

  // Radio-group keyboard model: arrows move the selection.
  const onKeyDown = (event: KeyboardEvent) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const index = LANGUAGES.findIndex((option) => option.id === language);
    const next = LANGUAGES[(index + step + LANGUAGES.length) % LANGUAGES.length];
    if (!next) return;
    setLanguage(next.id);
    groupRef.current?.querySelector<HTMLButtonElement>(`[data-language="${next.id}"]`)?.focus();
  };

  return (
    <div
      ref={groupRef}
      className={cx(styles.switch, styles[orientation], className)}
      role="radiogroup"
      aria-label={t.language}
      title={t.language}
      onKeyDown={onKeyDown}
    >
      {LANGUAGES.map((option) => {
        const checked = option.id === language;
        return (
          <button
            key={option.id}
            type="button"
            role="radio"
            data-language={option.id}
            aria-checked={checked}
            aria-label={option.native}
            lang={option.id}
            tabIndex={checked ? 0 : -1}
            className={cx(styles.option, checked && styles.checked)}
            onClick={() => {
              setLanguage(option.id);
            }}
          >
            {option.short}
          </button>
        );
      })}
    </div>
  );
}
