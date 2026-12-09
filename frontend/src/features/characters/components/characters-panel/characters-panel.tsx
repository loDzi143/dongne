import { CharactersList } from '@/features/characters/components/characters-list/characters-list';
import type { Character } from '@/features/characters/types/character-types';
import { DialogueHistory } from '@/features/dialogue/components/dialogue-history/dialogue-history';
import { useDialogueStore } from '@/features/dialogue/dialogue-store';

interface CharactersPanelProps {
  characters: readonly Character[];
  onTalk: (character: Character) => void;
}

/** Neighbour list, or the read-only archive of talks with one of them. */
export function CharactersPanel({ characters, onTalk }: CharactersPanelProps) {
  const historyNpcId = useDialogueStore((state) => state.historyNpcId);
  const closeHistory = useDialogueStore((state) => state.closeHistory);
  const openHistory = useDialogueStore((state) => state.openHistory);
  const phase = useDialogueStore((state) => state.phase);
  const activeNpcId = useDialogueStore((state) => state.activeNpcId);
  const character = characters.find((entry) => entry.id === historyNpcId);

  if (character) {
    return <DialogueHistory character={character} onBack={closeHistory} />;
  }

  return (
    <CharactersList
      characters={characters}
      phase={phase}
      activeNpcId={activeNpcId}
      onTalk={onTalk}
      onHistory={(entry) => {
        openHistory(entry.id);
      }}
    />
  );
}
