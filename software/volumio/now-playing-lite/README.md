# now-playing-lite — fast touch Now Playing UI

A small React app that replaces the heavy AngularJS Volumio UI **only on the
touch screen**. It shows the current track, album art, seek bar, transport
buttons and volume, and its **Cola** button opens Volumio's **native play
queue** embedded in the same page (with a back button, so the touch flow is not
one-way).

Phones and other browsers are untouched: `http://<jukebox>/` and
`http://<jukebox>:3000/` keep serving normal Volumio. The kiosk URL is changed
through `jukebox-ui`'s `JUKEBOX_UI_KIOSK_URL`, so the existing UI guard restores
it if the Touch Display plugin rewrites `/opt/volumiokiosk.sh`.

## Why it is fast

- Static production bundle built with Vite: one ~150 kB JS file and ~7 kB CSS
  (about 50 kB + 2 kB gzipped), no router, no UI framework beyond React.
- No external fonts, icon fonts, images or CDN requests. Icons are inline SVG.
- No `backdrop-filter` / `filter: blur()`; the album-art ambient background is
  a cheap low-opacity image, not a blurred layer.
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
└── web/                                    # standard React + Vite app
    ├── package.json / yarn.lock
    ├── vite.config.js
    ├── index.html
    ├── public/
    └── src/
        ├── main.jsx / App.jsx
        ├── components/                     # NowPlaying, QueueView, SeekBar, …
        ├── hooks/                          # Volumio polling, elapsed time, …
        ├── lib/                            # API client + formatting
        └── styles/global.css
```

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
| Volume / mute | `?cmd=volume&volume=<0-100>` / `mute` / `unmute` |
| Album art | `state.albumart` relative to `http://localhost:3000` |
| Native queue | `http://localhost:3000/queue` (embedded iframe) |

The API is reached directly (Volumio sends `Access-Control-Allow-Origin: *`), so
there is no proxy in the middle.

## Extras kept from the native UI

- **Pot overlay**: balance / bass / treble changes still show a small on-screen
  toast, fed by the existing `jukebox-overlay` SSE stream on port 3210.
- **Keyboard navigation**: the keyboard's open/close-queue command is listened
  to on the existing `jukebox-ui-nav` SSE stream (port 3211), so the physical
  key still toggles the queue. Favourite-key handling is native-UI-only and is
  not implemented here.

## Notes / caveats

- The queue is Volumio's real native screen, not a copy: it is an iframe of
  `http://localhost:3000/queue`. It loads only when opened, so it does not slow
  down the Now Playing screen. The top bar keeps a back button.
- The app binds to `127.0.0.1` only. If you ever want to open the lite UI from
  a phone, change `JNP_HOST` in the unit; the default keeps phones on normal
  Volumio.
- If the service is down, the kiosk shows Chromium's connection error. Check
  `journalctl -u jukebox-now-playing-lite -f` and
  `systemctl status jukebox-now-playing-lite`.
- A Volumio update that rewrites `/opt/volumiokiosk.sh` is handled by the
  ui-boost guard; run `verify` after updates.
