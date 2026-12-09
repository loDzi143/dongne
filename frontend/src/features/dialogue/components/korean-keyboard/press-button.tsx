import { useRef, type ButtonHTMLAttributes, type PointerEvent as ReactPointerEvent } from 'react';

type PressButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'onClick' | 'type'> & {
  onPress: () => void;
};

/** A click that belongs to a pointer press already handled on pointerdown. */
const POINTER_CLICK_MS = 700;

/**
 * A key that types on pointer-down and does not take focus from the message field.
 * Cancelling pointerdown keeps the caret in the input. The click for that same press
 * arrives when the finger lifts, so it is ignored for a short window afterwards.
 * Keyboard activation (Enter / Space on a focused key) still arrives as a click.
 */
export function PressButton({ onPress, ...rest }: PressButtonProps) {
  const pressedAt = useRef(0);

  const onPointerDown = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0) return;
    event.preventDefault();
    pressedAt.current = performance.now();
    onPress();
  };

  const onClick = () => {
    if (pressedAt.current !== 0 && performance.now() - pressedAt.current < POINTER_CLICK_MS) return;
    onPress();
  };

  return <button type="button" {...rest} onPointerDown={onPointerDown} onClick={onClick} />;
}
