import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { currentDialogueAgent } from '@/features/dialogue/dialogue-agent';
import type {
  DialogueMessage,
  DialogueMotionEvent,
  DialoguePhase,
  DialogueRecord,
  DialogueSender,
} from '@/features/dialogue/dialogue-types';
import { persistStorage, storageKey } from '@/lib/storage/safe-storage';

interface DialogueState {
  phase: DialoguePhase;
  activeNpcId: string | null;
  activeDialogueId: string | null;
  /** Newest conversation first. Includes the live one until it ends. A greeting with no reply is dropped. */
  history: DialogueRecord[];
  /** Neighbour whose archive is open in the side panel. Not persisted. */
  historyNpcId: string | null;
  pendingReply: boolean;
  applyMotion: (event: DialogueMotionEvent) => void;
  sendMessage: (text: string) => Promise<void>;
  openHistory: (npcId: string) => void;
  closeHistory: () => void;
}

function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `dlg-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function createMessage(sender: DialogueSender, text: string, sentAt = Date.now()): DialogueMessage {
  return { id: createId(), sender, text, sentAt };
}

function isSender(value: unknown): value is DialogueSender {
  return value === 'player' || value === 'npc';
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

/** Drops anything that is not a conversation we wrote, so a bad save cannot break the panel. */
export function sanitizeHistory(value: unknown): DialogueRecord[] {
  if (!Array.isArray(value)) return [];
  const records: DialogueRecord[] = [];
  for (const item of value) {
    if (!isRecord(item)) continue;
    if (typeof item.id !== 'string' || typeof item.npcId !== 'string') continue;
    if (typeof item.createdAt !== 'number' || !Array.isArray(item.messages)) continue;
    const messages: DialogueMessage[] = [];
    for (const entry of item.messages) {
      if (!isRecord(entry)) continue;
      if (typeof entry.id !== 'string' || typeof entry.text !== 'string') continue;
      if (!isSender(entry.sender) || typeof entry.sentAt !== 'number') continue;
      messages.push({
        id: entry.id,
        sender: entry.sender,
        text: entry.text,
        sentAt: entry.sentAt,
      });
    }
    const record = {
      id: item.id,
      npcId: item.npcId,
      createdAt: item.createdAt,
      messages,
    };
    if (isUnansweredGreeting(record)) continue;
    records.push(record);
  }
  return records;
}

/** The neighbour spoke once and the player never answered. That talk is not a history entry. */
export function isUnansweredGreeting(record: Pick<DialogueRecord, 'messages'>): boolean {
  const [only] = record.messages;
  return record.messages.length === 1 && only?.sender === 'npc';
}

function withoutUnansweredGreeting(
  history: readonly DialogueRecord[],
  dialogueId: string | null,
): DialogueRecord[] {
  if (!dialogueId) return history.slice();
  const record = history.find((item) => item.id === dialogueId);
  if (!record || !isUnansweredGreeting(record)) return history.slice();
  return history.filter((item) => item.id !== dialogueId);
}

export function messagesOf(
  history: readonly DialogueRecord[],
  dialogueId: string | null,
): DialogueMessage[] {
  if (!dialogueId) return [];
  return history.find((record) => record.id === dialogueId)?.messages ?? [];
}

/** Past talks with one neighbour. The live conversation stays in the bottom panel only. */
export function historyForNpc(
  history: readonly DialogueRecord[],
  npcId: string,
  activeDialogueId: string | null,
): DialogueRecord[] {
  return history.filter((record) => record.npcId === npcId && record.id !== activeDialogueId);
}

function appendMessage(
  history: readonly DialogueRecord[],
  dialogueId: string,
  message: DialogueMessage,
) {
  return history.map((record) =>
    record.id === dialogueId ? { ...record, messages: [...record.messages, message] } : record,
  );
}

export const useDialogueStore = create<DialogueState>()(
  persist(
    (set, get) => ({
      phase: 'idle',
      activeNpcId: null,
      activeDialogueId: null,
      history: [],
      historyNpcId: null,
      pendingReply: false,
      applyMotion: (event) => {
        if (event.type === 'approaching') {
          set({
            phase: 'approaching',
            activeNpcId: event.npcId,
            activeDialogueId: null,
            pendingReply: false,
          });
          return;
        }
        if (event.type === 'dialogue') {
          const state = get();
          if (
            state.phase === 'dialogue' &&
            state.activeNpcId === event.npcId &&
            state.activeDialogueId
          ) {
            return;
          }
          const createdAt = Date.now();
          const record: DialogueRecord = {
            id: createId(),
            npcId: event.npcId,
            createdAt,
            messages: [
              createMessage('npc', currentDialogueAgent().opening(event.npcId), createdAt),
            ],
          };
          set({
            phase: 'dialogue',
            activeNpcId: event.npcId,
            activeDialogueId: record.id,
            pendingReply: false,
            history: [record, ...state.history],
          });
          return;
        }
        if (event.type === 'end') {
          const state = get();
          set({
            phase: 'ending',
            history: withoutUnansweredGreeting(state.history, state.activeDialogueId),
          });
          return;
        }
        const state = get();
        set({
          phase: 'idle',
          activeNpcId: null,
          activeDialogueId: null,
          pendingReply: false,
          history: withoutUnansweredGreeting(state.history, state.activeDialogueId),
        });
      },
      sendMessage: async (text) => {
        const trimmed = text.trim();
        if (!trimmed) return;
        const state = get();
        if (state.phase !== 'dialogue' || !state.activeDialogueId || !state.activeNpcId) return;
        if (state.pendingReply) return;

        const dialogueId = state.activeDialogueId;
        const npcId = state.activeNpcId;
        const playerMessage = createMessage('player', trimmed);
        set({
          pendingReply: true,
          history: appendMessage(state.history, dialogueId, playerMessage),
        });

        try {
          const messages = messagesOf(get().history, dialogueId);
          const reply = await currentDialogueAgent().reply({
            npcId,
            playerText: trimmed,
            messages,
          });
          const latest = get();
          if (latest.phase !== 'dialogue' || latest.activeDialogueId !== dialogueId) return;
          set({
            history: appendMessage(latest.history, dialogueId, createMessage('npc', reply)),
          });
        } catch {
          // The player's line stays. A future agent can fail without closing the talk.
        } finally {
          if (get().activeDialogueId === dialogueId) set({ pendingReply: false });
        }
      },
      openHistory: (npcId) => {
        set({ historyNpcId: npcId });
      },
      closeHistory: () => {
        set({ historyNpcId: null });
      },
    }),
    {
      name: storageKey('dialogues'),
      version: 1,
      storage: persistStorage,
      partialize: ({ history }) => ({ history }),
      merge: (persisted, current) => {
        const state = (persisted ?? {}) as { history?: unknown };
        return { ...current, history: sanitizeHistory(state.history) };
      },
    },
  ),
);
