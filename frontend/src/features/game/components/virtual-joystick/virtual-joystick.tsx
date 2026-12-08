import { useEffect, useRef, useState, type PointerEvent } from 'react';

import type { Point } from '@/features/game/types/game-types';
import { cx } from '@/utils/class-names';

import styles from './virtual-joystick.module.scss';

const DEADZONE = 0.12;
/** Maximum travel of the thumb knob as a fraction of the pad's radius. */
const MAX_TRAVEL_RATIO = 0.62;

interface VirtualJoystickProps {
  onChange: (vector: Point) => void;
  label: string;
  hidden?: boolean;
}

/**
 * Touch-friendly virtual thumbstick for mobile devices.
 * Drives the player directly without triggering React re-renders during drag.
 */
export function VirtualJoystick({ onChange, label, hidden = false }: VirtualJoystickProps) {
  const padRef = useRef<HTMLDivElement>(null);
  const thumbRef = useRef<HTMLDivElement>(null);
  const pointerIdRef = useRef<number | null>(null);
  const onChangeRef = useRef(onChange);
  const [active, setActive] = useState(false);

  useEffect(() => {
    onChangeRef.current = onChange;
  });

  useEffect(() => {
    if (!hidden) return;
    pointerIdRef.current = null;
    if (thumbRef.current) thumbRef.current.style.transform = 'translate3d(0, 0, 0)';
    onChangeRef.current({ x: 0, y: 0 });
  }, [hidden]);

  useEffect(() => {
    return () => {
      onChangeRef.current({ x: 0, y: 0 });
    };
  }, []);

  const updateFromClient = (clientX: number, clientY: number): void => {
    const pad = padRef.current;
    if (!pad) return;
    const rect = pad.getBoundingClientRect();
    const radius = rect.width / 2;
    const maxTravel = Math.max(1, radius * MAX_TRAVEL_RATIO);
    const dx = clientX - (rect.left + radius);
    const dy = clientY - (rect.top + radius);
    const dist = Math.hypot(dx, dy);
    const clampedDist = Math.min(dist, maxTravel);
    const nx = dist > 0 ? dx / dist : 0;
    const ny = dist > 0 ? dy / dist : 0;

    if (thumbRef.current) {
      thumbRef.current.style.transform = `translate3d(${String(nx * clampedDist)}px, ${String(ny * clampedDist)}px, 0)`;
    }

    const strength = clampedDist / maxTravel;
    if (strength < DEADZONE) {
      onChangeRef.current({ x: 0, y: 0 });
      return;
    }
    const scaled = (strength - DEADZONE) / (1 - DEADZONE);
    onChangeRef.current({ x: nx * scaled, y: ny * scaled });
  };

  const release = (): void => {
    if (pointerIdRef.current === null) return;
    pointerIdRef.current = null;
    setActive(false);
    if (thumbRef.current) thumbRef.current.style.transform = 'translate3d(0, 0, 0)';
    onChangeRef.current({ x: 0, y: 0 });
  };

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>): void => {
    if (pointerIdRef.current !== null) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    pointerIdRef.current = event.pointerId;
    setActive(true);
    updateFromClient(event.clientX, event.clientY);
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>): void => {
    if (pointerIdRef.current !== event.pointerId) return;
    event.stopPropagation();
    updateFromClient(event.clientX, event.clientY);
  };

  const handlePointerEnd = (event: PointerEvent<HTMLDivElement>): void => {
    if (pointerIdRef.current !== event.pointerId) return;
    event.stopPropagation();
    release();
  };

  const isActive = active && !hidden;

  return (
    <div
      ref={padRef}
      className={cx(styles.pad, isActive && styles.active, hidden && styles.hidden)}
      role="group"
      aria-label={label}
      aria-hidden={hidden || undefined}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      onLostPointerCapture={handlePointerEnd}
    >
      <span className={cx(styles.tick, styles.tickN)} aria-hidden="true" />
      <span className={cx(styles.tick, styles.tickS)} aria-hidden="true" />
      <span className={cx(styles.tick, styles.tickW)} aria-hidden="true" />
      <span className={cx(styles.tick, styles.tickE)} aria-hidden="true" />
      <div ref={thumbRef} className={styles.thumb} />
    </div>
  );
}
