import { Graphics } from 'pixi.js';

type Phase = 'idle' | 'step' | 'fade-in' | 'fade-out';

export interface TransitionRunOptions {
  /** Subtle step offset applied to the hero sprite during the short entry/exit step phase. */
  onStepProgress?: (progress: number) => void;
  /** Called once the screen is fully covered by the curtain so the scene can switch invisibly. */
  onSwitch: () => void | Promise<void>;
  /** Called once the curtain has fully faded back out and controls can unlock. */
  onComplete: () => void;
}

const STEP_DURATION = 0.16;
const FADE_IN_DURATION = 0.2;
const FADE_OUT_DURATION = 0.24;
const REDUCED_FADE_DURATION = 0.08;
const CURTAIN_COLOR = 0x1d192c;

/**
 * Short, warm fade transition between town and interior locations.
 * Owns a single stage-level curtain Graphics and ensures transitions never overlap.
 */
export class LocationTransition {
  readonly curtain = new Graphics({ label: 'location-transition-curtain' });
  private phase: Phase = 'idle';
  private elapsed = 0;
  private switching = false;
  private reducedMotion = false;
  private width = 1;
  private height = 1;
  private activeOptions: TransitionRunOptions | null = null;
  private destroyed = false;

  constructor() {
    this.curtain.visible = false;
    this.curtain.alpha = 0;
    this.curtain.eventMode = 'none';
  }

  get isActive(): boolean {
    return this.phase !== 'idle';
  }

  setReducedMotion(reduced: boolean): void {
    this.reducedMotion = reduced;
  }

  resize(width: number, height: number): void {
    this.width = Math.max(1, Math.ceil(width));
    this.height = Math.max(1, Math.ceil(height));
    this.curtain.clear().rect(0, 0, this.width, this.height).fill(CURTAIN_COLOR);
  }

  /** Starts a transition. Returns false if another transition is already running. */
  start(options: TransitionRunOptions): boolean {
    if (this.destroyed || this.phase !== 'idle') return false;
    this.activeOptions = options;
    this.elapsed = 0;
    this.switching = false;
    this.curtain.visible = true;
    this.curtain.alpha = 0;
    this.phase = this.reducedMotion ? 'fade-in' : 'step';
    return true;
  }

  update(rawDt: number): void {
    if (this.destroyed || this.phase === 'idle' || this.switching) return;
    const dt = Math.min(0.05, Math.max(0, rawDt));
    this.elapsed += dt;

    if (this.phase === 'step') {
      const progress = Math.min(1, this.elapsed / STEP_DURATION);
      this.activeOptions?.onStepProgress?.(progress);
      this.curtain.alpha = progress * 0.2;
      if (progress >= 1) {
        this.phase = 'fade-in';
        this.elapsed = 0;
      }
      return;
    }

    if (this.phase === 'fade-in') {
      const duration = this.reducedMotion ? REDUCED_FADE_DURATION : FADE_IN_DURATION;
      const startAlpha = this.reducedMotion ? 0 : 0.2;
      const progress = Math.min(1, this.elapsed / duration);
      this.curtain.alpha = startAlpha + (1 - startAlpha) * progress;
      if (progress >= 1) {
        this.curtain.alpha = 1;
        this.runSwitch();
      }
      return;
    }

    const duration = this.reducedMotion ? REDUCED_FADE_DURATION : FADE_OUT_DURATION;
    const progress = Math.min(1, this.elapsed / duration);
    this.curtain.alpha = Math.max(0, 1 - progress);
    if (progress >= 1) {
      this.curtain.visible = false;
      this.curtain.alpha = 0;
      const completed = this.activeOptions;
      this.activeOptions = null;
      this.phase = 'idle';
      completed?.onComplete();
    }
  }

  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.activeOptions = null;
    this.phase = 'idle';
    this.curtain.removeFromParent();
    this.curtain.destroy();
  }

  private runSwitch(): void {
    const options = this.activeOptions;
    if (!options) return;
    this.switching = true;
    void Promise.resolve(options.onSwitch())
      .catch((error: unknown) => {
        console.error('[dongne:transition] failed to switch location', error);
      })
      .finally(() => {
        if (this.destroyed) return;
        this.switching = false;
        this.phase = 'fade-out';
        this.elapsed = 0;
      });
  }
}
