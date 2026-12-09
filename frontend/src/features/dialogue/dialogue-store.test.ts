import { storageKey } from '@/lib/storage/safe-storage';

import { resetDialogueAgent, setDialogueAgent } from './dialogue-agent';
import { historyForNpc, messagesOf, useDialogueStore } from './dialogue-store';

function resetStore(): void {
  resetDialogueAgent();
  useDialogueStore.setState({
    phase: 'idle',
    activeNpcId: null,
    activeDialogueId: null,
    history: [],
    historyNpcId: null,
    pendingReply: false,
  });
}

describe('useDialogueStore', () => {
  beforeEach(() => {
    resetStore();
  });

  it('greets when the hero arrives and keeps each talk as its own record', async () => {
    const { applyMotion, sendMessage } = useDialogueStore.getState();
    applyMotion({ type: 'approaching', npcId: 'student-minjun' });
    expect(useDialogueStore.getState().phase).toBe('approaching');
    expect(useDialogueStore.getState().history).toHaveLength(0);

    applyMotion({ type: 'dialogue', npcId: 'student-minjun' });
    const first = useDialogueStore.getState();
    expect(first.phase).toBe('dialogue');
    expect(messagesOf(first.history, first.activeDialogueId)).toMatchObject([
      { sender: 'npc', text: '안녕하세요?' },
    ]);

    await sendMessage('  안녕  ');
    const talking = useDialogueStore.getState();
    expect(messagesOf(talking.history, talking.activeDialogueId)).toMatchObject([
      { sender: 'npc', text: '안녕하세요?' },
      { sender: 'player', text: '안녕' },
      { sender: 'npc', text: '좋아요' },
    ]);
    expect(talking.history[0]?.messages[1]?.sentAt).toEqual(expect.any(Number));

    applyMotion({ type: 'end', npcId: 'student-minjun' });
    expect(useDialogueStore.getState().phase).toBe('ending');
    applyMotion({ type: 'idle' });

    applyMotion({ type: 'dialogue', npcId: 'student-minjun' });
    const second = useDialogueStore.getState();
    expect(second.history).toHaveLength(2);
    expect(second.history[0]?.id).not.toBe(second.history[1]?.id);
    expect(second.history[0]?.npcId).toBe('student-minjun');
    expect(historyForNpc(second.history, 'student-minjun', second.activeDialogueId)).toHaveLength(
      1,
    );
  });

  it('drops a talk that never got past the greeting', () => {
    const { applyMotion } = useDialogueStore.getState();
    applyMotion({ type: 'dialogue', npcId: 'student-minjun' });
    expect(useDialogueStore.getState().history).toHaveLength(1);

    applyMotion({ type: 'end', npcId: 'student-minjun' });
    applyMotion({ type: 'idle' });

    expect(useDialogueStore.getState()).toMatchObject({
      phase: 'idle',
      activeDialogueId: null,
      history: [],
    });
  });

  it('does not keep a record when the walk to the neighbour is cancelled', () => {
    const { applyMotion } = useDialogueStore.getState();
    applyMotion({ type: 'approaching', npcId: 'ajumma-misook' });
    applyMotion({ type: 'cancel', npcId: 'ajumma-misook' });
    applyMotion({ type: 'idle' });
    expect(useDialogueStore.getState()).toMatchObject({
      phase: 'idle',
      activeNpcId: null,
      history: [],
    });
  });

  it('ignores blank lines and a second send while a reply is still pending', async () => {
    let release: (text: string) => void = () => undefined;
    setDialogueAgent({
      opening: () => '안녕하세요?',
      reply: () =>
        new Promise((resolve) => {
          release = resolve;
        }),
    });
    useDialogueStore.getState().applyMotion({ type: 'dialogue', npcId: 'mom-jieun' });
    const send = useDialogueStore.getState().sendMessage('하나');
    await Promise.resolve();
    expect(useDialogueStore.getState().pendingReply).toBe(true);
    await useDialogueStore.getState().sendMessage('둘');
    await useDialogueStore.getState().sendMessage('   ');
    release('좋아요');
    await send;

    const { history, activeDialogueId } = useDialogueStore.getState();
    expect(messagesOf(history, activeDialogueId).map((message) => message.text)).toEqual([
      '안녕하세요?',
      '하나',
      '좋아요',
    ]);
  });

  it('persists finished talks and restores them', async () => {
    useDialogueStore.getState().applyMotion({ type: 'dialogue', npcId: 'grandpa-youngsoo' });
    await useDialogueStore.getState().sendMessage('안녕하세요');
    const savedId = useDialogueStore.getState().activeDialogueId;
    useDialogueStore.getState().applyMotion({ type: 'idle' });

    const raw = window.localStorage.getItem(storageKey('dialogues'));
    expect(raw).not.toBeNull();
    expect(JSON.parse(raw ?? '{}')).toMatchObject({
      state: { history: [{ id: savedId, npcId: 'grandpa-youngsoo' }] },
    });

    useDialogueStore.setState({ history: [] });
    window.localStorage.setItem(storageKey('dialogues'), raw ?? '');
    await useDialogueStore.persist.rehydrate();
    const restored = useDialogueStore.getState();
    expect(restored.phase).toBe('idle');
    expect(restored.history[0]?.messages.map((message) => message.text)).toEqual([
      '안녕하세요?',
      '안녕하세요',
      '좋아요',
    ]);
  });

  it('does not restore a saved talk that is only a greeting', async () => {
    window.localStorage.setItem(
      storageKey('dialogues'),
      JSON.stringify({
        state: {
          history: [
            {
              id: 'greet-only',
              npcId: 'student-minjun',
              createdAt: 1,
              messages: [{ id: 'm', sender: 'npc', text: '안녕하세요?', sentAt: 1 }],
            },
          ],
        },
        version: 1,
      }),
    );
    await useDialogueStore.persist.rehydrate();
    expect(useDialogueStore.getState().history).toEqual([]);
  });

  it('drops a corrupt save instead of crashing', async () => {
    window.localStorage.setItem(
      storageKey('dialogues'),
      JSON.stringify({
        state: { history: [{ id: 1 }, { id: 'ok', npcId: 'x', createdAt: 5, messages: [] }] },
        version: 1,
      }),
    );
    await useDialogueStore.persist.rehydrate();
    expect(useDialogueStore.getState().history).toEqual([
      { id: 'ok', npcId: 'x', createdAt: 5, messages: [] },
    ]);
  });
});
