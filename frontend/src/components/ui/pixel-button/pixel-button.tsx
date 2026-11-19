import type { ButtonHTMLAttributes, ReactNode } from 'react';

import { PixelIcon } from '@/components/ui/pixel-icon/pixel-icon';
import type { PixelIconName } from '@/components/ui/pixel-icon/pixel-icon-shapes';
import { cx } from '@/utils/class-names';

import styles from './pixel-button.module.scss';

type PixelButtonVariant = 'primary' | 'secondary';

type PixelButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> & {
  variant?: PixelButtonVariant;
  icon?: PixelIconName;
} & (
    | { children: ReactNode; iconOnly?: false }
    | { children?: never; iconOnly: true; 'aria-label': string }
  );

/**
 * The game's key-shaped button: notched pixel frame with a ledge that presses down.
 * Icon-only buttons must pass `aria-label`.
 */
export function PixelButton({
  variant = 'secondary',
  icon,
  iconOnly,
  children,
  className,
  type = 'button',
  ...rest
}: PixelButtonProps) {
  return (
    <button
      type={type}
      className={cx(styles.button, styles[variant], iconOnly && styles.iconOnly, className)}
      {...rest}
    >
      {icon && <PixelIcon name={icon} size={24} />}
      {children && <span className={styles.label}>{children}</span>}
    </button>
  );
}
