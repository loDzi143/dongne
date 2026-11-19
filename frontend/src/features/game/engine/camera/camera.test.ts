import { Camera } from './camera';

function createCamera() {
  const camera = new Camera({
    worldSize: { width: 800, height: 600 },
    minScale: 1,
    maxScale: 6,
    preferredVisibleWorldPixels: 200,
  });
  camera.setViewport({ width: 400, height: 300 }, 1, { refit: true });
  return camera;
}

describe('Camera', () => {
  it('fits the zoom to the viewport', () => {
    const camera = createCamera();
    // 300px short side / 200 world px ≈ 1.5 → rounds to 2
    expect(camera.scale).toBe(2);
  });

  it('starts centred on the world', () => {
    expect(createCamera().position).toEqual({ x: 400, y: 300 });
  });

  it('uses whole device pixels on high-density screens', () => {
    const camera = createCamera();
    camera.setViewport({ width: 400, height: 300 }, 1.5, { refit: true });
    // Level must be an integer number of device pixels.
    expect(Number.isInteger(camera.scale * 1.5)).toBe(true);
  });

  it('pans in screen space', () => {
    const camera = createCamera();
    camera.panBy(20, -10);
    expect(camera.position).toEqual({ x: 390, y: 305 });
  });

  it('never pans past the world edge', () => {
    const camera = createCamera();
    camera.panBy(10_000, 10_000);
    // Half viewport in world px at scale 2: 100 × 75
    expect(camera.position).toEqual({ x: 100, y: 75 });
  });

  it('clamps zoom to the allowed range', () => {
    const camera = createCamera();
    expect(camera.zoomBy(100)).toBe(true);
    expect(camera.scale).toBe(6);
    expect(camera.canZoomIn).toBe(false);
    expect(camera.zoomBy(1)).toBe(false);

    camera.zoomBy(-100);
    expect(camera.scale).toBe(1);
    expect(camera.canZoomOut).toBe(false);
  });

  it('keeps the anchor point fixed while zooming', () => {
    const camera = createCamera();
    const anchor = { x: 300, y: 200 };
    const before = camera.screenToWorld(anchor);
    camera.zoomBy(1, anchor);
    const after = camera.screenToWorld(anchor);
    expect(after.x).toBeCloseTo(before.x);
    expect(after.y).toBeCloseTo(before.y);
  });

  it('produces a device-pixel aligned transform', () => {
    const camera = createCamera();
    camera.setViewport({ width: 401, height: 301 }, 2);
    camera.panBy(0.3, 0.3);
    const { x, y } = camera.getTransform();
    expect(Number.isInteger(x * 2)).toBe(true);
    expect(Number.isInteger(y * 2)).toBe(true);
  });
});
