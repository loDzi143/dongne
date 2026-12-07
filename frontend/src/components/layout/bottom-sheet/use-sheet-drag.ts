import { useRef, useState, type PointerEvent } from 'react';

/** How far (px) or how fast (px/ms) a downward drag must go to dismiss the sheet. */
const CLOSE_DISTANCE = 96;
const CLOSE_VELOCITY = 0.5;

/**
 * Drag-to-dismiss for a bottom sheet's handle. Returns the current downward offset (null while
 * not dragging, so CSS transitions take over) and pointer handlers for the handle.
 */
export function useSheetDrag(onClose: () => void) {
  const [offset, setOffset] = useState<number | null>(null);
  const start = useRef<{ y: number; time: number } | null>(null);
  const last = useRef({ y: 0, time: 0 });

  const onPointerDown = (event: PointerEvent<HTMLElement>) => {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    start.current = { y: event.clientY, time: event.timeStamp };
    last.current = { y: event.clientY, time: event.timeStamp };
    setOffset(0);
  };

  const onPointerMove = (event: PointerEvent<HTMLElement>) => {
    if (!start.current) return;
    last.current = { y: event.clientY, time: event.timeStamp };
    const dy = event.clientY - start.current.y;
    // Resist dragging upwards; the sheet is already as tall as it gets.
    setOffset(dy > 0 ? dy : dy / 6);
  };

  const onPointerEnd = (event: PointerEvent<HTMLElement>) => {
    if (!start.current) return;
    const dy = event.clientY - start.current.y;
    const elapsed = Math.max(1, event.timeStamp - start.current.time);
    const velocity = dy / elapsed;
    start.current = null;
    setOffset(null);
    if (dy > CLOSE_DISTANCE || (dy > 16 && velocity > CLOSE_VELOCITY)) onClose();
  };

  return {
    offset,
    handlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp: onPointerEnd,
      onPointerCancel: onPointerEnd,
    },
  };
}
