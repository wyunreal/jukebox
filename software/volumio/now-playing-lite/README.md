# now-playing-lite — fast touch Now Playing + queue UI

A small React app that replaces the heavy AngularJS Volumio UI **only on the
touch screen**. It shows the current track, album art, seek bar, transport
buttons, shuffle/repeat toggles, a favourite heart and volume, plus two full
screens in the same visual style:

- **Cola** (`/queue`): the play queue; tap a row to play that index. Its
  header has icon buttons to add an album (`/library/add`) and to clear the
  queue (with a second-tap confirmation).
- **Abrir** (`/library`): browse the library through material-style tabs:
  Artistas, Álbumes, Playlists and Radio. Radio first lists the categories
  published by Volumio (selection, genre, country, favourites, custom radios…)
  and drills down through nested categories before listing the stations, so
  the full web-radio directory is never flattened into one list. Tap an album,
  playlist or station to replace the queue and start playing it. The heart in
  the header filters the artist/album lists to those that contain at least one
  favourite track.
- **Añadir** (`/library/add`): the same browser in add mode; tapping an album
  appends it to the queue without interrupting playback. The favourite filter
  works here too.

The Cola and back buttons use real React Router paths, so the physical
open/close-queue key can drive `/queue` as well.

Phones and other browsers are untouched: `http://<jukebox>/` and
`http://<jukebox>:3000/` keep serving normal Volumio. The kiosk URL is changed
through `jukebox-ui`'s `JUKEBOX_UI_KIOSK_URL`, so the existing UI guard restores
it if the Touch Display plugin rewrites `/opt/volumiokiosk.sh`.

## Why it is fast

- React + TypeScript + Vite. Static production bundle: one ~197 kB JS file and
  ~16 kB CSS (about 64 kB + 3.4 kB gzipped), with React Router but no other UI
  framework.
- No external fonts, icon fonts, images or CDN requests. Icons are inline SVG.
- No `backdrop-filter` and no animated blurs. Now Playing applies a single
  static `filter: blur(32px)` to the ambient album-art layer (slightly scaled
  so the edges never show) for the frosted-glass look; it is not repainted on
  every state poll.
- Polls the local Volumio API once per second; the seek bar is interpolated in
  the browser, so it moves smoothly without extra requests.
- Served by a ~100-line Python stdlib HTTP server bound to `127.0.0.1`; hashed
  assets are cached immutably, `index.html` is `no-store`.

## Layout

```
now-playing-lite/
├── deploy.sh / install.sh / uninstall.sh   # ship + build + install over SSH
├── files/
│   ├── server.py                           # dependency-free static server
│   └── jukebox-now-playing-lite.service    # systemd unit (port 3212)
└── web/                                    # standard React + TypeScript app
    ├── package.json / yarn.lock
    ├── vite.config.ts / vitest.config.ts
    ├── tsconfig.json
    ├── index.html
    ├── public/
    ├── test/setup.ts                       # Testing Library / jest-dom setup
    ├── test/utils.ts                       # typed test actions / deferred helpers
    └── src/
        ├── main.tsx / App.tsx
        ├── design-system/                  # reusable visual components + docs
        ├── components/                     # screen views and data containers
        ├── hooks/                          # Volumio polling, elapsed time, …
        ├── lib/                            # API client, types + formatting
        └── styles/global.css               # CSS tokens + component styles
```

The visual layer lives in `src/design-system/` and has no API dependencies.
`LibraryView` and `QueueView` are the data-connected containers; they render
the pure `LibraryBrowser` and `QueueScreen` views. See
`web/src/design-system/README.md` for the component inventory and layering.

## Tests

The web UI has a complete Vitest + Testing Library suite. The tests live next
to the source as `.test.ts` / `.test.tsx` and are type-checked together with the
application by `tsc`.

```sh
cd web
yarn test               # 283 tests, including page snapshots
yarn test:coverage      # 100 % statements / branches / functions / lines
yarn typecheck          # tsc --noEmit (app + tests)
yarn build
```

`src/pages.snapshot.test.tsx` captures the pages in every relevant state,
including the playlist and radio tabs, favourite filter, playlist-save toast
and active favourite heart. The 30 snapshots were originally generated before
the design-system refactor; they are updated intentionally when a feature
changes, while pure refactors must keep them unchanged. The design system has
its own unit tests in `src/design-system/design-system.test.tsx`.

`vitest.config.ts` enforces 100 % coverage globally. The only exclusions are
the test files, `src/vite-env.d.ts` and the type-only `src/lib/types.ts`.

## Install

Prerequisite: `software/volumio/ui-boost` must already be installed (it owns
the kiosk script and its guard). `./deploy-all.sh` installs it in the right
order automatically.

From a development machine:

```sh
software/volumio/now-playing-lite/deploy.sh -H volumio@<host> install
software/volumio/now-playing-lite/deploy.sh -H volumio@<host> status
software/volumio/now-playing-lite/deploy.sh -H volumio@<host> verify
software/volumio/now-playing-lite/deploy.sh -H volumio@<host> uninstall
```

Or directly on the Volumio host:

```sh
sudo ./install.sh          # compiles web/ with Yarn and installs everything
sudo ./install.sh verify
./install.sh status
sudo ./uninstall.sh        # restores http://localhost:3000 on the kiosk
```

The install compiles the app **on the Pi** with Yarn. If the box has no `yarn`,
the installer bootstraps Yarn 1.22.22 under
`/usr/local/jukebox-now-playing/tools` using the existing `npm`; Node.js and
network access to the package registry are required for the build.

### Developing the web app

```sh
cd web
yarn install
yarn dev
# open http://localhost:5173/?volumio=http://<jukebox>
```

The `?volumio=` override lets the dev server talk to a real box's API; without
it the app targets `http://<current-host>:3000`. The production build is
`yarn build` (and that is exactly what `install.sh` runs on the Pi).

## How the kiosk is switched

`install.sh` writes:

```sh
JUKEBOX_UI_KIOSK_URL=http://localhost:3212/
```

to `/usr/local/jukebox-ui/config.env` and runs `jukebox-ui.sh apply`. That
helper replaces the URL at the end of `/opt/volumiokiosk.sh` and restarts the
kiosk only if something changed. Because `jukebox-ui-guard.path` watches the
kiosk script, saving a Touch Display setting (which regenerates the script) or
reinstalling the plugin is fixed automatically within seconds.

Uninstall removes that line and sets the URL back to `http://localhost:3000`
before deleting the app.

## Volumio API used

| Purpose | Endpoint |
|---|---|
| Player state (poll 1 s) | `GET /api/v1/getState` |
| Play/pause | `GET /api/v1/commands/?cmd=toggle` |
| Previous / next | `?cmd=prev`, `?cmd=next` |
| Seek | `?cmd=seek&position=<seconds>` |
| Shuffle | `?cmd=random&value=true` / `false` |
| Repeat | `?cmd=repeat&value=true` / `false` |
| Volume / mute | `?cmd=volume&volume=<0-100>` / `mute` / `unmute` |
| Queue | `GET /api/v1/getQueue` (poll 5 s while the queue screen is open) |
| Play a queue item | `GET /api/v1/commands/?cmd=play&N=<index>` |
| Add an album | `POST /api/v1/addToQueue` with `{uri, service:"mpd"}` |
| Clear the queue | `GET /api/v1/commands/?cmd=clearQueue` |
| Library | `GET /api/v1/browse?uri=albums://` (fast; artists are grouped from it) |
| Favourite tracks | `GET /api/v1/browse?uri=favourites` (used by the library filter) |
| Playlists | `GET /api/v1/browse?uri=playlists` |
| Play a playlist | socket.io `playPlaylist` with `{name}` |
| Enqueue a playlist | socket.io `enqueue` with `{name}` |
| Artist art | `/albumart?web=<artist>//extralarge&icon=users` |
| Play an album | `POST /api/v1/replaceAndPlay` with `{uri, service:"mpd"}` |
| List playlists | `GET /api/v1/listplaylists` |
| Save the queue | socket.io `saveQueueToPlaylist` with `{name}` |
| Favourite state | `GET :3211/favourite?service=<service>&uri=<uri>` (reads Volumio's file) |
| Toggle favourite | socket.io `addToFavourites` / `removeFromFavourites` |
| Album art | `state.albumart` relative to `http://localhost:3000` |

The API is reached directly (Volumio sends `Access-Control-Allow-Origin: *`), so
there is no proxy in the middle.

## Extras kept from the native UI

- **Pot overlay**: balance / bass / treble changes still show a small on-screen
  toast, fed by the existing `jukebox-overlay` SSE stream on port 3210.
- **Keyboard navigation**: the keyboard's open/close-queue command is listened
  to on the existing `jukebox-ui-nav` SSE stream (port 3211) and translated to
  `navigate("/queue")` / `navigate("/")`, so the physical key still toggles the
  queue. The physical save-queue key is handled too: the app picks the next free
  `Playlist N` name from `listplaylists`, saves the queue through Volumio's
  socket.io `saveQueueToPlaylist`, and shows a confirmation toast with the name.
  The favourite key reads the current favourite state through the `ui-nav`
  `/favourite` endpoint, toggles the track/station with `addToFavourites` /
  `removeFromFavourites`, and re-reads the backend to refresh the heart.

## Notes / caveats

- The queue and library screens are served at `/queue` and `/library`; the
  Python server falls back to `index.html` for extension-less paths, so a direct
  load or reload works. Tapping a queue row plays that index; tapping an album
  or playlist replaces the queue and starts playing it, then returns to Now
  Playing. In add mode the selected album or playlist is appended instead.
- The library uses the fast `albums://` listing and groups it by artist in the
  browser. On this box `artists://` blocks for more than 10 seconds, which
  showed up as an endless "Cargando biblioteca…"; do not switch back to it.
  Artist portraits come from the `/albumart` endpoint, with the initial letter
  as fallback.
- The app binds to `127.0.0.1` only. If you ever want to open the lite UI from
  a phone, change `JNP_HOST` in the unit; the default keeps phones on normal
  Volumio.
- If the service is down, the kiosk shows Chromium's connection error. Check
  `journalctl -u jukebox-now-playing-lite -f` and
  `systemctl status jukebox-now-playing-lite`.
- A Volumio update that rewrites `/opt/volumiokiosk.sh` is handled by the
  ui-boost guard; run `verify` after updates.
