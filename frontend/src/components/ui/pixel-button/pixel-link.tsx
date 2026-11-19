import { Link, type LinkProps } from 'react-router';

import { cx } from '@/utils/class-names';

import styles from './pixel-button.module.scss';

type PixelLinkProps = LinkProps & { variant?: 'primary' | 'secondary' };

/** Navigation that looks like a PixelButton. Use it when the action goes to another page. */
export function PixelLink({ variant = 'secondary', className, children, ...rest }: PixelLinkProps) {
  return (
    <Link className={cx(styles.button, styles[variant], styles.link, className)} {...rest}>
      <span className={styles.label}>{children}</span>
    </Link>
  );
}
