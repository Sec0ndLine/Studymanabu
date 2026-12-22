#!/usr/bin/env bash
# Baut die eigenständige App in einem Container. Ergebnis: app/fertig/
#   ./bauen.sh linux     Programmdatei, .deb und AppImage
#   ./bauen.sh windows   Installationsprogramm (.exe)
#   ./bauen.sh roh       nur die Linux-Programmdatei
#   ./bauen.sh pruef     wie roh, führt zusätzlich ein Prüfskript aus (nicht weitergeben)
set -euo pipefail
cd "$(dirname "$0")/../.."
was=${1:-linux}
docker image inspect studycraft-bau >/dev/null 2>&1 || docker build -t studycraft-bau app/bau
bild=studycraft-bau
if [ "$was" = windows ]; then bild=studycraft-bau-windows; docker image inspect $bild >/dev/null 2>&1 || docker build -t $bild app/bau/windows; fi
mkdir -p app/fertig app/target/bau-home app/target/bau-cargo app/target/oberflaeche
case $was in
  linux)   befehl='cargo tauri build --bundles deb,appimage' ;;
  roh)     befehl='cargo tauri build --no-bundle' ;;
  windows) befehl='cargo tauri build --target x86_64-pc-windows-gnu --bundles nsis' ;;
  pruef)   befehl='cargo tauri build --no-bundle --features pruefung' ;;
  *) echo "linux, windows, roh oder pruef" >&2; exit 2 ;;
esac
docker run --rm --user "$(id -u):$(id -g)" -v "$PWD":/quelle -v "$PWD/app/target/bau-cargo":/opt/cargo/registry \
  -e HOME=/quelle/app/target/bau-home -e CARGO_TARGET_DIR=/quelle/app/target/bau -e APPIMAGE_EXTRACT_AND_RUN=1 -e NO_STRIP=true \
  -w /quelle/app/fenster $bild sh -c "$befehl"
aus=app/target/bau
case $was in
  pruef) cp $aus/release/studymanabu app/fertig/Studymanabu-pruef ;;
  windows) v=$(sed -n 's/^version = "\(.*\)"/\1/p' app/fenster/Cargo.toml | head -1) # der Name sagt, was die Datei ist
     cp "$aus/x86_64-pc-windows-gnu/release/bundle/nsis/"*"_${v}_"*-setup.exe "app/fertig/Studymanabu-$v-Windows-Installer.exe" ;;
  *) cp $aus/release/studymanabu app/fertig/Studymanabu
     if [ "$was" = linux ]; then cp $aus/release/bundle/deb/*.deb $aus/release/bundle/appimage/*.AppImage app/fertig/; fi ;;
esac
ls -lh app/fertig
