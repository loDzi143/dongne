import type { DialogueMessage } from '@/features/dialogue/dialogue-types';

export interface DialogueReplyContext {
  npcId: string;
  playerText: string;
  messages: readonly DialogueMessage[];
}

/**
 * Where a neighbour's lines come from. The stub is the only implementation for now.
 * A later agent replaces this object; the panel and the saved history stay the same.
 */
export interface DialogueAgent {
  opening(npcId: string): string;
  reply(context: DialogueReplyContext): Promise<string>;
}

const stubDialogueAgent: DialogueAgent = {
  opening: () => '안녕하세요?',
  reply: () => Promise.resolve('좋아요'),
};

let agent: DialogueAgent = stubDialogueAgent;

export function currentDialogueAgent(): DialogueAgent {
  return agent;
}

/** Swaps the line source. Tests and a future model call this; the UI does not. */
export function setDialogueAgent(next: DialogueAgent): void {
  agent = next;
}

export function resetDialogueAgent(): void {
  agent = stubDialogueAgent;
}
