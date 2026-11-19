import { useMemo } from 'react';

import { PIXEL_ICON_SHAPES, pixelMapToPath, type PixelIconName } from './pixel-icon-shapes';

interface PixelIconProps {
  name: PixelIconName;
  /** Rendered size in CSS px. Use multiples of the icon grid (12) to keep pixels square. */
  size?: number;
  className?: string;
}

/** Decorative pixel icon; give its parent control an accessible name. */
export function PixelIcon({ name, size = 24, className }: PixelIconProps) {
  const rows = PIXEL_ICON_SHAPES[name];
  const width = rows[0].length;
  const height = rows.length;
  const path = useMemo(() => pixelMapToPath(rows), [rows]);

  return (
    <svg
      className={className}
      width={size}
      height={(size / width) * height}
      viewBox={`0 0 ${width} ${height}`}
      shapeRendering="crispEdges"
      aria-hidden="true"
      focusable="false"
    >
      <path d={path} fill="currentColor" />
    </svg>
  );
}
