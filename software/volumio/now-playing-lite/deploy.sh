#!/usr/bin/env bash
#
# deploy.sh - build and install the jukebox lite Now Playing UI over SSH.
#
# The web app is compiled on the Volumio host (with Yarn) by install.sh, then
# the kiosk is pointed at it. Volumio's normal UI on port 80/3000 is untouched.
#
# Usage:
#   ./deploy.sh [options] [command]
#
# Options:
#   -H, --host HOST     SSH host, user@host (or set JUKEBOX_HOST); required
#   -p, --password PASS SSH/sudo password (default: $JUKEBOX_PASSWORD)
#   -i, --identity FILE SSH private key
#   -n, --dry-run       show what would be done, do not change anything
#   -h, --help          this help
#
# Commands (default: install):
#   install     build + install / re-assert the lite UI
#   verify      run the installed checks
#   status      show the service and kiosk URL
#   uninstall   remove the lite UI and restore the normal Volumio kiosk
#
# Examples:
#   ./deploy.sh --host volumio@<host> install
#   ./deploy.sh status
#
set -euo pipefail

HOST="${JUKEBOX_HOST:-}"
SSH_PASS="${JUKEBOX_PASSWORD:-}"
IDENTITY=""
DRY_RUN=0
REMOTE_DIR="/tmp/jukebox-now-playing-deploy"
LOCAL_DIR="$(cd "$(dirname "$0")" && pwd)"

usage() { sed -n '2,25p' "$0" | sed 's/^# \{0,1\}//'; }

say()  { printf '\n\033[1;34m==> %s\033[0m\n' "$*"; }
ok()   { printf '    \033[1;32mok\033[0m   %s\n' "$*"; }
die()  { printf '\n\033[1;31mERROR:\033[0m %s\n' "$*" >&2; exit 1; }

SSH_OPTS=(-o ConnectTimeout=10 -o StrictHostKeyChecking=accept-new)
[ -n "$IDENTITY" ] && SSH_OPTS+=(-i "$IDENTITY")
have_sshpass=0
command -v sshpass >/dev/null 2>&1 && have_sshpass=1

run_ssh() {
  if [ "$have_sshpass" = 1 ] && [ -n "$SSH_PASS" ]; then
    SSHPASS="$SSH_PASS" sshpass -e ssh "${SSH_OPTS[@]}" "$HOST" "$@"
  else
    ssh "${SSH_OPTS[@]}" "$HOST" "$@"
  fi
}

run_ssh_root() {
  local cmd="$1"
  if [ -n "$SSH_PASS" ]; then
    run_ssh "printf '%s\n' '$SSH_PASS' | sudo -S -p '' bash -c $(printf '%q' "$cmd")"
  else
    run_ssh "sudo -n true" 2>/dev/null \
      || die "sudo on the host needs a password: pass --password, set JUKEBOX_PASSWORD, or enable passwordless sudo"
    run_ssh "sudo -n bash -c $(printf '%q' "$cmd")"
  fi
}

copy_package() {
  say "Copying the package to $HOST:$REMOTE_DIR"
  if [ "$DRY_RUN" = 1 ]; then
    ok "dry-run: skipping copy"
    return
  fi
  tar -C "$LOCAL_DIR" \
    --exclude=web/node_modules --exclude=web/dist --exclude=web/coverage \
    -czf - . \
    | run_ssh "rm -rf '$REMOTE_DIR' && mkdir -p '$REMOTE_DIR' && tar -xzf - -C '$REMOTE_DIR'"
  ok "copied"
}

main() {
  local command="install"

  while [ $# -gt 0 ]; do
    case "$1" in
      -H|--host) HOST="$2"; shift 2 ;;
      -p|--password) SSH_PASS="$2"; shift 2 ;;
      -i|--identity) IDENTITY="$2"; shift 2 ;;
      -n|--dry-run) DRY_RUN=1; shift ;;
      -h|--help) usage; exit 0 ;;
      install|verify|status|uninstall) command="$1"; shift ;;
      *) die "unknown argument: $1 (see --help)" ;;
    esac
  done

  [ -n "$HOST" ] || die "no host given: use -H/--host user@host (or set JUKEBOX_HOST)"
  [ -f "$LOCAL_DIR/install.sh" ] || die "install.sh not found next to deploy.sh"
  command -v ssh >/dev/null 2>&1 || die "ssh is not installed on this machine"
  command -v tar >/dev/null 2>&1 || die "tar is not installed on this machine"

  say "Target: $HOST"
  say "Checking SSH connectivity"
  run_ssh "echo connected as \$(whoami)@\$(hostname); uname -sr" || die "cannot reach $HOST over SSH"
  ok "connected"

  copy_package
  if [ "$DRY_RUN" = 1 ]; then
    ok "dry-run: not executing"
    return
  fi

  local remote_cmd="bash $REMOTE_DIR/install.sh $command"
  [ "$command" = "uninstall" ] && remote_cmd="bash $REMOTE_DIR/uninstall.sh"

  if [ "$command" = "status" ]; then
    say "Running: $command"
    run_ssh "$remote_cmd"
    return
  fi

  say "Running: sudo $remote_cmd"
  run_ssh_root "$remote_cmd"
  ok "done"
}

main "$@"
