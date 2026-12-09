import { useEffect, useState, type CSSProperties } from 'react';

import atlasUrl from '@/assets/game/sprites/ambient.png';
import {
  loadSpriteAtlas,
  portraitFrameName,
  type SpriteAtlas,
} from '@/features/characters/utils/sprite-frames';
import { cx } from '@/utils/class-names';

import styles from './character-avatar.module.scss';

/** Art pixels are drawn this many CSS pixels wide, so the sprite stays crisp. */
const SCALE = 3;

/** Background of each resident's tile: the main colour of their outfit, softened in CSS. */
const SPRITE_TINTS: Readonly<Record<string, string>> = {
  student: '#3f5288',
  'office-worker': '#b8955a',
  'store-regular': '#6b6a7a',
  ajumma: '#8a64c8',
  schoolgirl: '#f06a8a',
  grandpa: '#9c865f',
  jogger: '#86c22e',
  mom: '#4fa58e',
  tourist: '#5e94c8',
  grandma: '#9a3f55',
};

/** The resident's own map sprite, framed as a head-and-shoulders portrait. */
export function CharacterAvatar({ sprite, compact = false }: { sprite: string; compact?: boolean }) {
  const [atlas, setAtlas] = useState<SpriteAtlas | null>(null);

  useEffect(() => {
    let active = true;
    void loadSpriteAtlas().then((loaded) => {
      if (active) setAtlas(loaded);
    });
    return () => {
      active = false;
    };
  }, []);

  const frame = atlas?.frames.get(portraitFrameName(sprite));
  const tint = SPRITE_TINTS[sprite] ?? '#6b6a7a';

  return (
    <span
      className={cx(styles.avatar, compact && styles.compact)}
      style={{ '--tint': tint } as CSSProperties}
      aria-hidden="true"
    >
      {atlas && frame && (
        <span
          className={styles.sprite}
          style={{
            width: frame.w * SCALE,
            height: frame.h * SCALE,
            backgroundImage: `url(${atlasUrl})`,
            backgroundSize: `${atlas.width * SCALE}px ${atlas.height * SCALE}px`,
            backgroundPosition: `${-frame.x * SCALE}px ${-frame.y * SCALE}px`,
          }}
        />
      )}
    </span>
  );
}
