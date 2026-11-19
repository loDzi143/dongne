/**
 * Layout breakpoints in CSS pixels. Mirrors src/styles/_breakpoints.scss — keep both in sync.
 * - compact: phones, bottom tab bar + bottom sheet
 * - medium: tablets / small laptops, top bar + floating drawer
 * - wide: docked side panel
 */
export const breakpoints = {
  medium: 640,
  wide: 1024,
} as const;

export const mediaQueries = {
  wide: `(min-width: ${breakpoints.wide}px)`,
} as const;
