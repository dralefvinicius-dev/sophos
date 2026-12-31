/*
 * Plano de estudo: extensão do Sophos.
 * Licença: GNU AGPL v3 ou posterior, a mesma do Anki.
 *
 * 1. Recuperação: divide os cartões atrasados em 3, 7 ou 14 dias, com os novos
 *    pausados, e devolve os seus limites quando a fila zera ou quando você cancela.
 * 2. Provas: novos por dia até a reta final, contagem regressiva e um baralho
 *    filtrado com o que você está mais perto de esquecer nos últimos dias.
 *
 * As contas ficam em plano-contas.js e o que mexe na coleção, em plano-motor.js.
 */
import { andamento, devePerguntar, graficoDaFila, opcoesDeRecuperacao, precisaRecuperar } from "./plano-contas.js";
import { criarMotor } from "./plano-motor.js";
import { vigiarToqueDuplo } from "./toque-duplo.js";

const n = (v) => Math.round(v).toLocaleString("pt-BR");
const plural = (v, um, muitos) => `${n(v)} ${Math.round(v) === 1 ? um : muitos}`;
const cartoes = (v) => plural(v, "cartão", "cartões");
const dias = (v) => plural(v, "dia", "dias");
const novosPorDia = (v) => `${plural(v, "novo", "novos")} por dia`;
const maiuscula = (t) => t[0].toUpperCase() + t.slice(1);
const dataLonga = (iso) => maiuscula(new Date(`${iso}T12:00:00`).toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" }));
const somarDias = (iso, d) => new Date(Date.parse(`${iso}T00:00:00Z`) + d * 86400000).toISOString().slice(0, 10);

/** Um elemento: h("button", { class: "x", onclick }, "texto", outro). */
function h(tag, props, ...dentro) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(props ?? {})) {
        if (v === undefined || v === false) continue;
        if (k.startsWith("on")) e[k] = v;
        else if (k === "style") e.style.cssText = v;
        else e.setAttribute(k, v === true ? "" : v);
    }
    e.append(...dentro.flat().filter((x) => x !== null && x !== undefined && x !== false));
    return e;
}

const CSS = `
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

export default {
    name: "Plano de estudo",
    setup(api) {
        api.addStyle(CSS);
        const motor = criarMotor(api);
        const casa = h("section", { class: "pe pe-casa", "aria-label": "Plano de estudo" });
        let dados = null, folha = null, desfez = false, rodada = 0;

        // Toque duplo: quando a tela muda debaixo do dedo, o segundo toque cairia em outra
        // coisa (fechar a folha que acabou de abrir, ou o próximo cartão). Ele é ignorado.
        const guarda = vigiarToqueDuplo(), { telaMudou } = guarda;

        // --- a folha que sobe de baixo
        function abrirFolha(titulo, ...conteudo) {
            const nova = [
                h("div", { class: "pe-topo" }, h("h2", { tabindex: "-1" }, titulo), h("button", { class: "pe-x", type: "button", "aria-label": "Fechar", onclick: fecharFolha }, "✕")),
                ...conteudo.flat().filter(Boolean),
            ];
            if (!folha) {
                folha = h("dialog", { class: "pe pe-folha", onclick: (e) => e.target === folha && fecharFolha(), onclose: () => { folha?.remove(); folha = null; } });
                document.body.append(folha);
            }
            folha.replaceChildren(...nova);
            folha.setAttribute("aria-label", titulo);
            if (!folha.open) folha.showModal();
            folha.scrollTop = 0;
            telaMudou();
            folha.querySelector("h2").focus({ preventScroll: true });
        }
        function fecharFolha() {
            if (folha) telaMudou();
            folha?.close();
        }
        const botao = (texto, onclick, classe = "") => h("button", { type: "button", class: `pe-bt ${classe}`, onclick }, texto);
        /** Desliga o botão enquanto grava e mostra o erro em português se não der certo. */
        const comEspera = (fn) => async (e) => {
            const b = e.currentTarget;
            b.disabled = true;
            try {
                await fn();
            } catch (erro) {
                console.error(erro);
                fecharFolha();
                await api.dialogs.showWarning(`Não deu para salvar o plano: ${api.dialogs.errorMessage(erro)}`);
            } finally {
                telaMudou();
                b.disabled = false;
            }
        };
        async function mudar(fn) {
            desfez = false;
            dados = await motor.mudar(fn);
            await desenharCasa();
            return dados;
        }
        async function estudar(did) {
            fecharFolha();
            await api.backend.setCurrentDeck({ did: BigInt(did) }, { alertOnError: false });
            api.main.moveToState("overview");
        }
        const linha = (rotulo, valor) => h("div", { class: "pe-rw" }, h("span", { class: "pe-g" }, rotulo), h("span", { class: "pe-v" }, valor));

        /** Barras de uma série só; tocar numa barra mostra o número dela. */
        function grafico(barras, legenda, eixo) {
            const topo = Math.max(1, ...barras.map((b) => b.valor)), fala = h("p", { class: "pe-s", role: "status", style: "margin:0 0 8px;min-height:1.4em" });
            const botoes = barras.map((b) => h("button", { type: "button", class: b.previsto ? "pr" : "", "aria-label": b.texto, "aria-pressed": "false", onclick: () => escolher(b) }, h("i", { style: `height:${b.valor ? Math.max(2, b.valor / topo * 100) : 0}%` })));
            function escolher(b) {
                fala.textContent = b.texto;
                botoes.forEach((x, i) => x.setAttribute("aria-pressed", String(barras[i] === b)));
            }
            escolher(barras.find((b) => b.hoje) ?? barras[0]);
            return h("div", { class: "pe-cd" }, fala, h("div", { class: "pe-gr" }, botoes), h("div", { class: "pe-ex" }, eixo.map((t) => h("span", null, t))), legenda);
        }

        // --- recuperação
        async function ofertas() {
            const { estado, foto } = dados, ritmo = await motor.medirRitmo(foto), adiados = api.getConfig({}).adiados ?? {};
            return foto.raizes.filter((d) => !estado.recs.some((r) => r.did === d) && !(adiados[d] > foto.hoje)).map((d) => {
                const r = ritmo.revisoes(foto.arvore.abaixo(d));
                return { did: d, nome: foto.nome.get(d), atrasados: foto.somar(foto.atrasados, d), ...r };
            }).filter((o) => precisaRecuperar(o.atrasados, o.porDia)).sort((a, b) => b.atrasados - a.atrasados);
        }
        function escolherRitmo(oferta) {
            const { foto } = dados;
            const opcoes = opcoesDeRecuperacao(oferta.atrasados, foto.vencemEm(foto.arvore.abaixo(oferta.did)), oferta.segundos);
            let escolha = 7;
            const lista = h("div", { class: "pe-ls", role: "radiogroup", "aria-label": "Ritmo da recuperação" }, opcoes.map((o) => h("button", { type: "button", class: "pe-rw", role: "radio", "aria-checked": String(o.dias === escolha), onclick: (e) => {
                escolha = o.dias;
                for (const b of lista.children) b.setAttribute("aria-checked", String(b === e.currentTarget));
            } }, h("span", { class: "pe-ck", "aria-hidden": "true" }, "✓"), h("span", { class: "pe-g" }, `${o.dias} dias`, h("small", null, `${n(o.total)} por dia: ${n(o.cota)} atrasados e ${n(o.doDia)} do dia`)), h("span", { class: "pe-v" }, `${n(o.minutos)} min`))));
            abrirFolha(`${n(oferta.atrasados)} cartões atrasados`,
                h("p", { class: "pe-s", style: "margin:0 4px 14px" }, `${oferta.nome}. Escolha o ritmo e o app cuida do resto.`), lista,
                h("p", { class: "pe-ft" }, "Os cartões novos ficam pausados até a fila zerar. Depois, os seus limites voltam sozinhos. Os que você errar voltam e podem aumentar um pouco a conta."),
                h("div", { class: "pe-pilha" }, botao("Começar recuperação", comEspera(async () => {
                    const o = opcoes.find((x) => x.dias === escolha);
                    await mudar((estado, foto) => {
                        if (estado.recs.some((r) => r.did === oferta.did)) return;
                        const ini = foto.somar(foto.atrasados, oferta.did);
                        estado.recs.push({ did: oferta.did, nome: oferta.nome, dias: o.dias, cota: Math.ceil(ini / o.dias), inicio: foto.hoje, ini, fila: {} });
                    });
                    fecharFolha();
                }))));
        }
        const dia = (a, r) => (a.dia <= r.dias ? `Dia ${a.dia} de ${r.dias}` : `Dia ${a.dia}, ${dias(a.dia - r.dias)} além do prazo`);
        function verRecuperacao(did) {
            const { estado, foto } = dados, r = estado.recs.find((x) => x.did === did);
            if (!r) return fecharFolha();
            const fila = foto.somar(foto.atrasados, did), a = andamento(r, fila, foto.hoje);
            const barras = graficoDaFila(r, fila, foto.hoje).map((b) => ({ ...b, texto: `${b.hoje ? "Hoje" : `Dia ${b.dia}`}: ${b.valor ? `${plural(b.valor, "atrasado", "atrasados")}${b.previsto ? " (previsto)" : ""}` : "fila zerada (previsto)"}` }));
            const hoje = Math.min(r.cota, fila), doDia = foto.somar(foto.vencemHoje, did);
            abrirFolha(`Recuperando ${r.nome}`,
                h("p", { class: "pe-s", style: "margin:0 4px 14px" }, `${dia(a, r)}. ${a.passou ? "Atrasou um pouco, e tudo bem: no" : "No"} mesmo ritmo, a fila zera em ${dias(a.restam)}.`),
                grafico(barras, h("div", { class: "pe-lg" }, h("span", null, h("i"), "Já aconteceu"), h("span", null, h("i", { class: "pr" }), "Previsto")), ["Dia 1", "Fila zerada"]),
                h("div", { class: "pe-hd" }, "Hoje"),
                h("div", { class: "pe-ls" }, linha("Atrasados na fila", n(fila)), linha("Ritmo", `${n(r.cota)} atrasados por dia`), linha("Vencem hoje", n(doDia)), linha("Cartões novos", "Pausados")),
                Object.keys(estado.soltos).some((d) => foto.arvore.abaixo(did).includes(d)) && h("p", { class: "pe-ft" }, "Você mudou um limite à mão durante o plano. O app respeita a sua mudança e não mexe mais nele."),
                h("div", { class: "pe-pilha" }, botao(`Estudar agora (${n(hoje + doDia)})`, () => void estudar(did)), botao("Cancelar e voltar os limites", comEspera(async () => {
                    await mudar((e) => { e.recs = e.recs.filter((x) => x.did !== did); });
                    fecharFolha();
                    api.dialogs.tooltip("Plano cancelado. Seus limites voltaram ao que eram.", 4000);
                }), "no")));
        }

        // --- provas
        const selo = (p, a) => {
            if (a.fase === "reta") return h("span", { class: "pe-pd am" }, "Reta final");
            if (pausada(p)) return h("span", { class: "pe-pd am" }, "Pausada");
            return a.necessario > p.porDia ? h("span", { class: "pe-pd mal" }, "Atrasado") : h("span", { class: "pe-pd" }, "No ritmo");
        };
        /** Os novos param enquanto o baralho da prova está em recuperação. */
        const pausada = (p) => p.tipo === "baralhos" && p.dids.length > 0 && p.dids.every((d) => dados.estado.recs.some((r) => dados.foto.arvore.abaixo(r.did).includes(d)));
        const contagem = (a) => (a.faltam === 0 ? "É hoje" : dias(a.faltam));

        function textoDoRitmo(a, prova) {
            const ritmo = a.medido ? `Nos dias em que você estuda, a sua média é de ${novosPorDia(a.ritmoNovos)}` : `Ainda não há histórico para medir o seu ritmo; usei o padrão do Anki, ${novosPorDia(a.ritmoNovos)}`;
            const partes = [];
            if (a.fase === "reta" && a.novos) partes.push(`A prova já está na reta final: ${plural(a.novos, "cartão novo fica", "cartões novos ficam")} de fora. Para aprender mais, diminua os dias de reta final.`);
            else if (!a.cabe) partes.push(`${ritmo}${a.outros ? `, e as outras provas já usam ${n(a.outros)}` : ""}. ${a.livre < 1 ? "Para esta prova caber, você precisa passar da sua média." : `Nesse ritmo, ${plural(a.fora, "cartão ficaria", "cartões ficariam")} de fora.`}`);
            for (const v of a.mudaram ?? []) partes.push(`${v.nome} passa de ${n(v.de)} para ${novosPorDia(v.para)}, porque as duas provas dividem cartões.`);
            if (a.repetidos) partes.push(`${plural(a.repetidos, "cartão também é", "cartões também são")} de outra prova, que vem antes. ${a.repetidos === 1 ? "Ele conta" : "Eles contam"} uma vez só, lá.`);
            if (prova.tipo === "etiquetas" && a.fase === "aprender") partes.push("Com etiquetas, os novos de cada dia vêm num baralho à parte, porque o limite do Anki é por baralho.");
            return partes;
        }

        async function editarProva(id) {
            const { estado, foto } = dados, existente = estado.provas.find((p) => p.id === id);
            const p = existente ? structuredClone(existente) : { id: `p${Date.now().toString(36)}`, nome: "", data: "", tipo: "baralhos", dids: [], tags: [], reta: 10 };
            const etiquetas = await motor.etiquetas(), conta = h("div", { "aria-live": "polite" }), salvar = botao(existente ? "Salvar" : "Criar plano", comEspera(async () => gravar())), pilha = h("div", { class: "pe-pilha" }, salvar);
            let a = null, vez = 0, cota = null;
            const completa = () => p.data && (p.tipo === "baralhos" ? p.dids : p.tags).length > 0;

            async function recalcular() {
                const minha = ++vez;
                salvar.disabled = !completa();
                if (!completa()) return conta.replaceChildren(h("p", { class: "pe-ft" }, "Escolha a data e pelo menos um baralho ou etiqueta para ver a conta."));
                const r = await motor.simular(p, dados);
                if (minha !== vez) return;
                a = r;
                cota = a.necessario;
                if (a.fase === "passou") {
                    salvar.disabled = true;
                    return conta.replaceChildren(h("div", { class: "pe-aviso" }, "Essa data já passou."));
                }
                const g = motor.carga(a, cota, a.ritmoGeral), media = g.reduce((t, x) => t + x.minutos, 0) / g.length;
                conta.replaceChildren(
                    h("div", { class: "pe-hd" }, "A conta"),
                    h("div", { class: "pe-ls" }, linha("Faltam", contagem(a)), linha("Dias para aprender", n(a.aprender)), linha("Cartões novos", n(a.proprios || a.novos)),
                        a.fase === "aprender" && linha("Novos por dia", `${n(a.proprios)} ÷ ${n(a.aprender)} = ${n(a.necessario)}`), a.fase === "aprender" && linha("Tempo por dia", `cerca de ${n(Math.max(1, media))} min`)),
                    ...textoDoRitmo(a, p).map((t) => h("div", { class: "pe-aviso" }, t)),
                );
                menor.hidden = a.cabe || a.fase !== "aprender" || a.livre < 1 || a.livre >= a.necessario;
                menor.textContent = `Ficar em ${n(a.livre)} por dia`;
            }
            async function gravar(porDia = cota) {
                p.nome = p.nome.trim() || "Prova";
                const { mantido: _, ...limpa } = p;
                // escolher um ritmo menor já é a resposta: não perguntar de novo amanhã
                await mudar((e) => {
                    const nova = { ...limpa, porDia, ...(porDia < cota ? { mantido: cota } : {}) }, i = e.provas.findIndex((x) => x.id === p.id);
                    if (i < 0) e.provas.push(nova);
                    else e.provas[i] = nova;
                });
                await verProva(p.id);
            }
            const menor = botao("", comEspera(async () => gravar(a.livre)), "q");
            menor.hidden = true;
            pilha.append(menor);
            if (existente) {
                pilha.append(botao("Excluir prova", comEspera(async () => {
                    await mudar((e) => { e.provas = e.provas.filter((x) => x.id !== p.id); });
                    fecharFolha();
                    api.dialogs.tooltip("Prova excluída. Seus limites voltaram ao que eram.", 4000);
                }), "no"));
            }

            const alvo = h("div");
            function escolhas() {
                const deck = p.tipo === "baralhos", marcados = deck ? p.dids : p.tags;
                const itens = deck
                    ? [...foto.nome].filter(([d]) => foto.arvore.abaixo(d).length && (d !== "1" || foto.somar(new Map([...foto.baralhoDoNovo.values()].map((x) => [x, 1])), d)))
                    : etiquetas.map((t) => [t, t]);
                const lista = h("div", { class: "pe-ls pe-esc" });
                const desenhar = (filtro = "") => lista.replaceChildren(...itens.filter(([, t]) => t.toLowerCase().includes(filtro.toLowerCase())).slice(0, 200).map(([k, t]) => {
                    const partes = t.split("::"), dentro = deck && marcados.some((m) => m !== k && foto.arvore.abaixo(m).includes(k));
                    return h("button", { type: "button", class: "pe-rw", role: "checkbox", "aria-checked": String(dentro || marcados.includes(k)), disabled: dentro, style: `padding-left:${16 + (partes.length - 1) * 18}px`, onclick: () => {
                        const i = marcados.indexOf(k);
                        if (i < 0) marcados.push(k);
                        else marcados.splice(i, 1);
                        if (deck && i < 0) for (const x of foto.arvore.abaixo(k).slice(1)) if (marcados.includes(x)) marcados.splice(marcados.indexOf(x), 1);
                        const rolagem = lista.scrollTop;
                        desenhar(filtro);
                        lista.scrollTop = rolagem;
                        void recalcular();
                    } }, h("span", { class: "pe-ck", "aria-hidden": "true" }, "✓"), h("span", { class: "pe-g" }, partes.at(-1)));
                }));
                desenhar();
                const aba = (tipo, nome) => h("button", { type: "button", "aria-pressed": String(p.tipo === tipo), onclick: () => { p.tipo = tipo; escolhas(); void recalcular(); } }, nome);
                alvo.replaceChildren(h("div", { class: "pe-sg" }, aba("baralhos", "Baralhos"), aba("etiquetas", "Etiquetas")),
                    ...(itens.length > 12 ? [h("input", { type: "text", class: "largo", placeholder: "Procurar", "aria-label": "Procurar", style: "margin-bottom:10px", oninput: (e) => desenhar(e.target.value) })] : []),
                    itens.length ? lista : h("p", { class: "pe-ft" }, deck ? "Nenhum baralho ainda." : "Os seus cartões ainda não têm etiquetas."));
            }
            escolhas();
            abrirFolha(existente ? "Editar prova" : "Nova prova",
                h("input", { type: "text", class: "largo", placeholder: "Nome da prova", "aria-label": "Nome da prova", value: p.nome, maxlength: "60", oninput: (e) => { p.nome = e.target.value; } }),
                h("div", { class: "pe-ls", style: "margin-top:10px" },
                    h("label", { class: "pe-rw" }, h("span", { class: "pe-g" }, "Data"), h("input", { type: "date", value: p.data, min: foto.hojeISO, oninput: (e) => { p.data = e.target.value; void recalcular(); } })),
                    h("label", { class: "pe-rw" }, h("span", { class: "pe-g" }, "Dias de reta final", h("small", null, "Só revisão, sem cartão novo")), h("input", { type: "number", inputmode: "numeric", value: String(p.reta), min: "0", max: "90", oninput: (e) => { p.reta = Math.min(90, Math.max(0, Math.floor(Number(e.target.value) || 0))); void recalcular(); } }))),
                h("div", { class: "pe-hd" }, "O que cai na prova"), alvo, conta, pilha);
            await recalcular();
        }

        async function verProva(id) {
            const { estado, foto, analise } = dados, p = estado.provas.find((x) => x.id === id);
            if (!p) return fecharFolha();
            const a = analise.porProva.get(id), ritmo = analise.ritmo, g = motor.carga(a, p.porDia, ritmo), media = g.reduce((t, x) => t + x.minutos, 0) / g.length;
            const barras = g.map((x, k) => ({ valor: x.total, hoje: k === 0, texto: `${k ? dataLonga(somarDias(foto.hojeISO, k)) : "Hoje"}: ${cartoes(x.total)} (${plural(x.novos, "novo", "novos")}), ${n(x.minutos)} min` }));
            const filtrado = estado.filtrados[id]?.reta ?? estado.filtrados[id]?.novos, destino = filtrado ?? p.dids[0];
            const avisos = textoDoRitmo({ ...a, cabe: a.cabe || p.porDia < a.necessario }, p);
            if (p.porDia < a.necessario && a.fase === "aprender") avisos.unshift(`Em ${novosPorDia(p.porDia)}, ${plural(a.proprios - p.porDia * a.aprender, "cartão fica", "cartões ficam")} de fora. Para dar tempo de ver tudo, seriam ${n(a.necessario)} por dia.`);
            if (pausada(p)) avisos.unshift("Os cartões novos estão pausados enquanto você recupera os atrasados. A conta é refeita quando a fila zerar.");
            else if (p.tipo === "baralhos" && a.fase === "aprender") {
                for (const d of p.dids) {
                    const limite = await motor.limitesDeRevisao(d), vencem = foto.somar(foto.atrasados, d) + foto.somar(foto.vencemHoje, d);
                    if (vencem + p.porDia > limite) avisos.push(`${foto.nome.get(d)}: hoje há ${n(vencem)} revisões e o limite é ${n(limite)} por dia. Enquanto passar do limite, o Anki segura os cartões novos.`);
                }
            }
            const data = h("input", { type: "date", value: p.data, min: foto.hojeISO, "aria-label": "Data da prova", onchange: comEspera(async () => {
                if (!data.value || data.value < foto.hojeISO) return void (data.value = p.data);
                const nova = { ...p, data: data.value };
                delete nova.mantido;
                nova.porDia = (await motor.simular(nova, dados)).necessario;
                await mudar((e) => { e.provas = e.provas.map((x) => (x.id === id ? nova : x)); });
                await verProva(id);
            }) });
            abrirFolha(p.nome,
                h("div", { class: "pe-cd" },
                    h("div", { style: "display:flex;align-items:center;justify-content:space-between;gap:8px" }, h("div", null, a.faltam ? [h("span", { class: "pe-num" }, n(a.faltam)), a.faltam === 1 ? "dia" : "dias"] : h("span", { class: "pe-num" }, "É hoje")), selo(p, a)),
                    h("p", { class: "pe-s", style: "margin-top:6px" }, dataLonga(p.data)),
                    h("div", { class: "pe-tl" }, h("span", { class: a.fase === "reta" ? "fim" : "y", style: `flex:${Math.max(1, a.aprender)}` }, a.fase === "reta" ? "Aprender ✓" : "Aprender"), p.reta > 0 && h("span", { class: a.fase === "reta" ? "y" : "", style: `flex:${Math.max(1, p.reta)}` }, "Reta final"))),
                h("div", { class: "pe-hd" }, "Seu plano", h("button", { type: "button", onclick: () => void editarProva(id) }, "Editar")),
                h("div", { class: "pe-ls" }, linha("Cartões novos restantes", n(a.fase === "aprender" ? a.proprios : a.novos)), linha("Novos por dia", a.fase === "reta" ? "0 (reta final)" : n(p.porDia)), a.fase === "aprender" && linha("A conta", `${n(a.proprios)} ÷ ${n(a.aprender)} dias = ${n(a.necessario)}`), a.fase === "aprender" && linha("Tempo por dia", `cerca de ${n(Math.max(1, media))} min`),
                    h("label", { class: "pe-rw" }, h("span", { class: "pe-g" }, "Data da prova"), data)),
                avisos.map((t) => h("div", { class: "pe-aviso" }, t)),
                h("div", { class: "pe-hd" }, "Carga dos próximos 14 dias"), grafico(barras, null, ["Hoje", dataLonga(somarDias(foto.hojeISO, 13)).split(", ")[1]]),
                h("p", { class: "pe-ft" }, `Previsão pelos cartões que vencem e pelos novos do plano${a.atrasados ? `, sem contar os ${n(a.atrasados)} atrasados` : ""}.`),
                destino && h("div", { class: "pe-pilha" }, botao(a.fase === "reta" ? "Estudar a reta final" : "Estudar para esta prova", () => void estudar(destino))));
        }

        // --- a tela inicial
        async function desenharCasa() {
            const minha = ++rodada, { estado, foto, analise } = dados, blocos = [];
            for (const v of estado.avisos) blocos.push(h("div", { class: "pe-cd", role: "status" }, h("h3", null, v.texto), h("div", { class: "pe-dupla" }, botao("Entendi", comEspera(() => mudar((e) => { e.avisos = e.avisos.filter((x) => x.id !== v.id); }))))));
            for (const r of estado.recs) {
                const fila = foto.somar(foto.atrasados, r.did), a = andamento(r, fila, foto.hoje);
                blocos.push(h("button", { type: "button", class: "pe-cd", style: "width:100%;text-align:left", onclick: () => verRecuperacao(r.did) }, h("h3", null, `Recuperando ${r.nome}`), h("small", null, `${dia(a, r)}, faltam ${n(fila)}`), h("div", { class: "pe-pb" }, h("i", { style: `width:${Math.round(a.feito * 100)}%` }))));
            }
            const lista = await ofertas();
            if (minha !== rodada) return;
            const agoraNao = botao("Agora não", () => {
                const cfg = api.getConfig({});
                api.setConfig({ ...cfg, adiados: { ...cfg.adiados, ...Object.fromEntries(lista.map((o) => [o.did, foto.hoje + 3])) } });
                void desenharCasa();
            }, "q");
            if (lista.length === 1) {
                blocos.push(h("div", { class: "pe-cd" }, h("h3", null, `Você tem ${n(lista[0].atrasados)} atrasados em ${lista[0].nome}`), h("p", { class: "pe-s" }, "Recuperar em 3, 7 ou 14 dias?"),
                    h("div", { class: "pe-dupla" }, agoraNao, botao("Ver as opções", () => escolherRitmo(lista[0])))));
            } else if (lista.length) {
                blocos.push(h("div", { class: "pe-cd" }, h("h3", null, `Você tem ${n(lista.reduce((t, o) => t + o.atrasados, 0))} atrasados`), h("p", { class: "pe-s" }, "Escolha um baralho para recuperar em 3, 7 ou 14 dias."),
                    h("div", { style: "margin:8px -16px 0" }, lista.map((o) => h("button", { type: "button", class: "pe-rw", onclick: () => escolherRitmo(o) }, h("span", { class: "pe-g" }, o.nome), h("span", { class: "pe-v" }, n(o.atrasados)), h("span", { class: "pe-seta", "aria-hidden": "true" }, "›")))),
                    h("div", { class: "pe-dupla" }, agoraNao)));
            }
            for (const p of estado.provas) {
                const a = analise.porProva.get(p.id);
                if (a.fase !== "aprender" || pausada(p) || !devePerguntar(a.necessario, p)) continue;
                blocos.push(h("div", { class: "pe-cd" }, h("h3", null, `${p.nome}: a conta mudou`), h("p", { class: "pe-s" }, `Restam ${n(a.proprios)} novos e ${dias(a.aprender)} até a reta final. Para dar tempo, seriam ${n(a.necessario)} por dia em vez de ${n(p.porDia)}.`),
                    h("div", { class: "pe-dupla" }, botao(`Manter ${n(p.porDia)}`, comEspera(() => mudar((e) => { e.provas.find((x) => x.id === p.id).mantido = a.necessario; })), "q"), botao(`Mudar para ${n(a.necessario)}`, comEspera(() => mudar((e) => {
                        const x = e.provas.find((y) => y.id === p.id);
                        x.porDia = a.necessario;
                        delete x.mantido;
                    }))))));
            }
            if (estado.provas.length) {
                const emOrdem = [...estado.provas].sort((x, y) => x.data.localeCompare(y.data));
                const ativas = emOrdem.filter((p) => analise.porProva.get(p.id).fase === "aprender" && !pausada(p));
                blocos.push(h("div", { class: "pe-hd" }, "Provas", h("button", { type: "button", onclick: () => void editarProva() }, "Nova prova")),
                    h("div", { class: "pe-ls" }, emOrdem.map((p) => {
                        const a = analise.porProva.get(p.id);
                        return h("button", { type: "button", class: "pe-rw", onclick: () => void verProva(p.id) }, h("span", { class: "pe-g" }, p.nome, h("small", null, `${contagem(a)}${a.fase === "aprender" && !pausada(p) ? ` · ${novosPorDia(p.porDia)}` : ""}`)), selo(p, a), h("span", { class: "pe-seta", "aria-hidden": "true" }, "›"));
                    })),
                    ...(ativas.length > 1 ? [h("p", { class: "pe-ft", style: "margin-top:-4px" }, `Somando as provas: ${novosPorDia(ativas.reduce((t, p) => t + p.porDia, 0))}, sem repetir cartões.`)] : []));
            }
            casa.replaceChildren(...blocos);
            const cadastrar = document.querySelector(".pe-cadastrar");
            if (cadastrar) cadastrar.hidden = estado.provas.length > 0;
        }
        function encaixar() {
            const area = document.querySelector(".deck-browser .content");
            if (area && casa.parentElement !== area) area.prepend(casa);
            return !!area;
        }
        async function aoVoltar() {
            if (!encaixar()) return;
            try {
                // depois de um "Desfazer", só mostra: gravar de novo impediria desfazer o resto
                dados = await motor.atualizar({ soLer: desfez });
                await desenharCasa();
            } catch (erro) {
                console.error("Plano de estudo:", erro);
            }
        }
        api.hooks.deckBrowserDidRender.append(aoVoltar);
        api.hooks.stateDidUndo.append(() => { desfez = true; });
        api.hooks.reviewerDidAnswerCard.append(() => { desfez = false; });
        api.hooks.profileDidOpen.append(() => { desfez = false; });
        api.hooks.deckBrowserWillRenderContent.append((area) => {
            area.append(h("div", { class: "pe", style: "display:flex;justify-content:center;margin-top:12px" }, h("button", { type: "button", class: "pe-bt q pe-cadastrar", style: "width:auto;flex:none;min-height:44px", onclick: () => dados && void editarProva() }, "Cadastrar prova")));
        });
        // o app aberto de um dia para o outro: refaz a conta quando você volta para ele
        const aoAparecer = () => document.visibilityState === "visible" && document.querySelector(".deck-browser") && void aoVoltar();
        document.addEventListener("visibilitychange", aoAparecer);
        api.onUnload(() => {
            rodada++;
            document.removeEventListener("visibilitychange", aoAparecer);
            guarda.parar();
            fecharFolha();
            casa.remove();
            document.querySelector(".pe-cadastrar")?.parentElement.remove();
            motor.desligar().catch((erro) => console.error("Plano de estudo:", erro));
        });
        if (document.querySelector(".deck-browser")) void aoVoltar();
    },
};
