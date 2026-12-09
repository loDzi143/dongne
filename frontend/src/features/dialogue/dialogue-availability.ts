import type { Character } from '@/features/characters/types/character-types';
import type { DialoguePhase } from '@/features/dialogue/dialogue-types';

/** What the Talk button on a neighbour's card should do right now. */
export type TalkAvailability = 'ready' | 'away' | 'approaching' | 'talking' | 'busy';

/**
 * Talk stays available across places: the hero walks to the neighbour's home first.
 * While one conversation is underway, every other Talk button waits.
 */
export function talkAvailability(
  character: Pick<Character, 'id'>,
  phase: DialoguePhase,
  activeNpcId: string | null,
): TalkAvailability {
  if (phase === 'idle') return 'ready';
  if (character.id === activeNpcId) return phase === 'approaching' ? 'approaching' : 'talking';
  return 'busy';
}
