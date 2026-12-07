import { X } from 'lucide-react';
import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';

import { IconButton } from '@/components/ui/icon-button/icon-button';
import { cx } from '@/utils/class-names';

import styles from './bottom-sheet.module.scss';
import { useSheetDrag } from './use-sheet-drag';

interface BottomSheetProps {
  open: boolean;
  onClose: () => void;
  /** Accessible name of the sheet. */
  label: string;
  /** Accessible name of the close button. */
  closeLabel: string;
  /** Pinned above the scrolling content, e.g. section tabs. */
  header?: ReactNode;
  children: ReactNode;
}

/**
 * A sheet that slides up over the map on phones. Closes with the close button, Escape, a tap on
 * the dimmed map or a downward swipe on the handle; focus moves in on open and back on close.
 */
export function BottomSheet({
  open,
  onClose,
  label,
  closeLabel,
  header,
  children,
}: BottomSheetProps) {
  const sheetRef = useRef<HTMLDivElement>(null);
  const { offset, handlers } = useSheetDrag(onClose);

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    sheetRef.current?.focus({ preventScroll: true });
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      previous?.focus({ preventScroll: true });
    };
  }, [open, onClose]);

  const dragStyle: CSSProperties | undefined =
    offset === null ? undefined : { transform: `translateY(${offset}px)`, transition: 'none' };

  return (
    <>
      <div className={cx(styles.scrim, open && styles.open)} aria-hidden="true" onClick={onClose} />
      <div
        ref={sheetRef}
        className={cx(styles.sheet, open && styles.open)}
        style={dragStyle}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        tabIndex={-1}
        inert={!open}
      >
        <div className={styles.grabber} {...handlers}>
          <span className={styles.handle} aria-hidden="true" />
        </div>
        <div className={styles.top}>
          <div className={styles.headerSlot}>{header}</div>
          <IconButton icon={X} label={closeLabel} onClick={onClose} />
        </div>
        <div className={styles.content}>{children}</div>
      </div>
    </>
  );
}
