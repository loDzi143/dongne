import { useEffect, useRef, useState, type CSSProperties } from 'react';

import { Button } from '@/components/ui/button/button';
import { CHARACTER_PROFILES } from '@/features/characters/data/character-profiles';
import {
  bubbleDuration,
  bubbleHead,
  bubbleSides,
  type BubbleSide,
} from '@/features/dialogue/dialogue-layout';
import { messagesOf, useDialogueStore } from '@/features/dialogue/dialogue-store';
import type {
  DialogueAnchors,
  DialogueMessage,
  ScreenActor,
} from '@/features/dialogue/dialogue-types';
import type { GameEngine } from '@/features/game/engine/game-engine';
import { useI18n } from '@/i18n/use-i18n';
import { cx } from '@/utils/class-names';

import styles from './dialogue-overlay.module.scss';

const EMPTY_ANCHORS: DialogueAnchors = {
  scale: 1,
  hover: null,
  selected: null,
  player: null,
  partner: null,
};

interface DialogueOverlayProps {
  engine: GameEngine;
}

function useDialogueAnchors(engine: GameEngine): DialogueAnchors {
  const [anchors, setAnchors] = useState<DialogueAnchors>(EMPTY_ANCHORS);
  useEffect(() => engine.onDialogueAnchors(setAnchors), [engine]);
  return anchors;
}

/** The latest line from one speaker, hidden again after it has had time to be read. */
function useSpeechLine(
  messages: readonly DialogueMessage[],
  sender: DialogueMessage['sender'],
  active: boolean,
) {
  const latest = [...messages].reverse().find((message) => message.sender === sender) ?? null;
  const latestId = latest?.id ?? null;
  const latestText = latest?.text ?? '';
  const [expiredId, setExpiredId] = useState<string | null>(null);

  useEffect(() => {
    if (!active || !latestId) return undefined;
    const timer = window.setTimeout(() => {
      setExpiredId(latestId);
    }, bubbleDuration(latestText));
    return () => {
      window.clearTimeout(timer);
    };
  }, [active, latestId, latestText]);

  if (!latest || !active || expiredId === latest.id) return null;
  return latest;
}

/**
 * Names, the Talk button and speech bubbles drawn over the map in screen space.
 * The button is the only part that takes clicks, so the hero can still be walked around it.
 */
export function DialogueOverlay({ engine }: DialogueOverlayProps) {
  const anchors = useDialogueAnchors(engine);
  const phase = useDialogueStore((state) => state.phase);
  const dialogueId = useDialogueStore((state) => state.activeDialogueId);
  const history = useDialogueStore((state) => state.history);
  const messages = messagesOf(history, dialogueId);
  const talking = phase === 'dialogue';
  const playerLine = useSpeechLine(messages, 'player', talking);
  const npcLine = useSpeechLine(messages, 'npc', talking);
  const layerRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const { t, localize } = useI18n();

  useEffect(() => {
    const layer = layerRef.current;
    if (!layer) return undefined;
    const update = () => {
      setWidth(layer.clientWidth);
    };
    const observer = new ResizeObserver(update);
    observer.observe(layer);
    const frame = window.requestAnimationFrame(update);
    return () => {
      window.cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, []);

  const sides =
    anchors.player && anchors.partner
      ? bubbleSides(anchors.player, anchors.partner)
      : { player: 'right' as const, partner: 'left' as const };

  const names = [anchors.hover, anchors.selected].filter((actor): actor is ScreenActor => {
    if (!actor) return false;
    if (talking && actor.id === anchors.partner?.id) return false;
    return true;
  });
  const uniqueNames = names.filter(
    (actor, index) => names.findIndex((other) => other.id === actor.id) === index,
  );

  const selected = anchors.selected;
  const flipTalk = selected !== null && width > 0 && selected.x > width - 150;

  return (
    <div ref={layerRef} className={styles.layer}>
      {uniqueNames.map((actor) => {
        const profile = CHARACTER_PROFILES[actor.id];
        if (!profile) return null;
        return (
          <span
            key={actor.id}
            className={styles.name}
            lang="ko"
            style={nameAbove(actor, anchors.scale)}
          >
            {profile.nameKo}
          </span>
        );
      })}

      {selected && phase === 'idle' ? (
        <span className={styles.talk} style={beside(selected, anchors.scale, flipTalk)}>
          <Button
            size="sm"
            aria-label={labelFor(selected.id, t, localize)}
            onClick={() => {
              engine.beginDialogue(selected.id);
            }}
          >
            {t.characters.talk}
          </Button>
        </span>
      ) : null}

      {playerLine && anchors.player && (
        <p
          className={cx(styles.bubble, tailClass(sides.player))}
          style={besideBody(anchors.player, anchors.scale, sides.player)}
        >
          <span className={styles.bubbleText}>{playerLine.text}</span>
        </p>
      )}
      {npcLine && anchors.partner && (
        <p
          className={cx(styles.bubble, tailClass(sides.partner))}
          lang="ko"
          style={besideBody(anchors.partner, anchors.scale, sides.partner)}
        >
          <span className={styles.bubbleText}>{npcLine.text}</span>
        </p>
      )}
    </div>
  );
}

function labelFor(
  npcId: string,
  t: ReturnType<typeof useI18n>['t'],
  localize: ReturnType<typeof useI18n>['localize'],
): string {
  const profile = CHARACTER_PROFILES[npcId];
  return profile ? t.characters.talkLabel(localize(profile.nameLocalized)) : t.characters.talk;
}

/** Just under the top of a ~22 px frame, so the name sits on the hair. */
const NAME_WORLD = 19;
function nameAbove(actor: ScreenActor, scale: number): CSSProperties {
  return {
    left: actor.x,
    top: actor.y - NAME_WORLD * scale,
    transform: 'translate(-50%, -100%)',
  };
}

function besideBody(actor: ScreenActor, scale: number, side: BubbleSide): CSSProperties {
  const outward = 8 * scale + 4;
  return {
    left: actor.x + (side === 'right' ? outward : -outward),
    top: bubbleHead(actor.y, scale),
    transform: side === 'right' ? 'translate(0, -50%)' : 'translate(-100%, -50%)',
  };
}

function tailClass(side: BubbleSide): string | undefined {
  return side === 'left' ? styles.tailRight : styles.tailLeft;
}

function beside(actor: ScreenActor, scale: number, flip: boolean): CSSProperties {
  const gap = Math.max(10, 12 * scale);
  return {
    left: actor.x + (flip ? -gap : gap),
    top: actor.y - 16 * scale,
    transform: flip ? 'translate(-100%, -50%)' : 'translate(0, -50%)',
  };
}
