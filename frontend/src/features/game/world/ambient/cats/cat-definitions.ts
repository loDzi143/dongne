import type { Cell } from '../core/walk-grid';

export interface CatDefinition {
  id: string;
  /** Coat in the atlas: `cat-<coat>/<pose>`. */
  coat: 'cheese' | 'tuxedo' | 'mackerel';
  /** Favourite spots (tiles). The cat dozes at one and now and then pads to another. */
  spots: readonly Cell[];
}

/** The neighbourhood cats: they mostly rest and only now and then move a few steps. */
export const CAT_DEFINITIONS: readonly CatDefinition[] = [
  // a ginger cat in the quiet corner by the north-west villas
  {
    id: 'cat-nabi',
    coat: 'cheese',
    spots: [
      { col: 1, row: 16 },
      { col: 0, row: 15 },
      { col: 3, row: 17 },
    ],
  },
  // a tuxedo cat by the houses south-east, near the grandmother sweeping
  {
    id: 'cat-kkami',
    coat: 'tuxedo',
    spots: [
      { col: 55, row: 39 },
      { col: 53, row: 38 },
    ],
  },
  // a mackerel tabby on the east sidewalk in front of the shops
  {
    id: 'cat-yaongi',
    coat: 'mackerel',
    spots: [
      { col: 58, row: 28 },
      { col: 54, row: 29 },
      { col: 61, row: 28 },
    ],
  },
];
