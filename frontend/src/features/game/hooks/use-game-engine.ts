import { useApplication } from '@pixi/react';
import { useEffect, useRef, type RefObject } from 'react';

import { GameEngine } from '@/features/game/engine/game-engine';
import type { GameEngineOptions } from '@/features/game/types/game-types';

/**
 * Creates the GameEngine once the @pixi/react Application has initialised and destroys it on
 * unmount. Must be rendered inside <Application>.
 *
 * `options` is read only at creation time; later changes are pushed through engine methods
 * by the caller, so React re-renders never rebuild the world.
 */
export function useGameEngine(
  hostRef: RefObject<HTMLElement | null>,
  options: GameEngineOptions,
  onEngineChange: (engine: GameEngine | null) => void,
): void {
  const { app, isInitialised } = useApplication();
  const optionsRef = useRef(options);
  const callbackRef = useRef(onEngineChange);

  useEffect(() => {
    optionsRef.current = options;
    callbackRef.current = onEngineChange;
  });

  useEffect(() => {
    const host = hostRef.current;
    if (!isInitialised || !host) return;

    const engine = new GameEngine(app, host, optionsRef.current);
    callbackRef.current(engine);

    return () => {
      callbackRef.current(null);
      engine.destroy();
    };
  }, [app, hostRef, isInitialised]);
}
