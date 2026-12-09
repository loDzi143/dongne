import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useRef, useState } from 'react';

import { useHangulInput } from './use-hangul-input';

function Field({ maxLength = 500 }: { maxLength?: number }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [value, setValue] = useState('');
  const hangul = useHangulInput(inputRef, setValue, true, maxLength);
  const press = (label: string, action: () => void) => (
    <button
      key={label}
      type="button"
      onMouseDown={(event) => {
        event.preventDefault();
      }}
      onClick={action}
    >
      {label}
    </button>
  );
  return (
    <>
      <input
        ref={inputRef}
        aria-label="message"
        value={value}
        onChange={(event) => {
          hangul.onNativeChange(event.target.value);
        }}
      />
      {press('ㄱ', () => {
        hangul.insert('ㄱ');
      })}
      {press('ㅏ', () => {
        hangul.insert('ㅏ');
      })}
      {press('ㄴ', () => {
        hangul.insert('ㄴ');
      })}
      {press('ㅗ', () => {
        hangul.insert('ㅗ');
      })}
      {press('ㅅ', () => {
        hangul.insert('ㅅ');
      })}
      {press('ㄲ', () => {
        hangul.insert('ㄲ');
      })}
      {press('space', () => {
        hangul.insert(' ');
      })}
      {press('backspace', () => {
        hangul.backspace();
      })}
    </>
  );
}

async function tap(name: string): Promise<void> {
  await userEvent.click(screen.getByRole('button', { name }));
}

function messageField(): HTMLInputElement {
  const input = screen.getByRole('textbox', { name: 'message' });
  if (!(input instanceof HTMLInputElement)) throw new Error('expected an input');
  return input;
}

describe('useHangulInput', () => {
  it('composes a syllable, a compound vowel, a batchim and a carried batchim', async () => {
    render(<Field />);
    await tap('ㄱ');
    await tap('ㅏ');
    expect(screen.getByRole('textbox', { name: 'message' })).toHaveValue('가');

    await tap('ㄴ');
    expect(screen.getByRole('textbox', { name: 'message' })).toHaveValue('간');

    await tap('ㅏ');
    expect(screen.getByRole('textbox', { name: 'message' })).toHaveValue('가나');
  });

  it('builds a compound vowel and a double batchim', async () => {
    render(<Field />);
    await tap('ㄱ');
    await tap('ㅗ');
    await tap('ㅏ');
    expect(screen.getByRole('textbox', { name: 'message' })).toHaveValue('과');

    await tap('backspace');
    await tap('backspace');
    await tap('backspace');
    await tap('ㄱ');
    await tap('ㅏ');
    await tap('ㄱ');
    await tap('ㅅ');
    expect(screen.getByRole('textbox', { name: 'message' })).toHaveValue('갃');
  });

  it('deletes an unfinished syllable one jamo at a time', async () => {
    render(<Field />);
    await tap('ㄱ');
    await tap('ㅏ');
    await tap('ㄴ');
    await tap('backspace');
    expect(screen.getByRole('textbox', { name: 'message' })).toHaveValue('가');
    await tap('backspace');
    expect(screen.getByRole('textbox', { name: 'message' })).toHaveValue('ㄱ');
    await tap('backspace');
    expect(screen.getByRole('textbox', { name: 'message' })).toHaveValue('');
  });

  it('inserts a shifted double consonant as one jamo', async () => {
    render(<Field />);
    await tap('ㄲ');
    await tap('ㅏ');
    expect(screen.getByRole('textbox', { name: 'message' })).toHaveValue('까');
  });

  it('keeps physical typing and virtual keys on the same caret', async () => {
    render(<Field />);
    const input = screen.getByRole('textbox', { name: 'message' });
    await userEvent.type(input, 'ab');
    await tap('ㄱ');
    await tap('ㅏ');
    expect(input).toHaveValue('ab가');
    await userEvent.type(input, '!');
    await tap('ㄴ');
    expect(input).toHaveValue('ab가!ㄴ');
  });

  it('inserts at the caret and deletes a selection', async () => {
    render(<Field />);
    const input = messageField();
    await userEvent.type(input, '가나');
    input.setSelectionRange(1, 1);
    input.dispatchEvent(new Event('select'));
    await tap('ㄱ');
    expect(input).toHaveValue('가ㄱ나');

    input.setSelectionRange(0, 2);
    await tap('backspace');
    expect(input).toHaveValue('나');
  });

  it('does not grow past the field limit', async () => {
    render(<Field maxLength={1} />);
    await tap('ㄱ');
    await tap('ㄴ');
    expect(screen.getByRole('textbox', { name: 'message' })).toHaveValue('ㄱ');
  });
});
