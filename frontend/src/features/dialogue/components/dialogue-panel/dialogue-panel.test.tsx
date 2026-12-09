import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { messagesOf, useDialogueStore } from '@/features/dialogue/dialogue-store';
import { useLanguageStore } from '@/i18n/language-store';

import { DialoguePanel } from './dialogue-panel';

function setPointer(fine: boolean): void {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query.includes('pointer: fine')
      ? fine
      : query.includes('pointer: coarse')
        ? !fine
        : false,
    media: query,
    onchange: null,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    dispatchEvent: () => false,
  }));
}

function openTalk(): void {
  useDialogueStore.getState().applyMotion({ type: 'dialogue', npcId: 'student-minjun' });
}

function playerTexts(): string[] {
  const state = useDialogueStore.getState();
  return messagesOf(state.history, state.activeDialogueId)
    .filter((message) => message.sender === 'player')
    .map((message) => message.text);
}

describe('DialoguePanel keyboard', () => {
  beforeEach(() => {
    useLanguageStore.setState({ language: 'ru' });
    useDialogueStore.setState({
      phase: 'idle',
      activeNpcId: null,
      activeDialogueId: null,
      history: [],
      historyNpcId: null,
      pendingReply: false,
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('opens on focus with a fine pointer and stays open after a message', async () => {
    setPointer(true);
    openTalk();
    render(<DialoguePanel onEnd={vi.fn()} />);

    expect(screen.getByRole('button', { name: 'Изменить ширину слева' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Изменить ширину справа' })).toBeInTheDocument();
    const keyboard = screen.getByRole('group', { name: 'Корейская клавиатура' });
    const input = screen.getByRole('textbox', { name: 'Напишите сообщение' });
    expect(input).toHaveFocus();

    await userEvent.click(within(keyboard).getByRole('button', { name: 'ㄱ' }));
    await userEvent.click(within(keyboard).getByRole('button', { name: 'ㅏ' }));
    expect(input).toHaveValue('가');
    expect(screen.getByRole('group', { name: 'Корейская клавиатура' })).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Скрыть клавиатуру' }));
    expect(screen.queryByRole('group', { name: 'Корейская клавиатура' })).not.toBeInTheDocument();
    expect(input).toHaveValue('가');

    await userEvent.click(screen.getByRole('button', { name: 'Показать клавиатуру' }));
    expect(input).toHaveValue('가');

    await userEvent.click(
      within(screen.getByRole('group', { name: 'Корейская клавиатура' })).getByRole('button', {
        name: 'Отправить',
      }),
    );
    expect(playerTexts()).toContain('가');
    expect(input).toHaveValue('');
    expect(screen.getByRole('group', { name: 'Корейская клавиатура' })).toBeInTheDocument();
  });

  it('stays closed on a coarse pointer until the icon is pressed', async () => {
    setPointer(false);
    openTalk();
    render(<DialoguePanel onEnd={vi.fn()} />);
    const input = screen.getByRole('textbox', { name: 'Напишите сообщение' });

    await userEvent.click(input);
    expect(screen.queryByRole('group', { name: 'Корейская клавиатура' })).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Показать клавиатуру' }));
    expect(screen.getByRole('group', { name: 'Корейская клавиатура' })).toBeInTheDocument();
    expect(input).toHaveAttribute('inputmode', 'none');
    expect(input).not.toHaveFocus();

    await userEvent.click(screen.getByRole('button', { name: 'Скрыть клавиатуру' }));
    expect(screen.queryByRole('group', { name: 'Корейская клавиатура' })).not.toBeInTheDocument();
    expect(input).toHaveAttribute('inputmode', 'text');
    expect(input).not.toHaveFocus();
  });

  it('accepts a hardware keyboard and the send button on the same field', async () => {
    setPointer(true);
    openTalk();
    render(<DialoguePanel onEnd={vi.fn()} />);
    const input = screen.getByRole('textbox', { name: 'Напишите сообщение' });

    await userEvent.type(input, 'hello');
    await userEvent.click(
      within(screen.getByRole('group', { name: 'Корейская клавиатура' })).getByRole('button', {
        name: 'ㄱ',
      }),
    );
    expect(input).toHaveValue('helloㄱ');

    const composer = input.closest('form');
    if (!composer) throw new Error('composer missing');
    await userEvent.click(within(composer).getByRole('button', { name: 'Отправить' }));
    expect(playerTexts()).toContain('helloㄱ');
    expect(input).toHaveValue('');

    await userEvent.type(input, 'x{Enter}');
    expect(playerTexts()).toContain('x');
    expect(screen.getByRole('group', { name: 'Корейская клавиатура' })).toBeInTheDocument();
  });
});
