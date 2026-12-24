#!/usr/bin/env bash
# Refresh native/www/ from the master web build (the repo-root web files,
# which mirror the production deploy set in work-1220/deploy-src).
# MIKATA flight checklist A3: copy EVERY file index.html loads.
# Exclusions (Capacitor does not use them): sw.js, manifest.webmanifest.
# Abort if any source file is missing — never build with a silent gap.
set -euo pipefail

APP_DIR="$(cd "$(dirname "$0")/.." && pwd)"   # repo root (web files live here)
NATIVE_DIR="$(cd "$(dirname "$0")" && pwd)"
WWW_DIR="$NATIVE_DIR/www"
# Local working tree: the web master lives in work-1220/deploy-src until the
# repo root carries it; prefer the repo-root copy when present.
SRC="$APP_DIR"
if [ ! -f "$SRC/index.html" ]; then SRC="$APP_DIR/work-1220/deploy-src"; fi

FILES=(
  index.html
  terms.html
  privacy.html
  courses-light.js
  meiji-map-data.js
  map-surugadai-official.jpg
  map-izumi-official.jpg
  map-ikuta-official.jpg
  map-nakano-official.jpg
  splash.jpg
)

missing=0
for f in "${FILES[@]}"; do
  if [ ! -f "$SRC/$f" ]; then echo "MISSING: $SRC/$f" >&2; missing=1; fi
done
if [ ! -d "$SRC/icons" ]; then echo "MISSING: $SRC/icons/" >&2; missing=1; fi
if [ "$missing" -ne 0 ]; then
  echo "sync-www: source assets incomplete; aborting" >&2
  exit 1
fi

mkdir -p "$WWW_DIR"
for f in "${FILES[@]}"; do cp "$SRC/$f" "$WWW_DIR/$f"; done
mkdir -p "$WWW_DIR/icons"
cp "$SRC/icons/icon-180.png" "$WWW_DIR/icons/icon-180.png"
cp "$SRC/icons/icon-192.png" "$WWW_DIR/icons/icon-192.png"
cp "$SRC/icons/icon-512.png" "$WWW_DIR/icons/icon-512.png"

echo "www/ refreshed from $SRC:"
ls -la "$WWW_DIR" "$WWW_DIR/icons"
md5sum "$WWW_DIR/index.html"
