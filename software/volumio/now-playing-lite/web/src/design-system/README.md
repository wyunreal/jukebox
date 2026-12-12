# Design system

The screens are built from small, reusable components that know nothing about
the Volumio API. Data fetching and commands stay in the screen containers
(`src/components/LibraryView.tsx`, `QueueView.tsx`) and in the hooks under
`src/hooks/`. This keeps the visual layer deterministic and snapshot-testable.

## Layers

| Layer | Where | Responsibility |
|---|---|---|
| Design system | `src/design-system/` | Pure layout, icons, buttons, artwork, rows, tabs, status messages and controls. No API calls and no polling. |
| Screen views | `LibraryBrowser.tsx`, `QueueScreen.tsx`, `NowPlaying.tsx` | App-specific page composition. They receive data and callbacks through props. |
| Screen containers | `LibraryView.tsx`, `QueueView.tsx` | Volumio data hooks, routing, optimistic UI state and command handlers. |
| Data / API | `src/hooks/`, `src/lib/` | Polling, REST requests, URL building and formatting. |

`ScrollPager` is the only design-system component with DOM listeners (scroll
and resize); it still has no application or API dependency. `SeekBar` and
`VolumeControl` keep local interaction state so they remain drop-in controls.

## Components

- **Layout**: `Screen`, `Ambient`, `HeroHeader`, `ScreenHeader`, `HeaderActions`,
  `MetaText`.
- **Actions**: `IconButton`, `NavLinkButton`, `IconLink`, `ContextButton`.
- **Content**: `CoverArt`, `RowArtwork`, `ArtistAvatar`, `LibraryRow`,
  `QueueRow`, `RowText`, `SegmentedTabs`, `StatusMessage`, `Toast`, `PotToast`.
- **Controls**: `SeekBar`, `VolumeControl`, `ScrollPager`.
- **Icons**: inline SVG components in `Icons.tsx`.

Every component is exported from `src/design-system/index.ts`.

## Visual tokens

The palette, typography and touch sizing live in `src/styles/global.css` as
CSS custom properties (`--bg`, `--bg-soft`, `--text`, `--muted`, `--accent`,
`--accent-strong`, `--line`). Components use those tokens instead of hard-coded
colours wherever possible.

## Snapshot safety net

`src/pages.snapshot.test.tsx` renders the real router and pages through every
important state: connecting, playing, paused, stopped, artwork fallback, pot
overlay, library loading/error/empty/artists/albums/playlists/add mode/busy/
success/error, the favourite filter, the playlist-save toast, the active
favourite heart, and queue loading/error/empty/populated/clear
confirmation/clear error.

The 28 snapshots in `src/__snapshots__/pages.snapshot.test.tsx.snap` were
originally captured **before** the design-system refactor. They are updated
intentionally when a feature changes; a pure refactor must keep them unchanged.
The design-system unit tests live in `design-system.test.tsx`.

```sh
yarn test               # includes the page snapshots
yarn test:coverage      # 100 % statements / branches / functions / lines
yarn typecheck
yarn build
```
