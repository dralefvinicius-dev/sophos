// Copyright: contribuidores deste projeto
// License: GNU AGPL, version 3 or later; http://www.gnu.org/licenses/agpl.html
/**
 * Plugin do Vite que troca, na montagem, os textos que o Anki Anywhere escreve
 * direto em inglês. O código original não muda, então as atualizações do autor
 * entram sem conflito. Se um texto da lista sumir do original, a montagem para
 * e diz qual, em vez de deixar inglês passar despercebido.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { TEXTOS } from "./textos.mjs";

const aqui = (nome) => fileURLToPath(new URL(nome, import.meta.url));
const src = fileURLToPath(new URL("../src/", import.meta.url));
const i18n = fileURLToPath(new URL("../../ts/lib/tslib/i18n/utils.ts", import.meta.url));

const escapar = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const flexivel = (s) => escapar(s.trim()).replace(/\s+/g, "\\s+");

/** Aplica as trocas de um arquivo; `achou` recebe os textos encontrados. */
export function aplicar(codigo, trocas) {
    const faltou = [];
    for (const [tipo, en, pt] of trocas) {
        let n = 0;
        const troca = (feito) => (n++, feito);
        if (tipo === "texto") {
            codigo = codigo.replace(new RegExp(`(["'\`])${escapar(en)}\\1`, "g"), (_, q) =>
                troca(q + pt.replaceAll(q, `\\${q}`) + q));
        } else if (tipo === "html") {
            codigo = codigo.replace(new RegExp(`(>\\s*)${flexivel(en)}(\\s*)(?=[<{])`, "g"), (_, a, b) => troca(a + pt + b));
        } else {
            codigo = codigo.replace(new RegExp(flexivel(en), "g"), () => troca(pt));
        }
        if (!n) faltou.push(en);
    }
    return { codigo, faltou };
}

export function traduzir() {
    return {
        name: "textos-em-portugues",
        enforce: "pre",
        transform(codigo, id) {
            if (id === i18n) {
                const ftl = readFileSync(aqui("faltando.ftl"), "utf8");
                const alvo = "newBundles.push(bundle);";
                if (!codigo.includes(alvo)) this.error("i18n/utils.ts mudou: não há onde incluir faltando.ftl");
                return {
                    code: codigo.replace(alvo, `if (lang === "pt-BR") { bundle.addResource(new FluentResource(${JSON.stringify(ftl)}), { allowOverrides: true }); }\n        ${alvo}`),
                    map: null,
                };
            }
            const trocas = id.startsWith(src) ? TEXTOS[id.slice(src.length)] : undefined;
            if (!trocas) return null;
            const { codigo: code, faltou } = aplicar(codigo, trocas);
            if (faltou.length) this.error(`pt-br/textos.mjs: não achei em ${id.slice(src.length)}: ${faltou.map((t) => JSON.stringify(t)).join(", ")}`);
            return { code, map: null };
        },
    };
}
