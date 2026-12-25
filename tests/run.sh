#!/bin/bash
# SPDX-License-Identifier: GPL-2.0-or-later
set -eu
cd "$(dirname "$0")/.."
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
export XDG_DATA_HOME="$tmp/data" XDG_CONFIG_HOME="$tmp/config" XDG_RUNTIME_DIR="$tmp/run"
export XDG_CACHE_HOME="$tmp/cache" GSETTINGS_BACKEND=keyfile
unset DISPLAY WAYLAND_DISPLAY MUTTER_DEBUG_FORCE_HDR
dir="$XDG_DATA_HOME/gnome-shell/extensions"
mkdir -m700 -p "$XDG_RUNTIME_DIR" "$dir"/{sdr-capture,probe}@local
cp extension.js metadata.json "$dir/sdr-capture@local/"
cp tests/probe.js "$dir/probe@local/extension.js"
echo '{"uuid":"probe@local","name":"Probe","description":"Test","shell-version":["50"]}' > "$dir/probe@local/metadata.json"
gsettings set org.gnome.shell enabled-extensions "['sdr-capture@local','probe@local']"
for mode in sdr hdr; do
    if [ "$mode" = hdr ]; then export MUTTER_DEBUG_FORCE_HDR=1; fi
    dbus-run-session -- bash -c '
        gnome-shell --headless --wayland --no-x11 --virtual-monitor 800x600 >"$XDG_RUNTIME_DIR/log" 2>&1 &
        pid=$!
        trap "kill $pid 2>/dev/null || true; wait $pid || true" EXIT
        for i in {1..100}; do
            if grep -q sdr-test "$XDG_RUNTIME_DIR/log"; then exit 0; fi
            sleep 0.1
        done
        tail -20 "$XDG_RUNTIME_DIR/log"
        exit 1
    ' 2>"$tmp/dbus.log"
    echo "$mode"
    grep sdr-test "$XDG_RUNTIME_DIR/log"
    grep -q "sdr-test PASS" "$XDG_RUNTIME_DIR/log"
done
