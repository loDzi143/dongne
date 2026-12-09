/** Where a conversation is in its lifetime. */
export type DialoguePhase = 'idle' | 'approaching' | 'dialogue' | 'ending';

export type DialogueSender = 'player' | 'npc';

export interface DialogueMessage {
  id: string;
  sender: DialogueSender;
  text: string;
  /** Unix milliseconds. */
  sentAt: number;
}

/** One finished or in-progress conversation with a single neighbour. */
export interface DialogueRecord {
  id: string;
  npcId: string;
  /** Unix milliseconds, when the neighbour's greeting was stored. */
  createdAt: number;
  messages: DialogueMessage[];
}

/**
 * Movement-side events from the game engine. Message text stays in the dialogue store;
 * the engine only says when the hero has arrived, given up, or the talk has ended.
 */
export type DialogueMotionEvent =
  | { type: 'approaching'; npcId: string }
  | { type: 'dialogue'; npcId: string }
  | { type: 'cancel'; npcId: string }
  | { type: 'end'; npcId: string }
  | { type: 'idle' };

/** Feet of someone on the map, in CSS pixels of the game viewport. */
export interface ScreenActor {
  id: string;
  x: number;
  y: number;
}

/** Positions the DOM overlay needs. High-frequency data stays out of the persisted store. */
export interface DialogueAnchors {
  /** CSS pixels per world pixel. */
  scale: number;
  hover: ScreenActor | null;
  selected: ScreenActor | null;
  player: ScreenActor | null;
  partner: ScreenActor | null;
}
