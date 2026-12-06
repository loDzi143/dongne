import { TILE } from '../dotori-dong-streets';
import type { NpcDefinition } from './npc-types';

const ALL_WALK = ['idle', 'walk'] as const;

/**
 * The ten background residents of Dotori-dong (all `ambient` for now). Waypoints are tiles on
 * sidewalks, alleys, the park and forecourts; paths between them are found on the walk grid, so
 * nobody walks through a wall, a tree or a parked car, and only crosses the road at a zebra
 * crossing on green. A unit test checks every route against the map.
 */
export const NPC_DEFINITIONS: readonly NpcDefinition[] = [
  // ---- north of the main street -----------------------------------------------------------
  {
    // a student strolling the north sidewalk past the shops (the open stretch, cols 13-23)
    id: 'student-minjun',
    kind: 'ambient',
    sprite: 'student',
    behavior: 'stroll',
    route: [
      { col: 13, row: 18 },
      { col: 18, row: 18, action: 'look-around' },
      { col: 22, row: 18, facing: 'up' },
    ],
    routeMode: 'pingpong',
    speed: 24,
    pause: [1.5, 4],
    turnBackChance: 0.15,
    midStopChance: 0.04,
    animations: ALL_WALK,
  },
  {
    // an office worker with an iced americano on the cafe terrace
    id: 'office-worker-seoyeon',
    kind: 'ambient',
    sprite: 'office-worker',
    behavior: 'loiter',
    route: [
      { col: 8, row: 17, action: 'phone', pause: [6, 12] },
      { col: 5, row: 17, action: 'look-around', pause: [3, 6] },
      { col: 9, row: 18, action: 'phone', pause: [5, 10] },
    ],
    routeMode: 'pingpong',
    speed: 17,
    pause: [3, 6],
    turnBackChance: 0.3,
    midStopChance: 0,
    animations: [...ALL_WALK, 'phone'],
  },
  {
    // a regular popping in and out of the 7-Eleven
    id: 'regular-jihoon',
    kind: 'ambient',
    sprite: 'store-regular',
    behavior: 'loiter',
    route: [
      { col: 51, row: 18, action: 'look-around', pause: [3, 6] },
      { col: 48, row: 18, action: 'phone', pause: [5, 9] },
      { col: 47, row: 17, action: 'enter', pause: [7, 14] },
    ],
    routeMode: 'pingpong',
    speed: 21,
    pause: [3, 6],
    turnBackChance: 0.2,
    midStopChance: 0,
    animations: [...ALL_WALK, 'phone'],
    enters: 'seven-eleven',
  },
  // ---- the main street ----------------------------------------------------------------------
  {
    // an ajumma with her shopping, crossing at the west zebra
    id: 'ajumma-misook',
    kind: 'ambient',
    sprite: 'ajumma',
    behavior: 'stroll',
    route: [
      { col: 19, row: 24 },
      { col: 28, row: 25, action: 'look-around' },
      { col: 33, row: 18 },
    ],
    routeMode: 'pingpong',
    speed: 19,
    pause: [2, 5],
    turnBackChance: 0.1,
    midStopChance: 0.05,
    animations: ALL_WALK,
  },
  {
    // a high-school girl on her way home, crossing at the east zebra
    id: 'schoolgirl-yuna',
    kind: 'ambient',
    sprite: 'schoolgirl',
    behavior: 'stroll',
    route: [
      { col: 38, row: 25 },
      { col: 49, row: 24, facing: 'down' },
      { col: 57, row: 18, action: 'look-around' },
    ],
    routeMode: 'pingpong',
    speed: 26,
    pause: [1.5, 4],
    turnBackChance: 0.1,
    midStopChance: 0.03,
    animations: ALL_WALK,
  },
  // ---- the pocket park (쌈지공원) ----------------------------------------------------------
  {
    // a grandfather reading the paper on the park bench
    id: 'grandpa-youngsoo',
    kind: 'ambient',
    sprite: 'grandpa',
    behavior: 'sit',
    route: [{ col: 7, row: 33 }],
    routeMode: 'pingpong',
    speed: 0,
    pause: [6, 14],
    turnBackChance: 0,
    midStopChance: 0,
    animations: ['sit-read', 'sit-rest'],
    seat: { x: 8 * TILE, y: 32 * TILE + 13 },
  },
  {
    // a jogger doing laps of the park paths
    id: 'jogger-hyunwoo',
    kind: 'ambient',
    sprite: 'jogger',
    behavior: 'stroll',
    route: [
      { col: 6, row: 26, pause: [0.3, 1] },
      { col: 6, row: 37, pause: [0.3, 1] },
      { col: 12, row: 35, pause: [0.3, 1] },
      { col: 12, row: 33, pause: [0.3, 1] },
      { col: 6, row: 33, pause: [0.3, 1] },
    ],
    routeMode: 'loop',
    speed: 40,
    pause: [0.3, 1],
    turnBackChance: 0.05,
    midStopChance: 0.01,
    animations: ALL_WALK,
  },
  {
    // a mother taking pictures of the hydrangeas by the flower bed
    id: 'mom-jieun',
    kind: 'ambient',
    sprite: 'mom',
    behavior: 'loiter',
    route: [
      { col: 3, row: 34, action: 'phone', facing: 'down', pause: [6, 12] },
      { col: 1, row: 33, action: 'look-around', pause: [3, 6] },
      { col: 9, row: 35, action: 'phone', pause: [5, 9] },
    ],
    routeMode: 'pingpong',
    speed: 18,
    pause: [3, 6],
    turnBackChance: 0.3,
    midStopChance: 0,
    animations: [...ALL_WALK, 'phone'],
  },
  // ---- south of the main street ---------------------------------------------------------------
  {
    // a tourist with a big backpack looking around the hotel forecourt
    id: 'tourist-alex',
    kind: 'ambient',
    sprite: 'tourist',
    behavior: 'stroll',
    route: [
      { col: 29, row: 36, action: 'look-around' },
      { col: 36, row: 36, facing: 'up', pause: [3, 6] },
      { col: 41, row: 36, action: 'look-around' },
    ],
    routeMode: 'pingpong',
    speed: 20,
    pause: [2, 5],
    turnBackChance: 0.2,
    midStopChance: 0.04,
    animations: ALL_WALK,
  },
  {
    // a grandmother sweeping the alley in front of her house
    id: 'grandma-soonja',
    kind: 'ambient',
    sprite: 'grandma',
    behavior: 'loiter',
    route: [
      { col: 61, row: 38, action: 'sweep', pause: [8, 16] },
      { col: 58, row: 38, action: 'sweep', pause: [6, 12] },
      { col: 60, row: 39, action: 'look-around', pause: [3, 5] },
    ],
    routeMode: 'pingpong',
    speed: 13,
    pause: [3, 6],
    turnBackChance: 0.3,
    midStopChance: 0,
    animations: [...ALL_WALK, 'sweep'],
  },
];
