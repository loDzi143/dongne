# Map builder — Dotori-dong (도토리동)

Generates the starter district as a Tiled map plus its tilesets. Output is deterministic and
committed to `src/assets/game/maps/dotori-dong/`; the game loads it from there.

```bash
python3 tools/map-builder/build.py   # from frontend/, needs Python 3.9+ and Pillow
```

It also writes a full-size preview to `tools/map-builder/out/dotori-dong-preview.png`
(git-ignored), composited in the same layer order the game uses.

## Files

| File                      | What it does                                                                   |
| ------------------------- | ------------------------------------------------------------------------------ |
| `layout.py`               | The authored street plan: roads, alleys, every building and prop placement     |
| `buildings.py`            | Code-drawn 3/4-view buildings: villas, shops, houses, officetel, hero places   |
| `props.py`                | Street furniture drawn to Kenney's scale, plus the Kenney stamps that are used |
| `terrain.py`              | Ground and road tiles drawn on demand from a semantic key (edges, markings)    |
| `palette.py`              | One palette: Kenney's ramps plus the project's Seoul accents                   |
| `hangul.py`               | 1-bit Galmuri glyphs for the Hangul on shop and street signs                   |
| `build.py`                | Packs the atlases, validates placements, exports Tiled JSON and the preview    |
| `vendor/kenney-rpg-urban` | Kenney RPG Urban Pack tilesheet (CC0) and its licence                          |

`build.py` stops with a message if a building leaves the map, two buildings overlap, a prop
stands inside a building or on the road, or two props share a cell of the same layer.

## Map format

`dotori-dong.tmj` is a regular Tiled 1.10+ JSON map (64×48 tiles of 16 px) with external
tilesets, so it opens and edits in Tiled:

| Layer                | Type         | Contents                                                                                             |
| -------------------- | ------------ | ---------------------------------------------------------------------------------------------------- |
| `Ground`             | tile layer   | Grass, flower beds, sand, concrete lots                                                              |
| `Roads`              | tile layer   | Asphalt with markings, sidewalks, alleys, plaza, park paths                                          |
| `Buildings`          | object layer | Tile objects, one per building (no labels)                                                           |
| `InteractiveObjects` | object layer | Cafe, 7-Eleven, hotel: `placeId`, `label`, `doorX/Y`, `labelX/Y`                                     |
| `Nature`             | tile layer   | Trees, hedges, planters                                                                              |
| `Decorations`        | tile layer   | Lamps, poles, signs, bins, cabinets, street food, cars, benches                                      |
| `Wires`              | image layer  | Power lines, telecom cables and service drops to the buildings                                       |
| `Collision`          | object layer | Hidden rectangles of blocked tiles                                                                   |
| `Props`              | object layer | Hidden: every placed prop (stamp name, tile rect, `layer`, `baseY`)                                  |
| `Features`           | object layer | Hidden: animatable details on buildings (curtains, laundry, vents, shop windows, the 7-Eleven door…) |

`Props` and `Features` are data for the game: standing art is depth-sorted with people and
traffic by each prop's `baseY`, and the ambient animations (tools/sprite-builder) are placed
from them. They do not change how the map looks.

Tilesets: `dongne-tiles.tsj` (a 16×16 grid atlas of generated tiles and Kenney tiles) and
`dongne-buildings.tsj` (an image collection using sub-rectangles of one sheet, Tiled 1.9+).

Place names are properties, not pixels: the game draws them as road-name plates. Shop
signboards carry ordinary trade words in Hangul (약국, 분식, 세탁소, 미용실, 부동산, 치킨, 꽃집,
학원, 치과) as part of the art; they are scenery, not labels.

## What varies

- **Facades** (`villa(wall=…, ground_wall=…)`): brick in three colours, white or beige render,
  granite cladding, painted mint/peach/sky, and two-tone fronts. Open or enclosed balconies,
  dark or light window frames, flower boxes.
- **Roofs**: green, grey, terracotta or blue coatings, mansard crowns (`crown_roof`), and
  rooftop rooms, water tanks, vents, antennas, dishes, solar panels, gardens and laundry.
- **Facade details** (`details=`): downspouts, wall dishes, mailboxes and meters, CCTV,
  clipped telecom cables, steel exterior stairs.
- **Street kit**: speed-30, school-zone and crossing signs, guide blocks, guard fences, street
  and food-waste bins, banner frame, electric and telecom cabinets, a pad transformer, a
  snack stall, a hotteok cart, a pojangmacha, kick-scooters, parcels, a post clock, pines,
  cherries, azaleas, stones and picket fences.
- **Entrances and windows** (`villa(windows=…, entrance=…, rail=…)`): sliding, four-pane or
  grilled windows; flat steel, polycarbonate, tiled or glass canopies over entrance steps;
  parapet, glass or bar balcony railings; quilts airing on railings; rooftop decks.
- **Lots and alleys**: wheel stops, accessible bays, scooter bays, keep-clear hatching,
  `정지` painted where alleys meet streets, a red school zone on the side street, and white,
  silver, black and blue cars (Kenney's red car with its body ramp swapped).
- **Doorsteps**: shoes, parcels, pots and flyer racks are placed next to each building's
  door (`by_door` in `layout.py`), so they follow the building if it moves.

## Sources and licences

- **Kenney RPG Urban Pack** (CC0 1.0, kenney.nl, downloaded from OpenGameArt): trees,
  hedges, street lamps, hydrant, bins and cars, and the road asphalt ramp the palette is
  built on. 16×16, top-down with 3/4 fronts — the same frame as the custom art.
- **Everything else is code-drawn here** (no image model was used): buildings, ground and
  road tiles, utility poles and wires, signs, signals, bus stop, street food, cabinets,
  bins, playground, pines and cherry trees.
- **Galmuri11 Bold** (SIL Open Font License 1.1, Lee Minseo; the font the UI already ships in
  `src/assets/fonts/`): the Hangul on signboards. `hangul.py` holds the glyphs as 1-bit
  bitmaps rendered once at the font's native 12 px, because Pillow cannot read the woff2.
  Kenney has no Korean buildings or street furniture, so these were drawn to its scale,
  outline weight and palette.
- The 7-Eleven storefront uses the brand's colours on request; it is a trademark of
  Seven-Eleven, Inc. Check the brand's terms before any commercial release.
