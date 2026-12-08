import type { Point } from '@/features/game/types/game-types';
import { directionOf, type Direction } from '@/features/game/world/ambient/core/ambient-types';

import type { PlayerNavigation } from './player-navigation';
import type {
  InteractionListener,
  InteractionTarget,
  PlayerAnimationState,
  PlayerConfig,
  PlayerSnapshot,
} from './player-types';

/** Caps dt so switching browser tabs never teleports the player. */
const MAX_DT = 0.05;
/** Distance threshold for reaching a waypoint (world px). */
const ARRIVAL_EPSILON = 0.5;
/** Minimum manual input magnitude considered active. */
const INPUT_DEADZONE = 0.01;

/**
 * Pure movement, path-following and state logic for the playable character.
 *
 * Keeps all gameplay rules decoupled from PixiJS rendering and DOM input:
 * - Manual input (keyboard or virtual joystick) always overrides and cancels auto-movement.
 * - Diagonal vectors are clamped to unit length so diagonal speed never exceeds cardinal speed.
 * - Facing direction is preserved when the player stops moving.
 */
export class PlayerController {
  private pos: Point;
  private facing: Direction;
  private state: PlayerAnimationState = 'idle';
  private readonly speed: number;
  private manualInput: Point = { x: 0, y: 0 };
  private path: Point[] = [];
  private destination: Point | null = null;
  private pendingTarget: InteractionTarget | null = null;
  private locked = false;
  private readonly interactionListeners = new Set<InteractionListener>();

  constructor(
    private navigation: PlayerNavigation,
    config: PlayerConfig,
  ) {
    this.pos = { ...config.spawn };
    this.speed = config.speed;
    this.facing = config.facing ?? 'down';
  }

  get position(): Point {
    return { ...this.pos };
  }

  get direction(): Direction {
    return this.facing;
  }

  get animationState(): PlayerAnimationState {
    return this.state;
  }

  get activeDestination(): Point | null {
    return this.destination ? { ...this.destination } : null;
  }

  get isAutoMoving(): boolean {
    return this.path.length > 0;
  }

  get isMoving(): boolean {
    return this.state === 'walk';
  }

  get moveSpeed(): number {
    return this.speed;
  }

  get isLocked(): boolean {
    return this.locked;
  }

  /** Locks or unlocks all player movement (e.g. during location entry/exit transitions). */
  setLocked(locked: boolean): void {
    this.locked = locked;
    if (locked) {
      this.manualInput = { x: 0, y: 0 };
      this.cancelAutoMove();
      this.state = 'idle';
    }
  }

  setFacing(facing: Direction): void {
    this.facing = facing;
  }

  /**
   * Moves the player controller to another map (e.g. entering an interior or returning to town)
   * without recreating listeners or duplicating movement logic.
   */
  transfer(navigation: PlayerNavigation, config: { spawn: Point; facing?: Direction }): void {
    this.navigation = navigation;
    this.pos = { ...config.spawn };
    this.facing = config.facing ?? 'down';
    this.manualInput = { x: 0, y: 0 };
    this.cancelAutoMove();
    this.state = 'idle';
  }

  snapshot(): PlayerSnapshot {
    return {
      position: this.position,
      facing: this.facing,
      state: this.state,
      destination: this.activeDestination,
      pendingTarget: this.pendingTarget,
    };
  }

  /** Subscribes to arrival at an interactive target (NPC or building entrance). */
  onInteraction(listener: InteractionListener): () => void {
    this.interactionListeners.add(listener);
    return () => this.interactionListeners.delete(listener);
  }

  /**
   * Sets the current manual movement vector (from keyboard and/or virtual joystick).
   * Magnitudes above 1 are normalized so diagonal movement keeps exact `speed`.
   * Any non-zero manual input cancels active click-to-move auto-navigation.
   */
  setManualInput(vector: Point): void {
    if (this.locked) {
      this.manualInput = { x: 0, y: 0 };
      return;
    }
    const mag = Math.hypot(vector.x, vector.y);
    if (mag < INPUT_DEADZONE) {
      this.manualInput = { x: 0, y: 0 };
      return;
    }
    const scale = mag > 1 ? 1 / mag : 1;
    this.manualInput = { x: vector.x * scale, y: vector.y * scale };
    if (this.path.length > 0 || this.destination !== null) {
      this.cancelAutoMove();
    }
  }

  /**
   * Starts automatic A* movement toward `worldPoint`, replacing any previous destination.
   * Returns true if a valid path was found (or the player is already at the target).
   */
  moveToPoint(worldPoint: Point, target?: InteractionTarget): boolean {
    if (this.locked) return false;
    const waypoints = this.navigation.findPath(this.pos, worldPoint);
    if (!waypoints || waypoints.length === 0) return false;

    const goal = waypoints[waypoints.length - 1] ?? worldPoint;
    if (Math.hypot(goal.x - this.pos.x, goal.y - this.pos.y) <= ARRIVAL_EPSILON) {
      this.cancelAutoMove();
      if (target) this.arriveAtTarget(target);
      return true;
    }

    this.path = waypoints;
    this.destination = { ...goal };
    this.pendingTarget = target ?? null;
    return true;
  }

  cancelAutoMove(): void {
    this.path = [];
    this.destination = null;
    this.pendingTarget = null;
  }

  /** Advances movement by `rawDt` seconds (clamped for tab-switch safety). */
  update(rawDt: number): void {
    if (this.locked) {
      this.state = 'idle';
      return;
    }
    const dt = Math.min(MAX_DT, Math.max(0, rawDt));
    if (dt === 0) return;

    const manualMag = Math.hypot(this.manualInput.x, this.manualInput.y);
    if (manualMag >= INPUT_DEADZONE) {
      this.stepManual(dt);
      return;
    }

    if (this.path.length > 0) {
      this.stepAuto(dt);
      return;
    }

    this.state = 'idle';
  }

  private stepManual(dt: number): void {
    const dx = this.manualInput.x * this.speed * dt;
    const dy = this.manualInput.y * this.speed * dt;
    this.facing = directionOf(this.manualInput.x, this.manualInput.y, this.facing);

    const next = this.navigation.resolveMove(this.pos, dx, dy);
    const moved = Math.hypot(next.x - this.pos.x, next.y - this.pos.y);
    this.pos = next;
    this.state = moved > 0.01 ? 'walk' : 'idle';
  }

  private stepAuto(dt: number): void {
    let remaining = this.speed * dt;
    let movedTotal = 0;

    while (remaining > 0 && this.path.length > 0) {
      const target = this.path[0];
      if (!target) break;

      const dx = target.x - this.pos.x;
      const dy = target.y - this.pos.y;
      const dist = Math.hypot(dx, dy);

      if (dist <= ARRIVAL_EPSILON) {
        this.pos = { ...target };
        this.path.shift();
        continue;
      }

      this.facing = directionOf(dx, dy, this.facing);

      if (dist <= remaining) {
        const next = this.navigation.resolveMove(this.pos, dx, dy);
        movedTotal += Math.hypot(next.x - this.pos.x, next.y - this.pos.y);
        this.pos = next;
        this.path.shift();
        remaining -= dist;
      } else {
        const stepX = (dx / dist) * remaining;
        const stepY = (dy / dist) * remaining;
        const next = this.navigation.resolveMove(this.pos, stepX, stepY);
        const stepped = Math.hypot(next.x - this.pos.x, next.y - this.pos.y);
        movedTotal += stepped;
        this.pos = next;
        remaining = 0;
        // Guard against getting stuck if map collision changed mid-path.
        if (stepped < 0.01) {
          this.cancelAutoMove();
          this.state = 'idle';
          return;
        }
      }
    }

    if (this.path.length === 0) {
      const target = this.pendingTarget;
      this.destination = null;
      this.pendingTarget = null;
      this.state = 'idle';
      if (target) this.arriveAtTarget(target);
    } else {
      this.state = movedTotal > 0.01 ? 'walk' : 'idle';
    }
  }

  private arriveAtTarget(target: InteractionTarget): void {
    if (target.kind === 'exit') {
      this.facing = 'down';
    } else {
      const lookPoint = target.kind === 'place' ? target.place.door : target.position;
      this.facing = directionOf(lookPoint.x - this.pos.x, lookPoint.y - this.pos.y, this.facing);
    }
    for (const listener of this.interactionListeners) listener(target);
  }
}
