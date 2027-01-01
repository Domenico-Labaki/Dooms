#!/usr/bin/env bash
# Run after installing the package in a disposable runner.
set -euo pipefail
desktop-file-validate /usr/share/applications/axis.desktop
for size in 32 48 128 256; do
  test -s "/usr/share/icons/hicolor/${size}x$size/apps/axis.png"
done
HOME="$(mktemp -d)"
export HOME XDG_CONFIG_HOME="$HOME/config" XDG_DATA_HOME="$HOME/data" XDG_CURRENT_DESKTOP=generic
mkdir -p "$XDG_CONFIG_HOME" "$XDG_DATA_HOME/applications"
unset DISPLAY WAYLAND_DISPLAY
for type in text/html x-scheme-handler/http x-scheme-handler/https; do
  xdg-mime default axis.desktop "$type"
  test "$(xdg-mime query default "$type")" = axis.desktop
done
