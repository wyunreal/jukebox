#!/usr/bin/env bash
#
# install.sh - install the jukebox lite Now Playing web app.
#
# Builds the React app in web/ with Yarn, installs the static bundle and a tiny
# dependency-free HTTP server, then points the touch kiosk at it. The normal
# Volumio UI on port 80/3000 is left untouched, so phones and other browsers
# still get Volumio.
#
# Run ON the Volumio host as root:
#   sudo ./install.sh            # build + install / re-assert
#   sudo ./install.sh verify
#   ./install.sh status
#
# Undo with ./uninstall.sh (or deploy.sh uninstall).
#
# The kiosk URL lives in the jukebox-ui config (JUKEBOX_UI_KIOSK_URL); its
# guard re-applies it if the Touch Display plugin rewrites the kiosk script.
#
set -euo pipefail

VERSION="0.1.0"
DEST="/usr/local/jukebox-now-playing"
UNIT="/etc/systemd/system/jukebox-now-playing-lite.service"
PORT="3212"
UI_HELPER="/usr/local/jukebox-ui/jukebox-ui.sh"
UI_CONF="/usr/local/jukebox-ui/config.env"
KIOSK_URL="http://localhost:${PORT}/"

say()  { printf '\n\033[1;34m==> %s\033[0m\n' "$*"; }
ok()   { printf '    \033[1;32mok\033[0m   %s\n' "$*"; }
warn() { printf '    \033[1;33mwarn\033[0m %s\n' "$*"; }
fail() { printf '    \033[1;31mFAIL\033[0m %s\n' "$*"; }
die()  { printf '\n\033[1;31mERROR:\033[0m %s\n' "$*" >&2; exit 1; }

require_root() { [ "$(id -u)" -eq 0 ] || die "run as root: sudo $0 $*"; }

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
WEB_DIR="$SCRIPT_DIR/web"
FILES_DIR="$SCRIPT_DIR/files"
BUILD_DIR=""

cleanup() {
  if [ -n "$BUILD_DIR" ]; then
    rm -rf "$BUILD_DIR"
  fi
  return 0
}
trap cleanup EXIT

ensure_yarn() {
  local yarn_bin
  if yarn_bin="$(command -v yarn 2>/dev/null)"; then
    case "$("$yarn_bin" --version 2>/dev/null || true)" in
      1.*) printf '%s\n' "$yarn_bin"; return ;;
    esac
  fi
  yarn_bin="$DEST/tools/node_modules/.bin/yarn"
  if [ -x "$yarn_bin" ]; then
    printf '%s\n' "$yarn_bin"
    return
  fi
  command -v npm >/dev/null 2>&1 \
    || die "neither yarn 1.x nor npm is available (Node.js is required to build the web app)"
  say "Yarn 1.x not found; installing Yarn 1.22.22 under $DEST/tools" >&2
  mkdir -p "$DEST/tools"
  npm install --prefix "$DEST/tools" --no-audit --no-fund --loglevel=error \
    yarn@1.22.22 >/dev/null
  [ -x "$yarn_bin" ] || die "could not bootstrap yarn at $yarn_bin"
  printf '%s\n' "$yarn_bin"
}

build_web() {
  command -v node >/dev/null 2>&1 || die "node is required to build the web app"
  [ -f "$WEB_DIR/package.json" ] || die "web/package.json not found"
  [ -f "$WEB_DIR/yarn.lock" ] || die "web/yarn.lock not found"

  local yarn_bin
  yarn_bin="$(ensure_yarn)"
  BUILD_DIR="$(mktemp -d /tmp/jukebox-now-playing-build.XXXXXX)"
  say "Building the React app with Yarn"
  tar -C "$WEB_DIR" --exclude=node_modules --exclude=dist --exclude=coverage -cf - . \
    | tar -C "$BUILD_DIR" -xf -
  (
    cd "$BUILD_DIR"
    env -u NODE_ENV "$yarn_bin" install --frozen-lockfile --non-interactive
    env -u NODE_ENV "$yarn_bin" build
  )
  [ -f "$BUILD_DIR/dist/index.html" ] || die "the web build did not produce dist/index.html"
  ok "built $BUILD_DIR/dist"
}

install_app() {
  say "Installing web app to $DEST"
  mkdir -p "$DEST"
  rm -rf "$DEST/web"
  install -d -m 0755 "$DEST/web"
  cp -a "$BUILD_DIR/dist/." "$DEST/web/"
  chmod -R a+rX "$DEST/web"
  install -m 0755 "$FILES_DIR/server.py" "$DEST/server.py"
  echo "$VERSION" >"$DEST/VERSION"
  ok "web + server installed"
}

install_unit() {
  say "Installing the systemd service"
  install -m 0644 "$FILES_DIR/jukebox-now-playing-lite.service" "$UNIT"
  systemctl daemon-reload
  systemctl enable jukebox-now-playing-lite.service >/dev/null 2>&1 || true
  systemctl restart jukebox-now-playing-lite.service
  ok "service restarted"
}

point_kiosk_at_lite() {
  say "Pointing the touch kiosk at the lite app"
  [ -x "$UI_HELPER" ] \
    || die "jukebox-ui is not installed; install software/volumio/ui-boost first"
  mkdir -p "$(dirname "$UI_CONF")"
  touch "$UI_CONF"
  sed -i '/^[[:space:]]*JUKEBOX_UI_KIOSK_URL=/d' "$UI_CONF"
  if [ -s "$UI_CONF" ] && [ -n "$(tail -c 1 "$UI_CONF")" ]; then
    printf '\n' >>"$UI_CONF"
  fi
  printf 'JUKEBOX_UI_KIOSK_URL=%s\n' "$KIOSK_URL" >>"$UI_CONF"
  "$UI_HELPER" apply
  ok "kiosk URL set to $KIOSK_URL"
}

wait_for_server() {
  local i
  for i in $(seq 1 40); do
    if curl -fsS "http://localhost:$PORT/healthz" >/dev/null 2>&1; then
      return 0
    fi
    sleep 0.25
  done
  return 1
}

cmd_install() {
  require_root
  [ -x "$UI_HELPER" ] \
    || die "jukebox-ui is not installed; install software/volumio/ui-boost first"
  say "Installing jukebox-now-playing-lite (v$VERSION)"
  echo "    port         : $PORT"
  echo "    source       : $WEB_DIR"

  build_web
  install_app
  install_unit
  wait_for_server || die "server did not answer on port $PORT"
  point_kiosk_at_lite
  # The kiosk may already have been running the old bundle; reload it so the
  # freshly built assets are picked up even when only the web app changed.
  systemctl restart volumio-kiosk.service >/dev/null 2>&1 || true
  cmd_verify || true

  say "Done"
  cat <<EOF
    The touch kiosk now opens the lite Now Playing app:
      http://localhost:$PORT/

    The normal Volumio UI is still served untouched at:
      http://<jukebox>/
      http://<jukebox>:3000/

    * Logs    : journalctl -u jukebox-now-playing-lite -f
    * Status  : ./install.sh status
    * Revert  : sudo ./uninstall.sh
EOF
}

cmd_verify() {
  local rc=0 health
  say "Verification"

  if systemctl is-enabled --quiet jukebox-now-playing-lite.service; then
    ok "service enabled at boot"
  else
    fail "service not enabled"; rc=$((rc + 1))
  fi

  if systemctl is-active --quiet jukebox-now-playing-lite.service; then
    ok "service running"
  else
    fail "service not running"; rc=$((rc + 1))
  fi

  if health="$(curl -fsS "http://localhost:$PORT/healthz" 2>/dev/null)"; then
    if printf '%s' "$health" | grep -q '"ok": *true'; then
      ok "health endpoint ok (http://localhost:$PORT/healthz)"
    else
      fail "unexpected health response: $health"; rc=$((rc + 1))
    fi
  else
    fail "health endpoint not reachable on port $PORT"; rc=$((rc + 1))
  fi

  if curl -fsS "http://localhost:$PORT/" 2>/dev/null | grep -q 'id="root"'; then
    ok "web index served"
  else
    fail "web index not served"; rc=$((rc + 1))
  fi

  if curl -fsS "http://localhost:$PORT/queue" 2>/dev/null | grep -q 'id="root"'; then
    ok "queue route served (SPA fallback)"
  else
    fail "queue route not served"; rc=$((rc + 1))
  fi

  if curl -fsS "http://localhost:$PORT/library" 2>/dev/null | grep -q 'id="root"'; then
    ok "library route served (SPA fallback)"
  else
    fail "library route not served"; rc=$((rc + 1))
  fi

  local asset
  asset="$(curl -fsS "http://localhost:$PORT/" 2>/dev/null \
    | grep -oE 'assets/index-[^"]+\.js' | head -1 || true)"
  if [ -n "$asset" ] && curl -fsS "http://localhost:$PORT/$asset" >/dev/null 2>&1; then
    ok "hashed JS bundle served ($asset)"
  else
    fail "hashed JS bundle missing"; rc=$((rc + 1))
  fi

  if [ -f "$UI_CONF" ] && grep -qF "JUKEBOX_UI_KIOSK_URL=$KIOSK_URL" "$UI_CONF"; then
    ok "jukebox-ui configured with $KIOSK_URL"
  else
    fail "jukebox-ui config does not point at the lite app"; rc=$((rc + 1))
  fi

  if grep -qF "$KIOSK_URL" /opt/volumiokiosk.sh 2>/dev/null; then
    ok "kiosk script opens $KIOSK_URL"
  else
    fail "kiosk script does not open the lite app"; rc=$((rc + 1))
  fi

  [ "$rc" = 0 ] && say "All checks passed" || say "$rc check(s) failed"
  return "$rc"
}

cmd_status() {
  local kiosk_url="?"
  [ -f /opt/volumiokiosk.sh ] \
    && kiosk_url="$(grep -oE 'https?://[^[:space:]]+' /opt/volumiokiosk.sh | tail -1 || true)"
  echo "=== jukebox-now-playing-lite status ==="
  echo "service          : $(systemctl is-active jukebox-now-playing-lite.service 2>/dev/null || true) ($(systemctl is-enabled jukebox-now-playing-lite.service 2>/dev/null || true))"
  echo "listen           : http://localhost:$PORT/"
  echo "health           : $(curl -fsS "http://localhost:$PORT/healthz" 2>/dev/null || echo unreachable)"
  echo "kiosk URL        : ${kiosk_url:-?}"
  echo "ui-boost config  : $(grep -F 'JUKEBOX_UI_KIOSK_URL=' "$UI_CONF" 2>/dev/null || echo 'not set')"
  echo "web files        : $(du -sh "$DEST/web" 2>/dev/null | cut -f1 || echo missing)"
  echo "version          : $(cat "$DEST/VERSION" 2>/dev/null || echo missing)"
}

case "${1:-install}" in
  install)  cmd_install ;;
  verify)   cmd_verify ;;
  status)   cmd_status ;;
  *) echo "usage: $0 [install|verify|status]" >&2; exit 2 ;;
esac
