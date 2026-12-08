import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';

import { mediaQueries } from '@/config/breakpoints';
import { GameControls } from '@/features/game/components/game-controls/game-controls';
import { VirtualJoystick } from '@/features/game/components/virtual-joystick/virtual-joystick';
import type { GameEngine } from '@/features/game/engine/game-engine';
import { useGameStore } from '@/features/game/stores/game-store';
import type { Point } from '@/features/game/types/game-types';
import { DEFAULT_WORLD, WORLD_PALETTES } from '@/features/game/world/map/world-config';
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
}

/**
 * The window onto the town. Owns the engine instance for its lifetime and forwards UI
 * settings (theme, grid) to it as commands.
 */
export function GameViewport({ chrome = true }: GameViewportProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [engine, setEngine] = useState<GameEngine | null>(null);
  const status = useGameStore((state) => state.status);
  const setStatus = useGameStore((state) => state.setStatus);
  const setZoom = useGameStore((state) => state.setZoom);
  const gridSetting = useSettingsStore((state) => state.showGrid);
  const showGrid = chrome && gridSetting;
  const palette = WORLD_PALETTES[useResolvedTheme()];
  const isCompact = useMediaQuery(mediaQueries.compact);
  const isTouchDevice = useMediaQuery('(pointer: coarse)');
  const isSheetOpen = useUiStore((state) => state.isSheetOpen);
  const showJoystick = isCompact || isTouchDevice;
  const { t } = useI18n();
  const [initialOptions] = useState(() => ({ world: DEFAULT_WORLD, palette, showGrid }));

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
    };
  }, [setStatus, setZoom]);

  useEffect(() => {
    if (!engine) return;
    let active = true;
    setZoom(engine.getZoom());
    // Keep the loading screen until the map art is drawn (the engine logs any load error).
    void engine.loaded.then(() => {
      if (active) setStatus('ready');
    });
    const unsubscribe = engine.onZoomChange(setZoom);
    return () => {
      active = false;
      unsubscribe();
    };
  }, [engine, setStatus, setZoom]);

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

  return (
    <section className={cx(styles.viewport, !chrome && styles.bare)} aria-label={t.map.label}>
      <div ref={hostRef} className={styles.host}>
        <Suspense fallback={null}>
          <GameCanvas
            hostRef={hostRef}
            initialOptions={initialOptions}
            onEngineChange={setEngine}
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
          {chrome && <p className={styles.hint}>{t.map.hint}</p>}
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
