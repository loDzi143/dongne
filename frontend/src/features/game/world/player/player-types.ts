import type { Point } from '@/features/game/types/game-types';
import type { Direction } from '@/features/game/world/ambient/core/ambient-types';
import type { MapExit, MapPlace } from '@/features/game/world/map/tiled/map-data';

export type PlayerAnimationState = 'idle' | 'walk';

/**
 * Semantic world target the player can walk up to and interact with.
 * Kept generic so dialogue (NPCs), interior entry (places) and interior exits plug straight into
 * arrival events.
 */
export type InteractionTarget =
  | { kind: 'place'; place: MapPlace }
  | { kind: 'npc'; npcId: string; position: Point }
  | { kind: 'exit'; exit: MapExit };

export type InteractionListener = (target: InteractionTarget) => void;

export interface PlayerSnapshot {
  position: Point;
  facing: Direction;
  state: PlayerAnimationState;
  destination: Point | null;
  pendingTarget: InteractionTarget | null;
}

export interface PlayerConfig {
  /** Initial spawn position in world pixels (feet anchor). */
  spawn: Point;
  /** Movement speed in world pixels per second. */
  speed: number;
  /** Initial facing direction. */
  facing?: Direction;
}
