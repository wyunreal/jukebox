---
name: jukebox
description: Operate and troubleshoot the user's homemade jukebox — a Raspberry Pi 4B running Volumio with a custom multi-output audio chain (I2S DAC speakers, volume-controlled, with a pure-direct ON/OFF switch; a USB sound card feeding a hardware spectrum analyser whose level a 3-position switch selects; optionally a third USB S/PDIF feed with the DAC's volume plus its own tone) and a DSI touch screen. Use this skill whenever the user mentions "the jukebox", "la jukebox", "el jukebox", "Volumio", "la rocola", the music box, its audio/volume/spectrum analyser/touch screen, its music storage/HDDs (RAID), or asks to connect to it, SSH in, check/fix/change its sound or storage setup, or run the audio installer — even when they don't explicitly say "jukebox".
---

# Jukebox (Volumio on Raspberry Pi)

## What this is

A homemade jukebox: Raspberry Pi 4B running **Volumio** (Raspbian bookworm,
kernel 6.12.y) with:

- **I2S DAC** (PCM1794A, ALSA card `sndrpirpidac`) → speakers. Volume-controlled.
- **Second output** for a hardware spectrum analyser. A **USB sound card**
  (`USB PnP Sound Device`, C-Media `08bb:2902` / PCM2902). Its ALSA branch has
  no volume; a **3-position `MULTI ROTARY switch`** sets the card's own `PCM`
  playback level (normal / 40 % lower / off) through `jukebox-pots`. The
  **`MULTI PUSH switch`** is the **pure-direct** ON/OFF switch for the I2S DAC
  (ON = bypass volume/balance/tone, bit-perfect). Each card's ALSA number
  **and id** are dynamic — always find it by name (long-name match).
- **Optional third output**: a second USB card used as a **S/PDIF** feed for an
  external DAC/receiver. It gets the **same volume/balance as the DAC** (a
  second `softvol` reading the shared `SoftMaster` control) plus its own
  **bass/treble tone** via an ALSA `equal` (CAPS Eq4p: band a = low shelf, band
  d = high shelf); pure direct leaves it full level/flat. It does **not** share
  the DAC's CamillaDSP tone: a single CamillaDSP driving two independently
  clocked devices (ALSA `multi`) aborts after ~2 min, and two `cdsp` in one
  `multi` deadlock. On this box it is a `DSD TECH USB Audio Device` (C-Media
  `0d8c:0247`, exposes `iec958`; PCM 16/24-bit, 44.1–96 kHz; **no** native DSD
  over ALSA). Wired only with `--third-output spdif` (variant `usbspdif`). Its
  id is also dynamic.
  **It must be plugged into a different USB hub than the analyser card** (on this
  box: DSD TECH in a Pi port `1-1.1`, USB PnP on the hub `1-1.2.2`); see the
  golden rules — two full-speed USB audio cards on one single-TT hub break.
- **DSI touch screen** (plugin `touch_display`, `volumio-kiosk.service`,
  Xorg on :0). The kiosk front end is the custom **now-playing-lite** React app
  on port 3212, **not** the native Volumio Angular UI. Phones and normal
  browsers still get the native UI at `http://<jukebox>/` and `:3000`.
- The 3.5 mm jack and both HDMI outputs exist but are **not** in use.
- **Two 3.5" HDDs in USB enclosures, RAID 1** (mirrored) holding the music
  library, mounted at `/media` — which is what Volumio's `USB` source symlinks
  to. Set up / adopted with `software/storage/raid-music.sh`. See below.

The audio chain is custom ("jukebox-audio"): an ALSA `multi` split where the
software volume (`SoftMaster`) sits only on the DAC branch, so the Volumio
volume slider moves the speakers and never the analyser (or S/PDIF) feed. MPD's
own mixer is disabled (`mixer_type "none"`) — `mpc volume` answering "No mixer"
is **expected**, not a bug. Control volume through Volumio (UI or API).

## Connecting

```sh
ssh volumio@<host>          # Volumio box: login user is `volumio`
```

`<host>` is whatever mDNS name or IP the user set up (Volumio's default
hostname is `volumio`). If the name doesn't resolve, ask the user or discover it:

```sh
avahi-browse -rt _ssh._tcp        # find SSH-advertising hosts on the LAN
```

No passwords are stored anywhere (deliberately). `sudo` on the box needs the
user's password — ask for it, or have them run
`JUKEBOX_PASSWORD=... ./deploy.sh ...` from their machine. Never hardcode
credentials into files.

## Install / operate everything

From the repo (development machine) a single wrapper drives every package over
SSH in dependency order — `multi-output` → `ui-boost` → `now-playing-lite` →
`jukebox-pots` → `pot-overlay` → `ui-nav` → `jukebox-keyboard` (reversed for
uninstall):

```sh
./deploy-all.sh -H user@host install      # every package; second output fixed to usb
./deploy-all.sh -H user@host verify
./deploy-all.sh -H user@host status
./deploy-all.sh -H user@host uninstall
# password for sudo (host is required: -H or $JUKEBOX_HOST)
./deploy-all.sh -H volumio@<host> -p <pass> install
```

The host is **required**: pass `-H user@host` (or set `JUKEBOX_HOST`); there is
no built-in default. Use `-p <password>` (or `JUKEBOX_PASSWORD`) when `sudo` on
the box needs one. It just sequences each package's own `deploy.sh`, so
package-specific one-off options (`--second-output`, `--key-action`, …) still
go through the per-package `deploy.sh`. For this box `install` fixes the second
output to `usb`. The pot power button (short press halts the Pi; relay cut after
the Arduino-side delay) is on by default. Per package, for example:

```sh
software/jukebox-pots/deploy.sh -H volumio@<host> -p <pass> install
software/jukebox-pots/deploy.sh -H volumio@<host> install --no-power-button
software/jukebox-pots/deploy.sh -H volumio@<host> install --power-off-delay 45
software/jukebox-keyboard/deploy.sh -H volumio@<host> install --key-action next 1,4
```

## Expected state after login (checklist)

| Check | Command | Expected |
|---|---|---|
| Services | `systemctl is-active volumio mpd volumio-kiosk` | all `active` |
| Volumio API | `curl -s localhost:3000/api/v1/getState` | JSON with `status`, `volume` |
| Live variant | `grep variant /etc/asound.conf` | `# jukebox-audio variant: usb` (or `usbspdif` with the 3rd branch) |
| Volume control | `amixer -c sndrpirpidac sget SoftMaster` | readable 0–99 control |
| USB pins | `sudo /usr/local/jukebox-audio/jukebox-audio.sh status` | `usb card: present (Device_1 … USB PnP Sound Device)`; with 3rd branch also `spdif card: present (Device … DSD TECH…)` |
| All branches up | `mpc play; sleep 5` then `/proc/asound/card*/pcm0p/sub0/status` | `sndrpirpidac` RUNNING and each USB card RUNNING |
| Guard units | `systemctl is-enabled jukebox-audio-guard.service jukebox-audio-guard.path` | both `enabled` |
| MPD boot-race guard | `ls /etc/systemd/system/mpd.service.d/jukebox-mpd-conf.conf` | present (`ExecStartPre` waits for a complete `/etc/mpd.conf`) |
| Pot service | `systemctl is-active jukebox-pots` | `active` (if installed) |
| Keyboard service | `systemctl is-active jukebox-keyboard` | `active` (if installed) |
| Pot port | `ls /dev/ttyACM*` | the PowerAndPots/Keyboard Arduino (if plugged) |
| Tone engine | `systemctl is-active jukebox-pots` + `pgrep -x camilladsp` | service active; CamillaDSP runs only while playing |
| Tone config | `ls /usr/local/jukebox-audio/cdsp/camilla.*.yml` | one template per variant (`0644`) |
| Tool | `sudo /usr/local/jukebox-audio/jukebox-audio.sh status` | `second output: usb`, `live variant: usb` or `usbspdif` |
| UI boost | `sudo /usr/local/jukebox-ui/jukebox-ui.sh verify` | all `ok`, X screen `800x480` |
| UI guard | `systemctl is-active jukebox-ui-guard.path` | `active` |
| Pot overlay | `systemctl is-active jukebox-overlay.service` | `active` (port 3210) |
| UI nav | `systemctl is-active jukebox-ui-nav.service` | `active` (port 3211) |
| Lite Now Playing | `systemctl is-active jukebox-now-playing-lite.service` | `active` (port 3212; kiosk URL via `JUKEBOX_UI_KIOSK_URL`) |
| Keyboard | `systemctl is-active jukebox-keyboard.service` | `active` (if installed) |
| RAID array | `cat /proc/mdstat` | `md0 ... [2/2] [UU]` |
| Music disk mount | `findmnt /media` | `ext4`, source `/dev/md0` |
| USB storage quirk | `grep -o 'usb-storage[^ ]*' /boot/cmdline.txt` | `usb-storage.quirks=152d:0583:u` |

If the USB card is unplugged, the chain automatically falls back to DAC-only
(speakers keep playing); plug it back and the guard/udev re-activates the split
within seconds. That is by design.

## The jukebox-audio tool

Canonical files + helper live in `/usr/local/jukebox-audio/`; the engine is in
this repo at `software/volumio/multi-output/files/jukebox-audio.sh` (full design
docs in its README).

```sh
sudo /usr/local/jukebox-audio/jukebox-audio.sh status     # quick overview
sudo /usr/local/jukebox-audio/jukebox-audio.sh verify     # full checks (--with-playback also tests MPD playback)
sudo /usr/local/jukebox-audio/jukebox-audio.sh apply      # re-assert current config (idempotent)
sudo /usr/local/jukebox-audio/jukebox-audio.sh install --second-output usb|hdmi|jack|none
sudo /usr/local/jukebox-audio/jukebox-audio.sh uninstall  # restore the pre-install backup
```

**Pinning the USB cards (this box has two).** The kernel hands generic ids
(`Device`, `Device_1`) to C-Media cards and reorders them when one is added or
removed, so every USB branch is pinned by name **and** a long-name substring:

```sh
# analyser feed -> the old USB PnP card; S/PDIF feed -> the DSD TECH card
sudo /usr/local/jukebox-audio/jukebox-audio.sh install --second-output usb \
     --usb-card-match "USB PnP" \
     --third-output spdif --spdif-card-match "DSD TECH"
```

`detect_usb_card`/`detect_spdif_card` re-find the card by long name if the id
changes, and fall back to `usb`/`daconly` — never mix the two USB cards — when
one is unplugged. `status` prints each card's long name. To drop the third
output: reinstall with `--third-output none`.

**S/PDIF tone and volume.** The `usbspdif` third branch carries the same volume
+ balance as the DAC (its `volumioSpdifVol` `softvol` reads the same
`SoftMaster` control) and its own tone: an ALSA `equal` plugin using CAPS Eq4p,
band a = low shelf (bass), band d = high shelf (treble). `jukebox-pots`
rewrites its Eq4p controls file `/var/lib/jukebox-audio/spdif-eq.bin` **live**
(via `/usr/local/jukebox-audio/eq-write.py`) when the tone pots move; the
`equal` plugin reads it without reopening the device. The S/PDIF follows the
**source sample rate** (no rate pin, like the DAC); `--spdif-rate` is only the
card reachability-check rate, and `--spdif-gain` trims the leg. Pure direct forces
SoftMaster to max and both tone stages to 0 dB. The tone is a separate stage
from the DAC's CamillaDSP, so the two curves are close but not bit-identical.

**Analyser bass trim.** The analyser (second) branch carries a fixed low-shelf
filter so the spectrum analyser's hardware bass over-read is compensated. It is
on the second branch only; the speakers are untouched. Defaults: `60 Hz,
-6.02 dB (= half amplitude), Q 0.5`, which gives ~-6 dB below 40 Hz and flat
above ~80 Hz. Implemented with CAPS `Eq4p` via the `alsaequal` `equal` plugin
(auto-installed). Change with `--analyser-trim on|off`, `--analyser-freq HZ`,
`--analyser-gain dB`, `--analyser-q Q` (or `JB_ANALYSER_*`); the value is baked
into a deterministic `/var/lib/jukebox-audio/analyser-eq.bin`. `status` shows
it as `analyser trim :`.

- Log: `/var/log/jukebox-audio.log`; backups: `/var/backups/jukebox-audio/latest/`.
- `jukebox-audio-guard.path` watches `/etc/asound.conf`, the Volumio ALSA
  snippet and `special_cards_config.json`: if Volumio rewrites them from its
  UI, the guard restores the correct config and restarts MPD. If you hand-edit
  those files the guard will revert them — edit the canonical copies in
  `/usr/local/jukebox-audio/` and run `apply` instead (or stop the path unit
  while experimenting).
- From a dev machine: `software/volumio/multi-output/deploy.sh install
  --second-output usb` copies the installer over SSH and runs it remotely.

## The jukebox-ui tool (touch screen speed)

The touch UI was sluggish/scrolling badly because Chromium was forced into
software compositing, the old `now_playing` UI used very heavy CSS blurs, and a
phantom HDMI output forced the X screen to 848px over an 800px panel. Fixed by
`software/volumio/ui-boost/` (canonical copies in `/usr/local/jukebox-ui/`).
The kiosk now loads the custom **now-playing-lite** app; `ui-boost` still owns
the Chromium/X performance flags and the kiosk launch URL
(`JUKEBOX_UI_KIOSK_URL`). Install/deploy with
`software/volumio/ui-boost/deploy.sh install` (or its `install.sh` on the
host); a reboot makes it take effect.

```sh
sudo /usr/local/jukebox-ui/jukebox-ui.sh status   # overview + X screen
sudo /usr/local/jukebox-ui/jukebox-ui.sh verify    # pass/fail checks
sudo /usr/local/jukebox-ui/jukebox-ui.sh apply     # re-assert (used by guard)
```

- Log: `/var/log/jukebox-ui.log`.
- `jukebox-ui-guard.path` watches `/opt/volumiokiosk.sh` and
  `/etc/chromium.d/00-rpi-vars`; saving a setting on the Touch Display page
  regenerates the kiosk script, and the guard re-applies the fixes. Same
  trap as the audio guard: edit canonical copies + `apply`, don't hand-edit.
- The native `now_playing` plugin/CSS tip only applies if the kiosk is switched
  back to the native UI; the active kiosk is `now-playing-lite`.
- The HDMI-off hook turns the phantom output off inside the X session; do
  **not** enable HDMI audio (see golden rules).

## Disks / RAID (music library)

The music library lives on **two 3.5" HDDs in USB enclosures, mirrored (RAID
1)** and mounted at `/media` (Volumio's `USB` source). The on-host helper is in
this repo at `software/storage/raid-music.sh` (design doc in its README). It is
**not a package** — run it by hand:

```sh
scp software/storage/raid-music.sh volumio@<host>:/tmp/
ssh volumio@<host> 'echo <pass> | sudo -S -p "" bash /tmp/raid-music.sh install'
sudo bash /tmp/raid-music.sh status     # array, mount, disks, SMART
sudo bash /tmp/raid-music.sh verify     # pass/fail
sudo bash /tmp/raid-music.sh apply      # re-assert config + mount
```

- **Idempotent & safe**: an existing array is only *adopted* (never reformatted);
  with no array it uses two *empty* disks and **refuses** a disk that has data
  unless `--reformat` is passed.
- Array `/dev/md0`, ext4 label `MUSIC`; music goes in `/media/Music/` (the SMB
  **`USB`** share).
- Boot assembly comes from `/etc/mdadm/mdadm.conf` + `/etc/fstab`; `raid1` /
  `md_mod` are pinned in `/etc/modules-load.d/raid.conf`.
- `install` also pins the JMS583 workaround `usb-storage.quirks=152d:0583:u` in
  `/boot/cmdline.txt` (see golden rules). A Volumio update can drop it.

## Common tasks

**Change/read volume (the supported way):**
```sh
curl -s 'localhost:3000/api/v1/commands/?cmd=volume&volume=42'
curl -s localhost:3000/api/v1/getState | grep -o '"volume":"[0-9]*"'
```

**Play / pause / status:** `mpc play`, `mpc stop`, `mpc status` (MPD is
Volumio's playback engine).

**Add music over SMB:** the box runs Samba with guest shares and advertises
itself as host **`Jukebox`**, so it shows up by itself in the file manager's
Network view. Shares: `USB` (`/mnt/USB` → the RAID music library), `Internal
Storage` (`/data/INTERNAL`, the SD card — small) and `NAS` (`/mnt/NAS`) — no
password, connect as guest. Put music in the **`USB`** share's `Music/` folder
(or at its root). Mount from Linux with
`sudo mount -t cifs '//<host>/USB' /mnt/jukebox -o guest`.
After copying, rescan with `mpc update` (Volumio's REST API has **no**
`updateLibrary`/`rescan` command; the UI button uses MPD's socket).

**Check that every output is really playing:**
```sh
mpc play; sleep 5
for c in $(awk '/^ *[0-9]+ \[/ {print $1}' /proc/asound/cards); do
  echo "card$c: $(head -1 /proc/asound/card$c/pcm0p/sub0/status 2>/dev/null)"
done
# expect: sndrpirpidac RUNNING AND each USB card RUNNING (analyser + S/PDIF)
```

**Quick silent chain test (opens both branches, no UI interaction):**
`aplay -D volumio -f S16_LE -r 44100 -c 2 -d 3 /dev/zero` then check the two
states above.

**Find cards by name (numbers can shift across boots!):**
`cat /proc/asound/cards`; path symlinks exist per name, e.g.
`/proc/asound/sndrpirpidac`.

## Golden rules / traps

- **Never use an HDMI output for audio.** On this Pi it grabs the DRM display
  and kills the DSI touch screen (`touch_display` plugin). This already
  happened once; the USB second output exists because of it. The `hdmi`
  variant is still supported for other setups, but don't enable it here unless
  the user explicitly asks and accepts the touch-screen risk.
- **The analyser ALSA branch has no volume; only the 3-position switch changes
  the analyser level** (on the card's own `PCM` control, via `jukebox-pots`:
  normal / 40 % lower / off). The volume pot and tone must **not** affect it.
  If volume "stops working" on the DAC or starts affecting the second output,
  run `verify` and confirm
  `softvolume=true`, `mixer=SoftMaster`, `mixer_type=Software` in
  `/data/configuration/audio_interface/alsa_controller/config.json`.
- **Card numbers *and* generic ids change** when devices are added/removed
  (boot order, USB hotplug). Everything is wired by *name* (`hw:CARD=...`,
  `/proc/asound/<name>`). Don't "fix" anything by writing numeric card indices
  into configs.
- **Two USB cards share generic ids.** Adding one card can make the kernel
  rename the other (`Device` <-> `Device_1`). Always pin each USB branch by name
  **and** long-name match (`--usb-card-match` / `--spdif-card-match`); otherwise
  a new card silently steals a branch and the all-or-nothing `multi` split can
  take the whole chain down.
- **Two full-speed USB audio cards must NOT share a USB hub.** The Pi 4's VL805
  controller + a *single-TT* hub cannot run two full-speed isochronous streams
  at once: with both cards open the controller **disables an endpoint**
  (`xhci_hcd: ERROR Transfer event for disabled endpoint`) and the second card
  goes silent — even though each card works fine alone. Fix: put them on
  **different hubs / Transaction Translators**, e.g. **one directly in a Pi USB
  port and the other on the external hub**. Plugging *both* into the Pi does NOT
  help (the Pi's built-in hub is single-TT too). Check with `lsusb -t`: the two
  `Class=Audio ... 12M` entries must sit under **different** `Hub` nodes. This is
  the exact setup on this box (DSD TECH on `1-1.1`, USB PnP on `1-1.2.2`). It is
  a documented Pi4 limitation, not a config bug
  (raspberrypi/linux#3962).
- **`mpc volume` doesn't work on purpose** (MPD mixer disabled). Don't
  "repair" that by re-enabling MPD's mixer — it would let MPD touch the jack /
  second output control.
- **Never restart MPD from outside while Volumio is connected.** Volumio
  rewrites `/etc/mpd.conf` asynchronously and restarts MPD *before* the write
  finishes, so at boot MPD can read a truncated file (no `audio_output`, no
  `db_file`) and comes up silent with an empty library. The fix is an
  `mpd.service` `ExecStartPre` (`wait-mpd-conf.sh`) that waits for a complete
  file — **not** an external `systemctl restart mpd`. Volumio's bundled MPD
  client does not reconnect on a clean socket close and then wedges on
  `assert.ok(self.idling)` (`MPD error: The expression evaluated to a falsy
  value`), leaving `browse`/`play` hung. If the UI ever wedges like that,
  `systemctl restart volumio` brings it back.
- **Re-installing is safe**: `install` is idempotent and takes a fresh backup.
  It's the go-to fix if the audio config gets mangled. The `multi` split is
  all-or-nothing: if one branch can't open, everything is silent — the
  fail-safe avoids that by keeping only the DAC branch while the second device
  is away.
- **The active CamillaDSP config must stay writable by `mpd`.** The `cdsp`
  plugin rewrites `/var/lib/jukebox-audio/camilla-active.*.yml` on every open;
  it runs as `mpd` for playback but as root during install/verify. Never
  pre-create that file as `root:0644` (or `chmod 0644` it): playback then
  dies after ~1 s with `Error writing output config file` in `mpd.log`. The
  plugin now writes it atomically and forces `0666`, and `apply`/`install`
  re-assert the mode (`fix_active_perms`).
- **Underruns must never be fatal.** MPD runs a 3 s ALSA buffer on the split
  chain (`buffer_time "3000000"` in `special_cards_config.json`) and the
  `cdsp` plugin feeds silence when the application stalls, instead of raising
  an XRUN. Don't shrink that buffer or reintroduce the fatal path: a player
  hiccup would surface as "failed to open output device" in Volumio.
- **The two music HDDs need their own power, and they must not use UAS.** They
  are 3.5" drives in cheap USB enclosures; the USB bus cannot power them, and a
  mirror writes to both at once, so underpowered drives drop off the bus under
  load (USB disconnects, I/O errors, a degraded array). These JMicron JMS583
  bridges are also unstable with the **UAS** driver, so `/boot/cmdline.txt`
  pins `usb-storage.quirks=152d:0583:u` (Bulk-Only Transport). A Volumio update
  can reset `cmdline.txt` and the cuelgues return — re-run
  `software/storage/raid-music.sh install`.
- Reboots are normal after audio changes; the guard + `alsa-restore` restore
  everything (including the `SoftMaster` element) on boot.

## Troubleshooting quick table

| Symptom | Likely cause | Fix |
|---|---|---|
| No sound at all | chain broken, or second device vanished mid-session | `status`; if variant `daconly`, replug USB; then `apply` |
| No sound + empty library after boot; `journalctl -u mpd` shows `No 'audio_output' defined in config file` / `exception: No database` | Volumio restarted MPD before it finished writing `/etc/mpd.conf` (boot race) | fixed by the MPD drop-in (`ExecStartPre` waits for a complete file, `v1.2.6+`); if seen, `systemctl restart mpd` (then `systemctl restart volumio` if the UI hangs) |
| UI stuck / can't browse or add music (all sources hang) | Volumio's MPD client wedged (e.g. MPD restarted while it was connected): `MPD error: The expression evaluated to a falsy value` | `systemctl restart volumio`; never restart MPD from outside on a running Volumio |
| No sound after plugging a new USB card | kernel renamed the cards; the branch points at the new one | `sudo jukebox-audio.sh status`; reinstall pinning both: `--usb-card-match "USB PnP"` (+ `--spdif-card-match "DSD TECH"` if used) |
| Speakers fine, no analyser feed | USB card absent or variant `daconly` | replug, wait ~10 s (udev), else `install --second-output usb` |
| Analyser works but no S/PDIF | third branch off, or S/PDIF card absent/mismatched | `status` shows `third output: spdif` + `spdif card`; reinstall with `--third-output spdif --spdif-card-match "..."` |
| S/PDIF **coax** plays only ONE channel (or distorted) | in the case seen here it was the **downstream DAC/receiver**, NOT the USB card | before blaming the USB→S/PDIF adapter, test its coax into a **known-good** receiver (a Denon AV amp worked fine); the adapter's analog output is a second check. The chain itself is fine (loopback capture of branch 3 is clean stereo). Only RMA the adapter if it fails into a known-good receiver too. |
| One of two USB sound cards is silent (each works alone; `dmesg` shows `xhci: ERROR Transfer event for disabled endpoint`) | the two full-speed cards share one single-TT hub; the VL805 disables an endpoint | move them onto **different USB hubs** (one direct in a Pi port, one on the external hub), then replug; check `lsusb -t` — both audio cards must be under different `Hub` nodes |
| Volumio volume slider does nothing | `SoftMaster` element lost | `systemctl restart alsa-restore`; `apply` |
| Volume affects the analyser too | wrong variant / mixer binding | `verify`, then `install --second-output usb` |
| Touch screen dead | something enabled HDMI audio/DRM output | check `/boot/userconfig.txt` and the touch_display plugin config; reboot; re-run `install --second-output usb` if the HDMI variant sneaked in |
| Arduino never shows as `ttyACM*`, `lsusb` clean, but LEDs on | 32U4 needs VBUS sense; a clone (Pro Micro) powers up without it | bridge the Pro Micro `J1`/`SJ1` jumper (VCC->UVCC/VBUS), or wire `5V`/`VCC` to the VBUS net. See `software/jukebox-pots/README.md` |
| Restarting `jukebox-pots` cuts the jukebox power | **DTR reset**: DTR is tied to reset on the Micro (same board runs the power state machine) | the daemon must not assert DTR (it does not); do not use `cat`/tools that raise DTR |
| Pots do nothing but `jukebox-pots` is active | board not enumerated, wrong port, or `SoftMaster` missing | `sudo /usr/local/jukebox-pots/jukebox-pots.py --probe`; `journalctl -u jukebox-pots` |
| Tone pots do nothing | tone off (`JB_TONE`), no CamillaDSP config, or the daemon can't write it | check `ls /usr/local/jukebox-audio/cdsp/`; `journalctl -u jukebox-pots \| grep tone`; reinstall `jukebox-audio` with tone on |
| Spectrum switch does nothing | analyser card absent/mismatched, or `JP_SPECTRUM=0` | `jukebox-pots.py --probe` (shows the spectrum card/control); `journalctl -u jukebox-pots \| grep spectrum`; check `JP_SPECTRUM_CARD_MATCH` matches the analyser card's long name |
| Volume/balance/bass/treble do nothing | `MULTI PUSH` pure-direct switch is ON (by design: the pots are ignored) | toggle it OFF; `journalctl -u jukebox-pots \| grep direct` |
| No sound after installing the tone | CamillaDSP `chunksize` too large for the cdsp pipe (deadlock, XRUN) | keep `chunksize: 512` in the tone template; `apply`; reinstall |
| Power button short press does nothing | `JP_POWER_BUTTON=0` (disabled), or firmware not reflashed | install `jukebox-pots` without `--no-power-button`; reflash the PowerAndPots Arduino; check `journalctl -u jukebox-pots` |
| Pi shuts down but the relay never cuts | firmware without the `POWER: off` command, or serial port dead at shutdown | reflash the Arduino; the cut is Arduino-side (`POWER_OFF_DELAY_MS`, default 30 s) |
| Pi halts on a short press but you wanted a hard cut | long press (≥ 5 s) is the immediate cut; it also cancels a pending soft-off | hold the button ≥ 5 s |
| Music plays a while, then Volumio says "failed to open output device" | player underrun escalated to a fatal XRUN (old plugin, or buffer too small) | update the plugin + `apply` (3 s buffer, silence concealment); check `mpd.log` for `XRUN`/`Broken pipe` |
| Plays ~1 s (analyser blips) then stops; `mpd.log` shows `Error writing output config file` | active CamillaDSP config not writable by `mpd` (stale `root:0644` copy) | `chmod 0666 /var/lib/jukebox-audio/camilla-active.*.yml`, then `apply`; the plugin now writes it atomically with mode 0666 |
| Tone stops after reboot | CamillaDSP config regenerated without gains | the installer preserves gains; re-check `grep gain /usr/local/jukebox-audio/cdsp/camilla.*.yml` |
| Chain refuses to open | files hand-edited and guard reverted mid-play, or device busy | `mpc stop`; `apply`; `verify --with-playback` |
| Overlay never shows | server down, nothing connected, or UI loader gone | `systemctl status jukebox-overlay`; `curl localhost:3210/state`; `sudo /usr/local/jukebox-overlay/apply.sh`; restart `volumio-kiosk` |
| Overlay gone after a Volumio update | `index.html` rewritten | `systemctl start jukebox-overlay-guard.service` (re-injects), or re-run `apply.sh` |
| A keyboard key does nothing | key not mapped, or wrong board | `journalctl -u jukebox-keyboard` (shows `unmapped key r,c`); identify with `jukebox-keyboard.py --watch`, edit `software/jukebox-keyboard/files/keymap.conf` and re-install (or a one-off `--key-action <action> r,c`) |
| Music array degraded (`[2/1]`) or a disk missing | a disk dropped — almost always power/USB, not the disk | `cat /proc/mdstat`; `dmesg \| grep -iE 'usb\|uas\|reset\|I/O error'`; fix the PSU; then `sudo mdadm /dev/md0 --add /dev/sdX` and wait for `[2/2] [UU]` |
| `USB` share / `/media` empty or not mounted | array not assembled, or the fstab entry is gone | `sudo software/storage/raid-music.sh apply` (or `install`); `cat /proc/mdstat` |
| Disks keep disconnecting under load | underpowered USB supply, or UAS still active | use a powered PSU/hub; re-run `raid-music.sh install` to re-pin `usb-storage.quirks=152d:0583:u`, then reboot |

## Repo map (for reference)

- `software/volumio/multi-output/` — scripts (`deploy.sh`, `uninstall.sh`) plus
  `files/` with the engine (`jukebox-audio.sh`), the guard units/udev rule, the
  armv7 `camilladsp` binary and the armhf `cdsp` plugin + source. Full design doc
  in its README (the ALSA split, the CamillaDSP tone step, variants, USB-card
  pinning by name + long-name match, the optional third S/PDIF branch, the
  `multi` fail-safe).
- `software/jukebox-pots/` — `jukebox-pots.service`: reads `POT volume` /
  `POT balance` / `POT single` / `POT multi second` from the PowerAndPots
  Arduino over USB serial and drives the DAC volume (Volumio API), balance
  (per-channel `SoftMaster`) and bass/treble (CamillaDSP config + `SIGHUP`, live).
  Install with `software/jukebox-pots/deploy.sh install`; check with `... status`.
  It drives the DAC branch (volume/balance/tone), the analyser card's own `PCM`
  level from the 3-position `MULTI ROTARY` switch (`OFF`/`SW1`/`SW2` → normal /
  40 % lower / off), and **pure direct** from the `MULTI PUSH` ON/OFF switch (ON
  bypasses volume/balance/tone on the DAC: `SoftMaster` at max + CamillaDSP
  shelves at 0 dB, pots ignored), without modifying the ALSA split. It also watches
  Arduino's `POWER:` lines: a short power-button press halts the Pi and the
  Arduino cuts the relay ~30 s later (delay lives on the board, powered from
  5VSB); the long press stays the immediate hard cut. On by default; disable
  with `--no-power-button`.
- `software/volumio/pot-overlay/` — on-screen circular indicator for balance /
  bass / treble (Volumio's own volume indicator covers volume only). The daemon
  POSTs each change to a tiny stdlib HTTP/SSE server (`/usr/local/jukebox-overlay`,
  port 3210) and the UI loads `overlay.js` (injected into `/volumio/http/www*/index.html`
  by `apply.sh`, kept in place by `jukebox-overlay-guard.path`). The client reuses
  the UI's bundled jQuery-knob so it looks like the volume indicator. Install with
  `software/volumio/pot-overlay/deploy.sh install` (after jukebox-pots).
- `software/volumio/ui-nav/` — daemon → UI **command** channel (port 3211): a
  small stdlib HTTP/SSE server plus an injected `ui-nav.js` for the native UI.
  A daemon POSTs `nav` (`toggle`/`home`/`queue`), `ui/favourite` and
  `ui/savequeue`. The lite Now Playing app subscribes to `/events` directly and
  handles favourite (read `/favourite`, toggle via socket.io, refresh) and
  save-queue itself (next `Playlist N`, `saveQueueToPlaylist`, toast);
  `ui-nav.js` does the equivalent inside the native UI on phones/`:3000`. It
  also exposes `/favourite` and `/next-playlist-name`. Used by the keyboard's
  open/close, favourite and save-queue keys; separate from `pot-overlay` on
  purpose. Install with `software/volumio/ui-nav/deploy.sh install`.
- `software/volumio/now-playing-lite/` — fast React + TypeScript + Vite Now Playing,
  queue and library screens for the touch display only (port 3212,
  `jukebox-now-playing-lite.service`). Built with Yarn at install time from
  `web/`; polls `/api/v1/getState` and `/api/v1/getQueue`, uses React Router
  paths `/`, `/queue`, `/library` and `/library/add`, and plays queue rows with
  `cmd=play&N=<index>`. The visual layer is a reusable design system in
  `web/src/design-system/`; data/API hooks stay in `web/src/hooks/` and
  `web/src/lib/`. Now Playing has shuffle/repeat and a favourite heart.
  The library groups the fast `albums://` listing by artist (the `artists://`
  browse can block for >10 s on this box), starts albums with `replaceAndPlay`,
  has a Playlists tab (`browse?uri=playlists`, socket `playPlaylist`/`enqueue`)
  and a favourite filter based on `browse?uri=favourites`. The save-queue key
  picks `Playlist N` and shows a toast; the favourite key reads the real state
  via ui-nav and toggles it through socket.io. The physical open/close-queue key
  is translated to the queue paths. The installer sets `JUKEBOX_UI_KIOSK_URL` in
  `/usr/local/jukebox-ui/config.env`; phones still get normal Volumio at
  `http://<jukebox>/`. Tests: 266 with 100 % coverage. Install with
  `software/volumio/now-playing-lite/deploy.sh install` (after ui-boost).
- `software/jukebox-keyboard/` — `jukebox-keyboard.service`: reads the
  KeyboardArduino's key events (`DOWN`/`UP`/`PRESS`/`LONG_PRESS`/`PRESSED`) and on
  key **press** runs the mapped Volumio command (play/pause/stop/prev/next/mute/
  clear) or posts a UI action (favourite toggle, save queue as playlist,
  open/close the queue view) through `ui-nav`. The lite UI handles favourite and
  save-queue on the kiosk (heart/toast); the native `ui-nav.js` handles them on
  phones/`:3000`. The key map is **versioned in the repo** at
  `software/jukebox-keyboard/files/keymap.conf` (`ACTION=ROW,COL`) and installed
  as-is, so a fresh/re-installed box gets the same keys; a one-off
  `--key-action ACTION ROW,COL` overrides single entries. The installed copy is
  `/usr/local/jukebox-keyboard/config.env` (`JK_KEY_<action>=row,col`);
  identify a key with `.../jukebox-keyboard.py --watch`. Selects the board by the
  `Jukebox Keyboard` USB product string. Install with
  `software/jukebox-keyboard/deploy.sh install`.
- `software/storage/` — **not a package**: `raid-music.sh`, an on-host helper to
  create/adopt the RAID 1 music library on the two HDDs and mount it at `/media`
  (Volumio's `USB` source), including the JMS583 UAS quirk. Idempotent; refuses
  to reformat a non-empty disk without `--reformat`. See its README.
- `deploy-all.sh` (repo root) — install/uninstall/verify/status for all packages
  in dependency order.
- This skill lives in `skills/jukebox/`.

When the user asks for jukebox work and anything looks different from this
file, trust the live box: `jukebox-audio.sh status` + `verify` +
`/var/log/jukebox-audio.log` tell the real story for audio, and
`software/storage/raid-music.sh status` (`cat /proc/mdstat`) for the disks.
