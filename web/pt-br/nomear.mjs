// Depois da montagem: põe o nome, o português e o ícone (static/icons/icone*) na página inicial e no manifesto.
import { readFileSync, writeFileSync } from "node:fs";
import { NOME } from "./nome.mjs";

const build = new URL("../build/", import.meta.url);
function trocar(arquivo, pares) {
    let s = readFileSync(new URL(arquivo, build), "utf8");
    for (const [de, para] of pares) {
        if (!s.includes(de)) throw new Error(`${arquivo}: não achei ${de}`);
        s = s.replaceAll(de, para);
    }
    writeFileSync(new URL(arquivo, build), s);
}
trocar("index.html", [
    ['<html lang="en">', '<html lang="pt-BR">'],
    ["<title>Anki</title>", `<title>${NOME}</title>\n\t\t<meta name="apple-mobile-web-app-title" content="${NOME}" />`],
    ['/icons/anki.svg" type="image/svg+xml"', '/icons/icone-192.png" type="image/png"'],
    ["/icons/anki-192.png", "/icons/icone-180.png"],
    ["Still loading Anki… If nothing changes, check your connection, then reload.", "Ainda carregando… Se nada mudar, confira a internet e recarregue."],
    ["Loading Anki…", "Abrindo o app…"],
    ["#2f2f31", "#1C1C1E"],
]);
const manifesto = JSON.parse(readFileSync(new URL("manifest.webmanifest", build), "utf8"));
Object.assign(manifesto, {
    name: NOME, short_name: NOME, lang: "pt-BR",
    description: "Cartões de estudo com repetição espaçada.",
    background_color: "#1C1C1E", theme_color: "#1C1C1E",
    icons: [192, 512].map((n) => ({ src: `/icons/icone-${n}.png`, sizes: `${n}x${n}`, type: "image/png" }))
        .concat({ src: "/icons/icone-recorte-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" }),
});
writeFileSync(new URL("manifest.webmanifest", build), JSON.stringify(manifesto, null, 4));
