import { lazy, Suspense, useEffect, useRef, useState } from 'react';

import { GameControls } from '@/features/game/components/game-controls/game-controls';
import type { GameEngine } from '@/features/game/engine/game-engine';
import { useGameStore } from '@/features/game/stores/game-store';
import { DEFAULT_WORLD, WORLD_PALETTES } from '@/features/game/world/map/world-config';
import { useResolvedTheme } from '@/features/settings/hooks/use-resolved-theme';
import { useSettingsStore } from '@/features/settings/stores/settings-store';

import styles from './game-viewport.module.scss';

const GameCanvas = lazy(async () => {
  const module = await import('@/features/game/components/game-canvas/game-canvas');
  return { default: module.GameCanvas };
});

/**
 * The window onto the town. Owns the engine instance for its lifetime and forwards UI
 * settings (theme, grid) to it as commands.
 */
export function GameViewport() {
  const hostRef = useRef<HTMLDivElement>(null);
  const [engine, setEngine] = useState<GameEngine | null>(null);
  const status = useGameStore((state) => state.status);
  const setStatus = useGameStore((state) => state.setStatus);
  const setZoom = useGameStore((state) => state.setZoom);
  const showGrid = useSettingsStore((state) => state.showGrid);
  const palette = WORLD_PALETTES[useResolvedTheme()];
  const [initialOptions] = useState(() => ({ world: DEFAULT_WORLD, palette, showGrid }));

  useEffect(() => {
    setStatus('loading');
    return () => {
      setStatus('idle');
      setZoom(null);
    };
  }, [setStatus, setZoom]);

  useEffect(() => {
    if (!engine) return;
    setZoom(engine.getZoom());
    setStatus('ready');
    return engine.onZoomChange(setZoom);
  }, [engine, setStatus, setZoom]);

  useEffect(() => {
    engine?.setGridVisible(showGrid);
  }, [engine, showGrid]);

  useEffect(() => {
    engine?.setPalette(palette);
  }, [engine, palette]);

  return (
    <section className={styles.viewport} aria-label="Town map">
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
          <p className={styles.noticeTitle}>This browser can’t draw the town</p>
          <p>
            Turn on hardware acceleration, or open Dongne in a recent Chrome, Safari or Firefox.
          </p>
        </div>
      ) : (
        status !== 'ready' && (
          <div className={styles.loading} role="status">
            <span className={styles.loadingKo} lang="ko">
              동네를 깨우는 중…
            </span>
            <span>Waking up the neighbourhood</span>
          </div>
        )
      )}

      {engine && status === 'ready' && (
        <>
          <p className={styles.hint}>Drag to look around. Pinch or scroll to zoom.</p>
          <div className={styles.controls}>
            <GameControls engine={engine} />
          </div>
        </>
      )}
    </section>
  );
}
