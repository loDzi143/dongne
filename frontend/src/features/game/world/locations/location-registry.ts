import { TILE } from '@/features/game/world/ambient/dotori-dong-streets';
import { CAFE_INTERIOR_MAP, CAFE_WORLD } from '@/features/game/world/map/cafe-interior';
import { HOTEL_INTERIOR_MAP, HOTEL_WORLD } from '@/features/game/world/map/hotel-interior';
import { STORE_INTERIOR_MAP, STORE_WORLD } from '@/features/game/world/map/store-interior';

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

/**
 * Receptionist 이민호 stands behind the lobby desk (col 9, row 3), facing the doors, and
 * alternates between idle and checking a reservation on the monitor.
 */
export const HOTEL_NPCS: readonly InteriorNpcDefinition[] = [
  {
    id: 'receptionist-minho',
    kind: 'ambient',
    sprite: 'receptionist',
    position: { x: 9 * TILE + TILE / 2, y: 3 * TILE },
    facing: 'down',
    approach: { x: 9 * TILE + TILE / 2, y: 4 * TILE + 11 },
    workAnimation: 'desk',
    idleDuration: [3.4, 6.0],
    workDuration: [2.6, 4.2],
    workFps: 2.4,
  },
];

/**
 * Clerk 황현진 stands behind the till (col 18, row 11), facing the door, and alternates
 * between idle and scanning a barcode into a bag.
 */
export const STORE_NPCS: readonly InteriorNpcDefinition[] = [
  {
    id: 'clerk-hyeonjin',
    kind: 'ambient',
    sprite: 'clerk',
    position: { x: 18 * TILE + TILE / 2, y: 11 * TILE + 4 },
    facing: 'down',
    approach: { x: 18 * TILE + TILE / 2, y: 13 * TILE + 11 },
    workAnimation: 'scan',
    idleDuration: [3.4, 6.2],
    workDuration: [2.8, 4.4],
    workFps: 2.6,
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
  {
    id: 'seven-eleven',
    placeId: 'seven-eleven',
    world: STORE_WORLD,
    map: STORE_INTERIOR_MAP,
    npcs: STORE_NPCS,
  },
  {
    id: 'hotel',
    placeId: 'hotel',
    world: HOTEL_WORLD,
    map: HOTEL_INTERIOR_MAP,
    npcs: HOTEL_NPCS,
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
