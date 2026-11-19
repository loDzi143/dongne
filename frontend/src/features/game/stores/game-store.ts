import { create } from 'zustand';

import type { GameStatus, ZoomInfo } from '@/features/game/types/game-types';

/**
 * Low-frequency game state the UI needs (engine status, zoom level).
 * Never put per-frame data here (camera position, animation state): it lives in the engine.
 */
interface GameState {
  status: GameStatus;
  zoom: ZoomInfo | null;
  setStatus: (status: GameStatus) => void;
  setZoom: (zoom: ZoomInfo | null) => void;
}

export const useGameStore = create<GameState>()((set) => ({
  status: 'idle',
  zoom: null,
  setStatus: (status) => {
    set({ status });
  },
  setZoom: (zoom) => {
    set({ zoom });
  },
}));
