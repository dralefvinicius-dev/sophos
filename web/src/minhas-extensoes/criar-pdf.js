/*
 * Criar rápido: lê o texto de um PDF no próprio aparelho, com o PDF.js da Mozilla (em static/pdf).
 * Licença: GNU AGPL v3 ou posterior, a mesma do Anki. O PDF.js é Apache 2.0.
 *
 * O arquivo não sai do aparelho. PDF escaneado não tem texto: quem chama avisa a pessoa.
 */
import { semMarca } from "./criar-pessoal.js";

let carregado = null;
async function biblioteca() {
    const raiz = new URL("/pdf/", location.href).href;
    carregado ??= import(/* @vite-ignore */ `${raiz}pdf.mjs`).then((m) => { m.GlobalWorkerOptions.workerSrc = `${raiz}pdf.worker.mjs`; return m; });
    return carregado.catch((erro) => { carregado = null; throw erro; });
}

/** As linhas de uma página, na ordem de leitura: junta os pedaços que estão na mesma altura. */
export function linhasDaPagina(itens) {
    const linhas = [], torto = ({ transform: t }) => !!t && Math.abs(t[1]) > 0.1 * Math.hypot(t[0], t[1]), letras = (l) => l.reduce((n, x) => n + (x.str?.trim().length ?? 0), 0);
    // texto inclinado sobre a página é marca-d'água; se quase tudo está inclinado, foi a página que girou
    const semTortos = letras(itens.filter(torto)) < letras(itens) * 0.4;
    let atual = null;
    for (const item of itens) {
        const { str, transform, width = 0, height = 0, hasEOL } = item;
        if (str === undefined || (semTortos && torto(item))) continue;
        const [, , , , x, y] = transform ?? [0, 0, 0, 0, 0, 0], alto = height || Math.abs(transform?.[3] ?? 0) || 10;
        if (str.trim()) {
            if (atual && Math.abs(atual.y - y) < Math.max(2, Math.min(alto, atual.alto) * 0.5) && x >= atual.fim - alto) {
                atual.t += (x - atual.fim > alto * 0.18 && !/\s$/.test(atual.t) && !/^\s/.test(str) ? " " : "") + str;
                atual.fim = x + width;
            } else {
                if (atual) linhas.push(atual);
                // um vão maior que o normal entre duas linhas separa parágrafos
                atual = { t: str, y, fim: x + width, alto, vao: atual ? atual.y - y : 0 };
            }
        } else if (atual && str) atual.t += " ";
        if (hasEOL && atual) atual.fim = Math.max(atual.fim, x + width);
    }
    if (atual) linhas.push(atual);
    return linhas.map((l) => ({ ...l, t: l.t.replace(/\s+/g, " ").trim() })).filter((l) => l.t);
}
/** O cabeçalho e o rodapé que se repetem em quase toda página, e o número da página, não são conteúdo. */
export function semRepetidas(paginas) {
    const molde = (t) => t.replace(/\d+/g, "#"), pontas = (p) => [...p.slice(0, 2), ...p.slice(-2)].map((l) => molde(l.t)), vezes = new Map();
    for (const p of paginas) for (const t of new Set(pontas(p))) vezes.set(t, (vezes.get(t) ?? 0) + 1);
    const numero = (l) => /^(?:p[áa]g(?:ina)?\.?\s*)?\d{1,4}(?:\s*(?:\/|de)\s*\d{1,4})?$/i.test(l.t), demais = (l) => paginas.length >= 3 && l.t.length <= 90 && (vezes.get(molde(l.t)) ?? 0) >= Math.max(3, paginas.length * 0.5);
    return paginas.map((p) => {
        const fica = p.filter((l, i) => !((i < 2 || i >= p.length - 2) && (demais(l) || numero(l))));
        // página com poucas linhas (slide, por exemplo): se sobraria quase nada, sai só o número
        return fica.length * 2 >= p.length ? fica : p.filter((l) => !numero(l));
    });
}
/** O texto com uma linha "— página N —" antes de cada página, para o cartão saber de onde veio. */
export function juntarPaginas(paginas, primeira = 1) {
    return semRepetidas(paginas).map((p, i) => {
        const normal = p.map((l) => l.vao).filter((v) => v > 0).sort((a, b) => a - b), meio = normal[Math.floor(normal.length / 2)] ?? 0;
        return p.length ? `— página ${primeira + i} —\n${p.map((l, k) => (k && meio && l.vao > meio * 1.45 ? "\n" : "") + l.t).join("\n")}` : "";
    }).filter(Boolean).join("\n\n");
}

export class ErroDePdf extends Error {}
/** Abre o arquivo. Devolve { paginas, ler(de, ate, aviso), fechar }. */
export async function abrirPdf(arquivo) {
    const pdf = await biblioteca(), dados = new Uint8Array(await arquivo.arrayBuffer());
    let doc;
    try {
        doc = await pdf.getDocument({ data: dados, isEvalSupported: false, disableFontFace: true, useSystemFonts: false, stopAtErrors: false }).promise;
    } catch (erro) {
        throw new ErroDePdf(erro?.name === "PasswordException" ? "Este PDF tem senha. Abra em outro app, salve uma cópia sem senha e tente de novo." : "Não deu para abrir este arquivo. Ele pode estar incompleto ou não ser um PDF.");
    }
    return {
        paginas: doc.numPages,
        /** Lê de uma página a outra. `parar()` verdadeiro interrompe. */
        async ler(de, ate, aviso = () => {}, parar = () => false) {
            const paginas = [];
            let vazias = 0;
            for (let i = de; i <= ate; i++) {
                if (parar()) return null;
                aviso(i);
                const pagina = await doc.getPage(i), conteudo = await pagina.getTextContent().catch(() => ({ items: [] })), linhas = linhasDaPagina(conteudo.items);
                pagina.cleanup();
                if (linhas.reduce((t, l) => t + l.t.replace(/[^\p{L}]/gu, "").length, 0) < 12) vazias++;
                paginas.push(linhas);
            }
            return { texto: semMarca(juntarPaginas(paginas, de)), vazias, lidas: paginas.length };
        },
        fechar: () => void doc.destroy?.(),
    };
}
