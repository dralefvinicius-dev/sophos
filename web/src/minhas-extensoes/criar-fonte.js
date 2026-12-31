/*
 * Criar rápido: a fonte durante o estudo. Licença: GNU AGPL v3 ou posterior, a mesma do Anki.
 *
 * Só depois da resposta: o trecho da lei com a parte importante marcada, "Abrir o artigo" e
 * "Corrigir". Só nos cartões criados por aqui; os outros continuam como sempre foram.
 */
import { avisar, cartoes, criarFolha, h } from "./comum.js";
import { abrirEditor } from "./criar-editor.js";
import { comTags, dataFalada, deArtigo, semTags } from "./criar-guarda.js";
import { palavras } from "./treino-perguntas.js";

/** A fonte, o artigo recolhido ou os dois, como o modelo do cartão os escreve. Depois deles, outras extensões podem pôr estilo e gestos. */
const BLOCO = /<div class="sophos-fonte">([\s\S]*?)<\/div>\s*(?:<details class="sophos-artigo">([\s\S]*?)<\/details>)?|<details class="sophos-artigo">([\s\S]*?)<\/details>/;
const MUITOS = 40;

/** A peça do artigo de onde o cartão saiu: pelo endereço na fonte ou, em texto corrido, pela semelhança. */
export function acharPeca(artigo, fonte, texto) {
    const disp = fonte.startsWith(artigo.titulo) ? fonte.slice(artigo.titulo.length).replace(/^,\s*/, "") : "";
    const certa = artigo.pecas.findIndex((p) => p.disp === disp);
    if (certa >= 0 && (disp || /^art-|\/art-/.test(artigo.chave))) return certa;
    const alvo = palavras(texto);
    if (!alvo.length) return -1;
    const notas = artigo.pecas.map((p) => { const s = new Set(palavras(p.texto)); return alvo.filter((x) => s.has(x)).length / alvo.length; }), maior = Math.max(...notas);
    return maior >= 0.4 ? notas.indexOf(maior) : -1;
}
/** Os pedaços do texto com os trechos marcados: [{ t, m }]. Ignora maiúsculas e espaços. */
export function marcar(texto, trechos) {
    const zonas = [];
    for (const t of trechos.map((x) => x.replace(/^[\s"“”(]+|[\s"“”).,;:]+$/g, "")).filter((x) => x.length > 1)) {
        const m = new RegExp(t.split(/\s+/).map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("\\s+"), "i").exec(texto);
        if (m) zonas.push([m.index, m.index + m[0].length]);
    }
    zonas.sort((a, b) => a[0] - b[0]);
    const saida = [];
    let fim = 0;
    for (const [a, b] of zonas) {
        if (a < fim) continue;
        if (a > fim) saida.push({ t: texto.slice(fim, a), m: false });
        saida.push({ t: texto.slice(a, b), m: true });
        fim = b;
    }
    if (fim < texto.length) saida.push({ t: texto.slice(fim), m: false });
    return saida;
}
/** O que marcar na lei: as lacunas, a palavra certa de um item errado ou a resposta. */
function trechosDe(corpo) {
    const lacunas = [...corpo.matchAll(/<span class="cloze"[^>]*>([\s\S]*?)<\/span>/g)].map((m) => semTags(m[1]));
    if (lacunas.length) return lacunas;
    const resto = semTags(corpo.split(/<hr[^>]*id=["']?answer["']?[^>]*>/i)[1] ?? ""), certa = /(?:O certo é|A lei diz) "([^"]+)"/.exec(resto)?.[1];
    return certa ? [certa] : /^\s*(?:certo|errado)\b/i.test(resto) ? [] : [resto.trim()];
}

const ESTILO = `<style>
.sf{all:initial;display:block;margin:1.5em auto 0;max-width:30rem;box-sizing:border-box;text-align:left;font:calc(16px*LETRA)/1.42 -apple-system,system-ui,sans-serif;background:#fff;color:#000;border-radius:22px;padding:16px;border:.5px solid rgba(60,60,67,.2);overflow-wrap:anywhere}
.sf b{font-weight:700;display:block}.sf p{margin:3px 0 0}.sf mark{background:#FFE680;color:#000;border-radius:5px;padding:0 3px;margin:0 -1px}
.sf div{display:flex;gap:10px;margin-top:13px}.sf button{all:unset;flex:1;box-sizing:border-box;min-height:44px;border-radius:22px;background:rgba(120,120,128,.14);color:#855700;font-weight:600;text-align:center;cursor:pointer;touch-action:manipulation}
.sf button:active{opacity:.7}.sf button:focus-visible{outline:3px solid #855700;outline-offset:2px}
.night_mode .sf,.nightMode .sf{background:#1C1C1E;color:#fff;border-color:rgba(84,84,88,.62)}.night_mode .sf mark,.nightMode .sf mark{background:#6B5700;color:#fff}.night_mode .sf button,.nightMode .sf button{background:rgba(120,120,128,.32);color:#FFD60A}
</style>`;

export function criarFonte({ api, guarda, telaMudou }) {
    const folha = criarFolha(telaMudou, "cr-folha cr-lei"), letra = () => document.documentElement.style.getPropertyValue("--ms-letra") || 1;
    let atual = null;

    /** Troca o fim do verso (fonte e artigo recolhido) pelo cartão da fonte. */
    function mostrar(html) {
        const m = BLOCO.exec(html);
        atual = null;
        if (!m) return html;
        const corpo = html.slice(0, m.index), resto = html.slice(m.index + m[0].length), fonte = semTags(m[1] ?? "").trim(), artigo = deArtigo(m[2] ?? m[3]), trechos = trechosDe(corpo), i = artigo ? acharPeca(artigo, fonte, semTags(corpo)) : -1, p = artigo?.pecas[i];
        atual = { artigo, fonte, trechos, peca: i };
        const trecho = p ? marcar(p.texto, trechos).map((x) => (x.m ? `<mark>${comTags(x.t)}</mark>` : comTags(x.t))).join("") : "", botoes = [artigo && ["artigo", /\/art-/.test(artigo.chave) ? "Abrir o artigo" : "Abrir o texto"], ["corrigir", "Corrigir"]].filter(Boolean);
        return `${corpo}${ESTILO.replace("LETRA", letra())}<section class="sf" aria-label="Fonte"><b>${comTags(fonte || artigo?.titulo || "Fonte")}</b>${trecho && `<p>${trecho}</p>`}<div>${botoes.map(([id, t]) => `<button type="button" onclick="pycmd('sophos:fonte:${id}');return false">${t}</button>`).join("")}</div></section>${resto}`;
    }
    async function abrirArtigo() {
        const a = atual;
        if (!a?.artigo) return;
        const seus = await guarda.doArtigo(a.artigo.chave).catch((erro) => { console.error("Criar rápido:", erro); return []; }), lei = /\/art-/.test(a.artigo.chave);
        const paragrafo = (p, i) => h("p", { class: i === a.peca ? "cr-aqui" : "" }, i === a.peca ? marcar(p.texto, a.trechos).map((x) => (x.m ? h("mark", null, x.t) : x.t)) : p.texto);
        folha.abrir(a.artigo.titulo,
            h("p", { class: "pe-s cr-diz" }, `Guardado no aparelho.${a.artigo.consulta ? ` ${lei ? "Consultado" : "Copiado"} em ${dataFalada(a.artigo.consulta)}.` : ""}`),
            h("div", { class: "pe-cd cr-artigo" }, a.artigo.pecas.map(paragrafo)),
            seus.length > 0 && h("div", { class: "pe-hd" }, `Seus cartões ${lei ? "deste artigo" : "deste texto"}`),
            seus.length > 0 && h("div", { class: "pe-ls" }, seus.slice(0, MUITOS).map((c) => h("div", { class: "pe-rw" }, h("span", { class: "pe-g cr-duas" }, c.texto), h("span", { class: "pe-v" }, c.novo ? "novo" : c.chance === null ? "" : `${Math.round(c.chance * 100)}%`)))),
            seus.length > MUITOS && h("p", { class: "pe-ft" }, `E mais ${cartoes(seus.length - MUITOS)}.`),
            seus.some((c) => c.chance !== null) && h("p", { class: "pe-ft" }, "O número é a chance de você lembrar hoje."));
        document.querySelector("dialog.cr-lei .cr-aqui")?.scrollIntoView({ block: "nearest" });
    }
    async function corrigir() {
        const nid = api.reviewer.card?.noteId;
        if (!nid) return;
        const aberta = await guarda.abrirNota(nid), noAnki = () => { folha.fechar(); api.actions.onEditCurrent(); };
        if (!aberta?.rascunho) return noAnki();
        abrirEditor({ folha, cartao: aberta.rascunho, salvo: true, noAnki, aoPronto: async (c) => {
            try {
                await guarda.atualizarNota(aberta, c);
                folha.fechar();
                api.dialogs.tooltip?.("Cartão corrigido");
            } catch (erro) {
                avisar("Não deu para salvar", api.dialogs.errorMessage(erro));
            }
        } });
    }
    api.hooks.cardWillShow.append((html, _cartao, lado) => { if (lado === "reviewQuestion") atual = null; return lado === "reviewAnswer" && /class="sophos-(?:fonte|artigo)"/.test(html) ? mostrar(html) : html; });
    api.hooks.webviewDidReceiveBridgeCommand.append((r, cmd) => {
        const acao = /^sophos:fonte:(artigo|corrigir)$/.exec(cmd)?.[1];
        if (!acao) return r;
        void (acao === "artigo" ? abrirArtigo() : corrigir()).catch((erro) => avisar("Não deu para abrir", api.dialogs.errorMessage(erro)));
        return [true, undefined];
    });
    api.hooks.reviewerDidShowQuestion.append(folha.fechar);
    return { fechar: folha.fechar };
}
