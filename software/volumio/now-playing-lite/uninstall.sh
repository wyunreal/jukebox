#!/usr/bin/env bash
#
# uninstall.sh - remove the jukebox lite Now Playing app.
#
# Stops the static server, restores the touch kiosk to Volumio's normal UI and
# removes the files installed by install.sh. Volumio itself is not touched.
#
# Run ON the Volumio host as root:
#   sudo ./uninstall.sh
#
set -euo pipefail

DEST="/usr/local/jukebox-now-playing"
UNIT="/etc/systemd/system/jukebox-now-playing-lite.service"
UI_HELPER="/usr/local/jukebox-ui/jukebox-ui.sh"
UI_CONF="/usr/local/jukebox-ui/config.env"
DEFAULT_KIOSK_URL="http://localhost:3000"

say()  { printf '\n\033[1;34m==> %s\033[0m\n' "$*"; }
ok()   { printf '    \033[1;32mok\033[0m   %s\n' "$*"; }
die()  { printf '\n\033[1;31mERROR:\033[0m %s\n' "$*" >&2; exit 1; }

[ "$(id -u)" -eq 0 ] || die "run as root: sudo $0 $*"

say "Stopping jukebox-now-playing-lite"
systemctl disable --now jukebox-now-playing-lite.service >/dev/null 2>&1 || true
rm -f "$UNIT"
systemctl daemon-reload
ok "service removed"

say "Restoring the touch kiosk to Volumio"
if [ -x "$UI_HELPER" ]; then
  if [ -f "$UI_CONF" ]; then
    sed -i '/^[[:space:]]*JUKEBOX_UI_KIOSK_URL=/d' "$UI_CONF"
  fi
  JUKEBOX_UI_KIOSK_URL="$DEFAULT_KIOSK_URL" "$UI_HELPER" apply || true
else
  if [ -f /opt/volumiokiosk.sh ]; then
    sed -i -E 's#https?://[^[:space:]]+#http://localhost:3000#' /opt/volumiokiosk.sh
    systemctl restart volumio-kiosk.service >/dev/null 2>&1 || true
  fi
fi
ok "kiosk points at $DEFAULT_KIOSK_URL again"

say "Removing installed files"
rm -rf "$DEST"
ok "$DEST removed"
