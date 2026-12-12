# jukebox UI command channel

Lets a local daemon ask the **Volumio UI to run a command** (change screen,
toggle favourite, save the queue as a playlist). It only carries **UI commands**;
it knows nothing about audio or pots (that is
`software/volumio/pot-overlay`'s job). Kept separate on purpose.

Used today by the keyboard's **open/close** key (home ⇄ play queue), its
**favourite** key (toggle the current favourite, with the UI's heart and toast
reacting) and its **save-queue** key (save `Playlist N` and show a confirmation
toast).

## How it works

```
daemon (e.g. jukebox-keyboard)  --POST /update-->  jukebox-ui-nav (this package)
                                                       |  Server-Sent Events
                                                       v
                         native UI <-- ui-nav.js -> ui-router $state
                         lite UI   <-- useNavCommands -> React Router / heart / toast
```

* `ui-nav.py` — dependency-free HTTP/SSE server (stdlib only) on port `3211`.
  Endpoints: `/ui-nav.js`, `/events` (SSE), `/state` (debug), `/update` (POST),
  `/favourite` and `/next-playlist-name`.
* `ui-nav.js` — injected into the native Volumio UI pages. On a command it runs
  it *inside the UI*, so the UI updates itself (routing, the favourite heart,
  the toast). It only runs in the **top-level** UI; when the native UI is
  embedded in another app, the parent handles navigation (as the lite Now
  Playing app does for its routes):
  - `{"type":"nav","view":"toggle"}` → home ⇄ play queue (`volumio.playback` /
    `volumio.play-queue`); also `"home"` / `"queue"`.
  - `{"type":"ui","action":"favourite"}` → toggle the current track in
    favourites. Music uses Volumio's own `playlistService` path; for
    **webradio** it works around a backend gap (the heart never lights for a
    radio) by reading `/data/favourites/radio-favourites` through the server's
    `/favourite` query and syncing the heart.
  - `{"type":"ui","action":"savequeue"}` → save the current queue as a playlist,
    named `Playlist N` (N comes from the server's `/next-playlist-name`, based
    on the playlists in `/data/playlist`), emitted through the UI's socket.

  The server also exposes:
  - `GET /favourite?service=..&uri=..` → `{"favourite":bool}` by reading the
    favourites file. The lite UI checks both `music-library/` and `mnt/` URI
    forms.
  - `GET /next-playlist-name?prefix=..` → `{"name":"Playlist N"}` for the native
    UI; the lite UI computes the same name from `listplaylists`.

  The **lite Now Playing app** subscribes to `/events` directly. It handles
  `favourite` itself (reads `/favourite`, toggles through Volumio's socket.io,
  re-reads the backend and updates its heart) and `savequeue` itself (picks the
  next `Playlist N`, saves through socket.io and shows the confirmation toast).
  `ui-nav.js` remains the client for the native UI on phones and `:3000`.
* `apply.sh` + `jukebox-ui-nav-guard.path` — inject the loader into
  `/volumio/http/www*/index.html` and re-inject after Volumio rewrites them.

## Install

```sh
./deploy.sh --host volumio@<host> install
./deploy.sh --host volumio@<host> uninstall
```

Layout: `install.sh` / `uninstall.sh` / `deploy.sh` are the scripts; everything
that lands on the host is in `files/` (`ui-nav.py`, `ui-nav.js`, `apply.sh`,
`uninject.py`, the units and `config.env.in`).

Test the channel by hand:

```sh
curl -sX POST -d '{"type":"nav","view":"toggle"}' http://localhost:3211/update
```

## Notes

* No third-party dependencies (stdlib server; the client uses the UI's own
  Angular router).
* Independent of the keyboard: any daemon can POST to `/update`. The keyboard
  daemon points at this server (`JK_NAV_URL`), separately from the pot overlay
  server (`JK_OVERLAY_URL`).
