import { PixelButton } from '@/components/ui/pixel-button/pixel-button';
import type { GameEngine } from '@/features/game/engine/game-engine';
import { useGameStore } from '@/features/game/stores/game-store';
import { useSettingsStore } from '@/features/settings/stores/settings-store';

import styles from './game-controls.module.scss';

/** Camera controls for people without a wheel or pinch gesture (and for keyboard users). */
export function GameControls({ engine }: { engine: GameEngine }) {
  const zoom = useGameStore((state) => state.zoom);
  const showGrid = useSettingsStore((state) => state.showGrid);
  const setShowGrid = useSettingsStore((state) => state.setShowGrid);

  return (
    <div className={styles.controls} role="group" aria-label="Map controls">
      <output className={styles.zoom} aria-label="Zoom level" aria-live="polite">
        ×{zoom ? Number(zoom.scale.toFixed(2)) : '–'}
      </output>
      <PixelButton
        iconOnly
        icon="plus"
        aria-label="Zoom in"
        disabled={zoom ? !zoom.canZoomIn : true}
        onClick={() => {
          engine.zoomIn();
        }}
      />
      <PixelButton
        iconOnly
        icon="minus"
        aria-label="Zoom out"
        disabled={zoom ? !zoom.canZoomOut : true}
        onClick={() => {
          engine.zoomOut();
        }}
      />
      <PixelButton
        iconOnly
        icon="recenter"
        aria-label="Back to the centre"
        onClick={() => {
          engine.resetView();
        }}
      />
      <PixelButton
        iconOnly
        icon="grid"
        aria-label="Tile grid"
        aria-pressed={showGrid}
        onClick={() => {
          setShowGrid(!showGrid);
        }}
      />
    </div>
  );
}
