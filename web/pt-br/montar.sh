#!/bin/bash
# Monta o app em web/build. Antes da primeira vez, rode scripts/gen-ts.sh e scripts/vendor.sh.
set -euo pipefail
cd "$(dirname "$0")/.."
node pt-br/conferir.mjs
../node_modules/.bin/vite build
node pt-br/nomear.mjs
node scripts/sw-integrity.mjs
