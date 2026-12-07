# Dongne (동네) — frontend

Dongne is a pixel-art neighbourhood in Korea where you practise everyday Korean by talking to the
people who live there. This package is the web client: the interface (React) and the top-down game
world (PixiJS).

**Current stage: the first district.** The app shell, navigation, design system and the PixiJS
engine (camera, input, layers, resize, teardown) are in place, and the world is Dotori-dong (도토리동):
a 64×48-tile Seoul residential block authored as a Tiled map, with a cafe (`카페`), a 7-Eleven and a
hotel (`호텔`) labelled in-game. Characters, dialogue and game mechanics are not built yet.

Around the map sits the side panel: **Places** (cafe, hotel, 7-Eleven), **Neighbours** (the ten
residents walking around the map, with Korean names and short bios) and a **Profile** placeholder.
Entering places and talking to residents are shown but not active yet. Set
`appConfig.layout.showChrome` to `false` in `src/config/app-config.ts` to show only the map.

## Getting started

Requires Node.js 22.12+ (developed on Node 24).

```bash
npm install
npm run dev        # http://localhost:5173
```

| Command                | What it does                                    |
| ---------------------- | ----------------------------------------------- |
| `npm run dev`          | Dev server with hot reload                      |
| `npm run build`        | Type-check, then production build into `dist/`  |
| `npm run preview`      | Serve the production build locally              |
| `npm run typecheck`    | TypeScript project check (`tsc -b`)             |
| `npm run lint`         | ESLint (type-aware rules, import cycles, hooks) |
| `npm run test`         | Vitest, single run                              |
| `npm run test:watch`   | Vitest in watch mode                            |
| `npm run format`       | Prettier, write                                 |
| `npm run format:check` | Prettier, check only                            |

The district map is generated: `python3 tools/map-builder/build.py` (Python 3.9+, Pillow) rewrites
`src/assets/game/maps/dotori-dong/`. See [tools/map-builder/README.md](tools/map-builder/README.md)
for the layers, the tilesets and where the art comes from.

### Environment variables

Copy `.env.example` to `.env.local`. Only `VITE_*` variables reach the browser, so never put secrets
there. Variables are parsed once in `src/config/env.ts`; the rest of the app imports `env` from there.

| Variable            | Default | Purpose                                          |
| ------------------- | ------- | ------------------------------------------------ |
| `VITE_ENGINE_DEBUG` | `false` | Log engine lifecycle (create / resize / destroy) |

## Stack

| Package                    | Version   | Role                                             |
| -------------------------- | --------- | ------------------------------------------------ |
| react, react-dom           | 19.3      | UI                                               |
| typescript                 | 6.0       | Types (6.0, not 7: typescript-eslint needs <6.1) |
| vite                       | 8.3       | Dev server and bundler (Rolldown)                |
| pixi.js                    | 8.23      | 2D WebGL rendering of the world                  |
| @pixi/react                | 8.0       | Owns the PixiJS `Application` lifecycle in React |
| zustand                    | 5.1       | Shared app state                                 |
| react-router               | 8.5       | Routing                                          |
| sass-embedded              | 1.108     | SCSS modules                                     |
| vitest + Testing Library   | 5.1       | Unit and component tests (jsdom)                 |
| eslint + typescript-eslint | 10 / 8.73 | Linting, incl. `import-x/no-cycle`               |
| prettier                   | 3.10      | Formatting                                       |
| pretendard                 | 1.3       | Body typeface (Korean + Latin), self-hosted      |

Galmuri11 (pixel typeface, SIL OFL) is vendored in `src/assets/fonts/` with its licence, so only the
two weights in use are shipped.

## Project structure

```
src/
├── app/                    App composition: entry component, router, providers, route screens
│   └── routes/             home/, not-found/, error/
├── assets/fonts/           Self-hosted fonts
├── assets/game/maps/       Tiled maps with their tilesets (generated, see tools/map-builder)
├── components/             Shared, feature-agnostic UI
│   ├── layout/             app-shell, side-panel (rail-panel, mobile-panel, bottom-sheet,
│   │                       section-view), sign-screen
│   ├── navigation/         section-nav (rail, tabs and dock variants)
│   └── ui/                 button, icon-button, note; pixel-button, pixel-icon, road-sign, seoul-clock
├── config/                 env parsing, breakpoints, static app config
├── features/               One folder per domain
│   ├── game/               PixiJS world
│   │   ├── components/     React side: viewport, canvas (lazy), controls
│   │   ├── engine/         Framework-agnostic engine
│   │   │   ├── camera/     Pure camera math (tested)
│   │   │   ├── input/      Pointer / wheel / keyboard → camera intents
│   │   │   ├── layers/     Named world layers in draw order
│   │   │   └── renderer/   Renderer options, element resize handling
│   │   ├── world/map/      World config, lot grid, Tiled loader (tiled/) and the district
│   │   ├── world/labels/   Place-name plates drawn by the game, in screen space
│   │   ├── hooks/          use-game-engine (engine ↔ @pixi/react bridge)
│   │   ├── stores/         Low-frequency game state (status, zoom)
│   │   └── types/
│   ├── characters/         Resident profiles (keyed by NPC id), list, cards, sprite avatars
│   ├── locations/          Places data and list
│   ├── profile/            Profile placeholder
│   └── settings/           Persisted preferences, theme resolution
├── hooks/                  Shared hooks (use-media-query)
├── i18n/                   Interface language (ru default, en): store, messages, useI18n
├── lib/                    Thin wrappers around libraries (pixi defaults, safe storage)
├── stores/                 Cross-feature UI state (side panel)
├── styles/                 Design tokens, mixins, breakpoints, global CSS
├── testing/                Vitest setup
└── utils/                  Small pure helpers
```

Folders are created when there is code to put in them; the target layout from the project brief
(`assets/game/tilesets`, `features/dialogue`, `lib/pixi/…`) fills in as those parts are built.

## Architecture

### Principles

- **Feature-based.** Code for one domain lives in `features/<name>/`. Shared UI goes in
  `components/`, but only if it knows nothing about a specific feature.
- **Dependencies point one way:** `app → features → components / hooks / stores / lib / utils / config`.
  `components/` never imports from `features/`; routes in `app/` compose features into screens.
  Cycles fail lint (`import-x/no-cycle`).
- **Strict TypeScript**, no `any`, named exports only (default exports fail lint, except tool configs).
- **No barrel files.** Import from the file that defines the thing.
- **Naming:** kebab-case files (`game-viewport.tsx`), PascalCase components, `useX` hooks, `*-store.ts`
  for Zustand stores, `*.module.scss` next to the component, `*.test.ts(x)` next to the code under test.
- **`@/` alias** for `src/`; deep relative imports (`../../`) fail lint.

### React and PixiJS

React draws the interface. PixiJS draws the world. They meet in exactly one place.

| React owns                                       | The engine owns                              |
| ------------------------------------------------ | -------------------------------------------- |
| App shell, navigation, panels, dialogs, settings | Map, tiles, buildings, characters, animation |
| When the engine is created and destroyed         | Camera position and zoom, per-frame updates  |
| Sending commands (`zoomIn`, `setPalette`, …)     | Canvas input: drag, pinch, wheel, keyboard   |

How it fits together:

1. `GameViewport` (React) renders a host element and lazy-loads `GameCanvas`, so the ~200 kB
   PixiJS chunk does not block the first paint.
2. `GameCanvas` renders `@pixi/react`'s `<Application>`, which creates and destroys the PixiJS
   `Application` (including React Strict Mode's mount → unmount → mount).
3. Inside it, `useGameEngine` waits for the app to initialise, then constructs `GameEngine` with the
   app and the host element. On unmount it calls `engine.destroy()`, which removes ticker callbacks,
   DOM listeners, the `ResizeObserver` and every display object it created.
4. React sends commands through public methods (`zoomIn`, `resetView`, `setGridVisible`,
   `setPalette`) and listens to low-frequency events (`onZoomChange`).

Rules:

- Nothing in `features/game/engine/` or `features/game/world/` imports React, `@pixi/react`,
  Zustand or any store. ESLint enforces this.
- Per-frame state (camera position, animation frames, entity positions) stays in the engine. Only
  values the UI displays and that change rarely (engine status, zoom level) go to `game-store`.
- Engine options passed at creation are read once; later changes go through methods, so React
  re-renders never rebuild the world.

### Pixel-perfect rendering

- `TextureStyle.defaultOptions.scaleMode = 'nearest'` (no smoothing), `antialias: false`,
  `roundPixels: true`, `image-rendering: pixelated` on the canvas.
- The camera stores zoom as an **integer number of device pixels** per art pixel and snaps the world
  offset to the device pixel grid, so pixel art stays crisp on 1×, 1.5×, 2× and 3× screens.
- Zoom never goes below ×1 (one CSS pixel per art pixel). The map opens at the largest zoom that
  shows the whole district, or at ×1 where it does not fit; then it is explored by dragging.
- The renderer follows its container through a `ResizeObserver`, not just window resizes, so it
  reacts to panels opening and breakpoint changes.

### State

| Store                                        | Holds                              | Persisted                               |
| -------------------------------------------- | ---------------------------------- | --------------------------------------- |
| `stores/ui-store.ts`                         | Panel section, expanded, sheet     | No                                      |
| `features/settings/stores/settings-store.ts` | Theme preference, tile grid toggle | Yes (`localStorage`, `dongne:settings`) |
| `features/game/stores/game-store.ts`         | Engine status, zoom                | No                                      |
| `i18n/language-store.ts`                     | Interface language (`ru` / `en`)   | Yes (`localStorage`, `dongne:language`) |

Persistence goes through `lib/storage/safe-storage.ts`, which never throws when storage is blocked.

### Design system

All styling uses the custom properties in `src/styles/_tokens.scss`. The palette comes from a Seoul
back street: road-sign blue, red-brick villas, green rooftops, street-lamp amber and concrete.

- **Themes:** light and dark token sets. Light is the default. The switch in the navigation rail
  sets `settings.theme` to `'light'` or `'dark'`, which sets `data-theme` on `<html>`. The canvas
  palette follows the theme through `WORLD_PALETTES` in `world-config.ts`.
- **Type:** Galmuri11 (pixel) only for in-world signage, in multiples of 12px; Pretendard for
  everything people read.
- **Pixel primitives:** `pixel-frame` and `pixel-raised` mixins draw notched-corner frames;
  `PixelIcon` renders icons from text pixel maps; `RoadSign` (a Korean road-name plate) is the
  signature element, used for the logo and for place names.
- **Interface layer:** the panels are deliberately _not_ pixel art. They use the `--ui-*` tokens
  (warm paper surfaces, ink text, a blue accent from the road-name plates), soft radii and shadows,
  Pretendard and Lucide icons (`lucide-react`). Pixel primitives are for signage inside the world.
- **Layout:** `< 640px` floating dock and bottom sheet over the map; `640–1023px` icon rail with the
  section floating over the map; `≥ 1024px` icon rail with the section docked beside it (collapsing
  it gives the width back to the map). Safe-area insets are respected, and the document never scrolls.
  Breakpoints live in `styles/_breakpoints.scss` and `config/breakpoints.ts`; keep them in sync.

### Languages

The interface speaks Russian (default) and English; the player switches in the panel. Korean is
what the player learns, so Korean text (names, signs, section names) is never translated.

- Interface texts live in `src/i18n/messages/en.ts` and `ru.ts`; `ru` is typed against `en`, and a
  test fails if a key is missing in either. Components read them with `useI18n().t`.
- Data that needs translating (place names, resident roles and bios) stores a `Localized`
  value (`{ ru, en }`) and is shown with `useI18n().localize`.
- The engine knows no language: React passes it the map's accessible description through
  `engine.setDescription()`.

## Adding a feature module

1. Create `src/features/<name>/` with only the folders you need now: `components/`, `hooks/`,
   `stores/`, `types/`, `utils/`.
2. Put each component in its own folder: `components/<thing>/<thing>.tsx`, its
   `<thing>.module.scss` and `<thing>.test.tsx`.
3. Keep the feature's state in `features/<name>/stores/`. Move state to `src/stores/` only when
   several features need it.
4. A feature may import from shared layers and, sparingly, from another feature. It must not create
   a cycle; lint will fail if it does.
5. Compose the feature into a screen in `src/app/routes/…`. For a new page, add a route folder and
   register it in `src/app/router.tsx`.
6. Game content (tile maps, buildings, characters) belongs to the engine: add a module under
   `features/game/world/` and attach its display objects to a layer from `WorldLayers`, never to the
   stage directly. Give it a `destroy()` and call it from `GameEngine.destroy()`.
