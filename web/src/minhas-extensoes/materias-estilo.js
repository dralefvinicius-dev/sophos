/*
 * Matérias e decks: estilo. Licença: GNU AGPL v3 ou posterior, a mesma do Anki.
 * As cores e as peças (.pe, .ms) são as do resto do Sophos.
 */
export const CSS_MATERIAS = `
.mt-marca { display:flex; align-items:center; gap:10px; min-height:44px; } .mt-marca img { width:40px; height:40px; border-radius:11px; flex:none; } .mt-marca b { flex:1; min-width:0; font-size:1.18rem; font-weight:700; letter-spacing:-.35px; }
.pe .mt-area { display:grid; place-items:center; min-width:0; max-width:45%; flex:none; } .mt-area span { max-width:100%; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; background:var(--pe-suave); color:var(--pe-tinta); border-radius:14px; padding:5px 12px; font-size:.88rem; font-weight:600; }
.mt-ola > div, .mt-cab > div { flex:1; min-width:0; } .mt-ola h1, .mt-cab h1 { overflow-wrap:anywhere; text-wrap:balance; } .pe .mt-ola small, .pe .mt-cab small { font-size:.9rem; margin-top:2px; } .ms-cab.mt-ola { margin:4px 4px 2px; gap:12px; }
.pe .mt-tres { display:grid; grid-template-columns:repeat(3, 1fr); padding:0; overflow:hidden; } .pe .mt-tres.dois { grid-template-columns:1fr 1fr; } .pe .mt-tres button { min-width:0; text-align:center; padding:12px 4px 13px; border-radius:0; } .pe .mt-tres button + button { box-shadow:inset .5px 0 0 var(--pe-linha) !important; }
.mt-tres b { display:block; font-size:2.1rem; line-height:1.1; font-weight:760; letter-spacing:-1px; } .pe .mt-tres small { font-size:.88rem; } .mt-tres .mt-v { color:var(--ms-apr); } .mt-tres .mt-n { color:var(--ms-novo); } .mt-tres .mt-s { color:var(--ms-tinta); }
.mt-botoes { display:flex; flex-direction:column; gap:10px; } .mt-botoes:empty { display:none; } .mt-botoes .pe-bt { flex:none; } .pe .mt-volta { margin:-2px 4px 0; }
.ms-baralhos.mt-baixo { gap:12px; } .ms-baralhos.mt-baixo .ms-copia { margin-top:0; } .ms-baralhos.mt-baixo > .pe-bt { flex:none; }
.pe .pe-bt.mt-suave { --pe-bg:var(--pe-suave); color:var(--pe-tinta); }
.mt-vez header { display:flex; align-items:center; justify-content:space-between; margin:-12px 0 -4px; color:var(--pe-sec); font-size:.88rem; } .pe .mt-vez header button { color:var(--pe-tinta); font-weight:600; font-size:.95rem; padding:0 4px; }
.mt-vez h2 { margin:0 0 2px; font-size:1.25rem; font-weight:700; line-height:1.2; letter-spacing:-.3px; overflow-wrap:anywhere; } .mt-vez .ms-pb { height:6px; margin:10px 0 5px; } .pe .mt-vez .pe-bt { margin-top:12px; }
.ms-aba .mt-cab { align-items:flex-start; } .pe .mt-ger { color:var(--pe-tinta); font-weight:500; padding:0 4px; flex:none; } .mt-venc { flex:none; color:var(--ms-apr); font-size:.86rem; text-align:right; }
.ms-aba .mt-materia { padding-top:14px; padding-bottom:14px; } .mt-materia b { font-size:1.12rem; font-weight:650; } .mt-materia .ms-pb { margin:8px 0 4px; }
.pe .mt-volta-a { display:flex; align-items:center; gap:2px; color:var(--pe-tinta); padding-right:12px; margin-top:-6px; max-width:100%; } .ms-aba > .mt-volta-a { margin-left:max(-6px, calc((100% - 30rem) / 2)); margin-right:0; } .mt-volta-a span:last-child { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; } .mt-volta-a svg { width:1.25rem; height:1.25rem; }
.ms-aba > .pe-bt { display:block; } .pe .mt-hoje { margin:8px auto 12px !important; padding:0 4px; } .pe-hd > small { font-weight:400; font-size:.88rem; }
.ms-aba .mt-cartoes .pe-rw { min-height:54px; content-visibility:auto; contain-intrinsic-size:auto 62px; } .mt-campo { display:block; margin-top:12px; } .mt-campo small { margin:0 4px 5px; } .night-mode .mt-folha .mt-campo input { background:var(--pe-cel); }
.mt-lado + .mt-lado { margin-top:10px; } .pe .mt-lado p { margin-top:4px; white-space:pre-line; overflow-wrap:anywhere; } .mt-lado .mt-r { font-weight:600; } .mt-folha .pe-hd:first-of-type { margin-top:4px; }
`;
