/*
 * Criar rápido: estilo. Licença: GNU AGPL v3 ou posterior, a mesma do Anki.
 * As peças comuns (.pe) estão em comum.js; aqui, só o que estas telas têm de próprio.
 */
const T = "dialog.cr-tela", F = "dialog.cr-folha";
export const CSS_CRIAR = `
.pe { --cr-marca:#FFE680; --cr-letra:#1C1500; } .night-mode .pe { --cr-marca:#6B5700; --cr-letra:#fff; }
${T} { position:fixed; inset:0; width:100%; height:100%; max-width:none; max-height:none; margin:0; border:0; padding:max(12px, env(safe-area-inset-top)) max(16px, env(safe-area-inset-right)) 0 max(16px, env(safe-area-inset-left)); background:linear-gradient(var(--cr-topo, #fff), var(--pe-fundo) 84px); overflow:auto; overscroll-behavior:contain; }
.night-mode ${T} { --cr-topo:#000; } ${T}[open] { display:flex; flex-direction:column; } ${T} > * { width:100%; max-width:30rem; margin-left:auto; margin-right:auto; flex:none; }
.cr-cab { display:grid; gap:14px; margin-bottom:10px; } .cr-cab h1 { font-size:2rem; font-weight:750; letter-spacing:-.4px; line-height:1.12; margin:0 4px; overflow-wrap:anywhere; } .cr-cab h1:focus { outline:none; }
.pe .cr-rd { width:44px; height:44px; border-radius:50%; display:grid; place-items:center; --pe-bg:var(--pe-cel); --pe-sombra:0 2px 10px rgba(0,0,0,.09); } .pe .cr-rd:active { opacity:.6; }
${T} > p.pe-ft { margin:8px auto 0 !important; padding:0 14px; } ${T} .pe-hd { margin:24px auto 8px; padding:0 4px; } ${T} > .pe-aviso, ${T} > .pe-bt { margin-top:12px; } ${T} > .pe-bt { width:100%; }
.cr-sub { margin:-4px auto 14px !important; padding:0 4px; } .pe .cr-sub.pe-s, .cr-sub .pe-s { font-size:.95rem; } .cr-linha { display:flex; align-items:center; justify-content:space-between; gap:12px; }
.pe .cr-diz { margin:-6px 4px 14px; font-size:.95rem; } .cr-junto { margin-top:12px; } .cr-forte { font-weight:600; margin-bottom:4px !important; } .pe .cr-antes { margin:0 0 12px; }
/* rodapé fixo, com o botão principal */
.cr-pe { position:sticky; bottom:0; z-index:2; margin-top:auto; display:grid; gap:10px; padding:26px 0 max(20px, env(safe-area-inset-bottom)); background:linear-gradient(transparent, var(--pe-fundo) 26px); pointer-events:none; } .cr-pe > * { pointer-events:auto; } .pe .cr-pe .pe-bt { min-height:54px; border-radius:27px; }
/* apagado, mas legível: é ele que diz o que falta */ .pe .cr-pe .pe-bt:disabled { opacity:1; --pe-bg:color-mix(in srgb, var(--pe-txt) 11%, var(--pe-fundo)); color:var(--pe-sec); } .pe .cr-pe .pe-bt.q { --pe-bg:color-mix(in srgb, var(--pe-txt) 11%, var(--pe-fundo)); }
/* campos */
.pe .cr-tx { display:block; width:100%; margin:0; font:inherit; font-size:max(16px, 1rem); line-height:1.45; color:var(--pe-txt); background:var(--pe-cel); border:.5px solid var(--pe-linha); border-radius:22px; padding:14px 16px; resize:none; -webkit-appearance:none; appearance:none; box-shadow:none; overflow-wrap:anywhere; -webkit-user-select:text; user-select:text; }
.pe .cr-tx::placeholder, .pe .cr-in::placeholder { color:var(--pe-sec); opacity:1; } .pe .cr-tx:focus-visible, .pe .cr-in:focus-visible { outline:2.5px solid var(--pe-barra); outline-offset:0; }
.pe input[type=text].cr-in { flex:1; min-width:0; background:none; text-align:right; padding:0 4px; color:var(--pe-sec); border-radius:8px; text-overflow:ellipsis; } .pe input[type=text].cr-in:focus { color:var(--pe-txt); } .pe .cr-in::-webkit-calendar-picker-indicator { display:none !important; }
.cr-rot { display:block; font-size:.9rem; color:var(--pe-sec); margin:12px 0 0; } .cr-rot .cr-tx { margin-top:6px; } ${F} .cr-tx { border-radius:18px; } .cr-rot + .pe-sg { margin-top:12px; }
.cr-acao { display:flex; justify-content:center; margin-top:8px; } .cr-acao:empty { display:none; } .cr-acao .ms-link { margin:0; width:auto; padding:0 16px; }
.cr-falta { box-shadow:inset 0 0 0 1.5px var(--pe-ruim); } .pe .cr-erro { color:var(--pe-ruim); font-weight:550; } .cr-erro:empty { display:none; }
.cr-aviso { display:flex; gap:11px; align-items:flex-start; border-radius:20px; padding:13px 16px; } .cr-aviso .ms-i { color:var(--pe-tinta); margin-top:1px; } .cr-aviso .ms-i svg { width:1.3rem; height:1.3rem; } .pe .cr-aviso .cr-inline { width:auto; margin:-12px 0; padding:0 4px; text-decoration:underline; }
/* revisar */
.cr-rv { position:relative; display:flex; align-items:stretch; } .cr-rv + .cr-rv { border-top:.5px solid var(--pe-linha); }
.pe .cr-ck { flex:1; min-width:0; display:flex; align-items:flex-start; gap:12px; padding:14px 0 14px 14px; text-align:left; } .cr-lista:not(.cr-grande) .cr-ck[aria-checked=false] > .pe-g { opacity:.62; } .cr-ck > .pe-g { transition:opacity .15s; }
.pe .cr-ed { flex:none; min-width:78px; padding:0 14px; color:var(--pe-tinta); font-weight:550; font-size:.95rem; text-align:right; } .pe .cr-ed:active, .pe .cr-ck:active { opacity:.6; }
.cr-selo { display:inline-block; border-radius:9px; padding:3px 9px; font-size:.78rem; font-weight:650; background:var(--pe-cinza); color:var(--pe-sec); margin:0 6px 6px 0; } .cr-selo.mal { background:var(--pe-ruimf); color:var(--pe-ruim); } .cr-selo.am { background:var(--pe-suave); color:var(--pe-tinta); }
.cr-txt { display:block; line-height:1.42; white-space:pre-line; } .cr-ck small { margin-top:5px; } .cr-resp { display:block; color:var(--pe-sec); margin-top:3px; white-space:pre-line; }
.pe mark { background:var(--cr-marca); color:var(--cr-letra); border-radius:5px; padding:1px 4px; margin:0 -1px; -webkit-box-decoration-break:clone; box-decoration-break:clone; } .pe mark.ok { background:var(--pe-okf); color:var(--pe-ok); } .pe mark.no { background:var(--pe-ruimf); color:var(--pe-ruim); }
.pe .cr-todos { width:auto; flex:none; margin:0; padding:0 4px; } .pe .cr-apagar { margin:16px auto 6px; color:var(--pe-ruim); } ${T} > .pe-aviso + .pe-ls { margin-top:12px; }
.pe .cr-op { align-items:flex-start; padding:14px 16px; } .pe .cr-op[aria-checked=true] { --pe-bg:var(--pe-suave); }
/* editar */
.cr-palavras { padding:10px 12px !important; line-height:1.3; } .pe .cr-palavras button { min-height:44px; min-width:24px; padding:0 5px; margin:1px 0; border-radius:12px; font-size:1.06rem; } .pe .cr-palavras [aria-pressed=true] { --pe-bg:var(--pe-cor); color:var(--pe-sobre); font-weight:700; padding:0 7px; margin:1px 1px; }
${F} .cr-link { margin-top:2px; } ${F} .pe-sg { margin-bottom:12px; } .pe.cr-folha .pe-sg button { flex:1 1 auto; padding:0 6px; font-size:.88rem; white-space:nowrap; } ${F} .pe-aviso + .pe-aviso { margin-top:0; }
/* com ajuda da IA */
${T} > .cr-passo { display:flex; gap:14px; align-items:flex-start; margin-top:12px; } .cr-num { width:30px; height:30px; border-radius:50%; background:var(--pe-cor); color:var(--pe-sobre); font-weight:750; display:grid; place-items:center; flex:none; } .cr-passo .pe-bt { margin-top:12px; } .cr-passo .cr-tx { margin-top:12px; border-radius:16px; background:var(--pe-cinza); border:0; padding:11px 13px; }
.pe a.cr-elo { display:grid; place-items:center; text-decoration:none; background:var(--pe-cinza); } .pe a.cr-elo:focus-visible { outline:3px solid var(--pe-tinta); outline-offset:2px; }
/* fim */
.cr-fim { text-align:center; padding:26px 12px 22px; } .cr-ok { width:84px; height:84px; border-radius:50%; margin:0 auto 18px; display:grid; place-items:center; background:var(--pe-cor); color:var(--pe-sobre); } .cr-ok .ms-i svg { width:42px; height:42px; stroke-width:2.8; } .cr-fim p { color:var(--pe-sec); text-wrap:balance; }
/* imagem */
.pe .cr-foto { padding:10px; } .cr-quadro { position:relative; line-height:0; cursor:crosshair; touch-action:pan-y; -webkit-user-select:none; user-select:none; -webkit-touch-callout:none; } .cr-quadro img { display:block; width:100%; height:auto; background:#fff; border-radius:14px; pointer-events:none; }
.cr-parte { position:absolute; touch-action:none; container-type:size; } .cr-parte.sim { container-type:normal; } .pe .cr-parte .cr-miolo { position:absolute; inset:0; width:100%; min-height:0; border-radius:6px; --pe-bg:#FFCC00; color:#1C1500; font-weight:750; font-size:min(.95rem, 82cqh); line-height:1; overflow:hidden; cursor:move; } .cr-parte::before { content:""; position:absolute; inset:-8px; }
.cr-parte.sim { z-index:1; } .pe .cr-parte.sim .cr-miolo { --pe-sombra:0 0 0 2.5px #1C1500, 0 0 0 4.5px #fff; opacity:.86; } .pe .cr-tira { position:absolute; top:-35px; left:-35px; width:44px; height:44px; font-size:.8rem; line-height:1; color:#fff; } .cr-tira::before { content:""; position:absolute; inset:10px; border-radius:50%; background:#B3140B; z-index:-1; box-shadow:0 0 0 2px #fff; }
.cr-puxa { position:absolute; right:-35px; bottom:-35px; width:44px; height:44px; cursor:nwse-resize; } .cr-puxa::before { content:""; position:absolute; inset:13px; border-radius:50%; background:#fff; box-shadow:0 0 0 2.5px #1C1500; } .cr-modo .pe-sg { width:11rem; margin:0; flex:none; }
/* o artigo, no estudo */
.pe .cr-artigo { font-size:1.03rem; line-height:1.5; -webkit-user-select:text; user-select:text; } .cr-artigo p + p { margin-top:11px; } .cr-duas { display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden; }
/* o que vem do Modo simples, para quando ele está desligado */
.cr-tela .ms-i, .cr-folha .ms-i { display:inline-grid; place-items:center; flex:none; } .cr-tela .ms-i svg, .cr-folha .ms-i svg { width:1.4rem; height:1.4rem; fill:none; stroke:currentColor; stroke-width:1.9; stroke-linecap:round; stroke-linejoin:round; } .cr-tela .cr-ok .ms-i svg { width:42px; height:42px; stroke-width:2.8; } .cr-tela .pe-rw > select + .ms-i { color:var(--pe-sec); margin-left:-6px; } .cr-tela .pe-rw > select + .ms-i svg { width:1.05rem; height:1.05rem; }
.cr-folha .ms-ic { width:32px; height:32px; border-radius:9px; display:grid; place-items:center; background:var(--pe-suave); color:var(--pe-tinta); flex:none; } .cr-folha .ms-ic svg { width:1.15rem; height:1.15rem; } .pe.cr-tela .ms-link, .pe.cr-folha .ms-link { color:var(--pe-tinta); font-weight:550; font-size:.95rem; } .pe.cr-folha .ms-link { width:100%; } .pe.cr-tela .pe-bt.ms-menor { min-height:44px; font-size:.95rem; }
.cr-tela select { font:inherit; font-size:16px; color:var(--pe-sec); background:none; border:0; min-height:44px; max-width:62%; text-align:right; text-align-last:right; padding:0 4px; -webkit-appearance:none; appearance:none; box-shadow:none; }
.pe.cr-tela .ms-chave, .pe.cr-folha .ms-chave { appearance:none; -webkit-appearance:none; position:relative; width:52px; height:44px; margin:0; flex:none; background:none; border:0; box-shadow:none; }
.pe.cr-tela .ms-chave::before, .pe.cr-folha .ms-chave::before { content:""; position:absolute; inset:6px 0 7px; border-radius:16px; background:var(--pe-cinza); transition:background .2s; } .pe.cr-tela .ms-chave:checked::before, .pe.cr-folha .ms-chave:checked::before { background:#34C759; }
.pe.cr-tela .ms-chave::after, .pe.cr-folha .ms-chave::after { content:""; position:absolute; left:2px; top:8px; width:27px; height:27px; border-radius:50%; background:#fff; box-shadow:0 1px 4px rgba(0,0,0,.25); transition:transform .2s; } .pe.cr-tela .ms-chave:checked::after, .pe.cr-folha .ms-chave:checked::after { transform:translateX(21px); }
@media (prefers-reduced-motion:no-preference) { ${T}[open] { animation:cr-lado .32s cubic-bezier(.32,.72,0,1); } @keyframes cr-lado { from { transform:translateX(60%); opacity:.3; } } }
`;
