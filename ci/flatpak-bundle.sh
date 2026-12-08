#!/bin/sh
# Makes CalcGineer-<version>.flatpak from electron-builder's linux-unpacked folder (no flatpak-builder or Flathub
# access needed; the user's computer fetches the Freedesktop runtime from Flathub when installing).
#   ci/flatpak-bundle.sh <linux-unpacked folder> <version> <output folder> [dev]
# With "dev": CalcGineer Dev (app id io.github.calcgineer.CalcGineerDev, program calcgineer-dev), which installs beside
# the normal one and opens only formula libraries (.cgfl); the file is CalcGineer-Dev-<version>.flatpak.
set -e
UNPACKED=$(cd "$1" && pwd); VER="$2"; OUT=$(mkdir -p "$3" && cd "$3" && pwd); DEV="$4"
KIT=$(cd "$(dirname "$0")/.." && pwd)
BASE=io.github.calcgineer.CalcGineer
ID=$BASE; FILE="CalcGineer-$VER.flatpak"
WORK=$(mktemp -d)
cp -r "$KIT/flatpak/bundle-skeleton/app" "$WORK/app"
# the metainfo with this version's <release> (kept current in flatpak/), in both places
cp "$KIT/flatpak/$BASE.metainfo.xml" "$WORK/app/files/share/metainfo/$BASE.metainfo.xml"
cp "$KIT/flatpak/$BASE.metainfo.xml" "$WORK/app/export/share/metainfo/$BASE.metainfo.xml"
if [ "$DEV" = "dev" ]; then
  ID=${BASE}Dev; FILE="CalcGineer-Dev-$VER.flatpak"
  # every file named after the app id, and the id inside them
  find "$WORK/app" -type f -name "$BASE.*" | while read -r f; do mv "$f" "$(dirname "$f")/$ID.${f##*/$BASE.}"; done
  find "$WORK/app" -type f \( -name '*.xml' -o -name '*.desktop' -o -name metadata \) -exec sed -i "s/$BASE\b/$ID/g" {} +
  for f in "$WORK"/app/files/share/applications/$ID.desktop "$WORK"/app/export/share/applications/$ID.desktop; do
    sed -i -e 's/^Name=CalcGineer$/Name=CalcGineer Dev/' -e 's/^Exec=calcgineer /Exec=calcgineer-dev /' \
      -e 's/^MimeType=.*/MimeType=application\/x-calcgineer-library;/' -e 's/^StartupWMClass=.*/StartupWMClass=CalcGineer Dev/' "$f"
  done
  for f in "$WORK"/app/files/share/metainfo/$ID.metainfo.xml "$WORK"/app/export/share/metainfo/$ID.metainfo.xml; do
    sed -i -e '0,/<name>CalcGineer<\/name>/s//<name>CalcGineer Dev<\/name>/' "$f"
  done
  sed -i 's/^command=calcgineer$/command=calcgineer-dev/' "$WORK/app/metadata"
  mv "$WORK/app/files/bin/calcgineer" "$WORK/app/files/bin/calcgineer-dev"
  sed -i 's|/app/main/calcgineer |/app/main/calcgineer-dev |' "$WORK/app/files/bin/calcgineer-dev"
  chmod 755 "$WORK/app/files/bin/calcgineer-dev"
fi
mkdir -p "$WORK/app/files/main"
cp -a "$UNPACKED/." "$WORK/app/files/main/"
chmod 755 "$WORK/app/files/bin/"calcgineer*
flatpak build-export "$WORK/repo" "$WORK/app"
flatpak build-bundle --runtime-repo=https://dl.flathub.org/repo/flathub.flatpakrepo "$WORK/repo" "$OUT/$FILE" $ID
rm -rf "$WORK"
echo "$OUT/$FILE"
