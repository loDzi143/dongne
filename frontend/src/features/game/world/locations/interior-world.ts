import { Graphics, Sprite, type Container } from 'pixi.js';

import type { AmbientAssets } from '@/features/game/world/ambient/core/ambient-assets';
import type { Rect } from '@/features/game/world/ambient/core/ambient-types';
import { createRandom } from '@/features/game/world/ambient/core/random';
import { InteriorNpc } from '@/features/game/world/ambient/npcs/interior-npc';
import {
  DustMotes,
  Steam,
  type SteamSource,
} from '@/features/game/world/ambient/scenery/particles';
import type { TiledMapView } from '@/features/game/world/map/tiled/tiled-map-view';

import type { InteriorNpcDefinition } from './location-types';

export interface InteriorWorldOptions {
  map: TiledMapView;
  assets: AmbientAssets;
  npcDefinitions: readonly InteriorNpcDefinition[];
  ground: Container;
  objects: Container;
  atmosphere: Container;
  seed?: number;
}

/**
 * Ambient life and stationary NPCs inside an interior location:
 * - Counter/station NPCs (e.g. barista 지성 with idle + periodic coffee brewing)
 * - Espresso machine steam puffs and soft sunbeam dust motes
 * - Subtle breathing highlight on the exit welcome mat so the way out is unmistakable
 */
export class InteriorWorld {
  readonly npcs: readonly InteriorNpc[];
  private readonly steam: Steam | null;
  private readonly dust: DustMotes;
  private readonly windowGlows: Sprite[] = [];
  private readonly exitHighlight: Graphics | null = null;
  private elapsed = 0;
  private reducedMotion = false;

  constructor({
    map,
    assets,
    npcDefinitions,
    ground,
    objects,
    atmosphere,
    seed = 42,
  }: InteriorWorldOptions) {
    const random = createRandom(seed);
    this.npcs = npcDefinitions.map((def) => new InteriorNpc(def, assets, objects, random));

    const steamSources: SteamSource[] = [];
    for (const feature of map.features) {
      if (feature.kind === 'steam') {
        steamSources.push({
          at: { x: feature.x, y: feature.y },
          depth: 4 * 16,
          every: [0.9, 1.8],
        });
      } else if (feature.kind === 'shop-window' || feature.kind === 'fridge-glow') {
        const cool = feature.kind === 'fridge-glow';
        const glow = new Sprite(assets.texture('fx/pixel'));
        glow.label = cool ? 'interior:fridge-glow' : 'interior:window-glow';
        glow.eventMode = 'none';
        glow.position.set(feature.x, feature.y);
        glow.width = feature.width;
        glow.height = feature.height;
        glow.tint = cool ? 0xc8f0ff : 0xffe4a0;
        glow.blendMode = 'add';
        glow.alpha = cool ? 0.1 : 0.09;
        glow.zIndex = 33;
        objects.addChild(glow);
        this.windowGlows.push(glow);
      }
    }

    this.steam = steamSources.length > 0 ? new Steam(objects, assets, steamSources, random) : null;
    this.dust = new DustMotes(atmosphere, assets, 5, random);

    const exit = map.exits[0];
    if (exit) {
      const highlight = new Graphics({ label: 'interior:exit-highlight' });
      highlight.eventMode = 'none';
      highlight
        .rect(exit.trigger.x, exit.trigger.y, exit.trigger.width, exit.trigger.height)
        .stroke({ color: 0xfff3d1, width: 1, alpha: 0.75 });
      ground.addChild(highlight);
      this.exitHighlight = highlight;
    }
  }

  setReducedMotion(reduced: boolean): void {
    this.reducedMotion = reduced;
    for (const npc of this.npcs) npc.setReducedMotion(reduced);
    this.steam?.setEnabled(!reduced);
    this.dust.setEnabled(!reduced);
  }

  update(dt: number, view: Rect): void {
    const clampedDt = Math.min(0.05, Math.max(0, dt));
    this.elapsed += clampedDt;

    for (const npc of this.npcs) npc.update(clampedDt);

    if (!this.reducedMotion) {
      const ctx = { dt: clampedDt, time: this.elapsed, view };
      this.steam?.update(ctx);
      this.dust.update(ctx);

      const wave = 0.5 + 0.5 * Math.sin(this.elapsed * 2.2);
      for (const glow of this.windowGlows) {
        glow.alpha = 0.07 + wave * 0.05;
      }
      if (this.exitHighlight) {
        this.exitHighlight.alpha = 0.35 + wave * 0.4;
      }
    } else if (this.exitHighlight) {
      this.exitHighlight.alpha = 0.55;
    }
  }

  destroy(): void {
    for (const npc of this.npcs) npc.destroy();
    this.steam?.destroy();
    this.dust.destroy();
    for (const glow of this.windowGlows) glow.destroy();
    this.windowGlows.length = 0;
    this.exitHighlight?.destroy();
  }
}
