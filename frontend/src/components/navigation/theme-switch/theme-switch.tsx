import { Moon, Sun } from 'lucide-react';
import { useRef, type KeyboardEvent } from 'react';

import { useSettingsStore } from '@/features/settings/stores/settings-store';
import type { ThemePreference } from '@/features/settings/types/settings-types';
import { useI18n } from '@/i18n/use-i18n';
import { cx } from '@/utils/class-names';

import styles from './theme-switch.module.scss';

interface ThemeSwitchProps {
  /** `vertical` stacks the options to fit the icon rail. */
  orientation?: 'horizontal' | 'vertical';
  className?: string;
}

/** Two-way light / dark switch. Light is the default. */
export function ThemeSwitch({ orientation = 'horizontal', className }: ThemeSwitchProps) {
  const { t } = useI18n();
  const theme = useSettingsStore((state) => state.theme);
  const setTheme = useSettingsStore((state) => state.setTheme);
  const groupRef = useRef<HTMLDivElement>(null);

  const options: { id: ThemePreference; label: string; icon: typeof Sun }[] = [
    { id: 'light', label: t.themeLight, icon: Sun },
    { id: 'dark', label: t.themeDark, icon: Moon },
  ];

  // Radio-group keyboard model: arrows move the selection.
  const onKeyDown = (event: KeyboardEvent) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const index = options.findIndex((option) => option.id === theme);
    const next = options[(index + step + options.length) % options.length];
    if (!next) return;
    setTheme(next.id);
    groupRef.current?.querySelector<HTMLButtonElement>(`[data-theme="${next.id}"]`)?.focus();
  };

  return (
    <div
      ref={groupRef}
      className={cx(styles.switch, styles[orientation], className)}
      role="radiogroup"
      aria-label={t.theme}
      title={t.theme}
      onKeyDown={onKeyDown}
    >
      {options.map((option) => {
        const checked = option.id === theme;
        const Icon = option.icon;
        return (
          <button
            key={option.id}
            type="button"
            role="radio"
            data-theme={option.id}
            aria-checked={checked}
            aria-label={option.label}
            tabIndex={checked ? 0 : -1}
            className={cx(styles.option, checked && styles.checked)}
            onClick={() => {
              setTheme(option.id);
            }}
          >
            <Icon aria-hidden="true" strokeWidth={2} />
          </button>
        );
      })}
    </div>
  );
}
