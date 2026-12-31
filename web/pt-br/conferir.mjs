// Confere, sem montar o app, se todos os textos da lista ainda existem no original.
import { readFileSync } from "node:fs";
import { TEXTOS } from "./textos.mjs";
import { aplicar } from "./traduzir.mjs";
let ruins = 0, total = 0;
for (const [arquivo, trocas] of Object.entries(TEXTOS)) {
    total += trocas.length;
    const { faltou } = aplicar(readFileSync(new URL(`../src/${arquivo}`, import.meta.url), "utf8"), trocas);
    for (const f of faltou) { ruins++; console.log(`${arquivo}: ${JSON.stringify(f)}`); }
}
console.log(`${total} textos, ${ruins} não encontrados`);
process.exit(ruins ? 1 : 0);
