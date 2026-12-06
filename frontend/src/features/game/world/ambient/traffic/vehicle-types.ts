/**
 * Kinds of vehicles. Adding one means drawing it in tools/sprite-builder/vehicles.py and
 * listing it here and in the fleet (traffic-routes.ts); the traffic logic does not change.
 */
export interface VehicleType {
  id: string;
  /** Atlas prefix: `<sprite>/side` (east-facing, mirrored for west), `/down`, `/up`. */
  sprite: string;
  /** Length along the direction of travel and depth across it, world px, for spacing. */
  length: number;
  /** Cruising speed, px per second. */
  speed: number;
  /** Has front and back views (can drive north and south). */
  turns: boolean;
  /** World px travelled per frame of the wheel/pedal animation. */
  pxPerFrame: number;
  /** Opens doors at its stops (the maeul bus). */
  doors?: boolean;
  /** How close it follows the vehicle ahead, px bumper to bumper. */
  gap: number;
}

export const VEHICLE_TYPES = {
  sedan: {
    id: 'sedan',
    sprite: 'car-sedan',
    length: 30,
    speed: 46,
    turns: true,
    pxPerFrame: 3,
    gap: 8,
  },
  hatch: {
    id: 'hatch',
    sprite: 'car-hatch',
    length: 26,
    speed: 42,
    turns: true,
    pxPerFrame: 3,
    gap: 8,
  },
  suv: { id: 'suv', sprite: 'car-suv', length: 30, speed: 44, turns: true, pxPerFrame: 3, gap: 8 },
  taxi: {
    id: 'taxi',
    sprite: 'car-taxi',
    length: 30,
    speed: 50,
    turns: true,
    pxPerFrame: 3,
    gap: 8,
  },
  porter: {
    id: 'porter',
    sprite: 'porter',
    length: 34,
    speed: 38,
    turns: true,
    pxPerFrame: 3,
    gap: 9,
  },
  bus: {
    id: 'bus',
    sprite: 'bus',
    length: 50,
    speed: 34,
    turns: false,
    pxPerFrame: 3,
    doors: true,
    gap: 10,
  },
  scooter: {
    id: 'scooter',
    sprite: 'scooter',
    length: 20,
    speed: 56,
    turns: true,
    pxPerFrame: 3,
    gap: 6,
  },
  bikeA: {
    id: 'bike-a',
    sprite: 'bike-a',
    length: 18,
    speed: 26,
    turns: false,
    pxPerFrame: 4,
    gap: 6,
  },
  bikeB: {
    id: 'bike-b',
    sprite: 'bike-b',
    length: 18,
    speed: 22,
    turns: false,
    pxPerFrame: 4,
    gap: 6,
  },
} as const satisfies Record<string, VehicleType>;
