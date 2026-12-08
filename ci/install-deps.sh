#!/bin/sh
# Installs the libraries build.py puts into calcgineer.html (into .deps/, not kept in git).
set -e
cd "$(dirname "$0")/.."
mkdir -p .deps
cd .deps
[ -f package.json ] || echo '{"name":"deps","private":true}' > package.json
npm install --no-audit --no-fund mathjs@13.2.0 katex@0.16.11 jspdf@2.5.1 mathlive@0.109.2 \
  @fontsource-variable/archivo @fontsource-variable/inter @fontsource/jetbrains-mono \
  ../deps-src/xlsx-0.20.3.tgz
