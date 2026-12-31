#!/bin/sh
# Junta numa pasta o que vai para a Vercel: o app já montado, os endereços e o caminho até o AnkiWeb.
# Uso: pt-br/empacotar.sh PASTA   (depois de pt-br/montar.sh)
set -e
cd "$(dirname "$0")/.."
destino="$1"
[ -n "$destino" ] && [ ! -e "$destino" ] || { echo "informe uma pasta que ainda não existe"; exit 1; }
mkdir -p "$destino/api"
cp -R build "$destino/build"
cp selfhost/api/ankiweb-proxy.js "$destino/api/"
node -e '
const fs = require("fs"); const v = JSON.parse(fs.readFileSync("selfhost/vercel.json", "utf8"));
v.buildCommand = ""; fs.writeFileSync(process.argv[1] + "/vercel.json", JSON.stringify(v, null, 4));' "$destino"
echo "pronto em $destino"
