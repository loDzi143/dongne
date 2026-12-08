import { LocationTransition } from './location-transition';

describe('LocationTransition', () => {
  it('runs step -> fade-in -> onSwitch -> fade-out -> onComplete and blocks overlapping transitions', async () => {
    const transition = new LocationTransition();
    const events: string[] = [];
    const steps: number[] = [];

    const started = transition.start({
      onStepProgress: (p) => steps.push(p),
      onSwitch: () => {
        events.push('switch');
      },
      onComplete: () => {
        events.push('complete');
      },
    });
    expect(started).toBe(true);
    expect(transition.isActive).toBe(true);

    // Duplicate trigger during an active transition is rejected.
    expect(
      transition.start({
        onSwitch: () => {
          events.push('duplicate');
        },
        onComplete: () => undefined,
      }),
    ).toBe(false);

    // Advance through step + fade-in
    for (let i = 0; i < 12; i += 1) transition.update(0.05);
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(steps.length).toBeGreaterThan(0);
    expect(events).toEqual(['switch']);

    // Advance through fade-out
    for (let i = 0; i < 10; i += 1) transition.update(0.05);
    expect(events).toEqual(['switch', 'complete']);
    expect(transition.isActive).toBe(false);

    transition.destroy();
  });

  it('skips step motion when reduced motion is enabled', async () => {
    const transition = new LocationTransition();
    transition.setReducedMotion(true);
    let stepCalled = false;
    let completed = false;

    transition.start({
      onStepProgress: () => {
        stepCalled = true;
      },
      onSwitch: () => undefined,
      onComplete: () => {
        completed = true;
      },
    });

    for (let i = 0; i < 4; i += 1) transition.update(0.05);
    await new Promise((resolve) => setTimeout(resolve, 0));
    for (let i = 0; i < 4; i += 1) transition.update(0.05);

    expect(stepCalled).toBe(false);
    expect(completed).toBe(true);
    transition.destroy();
  });
});
