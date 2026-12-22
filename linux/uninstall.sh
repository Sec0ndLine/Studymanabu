#!/usr/bin/env sh
# Removes Studymanabu for the current user. Your data (~/.local/share/studycraft) stays,
# unless you pass --remove-data.
#
#   sh ~/.local/share/studycraft-app/linux/uninstall.sh
#   sh ~/.local/share/studycraft-app/linux/uninstall.sh --remove-data
set -eu
DATA_HOME="${XDG_DATA_HOME:-$HOME/.local/share}"
UNIT="${XDG_CONFIG_HOME:-$HOME/.config}/systemd/user/studycraft.service"

if [ -f "$UNIT" ] && command -v systemctl >/dev/null 2>&1; then
  systemctl --user disable --now studycraft.service 2>/dev/null || true
  rm -f "$UNIT"
  systemctl --user daemon-reload 2>/dev/null || true
fi
# stop a server started from the app menu (only this app's server.js)
pkill -f "$DATA_HOME/studycraft-app/server.js" 2>/dev/null || true

rm -f "$HOME/.local/bin/studycraft" "$DATA_HOME/applications/studycraft.desktop"
rm -f "$DATA_HOME/icons/hicolor/scalable/apps/studycraft.svg" "$DATA_HOME/icons/hicolor/192x192/apps/studycraft.png" "$DATA_HOME/icons/hicolor/512x512/apps/studycraft.png"
command -v update-desktop-database >/dev/null 2>&1 && update-desktop-database "$DATA_HOME/applications" 2>/dev/null || true
rm -rf "$DATA_HOME/studycraft-app"

if [ "${1:-}" = "--remove-data" ]; then
  rm -rf "$DATA_HOME/studycraft"
  echo "Studymanabu und alle Daten wurden entfernt."
else
  echo "Studymanabu wurde entfernt. Deine Daten bleiben in $DATA_HOME/studycraft"
fi
