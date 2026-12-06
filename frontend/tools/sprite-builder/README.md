# Sprite builder — ambient life

Generates the atlas for Dotori-dong's ambient life: residents, cats, vehicles, animated map
art and small effects. Output is deterministic and committed to
`src/assets/game/sprites/ambient.{png,json}` (PixiJS spritesheet with `animations` and a
per-frame `anchor`).

```bash
python3 tools/map-builder/build.py      # first, if the map changed (frames are cut from it)
python3 tools/sprite-builder/build.py   # from frontend/, needs Python 3.9+ and Pillow
```

A contact sheet of everything is written to `tools/sprite-builder/out/ambient-preview.png`
(git-ignored).

| File           | What it draws                                                                                                                                                            |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `common.py`    | Paths, the shared map palette (`tools/map-builder/palette.py`), colour helpers                                                                                           |
| `people.py`    | Person kit: Kenney body recoloured per role, heads, hair, hats, outfits, carried items                                                                                   |
| `residents.py` | The ten residents: idle and walk in four directions, plus phone, sweep and bench poses                                                                                   |
| `cats.py`      | Three coats: sit, look, wash, lie and walk                                                                                                                               |
| `vehicles.py`  | Cars (side, front, back), taxi, Porter truck, green maeul bus with doors, scooter, bikes                                                                                 |
| `scenery.py`   | Sway frames of the map's own trees, bushes and flags; laundry, quilts, curtains, the cafe sign and the 7-Eleven door cut from the buildings; steam, leaves, signal lamps |
| `build.py`     | Packs the atlas and writes the JSON                                                                                                                                      |

Animation names are `<sprite>/<animation>`, e.g. `student/walk-left`, `cat-tuxedo/wash`,
`car-taxi/down`, `prop/tree_big`, `feature/374` (by the map's Features object id).

## Sources and licences

See `src/assets/game/sprites/CREDITS.md`.
