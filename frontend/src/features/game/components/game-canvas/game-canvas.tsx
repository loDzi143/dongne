import { Application } from '@pixi/react';
import { isWebGLSupported } from 'pixi.js';
import { useEffect, useState, type RefObject } from 'react';

import { env } from '@/config/env';
import type { GameEngine } from '@/features/game/engine/game-engine';
import { createPixelArtRendererOptions } from '@/features/game/engine/renderer/renderer-options';
import { useGameEngine } from '@/features/game/hooks/use-game-engine';
import { useGameStore } from '@/features/game/stores/game-store';
import type { GameEngineOptions } from '@/features/game/types/game-types';
import { DOTORI_DONG_MAP } from '@/features/game/world/map/dotori-dong';
import { configurePixi } from '@/lib/pixi/configure-pixi';

import styles from './game-canvas.module.scss';

configurePixi();

interface GameCanvasProps {
  hostRef: RefObject<HTMLElement | null>;
  /** Options chosen by the UI; the map and debug flag are added here, inside the lazy chunk. */
  initialOptions: Omit<GameEngineOptions, 'debug' | 'map'>;
  onEngineChange: (engine: GameEngine | null) => void;
}

/**
 * The only place where PixiJS meets React. Loaded lazily so the PixiJS bundle is fetched
 * in parallel with the first paint of the interface.
 */
export function GameCanvas({ hostRef, initialOptions, onEngineChange }: GameCanvasProps) {
  const [isSupported] = useState(() => isWebGLSupported());
  // Renderer options are init-only in PixiJS; later changes go through engine methods.
  const [rendererOptions] = useState(() =>
    createPixelArtRendererOptions(initialOptions.palette.background),
  );
  const setStatus = useGameStore((state) => state.setStatus);

  useEffect(() => {
    if (!isSupported) setStatus('unsupported');
  }, [isSupported, setStatus]);

  if (!isSupported) return null;

  return (
    <Application className={styles.canvas} {...rendererOptions}>
      <EngineBridge
        hostRef={hostRef}
        options={{ ...initialOptions, map: DOTORI_DONG_MAP, debug: env.engineDebug }}
        onEngineChange={onEngineChange}
      />
    </Application>
  );
}

interface EngineBridgeProps {
  hostRef: RefObject<HTMLElement | null>;
  options: GameEngineOptions;
  onEngineChange: (engine: GameEngine | null) => void;
}

/** Rendered inside the Pixi React root, where the initialised Application is available. */
function EngineBridge({ hostRef, options, onEngineChange }: EngineBridgeProps) {
  useGameEngine(hostRef, options, onEngineChange);
  return null;
}
