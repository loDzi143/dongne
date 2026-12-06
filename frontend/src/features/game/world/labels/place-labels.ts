import { CanvasTextMetrics, Container, Graphics, Text } from 'pixi.js';

import type { CameraTransform } from '@/features/game/engine/camera/camera';
import type { MapPlace } from '@/features/game/world/map/tiled/map-data';

/** Galmuri11 is drawn on a 12 px grid; it is only ever used at whole multiples of that. */
const FONT_FAMILY = 'Galmuri11';
const FONT_SIZE = 12;
const FONT = `700 ${String(FONT_SIZE)}px ${FONT_FAMILY}`;
const PAD_X = 6;
/** Plate rows: outline 1, plate 1, white border 1, then the text field, border, ledge, outline. */
const FIELD_TOP = 4;
const FIELD_HEIGHT = 14;
const PLATE_HEIGHT = FIELD_TOP + FIELD_HEIGHT + 4;
const POST_HEIGHT = 4;

/** Colours of the blue Korean road-name plate (--color-sign, --color-outline). */
const SIGN = {
  plate: 0x1d4f9f,
  ledge: 0x143a78,
  ink: 0xffffff,
  outline: 0x29243d,
  post: 0x8d8ab5,
} as const;

interface LabelItem {
  place: MapPlace;
  node: Container;
}

/**
 * Names of places, drawn by the game as small road-name plates above their buildings.
 *
 * Labels live in screen space (outside the zoomed world) so the pixel font stays crisp at
 * every zoom: they follow the camera through `update()` and step up to 2x on close zoom.
 * Text is never baked into map art, so it can be translated or restyled later.
 */
export class PlaceLabels {
  readonly container = new Container({ label: 'place-labels' });
  private items: LabelItem[] = [];
  private destroyed = false;

  constructor(private readonly resolution: number) {
    this.container.eventMode = 'none';
  }

  /** Builds one sign per place. Resolves to false if the labels were destroyed meanwhile. */
  async setPlaces(places: readonly MapPlace[]): Promise<boolean> {
    await loadFont(places.map((p) => p.label).join(''));
    if (this.destroyed) return false;
    this.clear();
    this.items = places.map((place) => {
      const node = this.createSign(place.label);
      this.container.addChild(node);
      return { place, node };
    });
    return true;
  }

  /** Re-positions labels for the current camera transform (CSS pixels). */
  update(transform: CameraTransform): void {
    const zoom = transform.scale >= 3 ? 2 : 1;
    const snap = (value: number) => Math.round(value * this.resolution) / this.resolution;
    for (const { place, node } of this.items) {
      node.scale.set(zoom);
      node.position.set(
        snap(place.labelAnchor.x * transform.scale + transform.x),
        snap(place.labelAnchor.y * transform.scale + transform.y),
      );
    }
  }

  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.clear();
    this.container.removeFromParent();
    this.container.destroy({ children: true });
  }

  private clear(): void {
    for (const { node } of this.items) node.destroy({ children: true });
    this.items = [];
  }

  private createSign(label: string): Container {
    const text = new Text({
      text: label,
      resolution: this.resolution,
      style: {
        fontFamily: [FONT_FAMILY, 'monospace'],
        fontSize: FONT_SIZE,
        fontWeight: '700',
        fill: SIGN.ink,
        padding: 1,
      },
    });
    const textWidth = Math.ceil(text.width);
    const width = textWidth + PAD_X * 2 + 4;
    const plateHeight = PLATE_HEIGHT;
    const height = plateHeight + POST_HEIGHT;

    const plate = new Graphics();
    // post down to the roof
    plate.rect(width / 2 - 1, plateHeight, 2, POST_HEIGHT).fill(SIGN.post);
    // dark outline with notched corners, the same pixel frame the UI uses
    plate.rect(1, 0, width - 2, plateHeight).fill(SIGN.outline);
    plate.rect(0, 1, width, plateHeight - 2).fill(SIGN.outline);
    // blue plate with a darker ledge, then the thin white inner border real plates have
    plate.rect(1, 1, width - 2, plateHeight - 2).fill(SIGN.plate);
    plate.rect(1, plateHeight - 3, width - 2, 2).fill(SIGN.ledge);
    const fieldBottom = FIELD_TOP + FIELD_HEIGHT;
    plate.rect(3, FIELD_TOP - 1, width - 6, 1).fill(SIGN.ink);
    plate.rect(3, fieldBottom, width - 6, 1).fill(SIGN.ink);
    plate.rect(3, FIELD_TOP - 1, 1, FIELD_HEIGHT + 2).fill(SIGN.ink);
    plate.rect(width - 4, FIELD_TOP - 1, 1, FIELD_HEIGHT + 2).fill(SIGN.ink);

    // Centre the drawn glyphs (not the line box, which has room for descenders) in the field.
    const ink = measureInk(label);
    const baseline = Math.round(FIELD_TOP + (FIELD_HEIGHT + ink.ascent - ink.descent) / 2);
    const lineAscent = CanvasTextMetrics.measureFont(FONT).ascent;
    text.position.set(Math.round((width - textWidth) / 2), baseline - lineAscent);

    const sign = new Container({ label: `place-label:${label}` });
    sign.addChild(plate, text);
    // anchor: the bottom of the post, centred
    sign.pivot.set(Math.round(width / 2), height);
    return sign;
  }
}

let inkContext: CanvasRenderingContext2D | null | undefined;

/** Height of the label's actual glyphs above and below the baseline. */
function measureInk(label: string): { ascent: number; descent: number } {
  if (inkContext === undefined) {
    inkContext =
      typeof document === 'undefined' ? null : document.createElement('canvas').getContext('2d');
  }
  if (!inkContext) return { ascent: FONT_SIZE - 2, descent: 0 };
  inkContext.font = FONT;
  const metrics = inkContext.measureText(label);
  return {
    ascent: Math.ceil(metrics.actualBoundingBoxAscent),
    descent: Math.ceil(metrics.actualBoundingBoxDescent),
  };
}

async function loadFont(sample: string): Promise<void> {
  if (typeof document === 'undefined' || !('fonts' in document)) return;
  try {
    await document.fonts.load(FONT, sample);
  } catch {
    // Falls back to the next font in the stack; labels still render.
  }
}
