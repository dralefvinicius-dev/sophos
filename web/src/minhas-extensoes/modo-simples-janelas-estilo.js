/*
 * Modo simples: o estilo das janelas e dos avisos do Anki no telefone.
 * Licença: GNU AGPL v3 ou posterior, a mesma do Anki.
 *
 * CSS_JANELAS vale na página do app; CSS_PAGINA entra em cada página aberta numa janela
 * (Criar, Progresso, opções do baralho, importação). Só aparência: tirar o estilo devolve tudo.
 */
const T = 'html.ms-on[data-layout="phone"]';

/** As cores do app nos nomes que as telas do Anki já usam. */
const CORES = `--button-primary-bg:#FFCC00; --button-primary-gradient-start:#FFCC00; --button-primary-gradient-end:#FFCC00; --button-primary-disabled:#FFE680; --border-focus:#B07D00; --fg-link:#855700; --selected-bg:#FFE99A; --selected-fg:#1C1500;`;
const CORES_ESCURAS = `--button-primary-bg:#FFD60A; --button-primary-gradient-start:#FFD60A; --button-primary-gradient-end:#FFD60A; --button-primary-disabled:#5C4E0A; --border-focus:#FFD60A; --fg-link:#FFD60A; --selected-bg:#4A3F0C; --selected-fg:#fff;`;

export const CSS_JANELAS = `
${T} { ${CORES} } ${T}.night-mode { ${CORES_ESCURAS} }
@keyframes ms-aparece { to { opacity:1; } } ${T} .window-body > iframe:not([data-sophos]), ${T} .browser .editor iframe:not([data-sophos]) { opacity:0; animation:ms-aparece 0s 1.5s forwards; }
${T} .btn-primary { color:#1C1500; }

/* janelas das abas: título grande e fundo igual ao da tela Hoje */
${T} .app-window { background:linear-gradient(var(--ms-topo), var(--ms-fundo) 84px); border:0; }
${T} .window-header { background:none; border-bottom:0; padding:max(16px, env(safe-area-inset-top)) 12px 8px 20px; min-height:0; }
${T} .window-title { font-family:-apple-system,system-ui,sans-serif; font-weight:700; }
${T} .tabbed .window-title { font-size:2rem; font-weight:750; letter-spacing:-.4px; line-height:1.12; }
${T} .tabbed .window-close { display:none; }
${T} .app-window:not(.size-sm) .window-close, ${T} .app-window.size-sm .window-close { background:rgba(120,120,128,.16); width:36px; height:36px; margin:4px; font-size:.95rem; color:var(--fg); }
${T} .app-window.size-sm { background:var(--ms-fundo); border-radius:34px 34px 0 0; }
${T} .tabbed .app-window:not(.size-sm) .window-close { display:none; }

.ms-voltar { flex:none; margin-right:10px; } ${T} .browser.selecting .ms-voltar { display:none; } ${T} .window-header:has(.ms-voltar) { padding-left:14px; } ${T} .browser .touch-header:has(.ms-voltar) { padding-left:14px; }
/* Cartões */
${T} .browser { background:none; font-family:-apple-system,system-ui,sans-serif; }
${T} .browser .touch-header, ${T} .browser .touch-search, ${T} .browser .touch-view { background:none; border:0; }
${T} .browser .touch-header { padding:max(12px, env(safe-area-inset-top)) 12px 4px 20px; }
${T} .browser:not(.selecting) .touch-header .title { font-size:0; line-height:0; } ${T} .browser:not(.selecting) .touch-header .title::after { content:"Cartões"; font-size:2rem; font-weight:750; letter-spacing:-.4px; line-height:1.12; }
${T} .browser .touch-header .subtitle { font-size:.84rem; }
${T} .browser .touch-search { padding:4px 16px 6px 8px; } ${T} .browser .search-field { height:44px; border-radius:22px; padding:0 14px; background:rgba(120,120,128,.14); }
${T} .browser .touch-view { padding-inline:16px; padding-bottom:8px; }
${T} .browser .segmented { border-radius:20px; background:rgba(120,120,128,.14); } ${T} .browser .segmented button { border-radius:17px; min-height:36px; }
${T} .browser .list { margin:0 16px; border-radius:22px 22px 0 0; overflow:hidden; background:var(--ms-celula); }
${T} .browser .list .row { padding-inline:16px; } ${T} .browser .list .empty { padding:32px 16px; }
${T} .browser .editor, ${T} .browser .editor-header { background:var(--ms-fundo); } ${T} .browser .editor-header { border-bottom:0; padding:max(10px, env(safe-area-inset-top)) 8px 4px; }
${T} .browser .editor-header .back-button { font-size:0; } ${T} .browser .editor-header .back-button::after { content:"Cartões"; font-size:17px; }
${T} .browser .action-bar { background:var(--ms-fundo); border:0; }

/* avisos e perguntas: sobem de baixo, com um botão por linha */
${T} .dialog-backdrop { align-items:flex-end; padding:8px 8px max(8px, env(safe-area-inset-bottom)); background:rgba(0,0,0,.4); }
${T} .dialog { width:100%; max-width:30rem; border:0; border-radius:34px; padding:24px 20px 20px; gap:14px; background:var(--ms-fundo); font-family:-apple-system,system-ui,sans-serif; font-size:16px; line-height:1.4; box-shadow:none; }
${T}.night-mode .dialog { background:#1C1C1E; }
${T} .dialog.warning, ${T} .dialog.critical { border-top:0; }
${T} .dialog-title { font-size:1.35rem; font-weight:750; letter-spacing:-.2px; }
${T} .dialog-text { padding:0 2px; text-wrap:pretty; } ${T} .dialog-text:has(p) { white-space:normal; } ${T} .dialog-text a { color:var(--fg-link); } ${T} .dialog-text h1 { display:none; } ${T} .dialog-text p { margin:0 0 8px; } ${T} .dialog-text small { color:var(--fg-subtle); font-size:.84rem; }
${T} .dialog .form-control, ${T} .dialog .form-select { min-height:50px; border:0; border-radius:16px; padding:10px 16px; font-size:16px; background-color:var(--ms-celula); color:var(--fg); box-shadow:none; }
${T}.night-mode .dialog .form-control, ${T}.night-mode .dialog .form-select { background-color:#2C2C2E; }
${T} .dialog .form { gap:12px; } ${T} .dialog .field { flex-direction:column; align-items:stretch; gap:5px; } ${T} .dialog .field > span { font-size:.84rem; color:var(--fg-subtle); padding:0 6px; } ${T} .dialog .field > input, ${T} .dialog .field > select { width:100%; max-width:none; }
${T} .dialog .check { min-height:48px; padding:4px 14px; border-radius:16px; background:var(--ms-celula); } ${T}.night-mode .dialog .check { background:#2C2C2E; }
${T} .dialog .check input { width:22px; height:22px; accent-color:#B07D00; flex:none; }
${T} .dialog .choices { border:0; border-radius:20px; background:var(--ms-celula); } ${T} .dialog .choice { padding:14px 16px; } ${T} .dialog .choice + .choice { box-shadow:inset 0 .5px 0 rgba(60,60,67,.2); }
${T} .dialog-buttons { flex-direction:column; flex-wrap:nowrap; gap:8px; margin-top:4px; }
${T} .dialog-buttons .btn, ${T} .progress-box .btn { width:100%; min-height:50px; margin:0; border:0; border-radius:25px; font-size:16px; font-weight:600; background:rgba(120,120,128,.16); color:var(--fg); box-shadow:none; }
${T} .dialog-buttons .btn-primary { order:-1; background:var(--button-primary-bg); color:#1C1500; font-weight:650; }
${T} .dialog-buttons .btn-danger { order:-2; background:#FFE2E0; color:#B3140B; } ${T}.night-mode .dialog-buttons .btn-danger { background:#451512; color:#FF8A82; }
${T} .dialog-buttons:has(.btn-danger) .btn-primary { background:rgba(120,120,128,.16); color:var(--fg); }
${T} .progress-box { border:0; border-radius:28px; padding:22px 20px; background:var(--ms-celula); font-family:-apple-system,system-ui,sans-serif; } ${T} .progress-box progress { height:6px; accent-color:#B07D00; } ${T} .progress-box button { align-self:stretch; }
@media (prefers-reduced-motion:no-preference) { ${T} .dialog { animation:pe-sobe .3s cubic-bezier(.32,.72,0,1); } }

/* menus: a mesma folha */
${T} .sheet.phone { width:calc(100% - 16px); max-width:30rem; margin-bottom:max(8px, env(safe-area-inset-bottom)); border-radius:34px; padding-bottom:8px; background:var(--ms-fundo); font-family:-apple-system,system-ui,sans-serif; }
${T}.night-mode .sheet.phone { background:#1C1C1E; }
${T} .sheet.phone .sheet-header { border-bottom:0; min-height:60px; padding-inline:14px; } ${T} .sheet.phone .sheet-title { font-size:1.35rem; font-weight:750; }
${T} .sheet.phone .sheet-icon { background:rgba(120,120,128,.16); color:var(--fg); font-size:1.05rem; } ${T} .sheet.phone .sheet-icon.back { font-size:1.6rem; }
${T} .sheet.phone .sheet-body { padding:0 14px 12px; } ${T} .sheet.phone .sheet-section-title { text-transform:none; letter-spacing:0; font-size:1rem; font-weight:700; color:var(--fg); margin:18px 6px 8px; }
${T} .sheet.phone .sheet-group { border-radius:22px; background:var(--ms-celula); } ${T}.night-mode .sheet.phone .sheet-group { background:#2C2C2E; } ${T} .sheet.phone .sheet-item { min-height:52px; } ${T} .sheet.phone .sheet-separator { height:.5px; background:rgba(120,120,128,.3); }
`;

const P = ":root:root.sophos";
export const CSS_PAGINA = `
${P} { ${CORES} --canvas:#F2F2F7; --canvas-elevated:#fff; --canvas-inset:#fff; --border:rgba(60,60,67,.2); --border-subtle:rgba(60,60,67,.14); --border-radius:12px; --border-radius-medium:16px; --border-radius-large:22px; --celula:#fff; --cinza:rgba(120,120,128,.14); --marcado:#fff; }
${P}.night-mode { ${CORES_ESCURAS} --canvas:#000; --canvas-elevated:#1C1C1E; --canvas-inset:#1C1C1E; --border:rgba(84,84,88,.65); --border-subtle:rgba(84,84,88,.5); --celula:#1C1C1E; --cinza:rgba(120,120,128,.32); --marcado:#636366; }
${P} body { font-family:-apple-system,system-ui,sans-serif; background:var(--canvas); }
${P} .btn-primary, ${P} button.primary, ${P} .primary:not(:disabled) { color:#1C1500 !important; }

/* Progresso */
${P}.sophos-stats body { opacity:0; } ${P}.sophos-stats.sophos-pronto body { opacity:1; transition:opacity .15s; }
${P} .range-box { background:var(--canvas); border-bottom:0; padding:2px 16px 10px !important; width:100%; }
${P} .range-box > div:not(.spin) { background:var(--cinza); border-radius:22px; padding:3px; margin-top:8px; font-size:inherit; gap:0; } ${P} .range-box #statisticsSearchText { display:none; }
${P} .range-box label { flex:1; justify-content:center; margin:0; min-height:38px; border-radius:19px; background:none; font-size:15px; font-weight:550; } ${P} .range-box label:has(input:checked) { background:var(--marcado); color:var(--fg); font-weight:650; box-shadow:0 1px 5px rgba(0,0,0,.14); }
${P} .range-box .spin { display:none; }
${P} .graphs-container { width:100%; margin:0; padding:4px 16px 8px; gap:12px; font-size:13px; }
${P} .graphs-container > .container { border:0; border-radius:22px; box-shadow:none !important; padding:16px !important; max-width:none; }
${P} .graphs-container h1 { font-size:1.15rem; font-weight:700; border:0; padding:0; margin:0 0 2px; } ${P} .graph .subtitle { text-align:start; color:var(--fg-subtle); font-size:.84rem; margin-bottom:10px; }
${P} .graph label:has(> input[type=radio]), ${P} .graph label:has(> input[type=checkbox]) { background:var(--cinza); border:0; min-height:34px; font-weight:550; }
${P} .graph label:has(> input:checked) { background:var(--button-primary-bg); color:#1C1500; }
${P} .graph label:has(> input[type=checkbox]:checked) { background:var(--cinza); color:var(--fg); } ${P} .range-box-pad { height:0; } ${P} .graphs-container > .container:first-child .legend { text-align:start; } ${P} .graphs-container .table-container { margin-top:4px; }
${P} .sophos-vazio { display:none !important; }
@media (max-width:600px) { ${P}.sophos-stats .graphs-container { grid-template-columns:minmax(0,1fr) !important; } }
${P} .sophos-aviso { margin:6px 4px 16px; padding:0 8px; color:var(--fg-subtle); font-size:.9rem; text-align:center; text-wrap:balance; }

/* Criar e editar */
${P} .note-editor { padding:0 16px; }
${P} .note-editor .top-bar { display:grid; grid-template-columns:auto minmax(0, 1fr); align-items:center; gap:0; margin:4px 0 12px; padding:0; background:var(--celula); border-radius:22px; }
${P} .note-editor .top-bar > p { margin:0; padding:0 0 0 16px; font-size:16px; min-height:52px; display:flex; align-items:center; } ${P} .note-editor .top-bar > div { min-width:0; display:flex; }
${P} .note-editor .top-bar .chooser-button { width:100%; min-height:52px; border:0; box-shadow:none; background:none; text-align:end; font-size:16px; color:var(--fg-link); padding-inline:12px 16px; justify-content:flex-end; }
${P} .note-editor .top-bar > p:nth-of-type(2), ${P} .note-editor .top-bar > p:nth-of-type(2) + div { border-top:.5px solid var(--border); }
${P} .editor-toolbar { border:0; padding:0 0 10px; background:none; } ${P} .editor-toolbar .button-toolbar { flex-wrap:nowrap; overflow-x:auto; overscroll-behavior-x:contain; scrollbar-width:none; gap:6px; margin:0 -16px; padding:0 16px; } ${P} .editor-toolbar .button-toolbar::-webkit-scrollbar { display:none; }
${P} .editor-toolbar .button-toolbar > .dynamically-slottable > .item:nth-child(-n+2) .button-group { order:9; }
${P} .editor-toolbar .button-group { flex:none; flex-wrap:nowrap; background:var(--celula); border-radius:14px; overflow:hidden; margin:0; } ${P} .editor-toolbar button { border:0; box-shadow:none; background:none; min-height:40px; min-width:40px; }
${P} .field-container { margin-bottom:4px; background:none; } ${P} .editor-field { border:0; border-radius:18px; box-shadow:none !important; background:var(--celula); } ${P} .editor-field:focus-within:not(.dupe) { outline:2px solid var(--border-focus); outline-offset:-2px; } ${P} .editing-area { background:none; }
${P} .field-container .editing-area { min-height:84px; } ${P} .label-name { font-weight:600; font-size:15px; }
${P} .tag-editor { border:0; border-radius:18px; background:var(--celula); min-height:48px; padding:6px 10px; box-shadow:none; }
${P} .action-buttons { margin:12px 0 10px; gap:10px; } ${P} .action-buttons .action-button { margin:0; }
${P} .action-buttons button { height:50px; border-radius:25px; border:0; box-shadow:none; font-weight:650; }
${P}.sophos-addCards .action-buttons .action-button { display:none; } ${P}.sophos-addCards .action-buttons .action-button:has(.sophos-principal) { display:block; flex:1; } ${P}.sophos-addCards .action-buttons .action-button:has(.sophos-principal) button { width:100%; background:var(--button-primary-bg); }
${P}.sophos-addCards .action-buttons .action-button:has(.sophos-historico:not(:disabled)) { display:block; } ${P} .sophos-historico { background:var(--cinza) !important; color:var(--fg) !important; }
`;
