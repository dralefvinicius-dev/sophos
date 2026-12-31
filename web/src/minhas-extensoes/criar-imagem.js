/*
 * Criar rápido: imagem com parte escondida (mapa, tabela ou esquema).
 * Licença: GNU AGPL v3 ou posterior, a mesma do Anki.
 *
 * Usa o tipo de nota que o Anki já tem para isso. A imagem é reduzida no aparelho e perde os
 * dados da câmera (data e lugar da foto) antes de entrar na coleção.
 */
import { pickFiles } from "$web/app/files";

import { botao, cartoes, h } from "./comum.js";
import { campo, escolha } from "./criar-editor.js";

const LADO = 1600, ANALISE = 900;

/**
 * A caixa do texto em volta do ponto tocado, em pixels: { x, y, l, a } ou null se ali não há nada escrito.
 * `cinza` tem um byte por pixel. Linhas de tabela seguram a caixa: ela não passa de uma célula para a outra.
 */
export function acharTexto(cinza, L, A, px, py) {
    px = Math.max(0, Math.min(L - 1, Math.round(px)));
    py = Math.max(0, Math.min(A - 1, Math.round(py)));
    // a cor do fundo é a mais comum ali em volta
    const conta = new Uint32Array(32), rx = Math.round(L * 0.07), ry = Math.round(Math.max(A * 0.04, 14));
    for (let y = Math.max(0, py - ry); y <= Math.min(A - 1, py + ry); y++) for (let x = Math.max(0, px - rx); x <= Math.min(L - 1, px + rx); x++) conta[cinza[y * L + x] >> 3]++;
    const fundo = conta.indexOf(Math.max(...conta)) * 8 + 4, tinta = (x, y) => Math.abs(cinza[y * L + x] - fundo) > 46;
    const longoX = Math.max(40, L * 0.1), longoY = Math.max(40, A * 0.09);
    /** Risco comprido (borda de tabela, seta, moldura) não é letra. */
    const risco = (x, y) => {
        if (!tinta(x, y)) return false;
        let n = 1;
        for (let i = x - 1; i >= 0 && n < longoX && tinta(i, y); i--) n++;
        for (let i = x + 1; i < L && n < longoX && tinta(i, y); i++) n++;
        if (n >= longoX) return true;
        n = 1;
        for (let i = y - 1; i >= 0 && n < longoY && tinta(x, i); i--) n++;
        for (let i = y + 1; i < A && n < longoY && tinta(x, i); i++) n++;
        return n >= longoY;
    };
    // a letra mais perto do dedo
    const alcance = Math.round(Math.max(L, A) * 0.035);
    let perto = null, melhor = Infinity;
    for (let y = Math.max(0, py - alcance); y <= Math.min(A - 1, py + alcance); y++) for (let x = Math.max(0, px - alcance); x <= Math.min(L - 1, px + alcance); x++) {
        const d = (x - px) ** 2 + (y - py) ** 2;
        if (d < melhor && d <= alcance ** 2 && tinta(x, y) && !risco(x, y)) { melhor = d; perto = [x, y]; }
    }
    if (!perto) return null;
    const c = { x1: perto[0], x2: perto[0], y1: perto[1], y2: perto[1] }, maxL = L * 0.7, maxA = A * 0.3;
    const olhar = (vertical, i, de, ate) => { let achou = false; for (let j = de; j <= ate; j++) { const [x, y] = vertical ? [i, j] : [j, i]; if (tinta(x, y)) { if (risco(x, y)) return "risco"; achou = true; } } return achou; };
    function crescer(vaoX, vaoY) {
        for (let mudou = true; mudou;) {
            mudou = false;
            for (const [vertical, passo, chave, vao, fim] of [[true, 1, "x2", vaoX, L - 1], [true, -1, "x1", vaoX, 0], [false, 1, "y2", vaoY, A - 1], [false, -1, "y1", vaoY, 0]]) {
                for (let k = 1; k <= vao; k++) {
                    const i = c[chave] + passo * k;
                    if (passo > 0 ? i > fim : i < fim) break;
                    const v = vertical ? olhar(true, i, c.y1, c.y2) : olhar(false, i, c.x1, c.x2);
                    if (v === "risco") break;
                    if (v) {
                        const antes = c[chave];
                        c[chave] = i;
                        if (c.x2 - c.x1 > maxL || c.y2 - c.y1 > maxA) { c[chave] = antes; break; }
                        mudou = true;
                        k = 0;
                    }
                }
            }
        }
    }
    crescer(Math.max(3, Math.round(L * 0.006)), 1);
    const linha = Math.max(8, c.y2 - c.y1 + 1);
    crescer(Math.round(linha * 0.9), Math.round(linha * 0.12)); // a linha inteira
    crescer(Math.round(linha * 0.9), Math.round(linha * 0.6)); // e as de cima e de baixo, se forem do mesmo rótulo
    const folga = Math.max(3, Math.round(linha * 0.22)), x = Math.max(0, c.x1 - folga), y = Math.max(0, c.y1 - folga);
    return { x, y, l: Math.min(L, c.x2 + folga + 1) - x, a: Math.min(A, c.y2 + folga + 1) - y };
}
/** As partes no formato do Anki. `todas`: a pergunta esconde todas; senão, só a que está sendo perguntada. */
export function emOclusao(partes, todas) {
    const num = (v) => String(Math.max(0, Math.min(1, v)).toFixed(4)).replace(/^0(?=\.)/, "").replace(/\.?0+$/, "") || "0";
    return [...partes].sort((p, q) => (Math.abs(p.y - q.y) > 0.02 ? p.y - q.y : p.x - q.x)).map((p, i) => `{{c${i + 1}::image-occlusion:rect:left=${num(p.x)}:top=${num(p.y)}:width=${num(p.l)}:height=${num(p.a)}${todas ? ":oi=1" : ""}}}<br>`).join("");
}

async function preparar(arquivo) {
    const url = URL.createObjectURL(arquivo);
    try {
        const img = new Image();
        img.src = url;
        await img.decode();
        const k = Math.min(1, LADO / Math.max(img.naturalWidth, img.naturalHeight)), L = Math.max(1, Math.round(img.naturalWidth * k)), A = Math.max(1, Math.round(img.naturalHeight * k)), tela = document.createElement("canvas");
        tela.width = L;
        tela.height = A;
        const g = tela.getContext("2d");
        g.fillStyle = "#fff";
        g.fillRect(0, 0, L, A);
        g.drawImage(img, 0, 0, L, A);
        const blob = await new Promise((ok) => tela.toBlob(ok, "image/jpeg", 0.88)), r = Math.min(1, ANALISE / Math.max(L, A)), pl = Math.max(1, Math.round(L * r)), pa = Math.max(1, Math.round(A * r)), menor = document.createElement("canvas");
        menor.width = pl;
        menor.height = pa;
        const g2 = menor.getContext("2d", { willReadFrequently: true });
        g2.drawImage(tela, 0, 0, pl, pa);
        const cor = g2.getImageData(0, 0, pl, pa).data, cinza = new Uint8Array(pl * pa);
        for (let i = 0; i < cinza.length; i++) cinza[i] = (cor[i * 4] * 299 + cor[i * 4 + 1] * 587 + cor[i * 4 + 2] * 114) / 1000;
        if (!blob) throw new Error("sem imagem");
        return { blob, L, A, cinza, pl, pa };
    } finally {
        URL.revokeObjectURL(url);
    }
}

export function criarTelaDeImagem({ api, guarda, ir, refazer, avisar, materias, paraEscolher, linhaDaMateria, terminar }) {
    return async function abrir() {
        const [arquivo] = await pickFiles({ accept: "image/*" });
        if (!arquivo) return;
        let foto;
        try {
            foto = await preparar(arquivo);
        } catch (erro) {
            console.error("Criar rápido:", erro);
            return avisar("Não deu para abrir", "Este arquivo não é uma imagem que o app consiga ler. Uma foto ou uma captura de tela funciona.");
        }
        const lista = await materias(), e = { did: paraEscolher(lista), todas: false, fonte: "", partes: [], atual: null, salvando: false }, url = URL.createObjectURL(foto.blob), pagina = { titulo: "Esconder partes", montar, aoSair: () => URL.revokeObjectURL(url) };
        const quadro = h("div", { class: "cr-quadro", role: "group", "aria-label": "Imagem. Toque no que você quer esconder." }, h("img", { src: url, alt: "", draggable: "false" })), limite = (v, min, max) => Math.max(min, Math.min(max, v));
        const MIN = 0.02;
        function desenharPartes() {
            quadro.querySelectorAll(".cr-parte").forEach((x) => x.remove());
            e.partes.forEach((p, i) => {
                const marcada = e.atual === p, caixa = h("div", { class: `cr-parte ${marcada ? "sim" : ""}`, style: `left:${p.x * 100}%;top:${p.y * 100}%;width:${p.l * 100}%;height:${p.a * 100}%` }, h("button", { type: "button", class: "cr-miolo", "aria-label": `Parte ${i + 1}`, "aria-pressed": String(marcada) }, "?"));
                if (marcada) caixa.append(h("button", { type: "button", class: "cr-tira", "aria-label": `Tirar a parte ${i + 1}`, onclick: (ev) => { ev.stopPropagation(); e.partes.splice(i, 1); e.atual = null; mudou(); } }, "✕"), h("span", { class: "cr-puxa", "aria-hidden": "true" }));
                arrastar(caixa, p);
                quadro.append(caixa);
            });
        }
        /** Tocar escolhe a parte; arrastar move; o canto muda o tamanho. */
        function arrastar(caixa, p) {
            caixa.onpointerdown = (ev) => {
                if (ev.target.closest(".cr-tira")) return;
                ev.preventDefault();
                const area = quadro.getBoundingClientRect(), puxa = !!ev.target.closest(".cr-puxa"), antes = { ...p }, [x0, y0] = [ev.clientX, ev.clientY];
                let andou = false;
                caixa.setPointerCapture?.(ev.pointerId);
                caixa.onpointermove = (m) => {
                    const dx = (m.clientX - x0) / area.width, dy = (m.clientY - y0) / area.height;
                    if (!andou && Math.hypot(m.clientX - x0, m.clientY - y0) < 5) return;
                    andou = true;
                    if (puxa) { p.l = limite(antes.l + dx, MIN, 1 - p.x); p.a = limite(antes.a + dy, MIN, 1 - p.y); } else { p.x = limite(antes.x + dx, 0, 1 - p.l); p.y = limite(antes.y + dy, 0, 1 - p.a); }
                    caixa.style.cssText = `left:${p.x * 100}%;top:${p.y * 100}%;width:${p.l * 100}%;height:${p.a * 100}%`;
                };
                caixa.onpointerup = caixa.onpointercancel = () => { caixa.onpointermove = caixa.onpointerup = caixa.onpointercancel = null; e.atual = e.atual === p && !andou ? null : p; desenharPartes(); };
            };
            // teclado e leitor de tela: o botão escolhe a parte
            caixa.querySelector(".cr-miolo").onclick = (ev) => { ev.stopPropagation(); if (ev.detail === 0) { e.atual = e.atual === p ? null : p; desenharPartes(); } };
        }
        quadro.onclick = (ev) => {
            if (ev.target.closest(".cr-parte")) return;
            const area = quadro.getBoundingClientRect(), x = (ev.clientX - area.left) / area.width, y = (ev.clientY - area.top) / area.height, achada = acharTexto(foto.cinza, foto.pl, foto.pa, x * foto.pl, y * foto.pa);
            // tocar no vazio com uma parte escolhida só tira a escolha
            if (!achada && e.atual) { e.atual = null; return desenharPartes(); }
            const p = achada ? { x: achada.x / foto.pl, y: achada.y / foto.pa, l: achada.l / foto.pl, a: achada.a / foto.pa } : { l: 0.22, a: Math.min(0.3, 0.07 * (foto.L / foto.A)), x: 0, y: 0 };
            if (!achada) { p.x = limite(x - p.l / 2, 0, 1 - p.l); p.y = limite(y - p.a / 2, 0, 1 - p.a); }
            p.l = Math.max(p.l, MIN);
            p.a = Math.max(p.a, MIN);
            // sem texto ali, a caixa vem escolhida, para a pessoa ajustar
            e.atual = achada ? null : p;
            e.partes.push(p);
            mudou();
        };
        const mudou = () => { desenharPartes(); criar(); };
        let salvar = null;
        function criar() {
            salvar.textContent = e.salvando ? "Salvando..." : e.partes.length ? `Criar ${cartoes(e.partes.length)}` : "Toque na imagem";
            salvar.disabled = e.salvando || !e.partes.length;
        }
        function montar() {
            salvar = botao("", () => void gravar());
            const fonte = campo({ placeholder: "opcional", "aria-label": "Fonte", oninput: () => { e.fonte = fonte.value; } }, e.fonte);
            mudou();
            return { corpo: [
                h("p", { class: "pe-s cr-sub" }, "Toque no que você quer tentar lembrar."),
                h("div", { class: "pe-cd cr-foto" }, quadro),
                h("p", { class: "pe-ft" }, "Toque numa parte para mover, mudar o tamanho ou tirar."),
                h("div", { class: "pe-ls cr-junto" }, h("div", { class: "pe-rw cr-modo" }, h("span", { class: "pe-g" }, "Na pergunta, esconder"), escolha([[false, "Uma"], [true, "Todas"]], e.todas, (v) => { e.todas = v; refazer(pagina); }, "Na pergunta, esconder")), linhaDaMateria(lista, e.did, (v) => { e.did = v; }), h("label", { class: "pe-rw" }, h("span", null, "Fonte"), fonte)),
                h("p", { class: "pe-ft" }, "Um cartão para cada parte escondida."),
            ], pe: salvar };
        }
        async function gravar() {
            if (e.salvando || !e.partes.length) return;
            e.salvando = true;
            criar();
            try {
                const nome = lista.find((m) => m.did === e.did)?.nome ?? "";
                const { cids } = await guarda.salvarImagem({ dados: new Uint8Array(await foto.blob.arrayBuffer()), oclusao: emOclusao(e.partes, e.todas), fonte: e.fonte.trim(), did: e.did, materia: nome.split(" › ")[0] });
                URL.revokeObjectURL(url);
                terminar({ cids, onde: nome });
            } catch (erro) {
                e.salvando = false;
                criar();
                avisar("Não deu para salvar", `Nenhum cartão entrou. ${api.dialogs.errorMessage(erro)}`);
            }
        }
        ir(pagina);
    };
}
