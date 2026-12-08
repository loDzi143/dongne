import { TILE } from '@/features/game/world/ambient/dotori-dong-streets';
import { CAFE_INTERIOR_MAP, CAFE_WORLD } from '@/features/game/world/map/cafe-interior';

import type {
  InteriorDefinition,
  InteriorLocationId,
  InteriorNpcDefinition,
} from './location-types';

/**
 * NPCs inside the neighborhood cafe.
 * Barista 지성 stands behind the oak pickup counter (col 7, row 2) with his hands at counter
 * level, alternating between calm idle breathing/blinking and periodic coffee brewing.
 */
export const CAFE_NPCS: readonly InteriorNpcDefinition[] = [
  {
    id: 'barista-jiseong',
    kind: 'ambient',
    sprite: 'barista',
    position: { x: 7 * TILE + TILE / 2, y: 52 },
    facing: 'down',
    approach: { x: 7 * TILE + TILE / 2, y: 4 * TILE + 11 },
    workAnimation: 'brew',
    idleDuration: [3.2, 5.8],
    workDuration: [3.2, 4.8],
    workFps: 2.5,
  },
];

/** All enterable interior scenes in Dotori-dong. Add new buildings here as they open. */
export const INTERIOR_DEFINITIONS: readonly InteriorDefinition[] = [
  {
    id: 'cafe',
    placeId: 'cafe',
    world: CAFE_WORLD,
    map: CAFE_INTERIOR_MAP,
    npcs: CAFE_NPCS,
  },
];

export const INTERIORS_BY_ID: ReadonlyMap<InteriorLocationId, InteriorDefinition> = new Map(
  INTERIOR_DEFINITIONS.map((def) => [def.id, def]),
);

export const INTERIORS_BY_PLACE_ID: ReadonlyMap<string, InteriorDefinition> = new Map(
  INTERIOR_DEFINITIONS.map((def) => [def.placeId, def]),
);

/** All interior NPCs across every registered interior, for character profiles & lists. */
export const INTERIOR_NPC_DEFINITIONS: readonly InteriorNpcDefinition[] =
  INTERIOR_DEFINITIONS.flatMap((def) => def.npcs);
