import { ArrowLeft } from 'lucide-react';
import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
} from 'react';

import { Button } from '@/components/ui/button/button';
import { mediaQueries } from '@/config/breakpoints';
import { DialogueOverlay } from '@/features/dialogue/components/dialogue-overlay/dialogue-overlay';
import { DialoguePanel } from '@/features/dialogue/components/dialogue-panel/dialogue-panel';
import { useDialogueStore } from '@/features/dialogue/dialogue-store';
import { GameControls } from '@/features/game/components/game-controls/game-controls';
import { VirtualJoystick } from '@/features/game/components/virtual-joystick/virtual-joystick';
import type { GameEngine } from '@/features/game/engine/game-engine';
import { useGameStore } from '@/features/game/stores/game-store';
import type { Point } from '@/features/game/types/game-types';
import { DEFAULT_WORLD, WORLD_PALETTES } from '@/features/game/world/map/world-config';
import { PLACE_KIND_STYLES, PLACES } from '@/features/locations/data/places';
import { useResolvedTheme } from '@/features/settings/hooks/use-resolved-theme';
import { useSettingsStore } from '@/features/settings/stores/settings-store';
import { useMediaQuery } from '@/hooks/use-media-query';
import { useI18n } from '@/i18n/use-i18n';
import { useUiStore } from '@/stores/ui-store';
import { cx } from '@/utils/class-names';

import styles from './game-viewport.module.scss';

const GameCanvas = lazy(async () => {
  const module = await import('@/features/game/components/game-canvas/game-canvas');
  return { default: module.GameCanvas };
});

interface GameViewportProps {
  /**
   * Frame, hint and the tile-grid toggle around the canvas. When false the map is shown bare
   * and edge to edge with only the zoom controls, and the tile grid stays off.
   */
  chrome?: boolean;
  /** Optional callback receiving the live engine instance for sibling UI controls (e.g. side panel). */
  onEngineChange?: (engine: GameEngine | null) => void;
}

/**
 * The window onto the town and its interiors. Owns the engine instance for its lifetime and
 * forwards UI settings (theme, grid) to it as commands.
 */
export function GameViewport({ chrome = true, onEngineChange }: GameViewportProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [engine, setEngine] = useState<GameEngine | null>(null);
  const status = useGameStore((state) => state.status);
  const location = useGameStore((state) => state.location);
  const isTransitioning = useGameStore((state) => state.isTransitioning);
  const setStatus = useGameStore((state) => state.setStatus);
  const setZoom = useGameStore((state) => state.setZoom);
  const setLocationState = useGameStore((state) => state.setLocationState);
  const gridSetting = useSettingsStore((state) => state.showGrid);
  const showGrid = chrome && gridSetting;
  const palette = WORLD_PALETTES[useResolvedTheme()];
  const isCompact = useMediaQuery(mediaQueries.compact);
  const isTouchDevice = useMediaQuery('(pointer: coarse)');
  const isSheetOpen = useUiStore((state) => state.isSheetOpen);
  const dialoguePhase = useDialogueStore((state) => state.phase);
  const showJoystick = (isCompact || isTouchDevice) && dialoguePhase !== 'dialogue';
  const { t, localize } = useI18n();
  const [initialOptions] = useState(() => ({ world: DEFAULT_WORLD, palette, showGrid }));

  const handleEngineChange = useCallback(
    (nextEngine: GameEngine | null) => {
      setEngine(nextEngine);
      onEngineChange?.(nextEngine);
    },
    [onEngineChange],
  );

  const handleJoystickChange = useCallback(
    (vector: Point) => {
      engine?.setJoystickInput(vector);
    },
    [engine],
  );

  useEffect(() => {
    setStatus('loading');
    return () => {
      setStatus('idle');
      setZoom(null);
      setLocationState('town', false);
    };
  }, [setStatus, setZoom, setLocationState]);

  useEffect(() => {
    if (!engine) return;
    let active = true;
    setZoom(engine.getZoom());
    const initialLoc = engine.getLocationState();
    setLocationState(initialLoc.location, initialLoc.isTransitioning);
    // Keep the loading screen until the map art is drawn (the engine logs any load error).
    void engine.loaded.then(() => {
      if (active) setStatus('ready');
    });
    const unsubscribeZoom = engine.onZoomChange(setZoom);
    const unsubscribeLocation = engine.onLocationChange(
      ({ location: loc, isTransitioning: tx }) => {
        setLocationState(loc, tx);
      },
    );
    const unsubscribeDialogue = engine.onDialogueMotion((event) => {
      useDialogueStore.getState().applyMotion(event);
      if (event.type === 'approaching') useUiStore.getState().closeSheet();
    });
    return () => {
      active = false;
      unsubscribeZoom();
      unsubscribeLocation();
      unsubscribeDialogue();
      useDialogueStore.getState().applyMotion({ type: 'idle' });
    };
  }, [engine, setStatus, setZoom, setLocationState]);

  useEffect(() => {
    engine?.setGridVisible(showGrid);
  }, [engine, showGrid]);

  useEffect(() => {
    engine?.setPalette(palette);
  }, [engine, palette]);

  useEffect(() => {
    const { description } = t.map;
    engine?.setDescription({
      title: description.title(t.district),
      places: description.places,
      controls: description.controls,
    });
  }, [engine, t]);

  const activePlace = location === 'town' ? null : (PLACES.find((p) => p.id === location) ?? null);
  const activeStyle = activePlace ? PLACE_KIND_STYLES[activePlace.kind] : null;
  const ActiveIcon = activeStyle?.icon;

  return (
    <section
      className={cx(
        styles.viewport,
        !chrome && styles.bare,
        dialoguePhase === 'dialogue' && styles.talking,
      )}
      aria-label={t.map.label}
    >
      <div ref={hostRef} className={styles.host}>
        <Suspense fallback={null}>
          <GameCanvas
            hostRef={hostRef}
            initialOptions={initialOptions}
            onEngineChange={handleEngineChange}
          />
        </Suspense>
      </div>

      {status === 'unsupported' ? (
        <div className={styles.notice} role="alert">
          <p className={styles.noticeTitle}>{t.map.unsupportedTitle}</p>
          <p>{t.map.unsupportedText}</p>
        </div>
      ) : (
        status !== 'ready' && (
          <div className={styles.loading} role="status">
            <span className={styles.loadingKo} lang="ko">
              동네를 깨우는 중…
            </span>
            <span>{t.map.loading}</span>
          </div>
        )
      )}

      {engine && status === 'ready' && (
        <>
          {activePlace && activeStyle && ActiveIcon && (
            <div
              className={styles.locationBar}
              role="region"
              aria-label={t.places.currentLocation}
              style={{ '--tint': activeStyle.tint } as CSSProperties}
            >
              <span className={styles.locationIcon} aria-hidden="true">
                <ActiveIcon strokeWidth={2} />
              </span>
              <div className={styles.locationNames}>
                <span className={styles.locationName}>{localize(activePlace.name)}</span>
                <span className={styles.locationKo} lang="ko">
                  {activePlace.nameKo}
                </span>
              </div>
              <Button
                size="sm"
                variant="secondary"
                icon={ArrowLeft}
                disabled={isTransitioning}
                onClick={() => {
                  engine.exitInterior();
                }}
              >
                {t.places.backToTown}
              </Button>
            </div>
          )}

          <DialogueOverlay engine={engine} />
          {dialoguePhase === 'dialogue' && (
            <DialoguePanel
              onEnd={() => {
                engine.endDialogue();
              }}
            />
          )}
          {chrome && !activePlace && <p className={styles.hint}>{t.map.hint}</p>}
          {showJoystick && (
            <div className={styles.joystick}>
              <VirtualJoystick
                label={t.map.joystick}
                hidden={isSheetOpen}
                onChange={handleJoystickChange}
              />
            </div>
          )}
          <div className={styles.controls}>
            <GameControls engine={engine} gridToggle={chrome} />
          </div>
        </>
      )}
    </section>
  );
}
