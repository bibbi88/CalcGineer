#!/bin/sh
# Starts CalcGineer inside the Flatpak (zypak gives Electron its sandbox; Wayland when available)
export TMPDIR="${XDG_RUNTIME_DIR}/app/${FLATPAK_ID}"
exec zypak-wrapper /app/main/calcgineer --ozone-platform-hint=auto "$@"
