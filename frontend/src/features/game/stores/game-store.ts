import { create } from 'zustand';

import type { GameStatus, ZoomInfo } from '@/features/game/types/game-types';
import type { LocationId } from '@/features/game/world/locations/location-types';

/**
 * Low-frequency game state the UI needs (engine status, zoom level, active location).
 * Never put per-frame data here (camera position, animation state): it lives in the engine.
 */
interface GameState {
  status: GameStatus;
  zoom: ZoomInfo | null;
  location: LocationId;
  isTransitioning: boolean;
  setStatus: (status: GameStatus) => void;
  setZoom: (zoom: ZoomInfo | null) => void;
  setLocationState: (location: LocationId, isTransitioning: boolean) => void;
}

export const useGameStore = create<GameState>()((set) => ({
  status: 'idle',
  zoom: null,
  location: 'town',
  isTransitioning: false,
  setStatus: (status) => {
    set({ status });
  },
  setZoom: (zoom) => {
    set({ zoom });
  },
  setLocationState: (location, isTransitioning) => {
    set({ location, isTransitioning });
  },
}));
