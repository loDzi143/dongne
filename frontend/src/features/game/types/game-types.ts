import type { TiledMapSource } from '@/features/game/world/map/tiled/tiled-types';

export interface Size {
  width: number;
  height: number;
}

export interface Point {
  x: number;
  y: number;
}

/** Colors the engine draws with. Supplied by the UI layer so they can follow the theme. */
export interface WorldPalette {
  background: number;
  ground: number;
  gridMinor: number;
  gridMajor: number;
}

export interface WorldConfig {
  /** Edge length of one tile in world pixels (source art resolution). */
  tileSize: number;
  /** World size in tiles. */
  cols: number;
  rows: number;
}

export interface GameEngineOptions {
  world: WorldConfig;
  /** The Tiled map drawn in the world. Its size must match `world`. */
  map: TiledMapSource;
  palette: WorldPalette;
  showGrid: boolean;
  debug: boolean;
}

/** Texts of the map's accessible description, in the interface language. */
export interface MapDescription {
  /** First sentence, e.g. "Town map of Dotori-dong." */
  title: string;
  /** Sentence listing the places; receives their (Korean) sign names joined by commas. */
  places: (places: string) => string;
  /** How to operate the map from the keyboard. */
  controls: string;
}

export interface ZoomInfo {
  /** Current zoom in CSS pixels per world pixel (e.g. 3 = each art pixel is 3×3 CSS px). */
  scale: number;
  canZoomIn: boolean;
  canZoomOut: boolean;
}

export type GameStatus = 'idle' | 'loading' | 'ready' | 'unsupported';
