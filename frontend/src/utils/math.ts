export function clamp(value: number, min: number, max: number): number {
  if (min > max) return (min + max) / 2;
  return Math.min(max, Math.max(min, value));
}

/** Rounds a CSS-pixel value so it lands exactly on a device pixel. */
export function snapToDevicePixel(value: number, resolution: number): number {
  return Math.round(value * resolution) / resolution;
}
