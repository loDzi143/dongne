import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { useLanguageStore } from '@/i18n/language-store';

import { KoreanKeyboard } from './korean-keyboard';
import styles from './korean-keyboard.module.scss';

describe('KoreanKeyboard', () => {
  beforeEach(() => {
    useLanguageStore.setState({ language: 'ru' });
  });

  it('uses the phone key size when the dialogue window is narrow', () => {
    const { rerender } = render(
      <KoreanKeyboard narrow onInsert={vi.fn()} onBackspace={vi.fn()} onEnter={vi.fn()} />,
    );
    const keyboard = screen.getByRole('group', { name: 'Корейская клавиатура' });
    expect(keyboard).toHaveClass(styles.narrow);

    rerender(<KoreanKeyboard onInsert={vi.fn()} onBackspace={vi.fn()} onEnter={vi.fn()} />);
    expect(screen.getByRole('group', { name: 'Корейская клавиатура' })).not.toHaveClass(
      styles.narrow,
    );
  });

  it('follows the reference rows: letters, backspace, enter, shift, question mark, space', () => {
    render(<KoreanKeyboard onInsert={vi.fn()} onBackspace={vi.fn()} onEnter={vi.fn()} />);
    const keyboard = screen.getByRole('group', { name: 'Корейская клавиатура' });
    expect(keyboard).toHaveAttribute('lang', 'ko');
    const faces = screen.getAllByRole('button').map((button) => button.textContent);
    expect(faces).toEqual([
      ...'ㅂㅈㄷㄱㅅㅛㅕㅑㅐㅔ'.split(''),
      'backspace',
      ...'ㅁㄴㅇㄹㅎㅗㅓㅏㅣ'.split(''),
      '< enter',
      'shift',
      ...'ㅋㅌㅊㅍㅠㅜㅡ'.split(''),
      '?',
      '',
    ]);
    expect(screen.getByRole('button', { name: 'Шифт' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Удалить' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Пробел' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Отправить' })).toBeInTheDocument();
  });

  it('shifts for one symbol, then returns to the base layout', async () => {
    const onInsert = vi.fn();
    render(<KoreanKeyboard onInsert={onInsert} onBackspace={vi.fn()} onEnter={vi.fn()} />);
    const shift = screen.getByRole('button', { name: 'Шифт' });

    await userEvent.click(shift);
    expect(shift).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'ㅃ' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'ㅒ' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'ㅛ' })).toBeInTheDocument();

    await userEvent.click(shift);
    expect(shift).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByRole('button', { name: 'ㅂ' })).toBeInTheDocument();

    await userEvent.click(shift);
    await userEvent.click(screen.getByRole('button', { name: 'ㅃ' }));
    expect(onInsert).toHaveBeenCalledTimes(1);
    expect(onInsert).toHaveBeenCalledWith('ㅃ');
    expect(shift).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByRole('button', { name: 'ㅂ' })).toBeInTheDocument();
  });

  it('inserts a letter once when the click follows the pointer press', async () => {
    const onInsert = vi.fn();
    render(<KoreanKeyboard onInsert={onInsert} onBackspace={vi.fn()} onEnter={vi.fn()} />);
    const key = screen.getByRole('button', { name: 'ㄱ' });

    fireEvent.pointerDown(key, { button: 0 });
    await act(async () => {
      await new Promise((resolve) => {
        setTimeout(resolve, 0);
      });
    });
    fireEvent.click(key);

    expect(onInsert).toHaveBeenCalledTimes(1);
    expect(onInsert).toHaveBeenCalledWith('ㄱ');
  });

  it('still inserts from a click that has no pointer press', () => {
    const onInsert = vi.fn();
    render(<KoreanKeyboard onInsert={onInsert} onBackspace={vi.fn()} onEnter={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'ㄱ' }));
    expect(onInsert).toHaveBeenCalledTimes(1);
    expect(onInsert).toHaveBeenCalledWith('ㄱ');
  });

  it('sends on enter and inserts a space without a newline', async () => {
    const onInsert = vi.fn();
    const onEnter = vi.fn();
    render(<KoreanKeyboard onInsert={onInsert} onBackspace={vi.fn()} onEnter={onEnter} />);
    await userEvent.click(screen.getByRole('button', { name: '?' }));
    await userEvent.click(screen.getByRole('button', { name: 'Пробел' }));
    await userEvent.click(screen.getByRole('button', { name: 'Отправить' }));
    expect(onInsert).toHaveBeenCalledWith('?');
    expect(onInsert).toHaveBeenCalledWith(' ');
    expect(onEnter).toHaveBeenCalledTimes(1);
    expect(onInsert).not.toHaveBeenCalledWith('\n');
  });
});
