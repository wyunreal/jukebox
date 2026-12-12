# jukebox keyboard (playback keys)

Turns the **KeyboardArduino** (a 4x4 button matrix) into playback transport
controls for the jukebox: play, pause, stop, previous track and next track.

The board reports key events over USB serial (9600 baud, `<EVENT> <row> <col>`,
1-based). A small daemon reads them and runs the matching Volumio command, so
pressing a key acts immediately (`DOWN` / `on key press`).

It finds its board the same way as `jukebox-pots`: by the **USB product string**
baked into the firmware (`board_build.usb_product = Jukebox Keyboard`), never by
USB port. The two Arduino Micros are identical, so the port would not be stable.

## Layout

```
install.sh             # installer / verify / status
uninstall.sh           # remove the service, unit, udev rule and files
deploy.sh              # ship and run install.sh/uninstall.sh over SSH
files/                 # everything that lands on the host (readable, human)
├── jukebox-keyboard.py
├── jukebox-keyboard.service
├── 89-jukebox-keyboard.rules
├── keymap.conf        # the key map (source of truth: ACTION=ROW,COL)
└── config.env.in      # settings template; keymap.conf fills the key map (@PLACEHOLDER@)
README.md
```

Favourite, save-queue and the open/close screen toggle are UI actions, not
direct Volumio commands: the daemon posts them to `software/volumio/ui-nav`, so
the UI updates itself (heart, toast, routing). The lite Now Playing app is the
kiosk consumer; the native UI's injected `ui-nav.js` remains the consumer on
phones and `:3000`. Everything else runs the Volumio API directly.

## Configuration

The key -> action map is **versioned in the repo** at
`software/jukebox-keyboard/files/keymap.conf` (`ACTION=ROW,COL`, 1-based, one per
line). `install.sh` installs it as `/usr/local/jukebox-keyboard/config.env`, so a
fresh box (or a re-install) gets exactly the map in the repo. Edit `keymap.conf`
and re-run the installer to change it; a one-off `--key-action ACTION ROW,COL`
on the command line overrides a single entry for that run.

Actions:

| Action | Volumio command |
|---|---|
| `PLAY` | `cmd=play` |
| `PAUSE` | `cmd=pause` |
| `STOP` | `cmd=stop` |
| `CLEAR` | `cmd=clearQueue` (empties the play queue) |
| `PREV` | `cmd=prev` |
| `NEXT` | `cmd=next` |
| `MUTE` | toggles mute (reads the current state, then mute/unmute) |
| `OPENCLOSE` | toggles the UI between the now-playing home and the play queue |
| `FAVOURITE` | toggles the current track/station in favourites; the UI reads the real state, toggles it and updates its heart |
| `SAVEQUEUE` | saves the current queue as a playlist, auto-named `Playlist N`, and shows a toast with the saved name |

`FAVOURITE` and `SAVEQUEUE` run through the UI (`software/volumio/ui-nav`). On
the kiosk, the lite app handles both: it reads `/favourite`, toggles through
Volumio's socket.io, re-reads the backend, and for save-queue picks the next
`Playlist N` from `listplaylists`, saves it with `saveQueueToPlaylist` and shows
the toast. On the native UI, `ui-nav.js` handles the same actions. For
**webradio** this is not just cosmetic: Volumio's backend has a gap (its
`checkFavourites` only looks at the music favourites list), so its own heart
never lights for a radio and its add never toggles; the lite UI reads the
favourites/radio-favourites files and keeps the heart in sync.

`OPENCLOSE` is not a Volumio command: it asks the UI to switch view, so it needs
`software/volumio/ui-nav` installed (its server is the daemon → UI channel, and
its injected client calls the UI's `$state`).

## Identify the keys

The board prints `DOWN r c` on press, `UP r c` on release and `PRESS r c` /
`LONG_PRESS r c` on release as a classification. To find a key's coordinates,
watch the port and press it:

```sh
sudo /usr/local/jukebox-keyboard/jukebox-keyboard.py --probe
# or watch live:
sudo /usr/local/jukebox-keyboard/jukebox-keyboard.py --watch
```

## Install

```sh
./deploy.sh --host volumio@<host> install
```

The key map comes from `files/keymap.conf`; `--key-action ACTION ROW,COL`
(repeatable) overrides single entries for a one-off run.

The overlay/UI packages are independent; this one only needs the keyboard board
flashed with its own USB product string.
