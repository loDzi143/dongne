export interface ScrollMetrics {
  scrollHeight: number;
  scrollTop: number;
  clientHeight: number;
}

/** True when the reader is already at the latest lines, within a few pixels of the end. */
export function isNearBottom(metrics: ScrollMetrics, threshold = 32): boolean {
  return metrics.scrollHeight - metrics.scrollTop - metrics.clientHeight <= threshold;
}

/** Narrowest the conversation window can be dragged. A smaller map wins, so it still fits. */
export const MIN_DIALOGUE_WIDTH = 350;

/** At this window width and below, the on-screen keys use the phone size. */
export const COMPACT_KEYBOARD_PANEL = 450;

export function panelUsesCompactKeyboard(width: number): boolean {
  return width <= COMPACT_KEYBOARD_PANEL;
}

export type DialogueEdge = 'left' | 'right';

/**
 * New left and width after dragging one side. The opposite edge stays put,
 * and the window stays inside the map, never narrower than 350px.
 */
export function resizeDialogueWidth(
  origin: { left: number; width: number },
  dx: number,
  edge: DialogueEdge,
  boundsWidth: number,
): { x: number; width: number } {
  if (edge === 'right') {
    const room = Math.max(0, boundsWidth - Math.max(origin.left, 0));
    const minWidth = Math.min(MIN_DIALOGUE_WIDTH, room);
    const width = clampWidth(origin.width + dx, minWidth, Math.max(minWidth, room));
    return { x: Math.max(origin.left, 0), width };
  }
  const right = Math.min(Math.max(origin.left, 0) + origin.width, boundsWidth);
  const minWidth = Math.min(MIN_DIALOGUE_WIDTH, boundsWidth, right);
  const width = clampWidth(origin.width - dx, minWidth, Math.max(minWidth, right));
  return { x: right - width, width };
}

function clampWidth(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

const BUBBLE_MS_MIN = 5200;
const BUBBLE_MS_MAX = 9000;

/** How long a speech bubble stays up. Longer lines get a little more time, then it caps. */
export function bubbleDuration(text: string): number {
  return Math.min(BUBBLE_MS_MAX, BUBBLE_MS_MIN + text.length * 40);
}

export type BubbleSide = 'left' | 'right';

/**
 * Puts each line on the outer side of its speaker, so the two bubbles sit apart
 * instead of stacking over the pair. The left-hand figure gets the bubble on
 * their left, the right-hand figure on their right.
 */
export function bubbleSides(
  player: { x: number },
  partner: { x: number },
): { player: BubbleSide; partner: BubbleSide } {
  if (player.x <= partner.x) return { player: 'left', partner: 'right' };
  return { player: 'right', partner: 'left' };
}

/** World pixels from the feet up to the middle of the head on a ~21px frame. */
const HEAD_WORLD = 14;

/**
 * Screen Y of a bubble's centre, level with this speaker's head.
 * Each person keeps their own height: indoors the neighbour stands behind a
 * counter, well above the hero, and a shared line would miss both heads.
 */
export function bubbleHead(feetY: number, scale: number): number {
  return feetY - HEAD_WORLD * scale;
}
