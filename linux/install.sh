#!/usr/bin/env sh
# Installs (or updates) Studymanabu for the current user on Linux - no root needed:
#   ~/.local/share/studycraft-app   program files
#   ~/.local/bin/studycraft         start command
#   app menu entry + icon, optional autostart of the background server (systemd --user)
# Your data lives separately in ~/.local/share/studycraft and is never touched by this script.
#
#   sh linux/install.sh               install / update
#   sh linux/install.sh --autostart   additionally start the server at login (systemd --user)
set -eu

need() { command -v "$1" >/dev/null 2>&1 || { echo "Fehlt: $1"; exit 1; }; }
if ! command -v node >/dev/null 2>&1; then
  echo "Node.js fehlt. Studymanabu braucht Node.js 22.13 oder neuer."
  echo "Linux Mint / Ubuntu (das apt-Paket ist zu alt), z. B. mit nvm:"
  echo "  curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.3/install.sh | bash"
  echo "  # Terminal neu öffnen, dann:"
  echo "  nvm install 22"
  exit 1
fi
NODE_MAJOR=$(node -p 'process.versions.node.split(".")[0]')
NODE_MINOR=$(node -p 'process.versions.node.split(".")[1]')
if [ "$NODE_MAJOR" -lt 22 ] || { [ "$NODE_MAJOR" -eq 22 ] && [ "$NODE_MINOR" -lt 13 ]; }; then
  echo "Studymanabu braucht Node.js 22.13 oder neuer (gefunden: $(node -v))."
  echo "Neuere Version z. B. mit nvm: nvm install 22   (siehe README)"
  exit 1
fi
need sed

SRC="$(cd "$(dirname "$0")/.." && pwd)"
DATA_HOME="${XDG_DATA_HOME:-$HOME/.local/share}"
APP="$DATA_HOME/studycraft-app"
BIN="$HOME/.local/bin"
APPS="$DATA_HOME/applications"
ICONS="$DATA_HOME/icons/hicolor"

# leftovers from the time the app was called "Merkbaum" (program files only, never data)
rm -rf "$DATA_HOME/merkbaum-app"
rm -f "$BIN/merkbaum" "$APPS/merkbaum.desktop" "$ICONS/scalable/apps/merkbaum.svg"

mkdir -p "$APP" "$BIN" "$APPS" "$ICONS/scalable/apps" "$ICONS/192x192/apps" "$ICONS/512x512/apps"
rm -rf "$APP/public"
cp -r "$SRC/public" "$SRC/server.js" "$SRC/ai.js" "$SRC/package.json" "$APP/"
mkdir -p "$APP/bin" "$APP/linux"
cp "$SRC/bin/studycraft" "$APP/bin/studycraft" && chmod +x "$APP/bin/studycraft"
cp "$SRC/linux/uninstall.sh" "$APP/linux/uninstall.sh"
ln -sf "$APP/bin/studycraft" "$BIN/studycraft"

# icon: SVG plus PNGs (some menus and docks only show bitmap icons)
cp "$SRC/public/icon.svg" "$ICONS/scalable/apps/studycraft.svg"
cp "$SRC/public/icon-192.png" "$ICONS/192x192/apps/studycraft.png"
cp "$SRC/public/icon-512.png" "$ICONS/512x512/apps/studycraft.png"
command -v gtk-update-icon-cache >/dev/null 2>&1 && gtk-update-icon-cache -q -t "$ICONS" 2>/dev/null || true

sed "s#@BIN@#$BIN/studycraft#" "$SRC/linux/studycraft.desktop" > "$APPS/studycraft.desktop"
chmod +x "$APPS/studycraft.desktop"
command -v update-desktop-database >/dev/null 2>&1 && update-desktop-database "$APPS" 2>/dev/null || true

if [ "${1:-}" = "--autostart" ]; then
  if command -v systemctl >/dev/null 2>&1; then
    UNIT="${XDG_CONFIG_HOME:-$HOME/.config}/systemd/user"
    mkdir -p "$UNIT"
    sed "s#@NODE@#$(command -v node)#; s#@APP@#$APP#" "$SRC/linux/studycraft.service" > "$UNIT/studycraft.service"
    systemctl --user daemon-reload
    systemctl --user enable --now studycraft.service
    echo "Hintergrund-Dienst läuft: http://localhost:4319"
  else
    echo "Kein systemd gefunden, --autostart wird übersprungen."
  fi
elif command -v systemctl >/dev/null 2>&1 && systemctl --user is-active --quiet studycraft.service 2>/dev/null; then
  # update while the background service runs: restart it so the new version is served
  systemctl --user restart studycraft.service || true
fi

echo "Fertig. Start über das App-Menü (\"Studymanabu\") oder im Terminal: studycraft"
echo "Deine Daten: $DATA_HOME/studycraft"
case ":$PATH:" in *":$BIN:"*) ;; *) echo "Hinweis: $BIN ist nicht im PATH. Abmelden und neu anmelden hilft meist (Linux Mint nimmt ~/.local/bin dann automatisch auf)." ;; esac
