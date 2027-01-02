/*
 * Peças comuns das extensões do Sophos: textos, elementos, estilo e a folha que sobe de baixo.
 * Licença: GNU AGPL v3 ou posterior, a mesma do Anki.
 */
export const n = (v) => Math.round(v).toLocaleString("pt-BR");
export const plural = (v, um, muitos) => `${n(v)} ${Math.round(v) === 1 ? um : muitos}`;
export const cartoes = (v) => plural(v, "cartão", "cartões");
export const dias = (v) => plural(v, "dia", "dias");
export const novosPorDia = (v) => `${plural(v, "novo", "novos")} por dia`;
export const maiuscula = (t) => t[0].toUpperCase() + t.slice(1);
/** "01 - Noções gerais" aparece como "Noções gerais": o número só serve para o Anki pôr os decks na ordem certa. */
export const semNumero = (nome) => nome.replace(/^\d{2,3}\s*[-–—]\s+(?=\S)/, "");

/** Um elemento: h("button", { class: "x", onclick }, "texto", outro). */
export function h(tag, props, ...dentro) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(props ?? {})) {
        if (v === undefined || v === false) continue;
        if (k.startsWith("on")) e[k] = v; // atenção: devolver false aqui cancela o toque
        else if (k === "style") e.style.cssText = v;
        else e.setAttribute(k, v === true ? "" : v);
    }
    e.append(...dentro.flat().filter((x) => x !== null && x !== undefined && x !== false));
    return e;
}

/** Numa janela aberta, as teclas são dela: os atalhos do Anki (1 a 4, a, d...) não podem agir por baixo. */
export const semAtalhos = (e) => e.stopPropagation();

export const CSS_COMUM = `
.pe { --pe-cel:#fff; --pe-fundo:#F2F2F7; --pe-cinza:rgba(120,120,128,.14); --pe-txt:#000; --pe-sec:rgba(60,60,67,.8); --pe-linha:rgba(60,60,67,.2);
    --pe-cor:#FFCC00; --pe-sobre:#1C1500; --pe-tinta:#855700; --pe-suave:#FFF4CC; --pe-barra:#B07D00; --pe-ok:#14642B; --pe-okf:#DDF4E3; --pe-ruim:#B3140B; --pe-ruimf:#FFE2E0;
    color:var(--pe-txt); font-family:-apple-system,system-ui,sans-serif; font-size:16px; line-height:1.35; text-align:left; box-sizing:border-box; }
.night-mode .pe { --pe-cel:#1C1C1E; --pe-fundo:#000; --pe-cinza:rgba(120,120,128,.32); --pe-txt:#fff; --pe-sec:rgba(235,235,245,.7); --pe-linha:rgba(84,84,88,.62);
    --pe-cor:#FFD60A; --pe-tinta:#FFD60A; --pe-suave:#332B08; --pe-barra:#D9B400; --pe-ok:#5BE07D; --pe-okf:#12351D; --pe-ruim:#FF8A82; --pe-ruimf:#451512; }
.pe *, .pe *::before { box-sizing:border-box; }
.pe button, .pe input { font:inherit; color:inherit; margin:0; }
/* o app pinta todo botão ao passar o ponteiro (no iPhone, a cor ficaria presa depois do toque) */
.pe button, .pe button:hover, .pe button:active { border:var(--pe-borda, 0) !important; background:var(--pe-bg, none) !important; box-shadow:var(--pe-sombra, none) !important; }
.pe button { --pe-bg:none; --pe-borda:0; --pe-sombra:none; padding:0; min-height:44px; cursor:pointer; touch-action:manipulation; } .pe h2:focus { outline:none; }
.pe small, .pe .pe-s { display:block; text-wrap:pretty; color:var(--pe-sec); font-size:.84rem; }
.pe p { margin:0; }
.pe-casa { width:100%; max-width:30rem; display:flex; flex-direction:column; gap:12px; margin-bottom:16px; }
.pe-casa:empty { display:none; }
.pe .pe-cd { --pe-bg:var(--pe-cel); --pe-borda:.5px solid var(--pe-linha); background:var(--pe-cel); border-radius:22px; padding:16px; border:.5px solid var(--pe-linha); }
.pe-cd h3 { font-size:1.06rem; font-weight:700; margin:0 0 2px; }
.pe-dupla { display:flex; gap:10px; margin-top:14px; }
.pe .pe-bt { flex:1; width:100%; min-height:50px; padding:6px 14px; border-radius:25px; --pe-bg:var(--pe-cor); color:var(--pe-sobre); font-weight:650; text-align:center; }
.pe .pe-bt.q { --pe-bg:var(--pe-cinza); color:var(--pe-txt); font-weight:600; } .pe .pe-bt.no { --pe-bg:var(--pe-ruimf); color:var(--pe-ruim); }
.pe .pe-bt:active { opacity:.8; } .pe .pe-bt:disabled { opacity:.45; } .pe [hidden] { display:none !important; }
.pe .pe-bt + .pe-bt { margin-top:0; }
.pe-pilha { display:flex; flex-direction:column; gap:10px; margin-top:18px; }
.pe-ls { background:var(--pe-cel); border-radius:22px; overflow:hidden; }
.pe-casa .pe-ls { border:.5px solid var(--pe-linha); }
.pe .pe-rw { position:relative; display:flex; align-items:center; gap:12px; width:100%; min-height:54px; padding:10px 16px; text-align:left; border-radius:0; }
.pe .pe-ls.pe-rw { border-radius:22px; }
.pe .pe-rw + .pe-rw::before { content:""; position:absolute; inset:0 16px auto; height:.5px; background:var(--pe-linha); }
.pe-g { flex:1; min-width:0; overflow-wrap:anywhere; } .pe-v { color:var(--pe-sec); text-align:right; } .pe-rw > .pe-seta { color:var(--pe-sec); font-size:1.3rem; line-height:1; }
.pe-hd { display:flex; justify-content:space-between; align-items:center; font-weight:700; font-size:1.06rem; margin:22px 4px 8px; }
.pe-casa .pe-hd { margin:4px 4px -4px; } .pe-hd button { color:var(--pe-tinta); font-weight:500; padding:0 4px; }
.pe-ft { color:var(--pe-sec); font-size:.84rem; margin:8px 14px 0 !important; }
.pe-pd { display:inline-block; border-radius:12px; padding:3px 10px; font-size:.82rem; font-weight:650; white-space:nowrap; background:var(--pe-okf); color:var(--pe-ok); }
.pe-pd.mal { background:var(--pe-ruimf); color:var(--pe-ruim); } .pe-pd.am { background:var(--pe-suave); color:var(--pe-tinta); }
.pe-pb { height:6px; border-radius:3px; background:var(--pe-cinza); overflow:hidden; margin-top:10px; } .pe-pb i { display:block; height:100%; background:var(--pe-barra); border-radius:3px; }
.pe-ck { width:26px; height:26px; border-radius:50%; box-shadow:inset 0 0 0 1.8px var(--pe-sec); flex:none; display:grid; place-items:center; color:transparent; font-weight:800; font-size:.9rem; }
[aria-checked=true] > .pe-ck { background:var(--pe-cor); box-shadow:none; color:var(--pe-sobre); }
.pe-num { font-size:2.9rem; font-weight:760; letter-spacing:-1.4px; line-height:1; margin-right:7px; }
.pe-tl { display:flex; gap:4px; margin:14px 0 4px; } .pe-tl span { font-size:.8rem; font-weight:600; border-radius:12px; padding:8px 10px; background:var(--pe-cinza); white-space:nowrap; min-width:5.6rem; } .pe-tl .y { background:var(--pe-cor); color:var(--pe-sobre); }
.pe-tl .fim { opacity:.5; }
.pe-gr { display:flex; align-items:flex-end; gap:2px; height:120px; } .pe .pe-gr button { flex:1; min-width:0; height:100%; display:flex; flex-direction:column; justify-content:flex-end; align-items:center; border-radius:4px; }
.pe-gr i { display:block; width:100%; max-width:24px; min-height:2px; border-radius:4px 4px 0 0; background:var(--pe-barra); } .pe-gr .pr i { opacity:.42; } .pe-gr [aria-pressed=true] i { opacity:1; box-shadow:0 0 0 2px var(--pe-cel), 0 0 0 3.5px var(--pe-txt); }
.pe-ex { display:flex; justify-content:space-between; font-size:.76rem; color:var(--pe-sec); margin-top:5px; border-top:.5px solid var(--pe-linha); padding-top:5px; }
.pe-lg { display:flex; gap:14px; font-size:.8rem; color:var(--pe-sec); margin-top:8px; } .pe-lg i { display:inline-block; width:10px; height:10px; border-radius:3px; background:var(--pe-barra); margin-right:5px; } .pe-lg .pr { opacity:.42; }
dialog.pe-folha { position:fixed; inset:auto 0 max(8px, env(safe-area-inset-bottom)); margin:0 auto; width:calc(100% - 16px); max-width:30rem; max-height:min(88dvh, 52rem); overflow:auto; overscroll-behavior:contain; border:0; border-radius:34px; padding:10px 16px 20px; background:var(--pe-fundo); }
.night-mode dialog.pe-folha { background:#1C1C1E; --pe-cel:#2C2C2E; } dialog.pe-folha::backdrop { background:rgba(0,0,0,.4); }
@media (min-width:700px) { dialog.pe-folha { inset:0; margin:auto; } }
@media (prefers-reduced-motion:no-preference) { dialog.pe-folha[open] { animation:pe-sobe .32s cubic-bezier(.32,.72,0,1); } @keyframes pe-sobe { from { transform:translateY(40%); opacity:.4; } } }
.pe-topo { display:flex; align-items:flex-start; gap:10px; margin:6px 4px 12px; } .pe-topo h2 { flex:1; font-size:1.35rem; font-weight:750; line-height:1.2; margin:8px 0 0; overflow-wrap:anywhere; }
.pe .pe-x { width:44px; height:44px; border-radius:50%; --pe-bg:var(--pe-cinza); font-size:1.05rem; flex:none; }
.pe input[type=text], .pe input[type=date], .pe input[type=number] { border:0; box-shadow:none; background:var(--pe-cinza); color:var(--pe-txt); border-radius:12px; padding:9px 12px; min-height:44px; font-size:16px; max-width:100%; -webkit-appearance:none; appearance:none; }
.pe input.largo { width:100%; } .pe input[type=number] { width:5rem; text-align:right; }
.pe-sg { display:flex; background:var(--pe-cinza); border-radius:24px; padding:3px; margin-bottom:10px; } .pe .pe-sg button { flex:1; border-radius:21px; font-size:.92rem; font-weight:550; } .pe .pe-sg [aria-pressed=true] { --pe-bg:var(--pe-cel); --pe-sombra:0 1px 5px rgba(0,0,0,.14); font-weight:650; } .night-mode .pe .pe-sg [aria-pressed=true] { --pe-bg:#636366; }
.pe-esc { max-height:15rem; overflow:auto; }
.pe-aviso { background:var(--pe-suave); border-radius:16px; padding:12px 14px; margin-top:12px; font-size:.92rem; }
.pe button:focus-visible, .pe input:focus-visible { outline:3px solid var(--pe-tinta); outline-offset:2px; }
`;

export const botao = (texto, onclick, classe = "") => h("button", { type: "button", class: `pe-bt ${classe}`, onclick }, texto);

/** A folha que sobe de baixo. Uma por extensão; abrir de novo troca o conteúdo. */
export function criarFolha(telaMudou, classe = "") {
    let folha = null;
    function fechar() {
        if (folha) telaMudou();
        folha?.close();
    }
    function abrir(titulo, ...conteudo) {
        const nova = [
            h("div", { class: "pe-topo" }, h("h2", { tabindex: "-1" }, titulo), h("button", { class: "pe-x", type: "button", "aria-label": "Fechar", onclick: fechar }, "✕")),
            ...conteudo.flat().filter(Boolean),
        ];
        if (!folha) {
            folha = h("dialog", { class: `pe pe-folha ${classe}`, onkeydown: semAtalhos, onclick: (e) => { if (e.target === folha) fechar(); }, /* sem devolver false: isso cancelaria as chaves de dentro */ onclose: () => { if (folha?.open) return; /* já foi aberta de novo */ folha?.remove(); folha = null; } });
            document.body.append(folha);
        }
        folha.replaceChildren(...nova);
        folha.setAttribute("aria-label", titulo);
        if (!folha.open) folha.showModal();
        folha.scrollTop = 0;
        telaMudou();
        folha.querySelector("h2").focus({ preventScroll: true });
    }
    return { abrir, fechar };
}

/**
 * A tela inteira com botão de voltar. Cada página é { titulo, montar() → { corpo, pe }, aoSair? };
 * `ir` empilha, `voltar` desempilha e `refazer(pagina)` redesenha, se for ela que está à vista.
 */
export function criarPaginas({ telaMudou, icone, classe, aoFechar }) {
    let tela = null, pilha = [];
    function mostrar() {
        const pagina = pilha.at(-1);
        if (!pagina) return fechar();
        if (!tela) {
            tela = h("dialog", { class: `pe ${classe}`, onkeydown: semAtalhos, oncancel: (e) => { e.preventDefault(); voltar(); }, onclose: () => { tela?.remove(); tela = null; } });
            document.body.append(tela);
            tela.showModal();
        }
        const { corpo, pe } = pagina.montar();
        tela.setAttribute("aria-label", pagina.titulo);
        tela.replaceChildren(h("header", { class: "cr-cab" }, h("button", { type: "button", class: "cr-rd", "aria-label": "Voltar", onclick: voltar }, icone("volta")), pagina.semTitulo ? null : h("h1", { tabindex: "-1" }, pagina.titulo)), ...corpo.flat(3).filter(Boolean), ...(pe ? [h("div", { class: "cr-pe" }, pe)] : []));
        tela.scrollTop = pagina.rolagem ?? 0;
        telaMudou();
    }
    function ir(pagina, { trocar = false } = {}) {
        if (tela && pilha.length) pilha.at(-1).rolagem = tela.scrollTop;
        if (trocar) pilha.pop();
        pilha.push(pagina);
        mostrar();
        tela?.querySelector("h1")?.focus({ preventScroll: true });
    }
    function voltar() {
        if (pilha.at(-1)?.presa) return; // algo está sendo gravado
        pilha.pop()?.aoSair?.();
        if (pilha.length) mostrar();
        else fechar();
    }
    function fechar() {
        const estava = !!tela;
        while (pilha.length) pilha.pop().aoSair?.();
        if (tela) { telaMudou(); tela.close(); }
        aoFechar(estava);
    }
    const refazer = (pagina) => { if (pilha.at(-1) === pagina && tela) { pagina.rolagem = tela.scrollTop; mostrar(); } };
    return { ir, voltar, fechar, refazer, tela: () => tela, atual: () => pilha.at(-1), /** Tira a página sem mostrar a de baixo: outra vai entrar no lugar. */ tirar: () => pilha.pop() };
}

/** Um aviso por cima de qualquer tela nossa. Os do app ficam atrás delas, onde ninguém vê. */
export function avisar(titulo, texto) {
    const f = criarFolha(() => {});
    f.abrir(titulo, h("p", { class: "pe-s", style: "margin:-6px 4px 0;font-size:.95rem", role: "alert" }, texto), h("div", { class: "pe-pilha" }, botao("Entendi", f.fechar)));
}

/** O que uma extensão oferece à outra. O Plano de estudo, as Cores da Memória, o Treino, o Criar rápido, os Baralhos em grupo e as Matérias e decks preenchem; o Modo simples usa. */
export const ponte = { provas: [], verProva: null, novaProva: null, contaDoComeco: null, aoMudar: null, vespera: null, treino: null, aoLigarTreino: null, aoTreinar: null, estudarCartoes: null, criar: null, aoLigarCriar: null, grupo: null, aoMudarGrupo: null, materias: null, aoLigarMaterias: null, estudarDeck: null };
