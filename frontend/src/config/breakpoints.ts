/**
 * Layout breakpoints in CSS pixels. Mirrors src/styles/_breakpoints.scss — keep both in sync.
 * - compact: phones, floating dock + bottom sheet over the map
 * - medium: tablets / small laptops, icon rail with the panel floating over the map
 * - wide: icon rail with the panel docked beside the map
 */
export const breakpoints = {
  medium: 640,
  wide: 1024,
} as const;

export const mediaQueries = {
  compact: `(max-width: ${breakpoints.medium - 0.02}px)`,
  wide: `(min-width: ${breakpoints.wide}px)`,
} as const;
