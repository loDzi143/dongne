import { GripVertical, Keyboard, Send } from 'lucide-react';
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from 'react';

import { Button } from '@/components/ui/button/button';
import { CharacterAvatar } from '@/features/characters/components/character-avatar/character-avatar';
import { CHARACTER_PROFILES } from '@/features/characters/data/character-profiles';
import { characterSprite } from '@/features/characters/utils/get-characters';
import {
  isNearBottom,
  panelUsesCompactKeyboard,
  resizeDialogueWidth,
  type DialogueEdge,
} from '@/features/dialogue/dialogue-layout';
import { messagesOf, useDialogueStore } from '@/features/dialogue/dialogue-store';
import { useMediaQuery } from '@/hooks/use-media-query';
import { useI18n } from '@/i18n/use-i18n';
import { cx } from '@/utils/class-names';

import logStyles from '../dialogue-log.module.scss';
import { KoreanKeyboard } from '../korean-keyboard/korean-keyboard';
import { PressButton } from '../korean-keyboard/press-button';
import { useHangulInput } from '../korean-keyboard/use-hangul-input';
import styles from './dialogue-panel.module.scss';

interface DialoguePanelProps {
  onEnd: () => void;
}

/** Lifts the panel above the on-screen keyboard without moving the map layout. */
function useKeyboardInset(): number {
  const [inset, setInset] = useState(0);

  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return undefined;
    const sync = () => {
      const covered = window.innerHeight - viewport.offsetTop - viewport.height;
      setInset(Math.max(0, Math.round(covered)));
    };
    sync();
    viewport.addEventListener('resize', sync);
    viewport.addEventListener('scroll', sync);
    return () => {
      viewport.removeEventListener('resize', sync);
      viewport.removeEventListener('scroll', sync);
    };
  }, []);

  return inset;
}

interface PanelPlace {
  x: number;
  y: number;
  width: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** A mouse or trackpad, as opposed to a fingertip. Read at the moment of the event. */
function hasFinePointer(): boolean {
  return window.matchMedia('(pointer: fine)').matches;
}

/**
 * The live conversation, docked to the bottom of the map until the player drags it.
 * History of finished talks is a separate view; this panel only shows the one that is open now.
 */
export function DialoguePanel({ onEnd }: DialoguePanelProps) {
  const { t, localize } = useI18n();
  const npcId = useDialogueStore((state) => state.activeNpcId);
  const dialogueId = useDialogueStore((state) => state.activeDialogueId);
  const history = useDialogueStore((state) => state.history);
  const pendingReply = useDialogueStore((state) => state.pendingReply);
  const sendMessage = useDialogueStore((state) => state.sendMessage);
  const messages = messagesOf(history, dialogueId);
  const profile = npcId ? CHARACTER_PROFILES[npcId] : undefined;
  const inset = useKeyboardInset();
  const transcriptRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const stickRef = useRef(true);
  const inputRef = useRef<HTMLInputElement>(null);
  const composingRef = useRef(false);
  const dragRef = useRef<{ pointerId: number; dx: number; dy: number } | null>(null);
  const [draft, setDraft] = useState('');
  const [place, setPlace] = useState<PanelPlace | null>(null);
  const [keyboardOpen, setKeyboardOpen] = useState(hasFinePointer);
  const [narrowKeyboard, setNarrowKeyboard] = useState(false);
  // Same signal as the autofocus below: a fine pointer has a hardware keyboard.
  const finePointer = useMediaQuery('(pointer: fine)');
  const hangul = useHangulInput(inputRef, setDraft, Boolean(profile && npcId));
  const tailId = messages.at(-1)?.id;

  useLayoutEffect(() => {
    const transcript = transcriptRef.current;
    if (!transcript || !stickRef.current) return;
    transcript.scrollTop = transcript.scrollHeight;
  }, [tailId]);

  useEffect(() => {
    if (hasFinePointer()) inputRef.current?.focus();
  }, [dialogueId, finePointer]);

  // A touch field that stays focused keeps the system keyboard up. That resizes the
  // dynamic viewport on every show and hide, so the map flashes and keeps flashing
  // after our keyboard closes. Leave the field blurred; inputMode none blocks the
  // system keyboard if a key later places the caret.
  useEffect(() => {
    if (!keyboardOpen || hasFinePointer()) return;
    inputRef.current?.blur();
  }, [keyboardOpen, finePointer]);

  // Phone key size follows the window the player actually has, not only the screen.
  useEffect(() => {
    const panel = panelRef.current;
    if (!panel || typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(() => {
      setNarrowKeyboard(panelUsesCompactKeyboard(panel.offsetWidth));
    });
    observer.observe(panel);
    return () => {
      observer.disconnect();
    };
  }, [npcId, dialogueId]);

  if (!profile || !npcId) return null;
  const name = localize(profile.nameLocalized);
  const sprite = characterSprite(npcId);

  const submit = () => {
    if (composingRef.current || pendingReply) return;
    const text = draft;
    const input = inputRef.current;
    setDraft('');
    if (input) input.value = '';
    hangul.reset();
    void sendMessage(text);
    inputRef.current?.focus({ preventScroll: true });
  };

  const placeWidth = (
    origin: { left: number; top: number; width: number; height: number },
    dx: number,
    edge: DialogueEdge,
    bounds: { width: number; height: number },
  ) => {
    const next = resizeDialogueWidth(origin, dx, edge, bounds.width);
    setPlace({
      x: next.x,
      y: clamp(origin.top, 0, Math.max(0, bounds.height - origin.height)),
      width: next.width,
    });
  };

  const resizeEdge = (target: HTMLButtonElement): DialogueEdge =>
    target.dataset.edge === 'right' ? 'right' : 'left';

  const onResizeStart = (event: PointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0) return;
    const edge = resizeEdge(event.currentTarget);
    const panel = panelRef.current;
    const parent = panel?.offsetParent;
    if (!panel || !(parent instanceof HTMLElement)) return;
    event.preventDefault();
    const bounds = parent.getBoundingClientRect();
    const rect = panel.getBoundingClientRect();
    const origin = {
      left: rect.left - bounds.left,
      top: rect.top - bounds.top,
      width: rect.width,
      height: rect.height,
    };
    const box = { width: bounds.width, height: bounds.height };
    const originX = event.clientX;
    const pointerId = event.pointerId;
    const move = (ev: globalThis.PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      placeWidth(origin, ev.clientX - originX, edge, box);
    };
    const end = (ev: globalThis.PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
  };

  const onResizeKey = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    const edge = resizeEdge(event.currentTarget);
    const panel = panelRef.current;
    const parent = panel?.offsetParent;
    if (!panel || !(parent instanceof HTMLElement)) return;
    event.preventDefault();
    const bounds = parent.getBoundingClientRect();
    const rect = panel.getBoundingClientRect();
    placeWidth(
      {
        left: rect.left - bounds.left,
        top: rect.top - bounds.top,
        width: rect.width,
        height: rect.height,
      },
      event.key === 'ArrowRight' ? 16 : -16,
      edge,
      bounds,
    );
  };

  const onDragStart = (event: PointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0) return;
    const panel = panelRef.current;
    const parent = panel?.offsetParent;
    if (!panel || !(parent instanceof HTMLElement)) return;
    event.preventDefault();
    const bounds = parent.getBoundingClientRect();
    const rect = panel.getBoundingClientRect();
    const drag = {
      pointerId: event.pointerId,
      dx: event.clientX - rect.left,
      dy: event.clientY - rect.top,
    };
    dragRef.current = drag;
    setPlace({ x: rect.left - bounds.left, y: rect.top - bounds.top, width: rect.width });

    const move = (ev: globalThis.PointerEvent) => {
      if (dragRef.current?.pointerId !== ev.pointerId) return;
      const current = panelRef.current;
      const host = current?.offsetParent;
      if (!current || !(host instanceof HTMLElement)) return;
      const box = host.getBoundingClientRect();
      const width = current.offsetWidth;
      const height = current.offsetHeight;
      setPlace({
        x: clamp(ev.clientX - box.left - drag.dx, 0, Math.max(0, box.width - width)),
        y: clamp(ev.clientY - box.top - drag.dy, 0, Math.max(0, box.height - height)),
        width,
      });
    };
    const end = (ev: globalThis.PointerEvent) => {
      if (dragRef.current?.pointerId !== ev.pointerId) return;
      dragRef.current = null;
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
  };

  return (
    <section
      ref={panelRef}
      className={cx(styles.panel, place && styles.placed, keyboardOpen && styles.withKeyboard)}
      style={
        place
          ? {
              left: place.x,
              top: place.y,
              width: place.width,
              right: 'auto',
              bottom: 'auto',
              transform: 'none',
            }
          : inset > 0
            ? { bottom: `calc(${String(inset)}px + var(--space-2))` }
            : undefined
      }
      role="region"
      aria-label={t.dialogue.logLabel(name)}
    >
      <button
        type="button"
        className={cx(styles.resize, styles.resizeLeft)}
        aria-label={t.dialogue.resizeLeft}
        title={t.dialogue.resizeLeft}
        data-edge="left"
        onPointerDown={onResizeStart}
        onKeyDown={onResizeKey}
      />
      <button
        type="button"
        className={cx(styles.resize, styles.resizeRight)}
        aria-label={t.dialogue.resizeRight}
        title={t.dialogue.resizeRight}
        data-edge="right"
        onPointerDown={onResizeStart}
        onKeyDown={onResizeKey}
      />
      <header className={styles.header}>
        <button
          type="button"
          className={styles.drag}
          aria-label={t.dialogue.drag}
          title={t.dialogue.drag}
          onPointerDown={onDragStart}
        >
          <GripVertical strokeWidth={2} aria-hidden="true" />
        </button>
        {sprite && <CharacterAvatar sprite={sprite} compact />}
        <div className={styles.titles}>
          <h2 className={styles.name} lang="ko">
            {profile.nameKo}
          </h2>
          <p className={styles.sub}>{name}</p>
        </div>
        <Button
          size="sm"
          variant="secondary"
          aria-label={t.dialogue.endLabel(name)}
          onClick={onEnd}
        >
          {t.dialogue.end}
        </Button>
      </header>

      <div
        ref={transcriptRef}
        className={styles.transcript}
        role="log"
        aria-label={t.dialogue.logLabel(name)}
        onScroll={() => {
          const transcript = transcriptRef.current;
          if (transcript) stickRef.current = isNearBottom(transcript);
        }}
      >
        <div className={logStyles.log}>
          {messages.map((message) => {
            const fromNpc = message.sender === 'npc';
            return (
              <p
                key={message.id}
                className={cx(logStyles.line, fromNpc ? logStyles.npc : logStyles.player)}
                lang={fromNpc ? 'ko' : undefined}
              >
                <span className={logStyles.who}>{fromNpc ? profile.nameKo : t.dialogue.you}</span>
                {message.text}
              </p>
            );
          })}
        </div>
      </div>

      <form
        className={styles.composer}
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <input
          ref={inputRef}
          className={styles.input}
          type="text"
          value={draft}
          maxLength={500}
          placeholder={t.dialogue.placeholder}
          aria-label={t.dialogue.placeholder}
          disabled={pendingReply}
          enterKeyHint="send"
          inputMode={keyboardOpen && !hasFinePointer() ? 'none' : 'text'}
          onFocus={() => {
            if (hasFinePointer()) setKeyboardOpen(true);
          }}
          onChange={(event) => {
            hangul.onNativeChange(event.target.value);
          }}
          onCompositionStart={() => {
            composingRef.current = true;
          }}
          onCompositionEnd={() => {
            composingRef.current = false;
          }}
        />
        <PressButton
          className={cx(styles.keyboardToggle, keyboardOpen && styles.keyboardOn)}
          aria-pressed={keyboardOpen}
          aria-label={keyboardOpen ? t.dialogue.keyboardHide : t.dialogue.keyboardShow}
          title={keyboardOpen ? t.dialogue.keyboardHide : t.dialogue.keyboardShow}
          onPress={() => {
            setKeyboardOpen((open) => !open);
          }}
        >
          <Keyboard strokeWidth={2} aria-hidden="true" />
        </PressButton>
        <button
          className={styles.send}
          type="submit"
          aria-label={t.dialogue.send}
          title={t.dialogue.send}
          disabled={pendingReply || draft.trim() === ''}
        >
          <Send strokeWidth={2} aria-hidden="true" />
        </button>
      </form>
      {keyboardOpen && (
        <KoreanKeyboard
          narrow={narrowKeyboard}
          disabled={pendingReply}
          onInsert={hangul.insert}
          onBackspace={hangul.backspace}
          onEnter={submit}
        />
      )}
    </section>
  );
}
