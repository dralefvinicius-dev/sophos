/*
 * Baralhos em grupo: estilo. Licença: GNU AGPL v3 ou posterior, a mesma do Anki.
 * A tela inteira, os campos e o rodapé são os de Criar rápido (criar-estilo.js).
 */
const T = "dialog.gr-tela", F = "dialog.gr-folha";
export const CSS_GRUPO = `
.gr-tela .ms-ic, .gr-folha .ms-ic { width:32px; height:32px; border-radius:9px; display:grid; place-items:center; background:var(--pe-suave); color:var(--pe-tinta); flex:none; } .gr-tela .ms-ic svg, .gr-folha .ms-ic svg { width:1.15rem; height:1.15rem; }
.gr-tela .ms-perigo .ms-ic, .gr-folha .ms-perigo .ms-ic { background:var(--pe-ruimf); color:var(--pe-ruim); } .pe.gr-tela .ms-perigo, .pe.gr-folha .ms-perigo { color:var(--pe-ruim); }
.gr-tela .pe-rw, .gr-folha .pe-rw { min-height:60px; } ${T} > .pe-ls + .pe-pilha { margin-top:22px; } ${T} > .pe-pilha { flex:none; } .pe.gr-tela .pe-pilha .pe-bt { min-height:54px; border-radius:27px; }
.gr-tela .pe-rw:is(button):active, .gr-folha .pe-rw:is(button):active { opacity:.55; } .pe .gr-meio { text-align:center; text-wrap:balance; margin-top:14px !important; }
.pe-pd.gr-nova { background:var(--pe-cor); color:var(--pe-sobre); } .gr-vazio { padding:18px 16px; }
.gr-tela .pe-rw > select + .ms-i { color:var(--pe-sec); margin-left:-6px; } .gr-tela .pe-rw > select + .ms-i svg { width:1.05rem; height:1.05rem; }
.pe .gr-campo { flex:1; min-width:0; } .gr-tela label.pe-rw > span:first-child { flex:none; max-width:52%; }
.gr-tela label.pe-rw > select { text-overflow:ellipsis; } .gr-tela .pe-ls > .cr-falta { box-shadow:none; } .gr-tela .cr-falta > span:first-child { color:var(--pe-ruim); }
.pe .gr-link { display:flex; align-items:center; gap:10px; background:var(--pe-cinza); border-radius:18px; min-height:52px; padding:8px 16px; font-size:.95rem; -webkit-user-select:all; user-select:all; } .gr-link > span:last-child { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.pe .pe-bt.gr-ic { display:flex; align-items:center; justify-content:center; gap:9px; }
.pe .gr-amostra { margin-top:12px; } .gr-amostra:first-of-type { margin-top:0; } .gr-amostra b, .gr-muda b { display:block; font-weight:650; } .gr-amostra, .gr-como, .gr-qual, .gr-tela h1, .gr-folha .cr-duas { overflow-wrap:anywhere; } .gr-amostra p + p, .gr-amostra b + p { margin-top:4px; }
.pe .gr-muda { margin-top:12px; overflow-wrap:anywhere; } .gr-muda .cr-selo { margin-bottom:8px; } .cr-selo.ok { background:var(--pe-okf); color:var(--pe-ok); } .gr-muda p + p, .gr-muda p + small { margin-top:5px; } .gr-muda p.pe-s { font-size:.95rem; }
.pe del { color:var(--pe-ruim); text-decoration:line-through; text-decoration-thickness:1.5px; } .pe ins { text-decoration:none; font-weight:650; background:var(--cr-marca); color:var(--cr-letra); border-radius:5px; padding:1px 4px; margin:0 -1px; -webkit-box-decoration-break:clone; box-decoration-break:clone; }
.pe .gr-qual { display:flex; gap:14px; align-items:flex-start; width:100%; padding:16px; text-align:left; border-radius:0; } .pe .gr-qual + .gr-qual { border-top:.5px solid var(--pe-linha) !important; } .gr-qual b { display:block; font-weight:650; } .gr-qual[aria-checked=true] { --pe-bg:var(--pe-suave); } .gr-qual[aria-checked=true] > .pe-ck::before { content:"✓"; }
.gr-passo { display:flex; flex-direction:column; align-items:center; gap:16px; padding:14px 4px 6px; text-align:center; } .gr-passo .pe-pb { width:100%; height:8px; border-radius:4px; margin:0; } .gr-passo .pe-pb i { transition:width .25s; border-radius:4px; }
${F} .pe-ls + .pe-aviso { margin-top:12px; } ${F} .gr-como p { margin-top:3px; } .pe .gr-lados { display:flex; gap:10px; align-items:flex-start; border-radius:20px; } .gr-lados .ms-i { color:var(--pe-tinta); }
${T} > .gr-lados { margin-top:14px; } ${T} > .gr-topo { margin-top:0; }
`;
