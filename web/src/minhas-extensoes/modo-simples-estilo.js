/*
 * Modo simples: ícones e estilo. Licença: GNU AGPL v3 ou posterior, a mesma do Anki.
 * Os ícones foram desenhados para o Sophos. O resto do estilo (.pe) está em comum.js.
 */
const DESENHOS = {
    cog: '<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.6"/><circle cx="8" cy="17" r="2.6"/>',
    x: '<path d="M6 6l12 12M18 6 6 18" stroke-width="2.3"/>',
    mais: '<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3.4"/>',
    undo: '<path d="M8 5 4 9l4 4"/><path d="M4.5 9H14a5.5 5.5 0 0 1 0 11h-3"/>',
    som: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.500zM15.500 9a4 4 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11"/>',
    fogo: '<path d="M12 21c4 0 6.5-2.700 6.500-6.300 0-4.200-3.500-5.700-4-11.200-3.300 1.700-4.500 4.500-4.300 7-1.200-.4-1.800-1.300-2-2.500C6.300 9.700 5.500 12 5.500 14.700 5.500 18.300 8 21 12 21z"/>',
    alvo: '<path d="M5 21V4M5 5c4-2.500 7 2.500 13 0v9c-6 2.500-9-2.500-13 0"/>',
    ok: '<path d="m5 12.500 4.500 4.500L19 7.500"/>',
    lap: '<path d="m5 19 1-4L16.500 4.500a2 2 0 0 1 3 3L9 18z"/>',
    rel: '<circle cx="12" cy="12.500" r="8"/><path d="M12 8v4.500l3 2"/>',
    baixo: '<path d="m6 9.500 6 6 6-6" stroke-width="2.300"/>',
    busca: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.500 15.500 5 5"/>',
    livro: '<path d="M12 6c-2-1.600-5-2-8-1.700v13.500c3-.3 6 .1 8 1.700 2-1.600 5-2 8-1.700V4.300C17 4 14 4.400 12 6zM12 6v13.500"/>',
    fala: '<path d="M4 6.500A2.500 2.500 0 0 1 6.500 4h11A2.500 2.500 0 0 1 20 6.500v7a2.500 2.500 0 0 1-2.500 2.500H11l-4.500 4v-4A2.500 2.500 0 0 1 4 13.500z"/>',
    trazer: '<path d="M12 3v11M8 10.500l4 4 4-4M5 20h14"/>',
    nuvem: '<path d="M7.500 19a4.500 4.500 0 0 1-.6-8.960 5.500 5.500 0 0 1 10.600 1.060A4 4 0 0 1 17 19z"/>',
    caixa: '<path d="M3.500 4.500h17v4h-17zM5 8.500V19.500h14V8.500M10 12.500h4"/>',
    grade: '<path d="M4.500 4.500h5.500v5.500H4.500zM14 4.500h5.500v5.500H14zM4.500 14h5.500v5.500H4.500zM14 14h5.500v5.500H14z"/>',
    raio: '<path d="M13 2.800 5 13.500h6l-1 7.700 8-10.700h-6z"/>',
    par: '<path d="M4.500 3.500h6v6h-6zM13.500 14.500h6v6h-6z"/><path d="M14 6.500h3.500V11M10 17.500H6.500V13"/>',
    barras: '<path d="M5 20v-8M12 20V4M19 20v-12" stroke-width="2.600"/>',
    hoje: '<rect x="4" y="5" width="16" height="15.500" rx="3.500"/><path d="M4 10h16M8 2.800V6.500M16 2.800V6.500"/>',
    criar: '<path d="M12 4H8a4 4 0 0 0-4 4v8a4 4 0 0 0 4 4h8a4 4 0 0 0 4-4v-4"/><path d="m10 14 .7-3L18 3.700a1.600 1.600 0 0 1 2.300 2.300L13 13.300z"/>',
    texto: '<path d="M5 6.500h14M5 12h14M5 17.500h8"/>',
    doc: '<path d="M13.500 3.500H7.500a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2V8.500zM13.500 3.500v5h5"/>',
    brilho: '<path d="M10.500 4.500l1.700 4.800 4.800 1.700-4.800 1.700-1.700 4.800-1.700-4.800L4 11l4.800-1.700zM18 15.500v4M16 17.500h4"/>',
    imagem: '<rect x="4" y="4.500" width="16" height="15" rx="3"/><circle cx="9.200" cy="9.500" r="1.500"/><path d="m5 17 4.500-4 3 2.500 3-3 4 3.500"/>',
    soma: '<path d="M12 5.500v13M5.500 12h13"/>',
    alerta: '<path d="M12 4.500 3.500 19h17zM12 10v4.200M12 16.700h.01"/>',
    volta: '<path d="m15 5-7 7 7 7" stroke-width="2.400"/>',
    grupo: '<circle cx="9" cy="8.500" r="3.500"/><path d="M3 19c0-3.300 2.700-5.500 6-5.500s6 2.200 6 5.500M15.500 5.300a3.400 3.400 0 0 1 0 6.400M17.500 14c2.100.8 3.500 2.600 3.500 5"/>',
    elo: '<path d="M10 14a4 4 0 0 0 5.700 0l3-3A4 4 0 0 0 13 5.300L11.800 6.500M14 10a4 4 0 0 0-5.700 0l-3 3A4 4 0 0 0 11 18.700l1.200-1.200"/>',
    cadeado: '<rect x="5.500" y="10.500" width="13" height="9.500" rx="2.500"/><path d="M8.500 10.500V8a3.500 3.500 0 0 1 7 0v2.500"/>',
    enviar: '<path d="M12 14.500V3.500M8 7l4-4 4 4M7 10.500H5.500v9.500h13v-9.500H17"/>',
    subir: '<path d="M7.500 18.500a4.500 4.500 0 0 1-.6-8.960 5.500 5.500 0 0 1 10.600 1.060A4 4 0 0 1 17 18.500M12 20.500v-7M9.300 15.800l2.700-2.700 2.700 2.700"/>',
    decks: '<rect x="3.800" y="9.200" width="16.400" height="11" rx="3"/><path d="M6.300 6.100h11.400M8.700 3.100h6.600"/>',
    etiqueta: '<path d="M4 4.500h7.500L20 13l-7 7-9-8.500z"/><circle cx="8.300" cy="8.700" r="1.100"/>',
};
export const desenho = (nome) => DESENHOS[nome];
export function icone(nome) {
    const e = document.createElement("span");
    e.className = "ms-i";
    e.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${DESENHOS[nome]}</svg>`;
    return e;
}

const HOJE = "html.ms-on:not(.ms-lista)", BARRA = 'html.ms-on[data-layout="phone"] nav.tab-bar';

/** Só a letra acompanha o tamanho escolhido nos Ajustes do iPhone (--ms-letra). */
export const comLetra = (css) => css.replace(/font-size:([\d.]+)(rem|px)/g, "font-size:calc($1$2 * var(--ms-letra, 1))");

export const CSS = `
html.ms-on { --ms-topo:#fff; --ms-fundo:#F2F2F7; --ms-celula:#fff; --ms-vidro:#fff; --ms-tinta:#855700; --ms-novo:#0A6CFF; --ms-apr:#D70015; --ms-rev:#1F7A36; --ms-dif:#8A4B00; --ms-diff:#FFE9CF; --ms-fac:#0B5CC4; --ms-facf:#DCEAFF; }
html.ms-on.night-mode { --ms-topo:#000; --ms-fundo:#000; --ms-celula:#1C1C1E; --ms-vidro:#2C2C2E; --ms-tinta:#FFD60A; --ms-novo:#5AA9FF; --ms-apr:#FF6961; --ms-rev:#30D158; --ms-dif:#FFB866; --ms-diff:#40290C; --ms-fac:#7DB8FF; --ms-facf:#12294A; }
.ms-i { display:inline-grid; place-items:center; flex:none; } .ms-i svg { width:1.4rem; height:1.4rem; fill:none; stroke:currentColor; stroke-width:1.9; stroke-linecap:round; stroke-linejoin:round; }

/* Hoje: as peças originais ficam escondidas, não removidas */
${HOJE} .deck-browser table.decks, ${HOJE} #studiedToday, ${HOJE} .deck-browser > :not(.content), ${HOJE} .cm-rodape, ${HOJE} .pe-cadastrar, ${HOJE} .mobile-header.home { display:none !important; }
${HOJE} .app { background:var(--ms-fundo); } ${HOJE} .deck-browser .content, .ms-aba { background:linear-gradient(var(--ms-topo), var(--ms-fundo) 84px); } /* o iPhone pinta de branco a faixa do relógio: a tela nasce dela, sem degrau */
${HOJE} .deck-browser .content { align-items:center; padding:max(12px, env(safe-area-inset-top)) 16px 24px; gap:12px; -webkit-user-select:none; user-select:none; }
.ms-topo, .ms-baralhos { width:100%; max-width:30rem; display:flex; flex-direction:column; gap:12px; } .ms-topo { order:-3; } .ms-baralhos { order:-1; gap:0; }
${HOJE} .pe-casa { order:-2; margin-bottom:0; } ${HOJE} .pe-casa.uma-prova .pe-provas { display:none; } ${HOJE} .pe-casa:not(:has(> :not(.pe-provas))).uma-prova { display:none; }
/* um botão principal por tela: os dos avisos ficam em amarelo claro */
${HOJE} .pe-casa .pe-bt:not(.q), .ms-copia .pe-bt:not(.q) { --pe-bg:var(--pe-suave); color:var(--pe-tinta); }
.pe .ms-link { width:100%; margin-top:6px; color:var(--pe-tinta); font-weight:550; font-size:.95rem; } .pe-pilha:not(:has(> :not([hidden]))) { display:none; }
.ms-cab { display:flex; align-items:center; justify-content:space-between; margin:4px 4px 2px; } .ms-cab h1 { font-size:2rem; font-weight:750; letter-spacing:-.4px; line-height:1.12; margin:0; }
.pe .ms-rd { width:44px; height:44px; border-radius:50%; flex:none; display:grid; place-items:center; --pe-bg:var(--ms-vidro); --pe-sombra:0 2px 10px rgba(0,0,0,.09); }
.pe .ms-rd:active { opacity:.6; } .pe .ms-rd:disabled { opacity:.35; }
.ms-dia { display:flex; align-items:baseline; justify-content:space-between; gap:10px; flex-wrap:wrap; }
.ms-lg { display:flex; flex-wrap:wrap; gap:4px 14px; font-size:.84rem; color:var(--pe-sec); margin:10px 0 16px; } .ms-lg i { display:inline-block; width:9px; height:9px; border-radius:50%; margin-right:5px; background:var(--ms-novo); } .ms-lg .apr { background:var(--ms-apr); } .ms-lg .rev { background:var(--ms-rev); }
.pe .pe-bt.ms-menor { min-height:44px; font-size:.95rem; } .ms-lg + .pe-bt + .pe-bt { margin-top:9px !important; }
.ms-dois:empty { display:none; } .ms-dois { display:grid; grid-template-columns:repeat(auto-fit, minmax(9rem, 1fr)); gap:12px; } .ms-dois .pe-cd { padding:13px 15px; text-align:left; min-width:0; } .ms-dois b { display:block; font-size:1.2rem; letter-spacing:-.2px; } .ms-dois small { overflow:hidden; text-overflow:ellipsis; }
.ms-dois small:first-child { display:flex; align-items:center; gap:6px; margin-bottom:2px; } .ms-dois small .ms-i { color:var(--ms-tinta); } .ms-dois small .ms-i svg { width:1.05rem; height:1.05rem; }
.ms-pronto { display:flex; align-items:center; gap:14px; } .ms-ok { width:46px; height:46px; border-radius:50%; display:grid; place-items:center; background:var(--pe-cor); color:var(--pe-sobre); flex:none; } .ms-ok svg { stroke-width:2.8; }
.ms-baralhos .pe-hd { margin:4px 4px 4px; } .ms-baralhos .pe-ls { border:.5px solid var(--pe-linha); }
.ms-br { position:relative; display:flex; align-items:stretch; } .ms-br + .ms-br::before { content:""; position:absolute; inset:0 16px auto calc(16px + var(--nivel) * 18px); height:.5px; background:var(--pe-linha); }
.ms-br .pe-rw { flex:1; min-width:0; padding-left:calc(16px + var(--nivel) * 18px); } .ms-br .pe-rw:active { opacity:.55; }
.ms-pb { display:block; height:5px; border-radius:3px; background:var(--pe-cinza); overflow:hidden; margin-top:7px; } .ms-pb i { display:block; height:100%; border-radius:3px; background:var(--pe-barra); }
.pe .ms-abre { width:48px; margin-left:-10px; display:grid; place-items:center; color:var(--pe-sec); } .ms-abre svg { width:1.1rem; height:1.1rem; transition:transform .2s; } .ms-abre[aria-expanded=true] svg { transform:rotate(180deg); }
.ms-baralhos .ms-copia { margin-top:16px; } .ms-volta .pe-bt { width:auto; padding:6px 18px; } .ms-lista .ms-topo { margin-bottom:10px; }

/* abas: a barra original, com a forma da barra do iPhone */
${BARRA} { position:relative; background:var(--ms-fundo); border-top:0; padding:4px 16px max(14px, env(safe-area-inset-bottom)); }
html.ms-lista[data-layout="phone"] nav.tab-bar { background:var(--canvas); }
${BARRA}::before { content:""; position:absolute; inset:4px 14px max(14px, env(safe-area-inset-bottom)); border-radius:30px; background:var(--ms-vidro); box-shadow:0 4px 18px rgba(0,0,0,.1), inset 0 0 0 .5px rgba(127,127,127,.22); }
${BARRA} .tab { position:relative; min-height:52px; margin:4px 0; border-radius:26px; color:var(--fg); -webkit-tap-highlight-color:transparent; } ${BARRA} .tab[aria-current="page"] { background:rgba(120,120,128,.15); color:var(--ms-tinta); }
${BARRA} .tab .label { font-size:10px; font-weight:600; letter-spacing:-.15px; }
${BARRA} .tab .label { font-size:0; letter-spacing:0; } ${BARRA} .tab .label::after { font-size:11px; font-weight:600; letter-spacing:-.1px; } ${[["hoje", "Hoje"], ["decks", "Decks"], ["treino", "Treino"], ["criar", "Criar"], ["cartoes", "Cartões"], ["progresso", "Progresso"], ["mais", "Mais"]].map(([id, t]) => `${BARRA} .tab[data-ms="${id}"] .label::after { content:"${t}"; }`).join(" ")} html.ms-com-treino[data-layout="phone"] nav.tab-bar .tab[data-ms="cartoes"] { display:none; }
${BARRA} .tab.sync { display:none; } ${BARRA}::after { content:""; position:absolute; inset:auto 0 100%; height:22px; background:linear-gradient(transparent, var(--ms-fundo)); pointer-events:none; }
html.ms-aba-aberta .app > .main { display:none; } html[data-ms-aba][data-layout="phone"] nav.tab-bar .tab[aria-current="page"] { background:none; color:var(--fg); } ${["mais", "decks", "treino", "progresso", "criar"].map((x) => `html.ms-on[data-ms-aba="${x}"][data-layout="phone"] nav.tab-bar .tab[data-ms="${x}"]`).join(", ")}, html.ms-com-treino:not([data-ms-aba])[data-layout="phone"] nav.tab-bar:has(.tab[data-ms="cartoes"][aria-current="page"]) .tab[data-ms="mais"] { background:rgba(120,120,128,.15); color:var(--ms-tinta); }

/* Mais e Baralhos */
.ms-aba { flex:1; min-height:0; overflow-y:auto; overscroll-behavior:contain; padding:max(12px, env(safe-area-inset-top)) 16px 28px; -webkit-user-select:none; user-select:none; }
.ms-aba > * { max-width:30rem; margin-left:auto; margin-right:auto; } .ms-aba .ms-cab { margin:4px auto 14px; padding:0 4px; gap:12px; } .ms-aba .ms-cab h1 { flex:1; } .ms-aba .ms-cab h1:focus { outline:none; } .ms-aba .pe-hd { margin:22px auto 8px; padding:0 4px; } .ms-aba > .ms-link { display:block; }
.ms-aba .pe-rw { min-height:60px; } .ms-aba .pe-rw.tr-materia { min-height:52px; margin-bottom:12px; } .ms-aba .pe-rw:active { opacity:.55; } .pe .ms-perigo { color:var(--pe-ruim); } .ms-perigo .ms-ic { background:var(--pe-ruimf); color:var(--pe-ruim); }
.pe .ms-desfaz { margin-top:12px; } .ms-desfaz { display:flex; align-items:center; justify-content:space-between; gap:12px; } .pe .ms-desfaz button { color:var(--pe-tinta); font-weight:650; padding:0 6px; }

/* estudo */
html.ms-estudo.ms-on:not(.ms-lista) .app, html.ms-on .ms-veu { background:linear-gradient(var(--ms-topo), var(--ms-cartao, var(--canvas)) 70px); } html.ms-estudo .reviewer, html.ms-estudo .reviewer-bar.ms-tem { background:none; }
html.ms-estudo[data-layout="phone"] .mobile-header { display:none; } html.ms-estudo .cm-faixa { order:0; border-radius:0; }
html.ms-trocando .main { visibility:hidden; } html.ms-trocando .app { background:var(--canvas); } html.ms-trocando nav.tab-bar, html.ms-trocando .mobile-header { visibility:hidden; }
.ms-veu { display:none; position:fixed; inset:0; z-index:800; flex-direction:column; pointer-events:none; } html.ms-trocando .ms-veu:not(.ms-sem) { display:flex; } .ms-veu .ms-rd { background:var(--pe-cinza); opacity:.6; } .pe.ms-veu .ms-rd { box-shadow:none; }
.ms-veu-meio { flex:1; display:flex; flex-direction:column; justify-content:center; gap:14px; padding:0 28px; } .ms-veu-meio i { display:block; height:18px; border-radius:9px; background:var(--pe-cinza); } .ms-veu-meio i:last-child { width:58%; } .ms-veu-pe { height:58px; border-radius:29px; margin:8px max(14px, env(safe-area-inset-right)) max(20px, env(safe-area-inset-bottom)) max(14px, env(safe-area-inset-left)); background:var(--pe-cor); opacity:.35; }
@media (prefers-reduced-motion:no-preference) { .ms-veu-meio { animation:ms-pulsa 1.1s ease-in-out infinite alternate; } @keyframes ms-pulsa { to { opacity:.45; } } }
.ms-cima { display:flex; align-items:center; gap:10px; padding:max(8px, env(safe-area-inset-top)) max(14px, env(safe-area-inset-right)) 8px max(14px, env(safe-area-inset-left)); -webkit-user-select:none; user-select:none; order:-1; }
.ms-meio { flex:1; min-width:0; } .ms-pr { height:6px; border-radius:3px; background:var(--pe-cinza); overflow:hidden; } .ms-pr i { display:block; height:100%; border-radius:3px; background:var(--pe-barra); transition:width .3s; }
.pe .ms-conta { display:flex; justify-content:center; gap:.3em; margin-top:5px; font-size:.78rem; white-space:nowrap; } .ms-conta span { overflow:hidden; text-overflow:ellipsis; } .ms-conta b { flex:none; font-weight:500; }
.reviewer-bar.ms-tem { display:block !important; min-height:0; border-top:0 !important; padding:8px max(14px, env(safe-area-inset-right)) max(20px, env(safe-area-inset-bottom)) max(14px, env(safe-area-inset-left)) !important; } .reviewer-bar.ms-tem::before { display:none !important; } .reviewer-bar.ms-tem[hidden] { display:none !important; }
.reviewer-bar.ms-tem > .side, .reviewer-bar.ms-tem > .middle { display:none !important; }
.ms-acoes { display:grid; gap:10px; max-width:34rem; margin:0 auto; } .ms-acoes[data-botoes="2"] { grid-template-columns:1fr 1fr; } .ms-acoes[data-botoes="4"] { grid-template-columns:repeat(4, 1fr); gap:7px; }
.ms-leg { font-size:.76rem; line-height:1.2; font-weight:600; text-align:center; color:var(--pe-sec); padding-bottom:4px; border-bottom:2px solid var(--pe-ruim); } .ms-leg.tres { grid-column:span 3; border-color:var(--pe-ok); }
.pe.ms-acoes .pe-bt { min-height:58px; border-radius:29px; line-height:1.15; transition:opacity .15s; } .ms-acoes[data-botoes="4"] .pe-bt { padding:6px 4px; font-size:.95rem; border-radius:22px; }
.pe.ms-acoes .pe-bt small { color:inherit; font-weight:500; font-size:.76rem; margin-top:2px; } .pe .pe-bt.ok { --pe-bg:var(--pe-okf); color:var(--pe-ok); } .pe .pe-bt.dif { --pe-bg:var(--ms-diff); color:var(--ms-dif); } .pe .pe-bt.fac { --pe-bg:var(--ms-facf); color:var(--ms-fac); } .pe .pe-bt.ms-apaga { opacity:.28; }
.ms-ic { width:32px; height:32px; border-radius:9px; display:grid; place-items:center; background:var(--pe-suave); color:var(--pe-tinta); flex:none; } .ms-ic svg { width:1.15rem; height:1.15rem; }

/* fim e ajustes: telas inteiras */
dialog.ms-fim, dialog.ms-pagina { position:fixed; inset:0; width:100%; height:100%; max-width:none; max-height:none; margin:0; border:0; padding:max(16px, env(safe-area-inset-top)) max(16px, env(safe-area-inset-right)) max(20px, env(safe-area-inset-bottom)) max(16px, env(safe-area-inset-left)); background:var(--pe-fundo); color:var(--pe-txt); overflow:auto; overscroll-behavior:contain; }
dialog.ms-fim[open] { display:flex; flex-direction:column; align-items:center; } .ms-fim-meio { margin:auto 0; width:100%; max-width:30rem; text-align:center; padding:10px 0; } .ms-fim h1 { font-size:2rem; font-weight:750; margin:16px 0 4px; } .ms-fim h1:focus, .ms-pagina h1:focus { outline:none; } .ms-fim p { color:var(--pe-sec); } .ms-fim .pe-ls { margin-top:22px; text-align:left; }
.ms-ok.grande { width:84px; height:84px; margin:0 auto; } .ms-ok.grande svg { width:42px; height:42px; } .ms-fim-pe { width:100%; max-width:30rem; display:grid; gap:10px; }
.ms-pagina > * { max-width:30rem; margin-left:auto; margin-right:auto; } .ms-pagina .ms-cab { margin:0 auto 12px; justify-content:flex-start; gap:12px; } .ms-pagina .pe-hd { margin:24px auto 8px; padding:0 4px; } .ms-pagina p.pe-ft { margin:8px auto 0 !important; padding:0 14px; } .ms-pagina > .pe-bt { display:block; margin-top:12px; }
.pe select { font:inherit; font-size:16px; color:var(--pe-sec); background:none; border:0; min-height:44px; min-width:56px; max-width:60%; text-align:right; text-align-last:right; padding:0 4px; -webkit-appearance:none; appearance:none; box-shadow:none; } .pe select:focus-visible, .pe input[type=checkbox]:focus-visible { outline:3px solid var(--pe-tinta); outline-offset:2px; border-radius:8px; }
.pe .ms-volta-as { margin:-4px 0 14px; }
.ms-fichas { display:grid; grid-template-columns:repeat(4, 1fr); gap:8px; margin:12px 0; } .pe .ms-fichas button { min-height:44px; border-radius:22px; --pe-bg:var(--pe-cinza); font-weight:600; } .pe .ms-fichas button[aria-pressed=true] { --pe-bg:var(--pe-cor); color:var(--pe-sobre); }
.ms-passo { display:flex; align-items:center; gap:4px; } .pe .ms-passo button { width:44px; height:44px; border-radius:50%; --pe-bg:var(--pe-cinza); font-size:1.3rem; line-height:1; } .pe .ms-passo input[type=number] { width:4.4rem; text-align:center; background:none; padding:0; -moz-appearance:textfield; } .ms-passo input::-webkit-inner-spin-button { -webkit-appearance:none; margin:0; }
.ms-semana { display:flex; justify-content:space-between; gap:1px; padding:4px 9px 14px; } @media (max-width:359px) { ${BARRA} { padding-left:6px; padding-right:6px; } ${BARRA}::before { left:4px; right:4px; } ${BARRA} .tab .label::after { font-size:10px; } .ms-semana { flex-wrap:wrap; justify-content:flex-start; gap:8px 14px; padding:4px 14px 14px; } .pe .ms-semana button { flex:none; width:44px; } } .pe .ms-semana button { width:44px; height:44px; min-width:0; flex:0 1 44px; border-radius:50%; --pe-bg:var(--pe-cinza); font-weight:600; } .pe .ms-semana [aria-pressed=true] { --pe-bg:var(--pe-cor); color:var(--pe-sobre); }
.pe .ms-chave { appearance:none; -webkit-appearance:none; position:relative; width:52px; height:44px; margin:0; flex:none; background:none; border:0; box-shadow:none; }
.pe .ms-chave::before { content:""; position:absolute; inset:6px 0 7px; border-radius:16px; background:var(--pe-cinza); transition:background .2s; } .pe .ms-chave:checked::before { background:#34C759; }
.pe .ms-chave::after { content:""; position:absolute; left:2px; top:8px; width:27px; height:27px; border-radius:50%; background:#fff; box-shadow:0 1px 4px rgba(0,0,0,.25); transition:transform .2s; } .pe .ms-chave:checked::after { transform:translateX(21px); }
.pe .ms-ligar { --pe-bg:var(--pe-suave); color:var(--pe-tinta); font-weight:650; border-radius:22px; padding:0 18px; flex:none; }
.pe .ms-doisbt { margin:0; width:9.5rem; flex:none; } .ms-pagina .pe-rw[hidden] { display:none; }
/* primeiro uso: uma pergunta por tela, com os botões embaixo */
dialog.ms-inicio[open] { display:flex; flex-direction:column; } .ms-inicio > * { width:100%; }
.ms-in-topo { display:flex; align-items:center; justify-content:space-between; margin-bottom:18px; } .ms-vago { width:44px; height:44px; } .ms-in-passos { display:flex; gap:6px; } .ms-in-passos i { width:34px; height:5px; border-radius:3px; background:var(--pe-cinza); } .ms-in-passos .feito { background:var(--pe-barra); }
.ms-in-meio { flex:1 0 auto; } .ms-in-meio h1, .ms-vazio h1 { font-size:1.8rem; font-weight:750; letter-spacing:-.4px; line-height:1.15; margin:0 4px 6px; } .ms-in-nota { color:var(--pe-sec); margin:0 4px 20px !important; text-wrap:balance; } .ms-vazio h1 { margin:0; } .ms-vazio .ms-cab { margin-bottom:4px; }
.ms-in-meio button.pe-rw, .ms-in-meio label.pe-rw, .ms-vazio .pe-rw { min-height:66px; } .pe .ms-in-meio [aria-pressed=true] { --pe-bg:var(--pe-suave); } .ms-in-meio b { font-weight:650; } .ms-resumo .pe-v { font-weight:550; }
.ms-in-pe { display:grid; gap:4px; padding-top:16px; } .ms-in-pe .ms-link { margin-top:0; }
.ms-data { position:relative; } .ms-data > span { position:absolute; inset:0; display:none; place-items:center; pointer-events:none; color:var(--pe-tinta); font-weight:600; } .pe .ms-data input { min-width:7.5rem; } .ms-data.vazia:not(:focus-within) > span { display:grid; } .ms-data.vazia:not(:focus-within) input { color:transparent; }
.ms-vazio .pe-rw small { font-weight:400; }
@media (prefers-reduced-motion:no-preference) { .ms-in-meio[data-lado="1"] { animation:ms-passa .26s cubic-bezier(.32,.72,0,1); } .ms-in-meio[data-lado="-1"] { animation:ms-passa .26s cubic-bezier(.32,.72,0,1); --de:-28px; } @keyframes ms-passa { from { transform:translateX(var(--de, 28px)); opacity:0; } } }
@media (prefers-reduced-motion:no-preference) { dialog.ms-pagina[open] { animation:ms-lado .34s cubic-bezier(.32,.72,0,1); } dialog.ms-fim[open] { animation:pe-sobe .34s cubic-bezier(.32,.72,0,1); } @keyframes ms-lado { from { transform:translateX(60%); opacity:.3; } } }
`;
