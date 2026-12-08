import { Camera } from './camera';

function createCamera() {
  const camera = new Camera({
    worldSize: { width: 800, height: 600 },
    minScale: 0.25,
    maxScale: 6,
  });
  camera.setViewport({ width: 400, height: 300 }, 1, { refit: true });
  return camera;
}

describe('Camera', () => {
  it('fits the whole world into the viewport', () => {
    // 400×300 viewport / 800×600 world → exactly half a pixel per world pixel
    expect(createCamera().scale).toBe(0.5);

    const camera = createCamera();
    camera.setViewport({ width: 2000, height: 1300 }, 1, { refit: true });
    // min(2.5, 2.16) rounds down to a whole level, so nothing is cut off
    expect(camera.scale).toBe(2);
  });

  it('starts centred on the world', () => {
    expect(createCamera().position).toEqual({ x: 400, y: 300 });
  });

  it('uses whole device pixels, or exact fractions of one, on high-density screens', () => {
    const camera = createCamera();
    camera.setViewport({ width: 400, height: 300 }, 1.5, { refit: true });
    // 0.5 css × 1.5 = 0.75 device px per world px → rounds down to 1/2
    expect(camera.scale * 1.5).toBe(0.5);
    camera.zoomBy(3);
    expect(Number.isInteger(camera.scale * 1.5)).toBe(true);
  });

  it('steps from the fractional range onto whole CSS pixels on 2x screens', () => {
    const camera = createCamera();
    camera.setViewport({ width: 400, height: 300 }, 2, { refit: true });
    expect(camera.scale).toBe(0.5);
    camera.zoomBy(1);
    expect(camera.scale).toBe(1);
    camera.zoomBy(1);
    expect(camera.scale).toBe(2);
    camera.zoomBy(-2);
    expect(camera.scale).toBe(0.5);
  });

  it('steps through 1/k levels below one device pixel', () => {
    const camera = createCamera();
    camera.zoomBy(-1);
    expect(camera.scale).toBeCloseTo(1 / 3);
    camera.zoomBy(2);
    expect(camera.scale).toBe(1);
    camera.zoomBy(1);
    expect(camera.scale).toBe(2);
  });

  it('pans in screen space', () => {
    const camera = createCamera();
    camera.zoomBy(2); // scale 2
    camera.panBy(20, -10);
    expect(camera.position).toEqual({ x: 390, y: 305 });
  });

  it('never pans past the world edge', () => {
    const camera = createCamera();
    camera.zoomBy(2);
    camera.panBy(10_000, 10_000);
    // Half viewport in world px at scale 2: 100 × 75
    expect(camera.position).toEqual({ x: 100, y: 75 });
  });

  it('keeps a world smaller than the viewport centred', () => {
    const camera = createCamera();
    camera.panBy(50, 50);
    expect(camera.position).toEqual({ x: 400, y: 300 });
  });

  it('fit() goes back to the whole-world view', () => {
    const camera = createCamera();
    camera.zoomBy(3);
    camera.panBy(100, 100);
    expect(camera.fit()).toBe(true);
    expect(camera.scale).toBe(0.5);
    expect(camera.position).toEqual({ x: 400, y: 300 });
  });

  it('clamps zoom to the allowed range', () => {
    const camera = createCamera();
    expect(camera.zoomBy(100)).toBe(true);
    expect(camera.scale).toBe(6);
    expect(camera.canZoomIn).toBe(false);
    expect(camera.zoomBy(1)).toBe(false);

    camera.zoomBy(-100);
    expect(camera.scale).toBe(0.25);
    expect(camera.canZoomOut).toBe(false);
  });

  it('keeps the anchor point fixed while zooming', () => {
    const camera = createCamera();
    camera.zoomBy(2);
    const anchor = { x: 300, y: 200 };
    const before = camera.screenToWorld(anchor);
    camera.zoomBy(1, anchor);
    const after = camera.screenToWorld(anchor);
    expect(after.x).toBeCloseTo(before.x);
    expect(after.y).toBeCloseTo(before.y);
  });

  it('snaps pinch zoom to the nearest valid level', () => {
    const camera = createCamera();
    camera.zoomToScale(2.4);
    expect(camera.scale).toBe(2);
    camera.zoomToScale(0.3);
    expect(camera.scale).toBeCloseTo(1 / 3);
  });

  it('produces a device-pixel aligned transform', () => {
    const camera = createCamera();
    camera.setViewport({ width: 401, height: 301 }, 2);
    camera.zoomBy(4);
    camera.panBy(0.3, 0.3);
    const { x, y } = camera.getTransform();
    expect(Number.isInteger(x * 2)).toBe(true);
    expect(Number.isInteger(y * 2)).toBe(true);
  });

  it('updates world bounds and clamps center when switching to an interior map', () => {
    const camera = createCamera();
    const changed = camera.setWorldSize(
      { width: 288, height: 224 },
      { scale: 2, center: { x: 144, y: 187 } },
    );
    expect(changed).toBe(true);
    expect(camera.scale).toBe(2);
    // Half viewport at scale 2 is 100x75, so y=187 clamps to 224 - 75 = 149
    expect(camera.position).toEqual({ x: 144, y: 149 });
  });
});
