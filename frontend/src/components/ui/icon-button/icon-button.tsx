import type { LucideIcon } from 'lucide-react';
import type { ButtonHTMLAttributes } from 'react';

import { cx } from '@/utils/class-names';

import styles from './icon-button.module.scss';

interface IconButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  icon: LucideIcon;
  /** Accessible name; also shown as the native tooltip. */
  label: string;
  size?: 'sm' | 'md';
}

/** A square, borderless icon button. */
export function IconButton({
  icon: Icon,
  label,
  size = 'md',
  className,
  type = 'button',
  ...rest
}: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={cx(styles.button, styles[size], className)}
      {...rest}
    >
      <Icon aria-hidden="true" strokeWidth={2} />
    </button>
  );
}
