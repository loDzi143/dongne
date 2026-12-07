import { Grid3x3, LocateFixed, Minus, Plus } from 'lucide-react';

import { IconButton } from '@/components/ui/icon-button/icon-button';
import type { GameEngine } from '@/features/game/engine/game-engine';
import { useGameStore } from '@/features/game/stores/game-store';
import { useSettingsStore } from '@/features/settings/stores/settings-store';
import { useI18n } from '@/i18n/use-i18n';

import styles from './game-controls.module.scss';

interface GameControlsProps {
  engine: GameEngine;
  /** Show the tile-grid toggle (a building/debug aid, hidden in the map-only layout). */
  gridToggle?: boolean;
}

/** Camera controls for people without a wheel or pinch gesture (and for keyboard users). */
export function GameControls({ engine, gridToggle = true }: GameControlsProps) {
  const zoom = useGameStore((state) => state.zoom);
  const showGrid = useSettingsStore((state) => state.showGrid);
  const setShowGrid = useSettingsStore((state) => state.setShowGrid);
  const { t } = useI18n();

  return (
    <div className={styles.controls} role="group" aria-label={t.map.controls}>
      <div className={styles.group}>
        <IconButton
          size="sm"
          icon={Plus}
          label={t.map.zoomIn}
          disabled={zoom ? !zoom.canZoomIn : true}
          onClick={() => {
            engine.zoomIn();
          }}
        />
        <output className={styles.zoom} aria-label={t.map.zoomLevel} aria-live="polite">
          ×{zoom ? Number(zoom.scale.toFixed(2)) : '–'}
        </output>
        <IconButton
          size="sm"
          icon={Minus}
          label={t.map.zoomOut}
          disabled={zoom ? !zoom.canZoomOut : true}
          onClick={() => {
            engine.zoomOut();
          }}
        />
      </div>
      <div className={styles.group}>
        <IconButton
          size="sm"
          icon={LocateFixed}
          label={t.map.recenter}
          onClick={() => {
            engine.resetView();
          }}
        />
        {gridToggle && (
          <IconButton
            size="sm"
            icon={Grid3x3}
            label={t.map.grid}
            aria-pressed={showGrid}
            onClick={() => {
              setShowGrid(!showGrid);
            }}
          />
        )}
      </div>
    </div>
  );
}
