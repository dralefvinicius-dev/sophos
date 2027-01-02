/*
 * Modo simples: o estudo. Licença: GNU AGPL v3 ou posterior, a mesma do Anki.
 *
 * Quem escolhe os cartões, grava a resposta e calcula a próxima data é o Anki. Aqui só há
 * a barra de cima, os botões, o gesto de arrastar, a passagem de um baralho para o outro
 * e a tela do fim.
 */
import { botao, cartoes, dias, h, n, ponte, semAtalhos, semNumero } from "./comum.js";
import { aPartirDe, cabemEm5Min, diasParaVerTudo, estiloDeFabrica, estiloSimples, prazo as falarPrazo, textoFalado } from "./modo-simples-contas.js";
import { minutosDoDia } from "./tempo-contas.js";
import { icone } from "./modo-simples-estilo.js";

const quieto = { alertOnError: false };
const CINCO = 5 * 60000;
const ORDEM = { sorteio: 1, entrada: 6, esquecendo: 8, atrasoRelativo: 10 };

/**
 * Vai dentro do cartão, junto da resposta. Só responde com um arrasto claro para o lado:
 * rolar um cartão longo, tocar com dois dedos ou selecionar texto não conta, e o
 * gesto que começa na borda fica para o próprio iPhone.
 */
const GESTO = `<script>(()=>{const w=window;w.sophosArrasta=true;if(w.sophosGesto)return;w.sophosGesto=true;let t=null;
const alvo=()=>document.getElementById("qa"),solta=()=>{const a=alvo();if(a){a.style.transition="transform .2s";a.style.transform=""}if(t&&t.mira)pycmd("sophos:mira:0");t=null};
const rola=e=>{for(let x=e;x&&x!==document.body;x=x.parentElement)if(/^(INPUT|TEXTAREA|SELECT|AUDIO|VIDEO)$/.test(x.tagName)||x.scrollWidth>x.clientWidth+4&&/auto|scroll/.test(getComputedStyle(x).overflowX))return true;return document.documentElement.scrollWidth>innerWidth+4};
addEventListener("touchstart",e=>{if(t)solta();if(!w.sophosArrasta||e.touches.length!==1)return;const p=e.touches[0];if(p.clientX<26||p.clientX>innerWidth-26||rola(e.target)||String(getSelection()))return;t={x:p.clientX,y:p.clientY,ida:0,mira:0}},{passive:true});
addEventListener("touchmove",e=>{if(!t)return;if(e.touches.length!==1)return solta();const p=e.touches[0],x=p.clientX-t.x,y=p.clientY-t.y;if(!t.ida){if(Math.abs(y)>10&&Math.abs(y)>=Math.abs(x)*.7){t=null;return}if(Math.abs(x)<14||Math.abs(x)<Math.abs(y)*1.6)return;t.ida=1}
e.preventDefault();const a=alvo();if(a){a.style.transition="none";a.style.transform="translateX("+x+"px) rotate("+x/45+"deg)"}t.fim=x;const m=x>105?3:x<-105?1:0;if(m!==t.mira){t.mira=m;pycmd("sophos:mira:"+m)}},{passive:false});
addEventListener("touchend",()=>{if(!t)return;const m=t.ida?t.mira:0;if(m){w.sophosArrasta=false;t=null;const a=alvo();if(a){a.style.transition="transform .18s";a.style.transform="translateX("+(m===3?1:-1)*innerWidth+"px)"}pycmd("sophos:arrastar:"+m);setTimeout(()=>{if(!w.sophosArrasta&&a&&a.style.transform){solta();w.sophosArrasta=true}},1500)}else solta()},{passive:true});
addEventListener("touchcancel",solta,{passive:true})})()</script>`;
const SEM_GESTO = `<script>window.sophosArrasta=false;(()=>{const a=document.getElementById("qa");if(a){a.style.transition="none";a.style.transform=""}})()</script>`;
const LETRA = `<style>.card{font-family:-apple-system,system-ui,sans-serif;font-size:calc(24px*LETRA);line-height:1.36}html{touch-action:pan-y}body.card{box-sizing:border-box;min-height:100vh;margin:0;padding:20px;display:flex;flex-direction:column}#qa{width:100%;margin:auto 0}</style>`;
/** Só para o visual básico que não é o do Anki, que já vem no meio. As listas continuam pela esquerda, para dar para ler. */
const NO_MEIO = `<style>.card{text-align:center}#qa{text-wrap:balance}#qa ul,#qa ol{text-align:left;text-wrap:wrap}</style>`;

export function criarEstudo({ api, ler, guardar, telaMudou, folha, fotografar, cargaDeAmanha, voltaDepois, novosDe, maisNovos, botoesProntos }) {
    const { backend, db } = api, raiz = document.documentElement;
    let sessao = null, fim = null, montando = false, saindo = null;

    // --- a sessão: um baralho depois do outro, sem juntar nem mover cartões
    const novaSessao = (dados) => ({ ini: Date.now(), feitos: 0, desfaz: 0, noBaralho: 0, vazios: new Set(), restoFora: 0, caminho: [], ...dados });
    /** Entre um baralho e outro (e no segundo em que o cartão carrega), a tela já tem a forma do estudo, em vez de ficar vazia. */
    const veu = h("div", { class: "pe ms-veu", "aria-hidden": "true" }, h("div", { class: "ms-cima" }, h("i", { class: "ms-rd" }), h("div", { class: "ms-meio" }, h("div", { class: "ms-pr" })), h("i", { class: "ms-rd" }), h("i", { class: "ms-rd" })),
        h("div", { class: "ms-veu-meio" }, h("i"), h("i"), h("i")), h("div", { class: "ms-veu-pe" }));
    document.body.append(veu);
    const esconder = (sim, semCartao = false) => {
        raiz.classList.toggle("ms-trocando", sim);
        veu.classList.toggle("ms-sem", semCartao);
    };
    const estudando = () => !!document.querySelector(".reviewer");

    async function pendencias() {
        const t = await backend.deckTree({ now: BigInt(Math.floor(Date.now() / 1000)) }, quieto), por = new Map();
        (function andar(no) { for (const f of no.children) { por.set(String(f.deckId), f.newCount + f.learnCount + f.reviewCount); andar(f); } })(t);
        return { por, total: t.children.reduce((s, f) => s + f.newCount + f.learnCount + f.reviewCount, 0) };
    }
    /** Os decks da sessão com os de dentro deles: é onde pode haver cartão esperando a hora de voltar. */
    async function comOsDeDentro(fila) {
        const dids = [], raizTudo = await backend.deckTree({ now: 0n }, quieto);
        (function andar(no, dentro) { for (const f of no.children) { const sim = dentro || fila.includes(String(f.deckId)); if (sim) dids.push(String(f.deckId)); andar(f, sim); } })(raizTudo, false);
        return dids.length ? dids : fila;
    }
    /** Quanto falta nos outros decks da sessão. */
    const contarFora = (por) => { sessao.restoFora = sessao.fila.filter((d) => d !== sessao.atual && !sessao.vazios.has(d)).reduce((t, d) => t + (por.get(d) ?? 0), 0); };
    /** Abre o próximo baralho da fila que ainda tem cartão. Devolve false quando acabou. */
    async function proximo() {
        const { por } = await pendencias(), did = sessao.fila.find((d) => (por.get(d) ?? 0) > 0 && !sessao.vazios.has(d));
        if (!did) return false;
        sessao.atual = did;
        sessao.noBaralho = 0;
        contarFora(por);
        // Para o Anki, trocar de deck também se desfaz. Junta a troca à última resposta: o Desfazer volta a ela, e não só ao deck.
        const resposta = sessao.desfaz ? (await backend.getUndoStatus({}, quieto)).lastStep : 0;
        await backend.setCurrentDeck({ did: BigInt(did) }, quieto);
        if (resposta) await backend.mergeUndoEntries({ val: resposta }, quieto);
        // sem isto, quem toca em Estudar logo ao abrir uma versão nova estudaria com os botões da anterior
        await Promise.race([botoesProntos(), new Promise((r) => setTimeout(r, 3000))]);
        api.main.moveToState("review");
        return true;
    }
    /** Devolve false quando não havia nenhum cartão para abrir. */
    async function comecar(dados) {
        if (montando) return true;
        montando = true;
        try {
            telaMudou();
            sessao = novaSessao(dados);
            esconder(true);
            if (!(await proximo())) {
                sessao = null;
                esconder(false);
                api.main.reset();
                return false;
            }
        } catch (erro) {
            sessao = null;
            esconder(false);
            await api.dialogs.showError(erro);
        } finally {
            montando = false;
        }
        return true;
    }
    /** Um baralho filtrado do próprio Anki, apagado no fim. Fica anotado para não sobrar se o app fechar no meio. */
    async function criarFiltro(nome, busca, limite, ordem) {
        const f = await backend.getOrCreateFilteredDeck({ did: 0n }, quieto), molde = f.config.searchTerms[0];
        f.name = nome;
        f.allowEmpty = true;
        f.config.reschedule = true;
        f.config.searchTerms = [Object.assign(molde.clone(), { search: busca, limit: limite, order: ordem })];
        const filtro = String((await backend.addOrUpdateFilteredDeck(f, quieto)).id);
        // quem está no filtro fica anotado junto: se o app for fechado no meio, o que já foi respondido ainda conta no dia
        guardar({ cinco: filtro, cincoDe: { ini: Date.now(), cids: (await db.all("select id from cards where did=?", filtro)).map(([c]) => String(c)) } });
        return filtro;
    }
    /** Estuda só estes cartões (os que a pessoa errou no simulado). É estudo normal: conta como revisão. */
    async function estudarCartoes(cids, nome, { tipo = "cartoes", ordem = ORDEM.sorteio, casa, depois = [] } = {}) {
        if (montando) return;
        await arrumar();
        let filtro = null;
        montando = true;
        try {
            filtro = await criarFiltro(nome, `cid:${cids.join(",")}`, cids.length, ordem);
        } catch (erro) {
            await api.dialogs.showWarning(`Não deu para montar o estudo: ${api.dialogs.errorMessage(erro)}`);
        } finally {
            montando = false;
        }
        if (filtro && !(await comecar({ tipo, nome, filtro, casa, fila: [filtro, ...depois] }))) await api.dialogs.showWarning("Esses cartões estão pausados ou foram adiados para amanhã. Eles voltam na data deles.");
    }

    const comFsrs = () => backend.getConfigJson({ val: "fsrs" }, quieto).then((r) => JSON.parse(new TextDecoder().decode(r.json)) === true, () => false);
    /**
     * Só os vencidos, de todos os decks, começando por quem está mais perto de ser esquecido. Entram os mesmos que a tela
     * Hoje conta: o limite de revisões do dia e a parte de quem está em recuperação continuam valendo.
     */
    async function revisarAgora(foto) {
        const fsrs = await comFsrs(), agora = Math.floor(Date.now() / 1000), vencidos = new Map(), cids = [];
        const memoria = fsrs ? "ifnull(extract_fsrs_retrievability(data, due, ivl, ?1, ?2, ?3), 1)" : "1.0*(due-?1)/max(ivl, 1)+0*?2+0*?3";
        // o filtrado do plano (a reta final da prova) tem a fila dele, e cartão que já está lá não entra em outro
        for (const [id, did, fila, r] of await db.all(`select id, did, queue, ${memoria} from cards where queue in (1,2,3) and odid=0 and due<=case queue when 1 then ?4 else ?1 end`, foto.hoje, foto.viraEm, agora, agora + foto.antecipa)) {
            if (Number(fila) !== 2) cids.push(String(id)); // no meio dos minutos: sempre entra
            else vencidos.set(String(did), [...(vencidos.get(String(did)) ?? []), { id: String(id), r: Number(r) }]);
        }
        const pegar = (b) => [...(vencidos.get(b.did) ?? []), ...b.filhos.flatMap(pegar)].sort((x, y) => x.r - y.r).slice(0, b.revisar);
        cids.push(...foto.baralhos.filter((b) => !b.filtrado).flatMap(pegar).map((x) => x.id));
        const doPlano = foto.baralhos.filter((b) => b.filtrado && b.revisar + b.aprendendo).map((b) => b.did);
        if (cids.length) await estudarCartoes(cids, "Revisar agora", { tipo: "vencidos", ordem: fsrs ? ORDEM.esquecendo : ORDEM.atrasoRelativo, depois: doPlano });
        else if (doPlano.length) await comecar({ tipo: "vencidos", nome: "Revisar agora", fila: doPlano });
    }
    /** Só os novos de um deck, na ordem em que entraram e dentro do que a matéria ainda tem para hoje. */
    async function novosDoDeck(b, q) {
        const cids = (await db.all("select id from cards where did=? and queue=0 order by due, ord limit ?", b.did, q)).map(([c]) => String(c));
        if (cids.length) await estudarCartoes(cids, b.nome, { tipo: "vez", ordem: ORDEM.entrada, casa: b.did });
    }

    /**
     * Os cartões que a pessoa está mais perto de esquecer, de todos os baralhos, num baralho
     * filtrado (o recurso do próprio Anki). No fim ele é apagado e os cartões voltam para casa.
     */
    async function cincoMinutos(foto) {
        if (montando) return;
        montando = true;
        let filtro = null;
        try {
            if (foto.soma.revisar) {
                const fsrs = await comFsrs();
                filtro = await criarFiltro("Só 5 minutos", "is:due -is:suspended -is:buried -is:learn", cabemEm5Min(foto.segundos), fsrs ? ORDEM.esquecendo : ORDEM.atrasoRelativo);
            }
        } catch (erro) {
            console.error("Modo simples:", erro);
        } finally {
            montando = false;
        }
        // com poucas revisões, completa com a fila normal até dar o tempo
        await comecar({ tipo: "cinco", nome: "5 minutos", filtro, fila: [...(filtro ? [filtro] : []), ...foto.baralhos.filter((b) => b.falta && !b.filtrado).map((b) => b.did)] });
    }
    /**
     * O Anki desconta do limite do dia só o que foi respondido no próprio baralho. O que saiu
     * dele para um filtro nosso é somado aqui, no mesmo registro, para "faltam hoje" diminuir.
     * A conta sai do histórico: vale igual depois de um Desfazer e quando o app foi fechado no meio do estudo.
     */
    async function contarNoDia() {
        const { cincoDe } = ler();
        if (!cincoDe) return;
        guardar({ cincoDe: null });
        // o que foi respondido ontem já não conta no limite de hoje
        const desde = Math.max(cincoDe.ini, (Number((await backend.schedTimingToday({}, quieto)).nextDayAt) - 86400) * 1000);
        const por = await db.all(`select case when c.odid then c.odid else c.did end d, sum(r.type=0 and not exists (select 1 from revlog x where x.cid=r.cid and x.ease>0 and x.id<r.id)), sum(r.type in (1,3))
            from (select cid, type, min(id) id from revlog where id>=? and ease>0 and cid in (${cincoDe.cids.map(BigInt).join(",")}) group by cid) r join cards c on c.id=r.cid group by d`, desde);
        for (const [casa, novos, revisoes] of por) if (Number(novos) || Number(revisoes)) await backend.updateStats({ deckId: BigInt(casa), newDelta: Number(novos), reviewDelta: Number(revisoes), millisecondDelta: 0 }, quieto);
    }
    async function apagarFiltro(did) {
        const deck = await backend.getDeck({ did: BigInt(did) }, quieto).catch(() => null);
        guardar({ cinco: null });
        if (deck?.kind.case !== "filtered") return false;
        await backend.removeDecks({ dids: [BigInt(did)] }, quieto);
        return true;
    }
    /** Na tela Hoje, sem estudo aberto: apaga o baralho dos 5 minutos que tiver sobrado. */
    async function arrumar() {
        const { cinco } = ler();
        if (!cinco || sessao || montando) return false;
        await saindo;
        await contarNoDia();
        const apagou = await apagarFiltro(cinco);
        if (apagou) api.main.reset();
        return apagou;
    }

    // --- barra de cima e botões
    const barra = h("i"), nome = h("span"), numero = h("b"), conta = h("small", { class: "ms-conta" }, nome, numero), desfazer = h("button", { type: "button", class: "ms-rd", "aria-label": "Desfazer", onclick: () => void api.main.undoAction() }, icone("undo"));
    const cima = h("div", { class: "pe ms-cima" }, h("button", { type: "button", class: "ms-rd", "aria-label": "Fechar o estudo", onclick: sair }, icone("x")),
        h("div", { class: "ms-meio" }, h("div", { class: "ms-pr" }, barra), conta), desfazer, h("button", { type: "button", class: "ms-rd", "aria-label": "Mais opções", onclick: menu }, icone("mais")));
    const acoes = h("div", { class: "pe ms-acoes" });

    function encaixar() {
        const tela = document.querySelector(".reviewer"), rodape = tela?.querySelector(".reviewer-bar");
        if (!rodape) return false;
        if (cima.parentElement !== tela) tela.prepend(cima);
        if (acoes.parentElement !== rodape) rodape.append(acoes);
        rodape.classList.add("ms-tem");
        raiz.classList.add("ms-estudo");
        return true;
    }
    function andamento() {
        const resto = [...document.querySelectorAll(".reviewer-bar .show-answer .stattxt span")].reduce((t, x) => t + (Number(x.textContent) || 0), 0);
        if (document.querySelector(".reviewer-bar .show-answer")) sessao.resto = resto;
        // o errado que ainda espera a hora sai da conta e aparece à parte: "faltam 3, 1 volta às 18:08"
        const voltam = Number(document.querySelector(".reviewer-bar .show-answer .stattxt .learn-count")?.textContent) || 0, faltam = (sessao.resto ?? 0) + sessao.restoFora;
        const total = sessao.feitos + faltam, tempo = sessao.tipo === "cinco" ? Math.min(1, (Date.now() - sessao.ini) / CINCO) : 0;
        barra.style.width = `${sessao.tipo === "cinco" ? Math.max(3, tempo * 100) : total ? Math.max(2, (sessao.feitos / total) * 100) : 0}%`;
        nome.textContent = sessao.baralho ? `${sessao.baralho}, ` : "";
        const espera = sessao.espera ? `, ${n(sessao.espera.q)} ${sessao.espera.q === 1 ? "volta" : "voltam"} ${aPartirDe(sessao.espera.q, sessao.espera.hora)}` : "";
        numero.textContent = sessao.tipo === "cinco" ? `cartão ${n(sessao.feitos + 1)}` : `${faltam === 1 ? "falta" : "faltam"} ${n(faltam)}${espera || (voltam && voltam < faltam ? `, ${n(voltam)} já ${voltam === 1 ? "visto" : "vistos"}` : "")}`;
        desfazer.disabled = !sessao.desfaz;
    }
    const grande = (texto, ease, classe) => {
        const original = document.querySelector(`.reviewer-bar .ease${ease}`), prazo = falarPrazo(original?.querySelector(".stattxt")?.textContent);
        return h("button", { type: "button", class: `pe-bt ${classe}`, "data-ms-ease": ease, onclick: () => void api.reviewer.answerCard(ease) }, texto, prazo && h("small", null, prazo));
    };
    const existe = (ease) => !!document.querySelector(`.reviewer-bar .ease${ease}`);

    /** As barras de cima e de baixo ficam da cor do cartão, se ela combinar com o tema: a tela vira uma peça só. */
    function pintarComoCartao() {
        let cor = "";
        try {
            const d = document.querySelector(".reviewer iframe")?.contentDocument, [r, g, b, a = 1] = getComputedStyle(d.body).backgroundColor.match(/[\d.]+/g).map(Number);
            const luz = (0.299 * r + 0.587 * g + 0.114 * b) / 255, escuro = raiz.classList.contains("night-mode");
            if (a === 1 && (escuro ? luz < 0.2 : luz > 0.85)) cor = `rgb(${r}, ${g}, ${b})`;
        } catch { /* sem cor própria, fica a do app */ }
        raiz.style.setProperty("--ms-cartao", cor || "var(--canvas)");
    }
    async function aoMostrarPergunta() {
        if (!estudando()) return;
        if (!sessao) sessao = novaSessao({ tipo: "baralho", nome: "", fila: [String((await backend.getCurrentDeck({}, quieto)).id)] });
        if (sessao.acabou) return void terminar();
        const card = api.reviewer.card, casa = card && (card.originalDeckId || card.deckId);
        esconder(false);
        if (!encaixar()) return;
        if (casa) sessao.baralho = semNumero((await backend.getDeck({ did: casa }, quieto)).name.split("::").at(-1));
        sessao.dids ??= await comOsDeDentro(sessao.fila);
        const espera = await voltaDepois(sessao.dids);
        if (api.reviewer.card !== card || !sessao) return;
        sessao.espera = espera;
        await Promise.resolve();
        pintarComoCartao();
        acoes.dataset.botoes = "1";
        acoes.replaceChildren(h("button", { type: "button", class: "pe-bt", onclick: () => void api.reviewer.getTypedAnswer() }, "Mostrar resposta"));
        andamento();
    }
    function aoMostrarResposta() {
        if (!sessao || !encaixar()) return;
        // o Svelte põe os botões originais na tela logo depois deste aviso
        requestAnimationFrame(() => {
            if (!existe(1)) return;
            const quatro = ler().botoes === 4;
            acoes.dataset.botoes = quatro ? "4" : "2";
            acoes.replaceChildren(...(quatro
                ? [h("span", { class: "ms-leg" }, "Errei"), h("span", { class: "ms-leg tres" }, "Acertei"), ...[["De novo", 1, "no"], ["Difícil", 2, "dif"], ["Bom", 3, "ok"], ["Fácil", 4, "fac"]].filter(([, e]) => existe(e)).map((b) => grande(...b))]
                : [grande("Errei", 1, "no"), grande("Acertei", 3, "ok")]));
        });
    }

    // --- mais opções
    function ouvir() {
        const r = api.reviewer.rendered, voz = window.speechSynthesis;
        if (!r || !voz) return;
        const lados = api.reviewer.state === "answer" ? [textoFalado(r.question, "pergunta").replaceAll(" lacuna ", " "), textoFalado(r.answer, "resposta")] : [textoFalado(r.question, "pergunta")];
        voz.cancel();
        for (const texto of lados.filter(Boolean)) voz.speak(Object.assign(new SpeechSynthesisUtterance(texto), { lang: "pt-BR" }));
    }
    function menu() {
        const linha = (desenho, texto, fn) => h("button", { type: "button", class: "pe-rw", onclick: () => { folha.fechar(); fn(); } }, h("span", { class: "ms-ic" }, icone(desenho)), h("span", { class: "pe-g" }, texto));
        folha.abrir("Este cartão", h("div", { class: "pe-ls" },
            window.speechSynthesis && linha("som", api.reviewer.state === "answer" ? "Ouvir pergunta e resposta" : "Ouvir a pergunta", ouvir),
            linha("lap", "Editar", () => api.actions.onEditCurrent()),
            linha("rel", "Pular até amanhã", () => void api.reviewer.buryCurrentCard()),
            linha("alvo", "Marcar para ver depois", () => void api.reviewer.toggleMark()),
            ponte.grupo?.doGrupo(api.reviewer.card?.noteId) && linha("fala", "Sugerir correção", () => ponte.grupo.sugerir(api.reviewer.card.noteId)),
            linha("cog", "Todas as opções do Anki", () => document.querySelector(".reviewer-bar .side.end > button:last-child")?.click())));
    }

    // --- o fim
    /** Encerra a sessão sem a tela do fim. O que foi respondido já está gravado. */
    function largar() {
        if (sessao?.filtro && !sessao.terminando) saindo = contarNoDia().catch((erro) => console.error("Modo simples:", erro));
        sessao = null;
        esconder(false);
    }
    function sair() {
        const terminando = sessao?.terminando;
        window.speechSynthesis?.cancel();
        largar();
        esconder(!!terminando, !!terminando);
        telaMudou();
        api.main.moveToState("deckBrowser");
    }
    async function terminar() {
        const s = sessao;
        if (!s || s.terminando) return;
        s.terminando = true;
        esconder(true, true);
        sair();
        try {
            if (s.filtro) {
                await contarNoDia();
                await apagarFiltro(s.filtro);
            }
            if (!s.feitos) return void api.main.reset();
            const [foto, r, errados, notas] = await Promise.all([fotografar(), db.first("select count(distinct cid), sum(time) from revlog where id>=? and ease>0", s.ini), db.all("select distinct cid from revlog where id>=? and ease=1", s.ini),
                // cada cartão conta uma vez: errou se levou algum De novo; senão, vale o último botão
                db.all("select e, count(*) from (select cid, ease e, max(id) from revlog where id>=?1 and ease>0 and cid not in (select cid from revlog where id>=?1 and ease=1) group by cid) group by e order by e", s.ini)]);
            const treinar = ponte.treino && errados.length > 0, ritmo = foto.ritmo;
            const falta = foto.soma.falta, volta = await voltaDepois(), amanha = falta ? null : await cargaDeAmanha(foto), [vistos, ms] = r.map((x) => Number(x ?? 0));
            const linha = (a, b, sub) => h("div", { class: "pe-rw" }, h("span", { class: "pe-g" }, a, sub && h("small", null, sub)), h("span", { class: "pe-v" }, b));
            const quatro = ler().botoes === 4, comoFoi = notas.map(([e, q]) => `${["", "", "Difícil", "Bom", "Fácil"][Number(e)]} ${n(Number(q))}`).join(", ");
            // só um deck, e ele acabou: quem quer continuar nele libera mais novos aqui
            const achar = (l) => l.reduce((t, b) => t ?? (b.did === (s.casa ?? s.fila[0]) ? b : achar(b.filhos)), undefined), deck = s.casa || (s.tipo === "baralho" && s.fila.length === 1) ? achar(foto.baralhos) : undefined;
            const maisDele = deck && !deck.falta && !deck.filtrado && (await novosDe(deck)) > 0;
            // "por hoje" não é a matéria inteira: aqui aparece quanto dela já foi visto e quando os novos acabam
            let materia = null;
            if (deck && !deck.filtrado && deck.total) {
                const u = deck.filhos.length && !foto.juntos ? null : await backend.getDeckConfigsForUpdate({ did: BigInt(deck.did) }, quieto);
                const porDia = u && !s.casa ? u.currentDeck.limits?.new ?? u.allConfig.map((x) => x.config).find((c) => c.id === u.currentDeck.configId).config.newPerDay : 0;
                materia = linha(`${deck.nome}, no total`, `${n(deck.vistos)} de ${n(deck.total)}`, deck.vistos >= deck.total ? "Você já viu todos. Agora são só revisões" : porDia ? `Com ${n(porDia)} por dia, vê todos em ${dias(diasParaVerTudo(deck.total - deck.vistos, porDia))}` : "Cartões já vistos");
            }
            fim = h("dialog", { class: "pe ms-fim", "aria-label": falta ? "Boa!" : "Pronto por hoje", onkeydown: semAtalhos, onclose: () => { fim?.remove(); fim = null; } },
                h("div", { class: "ms-fim-meio" }, h("div", { class: "ms-ok grande" }, icone("ok")), h("h1", { tabindex: "-1" }, falta ? "Boa!" : "Pronto por hoje"),
                    h("p", null, !falta ? "Você respondeu todos os cartões de hoje." : s.tipo === "baralho" && s.nome ? `Você respondeu tudo o que ${s.nome} tinha para hoje.` : `Você estudou ${cartoes(vistos)}.`),
                    h("div", { class: "pe-ls" }, linha("Cartões", n(vistos)), linha("Acertei", n(vistos - errados.length), quatro && comoFoi), linha("Errei", n(errados.length), quatro && errados.length > 0 && "Marcados De novo"), linha("Tempo", `${Math.max(1, Math.round(ms / 60000))} min`), ritmo ? linha("Sequência", ritmo.hojeConta ? dias(ritmo.dias) : `faltam ${n(ritmo.faltam)} hoje`) : !ponte.treino && linha("Sequência", dias(foto.sequencia.dias)), ritmo && linha("Nível", `${n(ritmo.nivel)}, faltam ${cartoes(ritmo.falta)}`),
                        materia, volta && linha("Ainda volta", volta.texto), falta ? linha("Ainda faltam hoje", `${cartoes(falta)}, ${minutosDoDia(foto.soma, foto.segundos)} min`) : linha("Amanhã", amanha.falta ? `cerca de ${cartoes(amanha.falta)}, ${minutosDoDia(amanha, foto.segundos)} min` : "nada marcado"))),
                h("div", { class: "ms-fim-pe" }, treinar && botao(errados.length === 1 ? "Treinar o que errei" : `Treinar os ${n(errados.length)} que errei`, () => { telaMudou(); fim?.close(); ponte.treino?.treinarErros(errados.map(([c]) => String(c))); },  "q"), maisDele && botao("Ver mais novos", () => { telaMudou(); fim?.close(); void maisNovos(deck); }, "q"), botao("Concluir", () => { telaMudou(); fim?.close(); })));
            document.body.append(fim);
            fim.showModal();
            fim.querySelector("h1").focus({ preventScroll: true });
            telaMudou();
            api.main.reset();
        } catch (erro) {
            console.error("Modo simples:", erro);
            api.main.reset();
        } finally {
            esconder(false);
        }
    }

    api.hooks.reviewerDidShowQuestion.append((...a) => void aoMostrarPergunta(...a));
    api.hooks.reviewerDidShowAnswer.append(aoMostrarResposta);
    api.hooks.reviewerDidAnswerCard.append(() => {
        if (!sessao) return;
        sessao.feitos++;
        sessao.caminho.push(sessao.atual);
        sessao.desfaz++;
        sessao.noBaralho++;
        if (sessao.tipo === "cinco" && Date.now() - sessao.ini >= CINCO) {
            sessao.acabou = true;
            esconder(true);
        }
    });
    api.hooks.stateDidUndo.append(() => {
        if (!sessao || !estudando()) return;
        sessao.feitos = Math.max(0, sessao.feitos - 1);
        sessao.desfaz = Math.max(0, sessao.desfaz - 1);
        const era = sessao.caminho.pop();
        if (!era || era === sessao.atual) return;
        // a resposta desfeita é do deck anterior: a sessão volta para ele, e o que tinha aberto continua na fila
        const s = sessao;
        s.atual = era;
        s.vazios.delete(era);
        void pendencias().then(({ por }) => {
            if (sessao !== s || s.atual !== era) return;
            contarFora(por);
            if (estudando()) andamento();
        }, console.error);
    });
    api.hooks.stateWillChange.append((novo, velho) => {
        if (velho === "review" && novo === "overview" && sessao && !sessao.terminando) esconder(true);
    });
    api.hooks.stateDidChange.append((novo, velho) => {
        if (novo !== "review") {
            raiz.classList.remove("ms-estudo");
            folha.fechar();
        }
        if (velho !== "review" || !sessao || sessao.terminando) return;
        if (novo !== "overview") return largar();
        void aoFecharBaralho();
    });
    /** O Anki volta para a tela do baralho quando a fila dele acaba (ou quando a pessoa sai pelo teclado). */
    async function aoFecharBaralho() {
        try {
            const resta = (await backend.getQueuedCards({ fetchLimit: 1, intradayLearningOnly: false }, quieto)).cards.length;
            if (resta) return largar();
            if (!sessao.noBaralho) sessao.vazios.add(sessao.atual ?? sessao.fila[0]);
            if (!(await proximo())) await terminar();
        } catch (erro) {
            console.error("Modo simples:", erro);
            largar();
        }
    }

    // --- dentro do cartão
    api.hooks.cardWillShow.append((html, cartao, lado) => {
        if (lado !== "reviewQuestion" && lado !== "reviewAnswer") return html;
        const css = api.reviewer.rendered?.notetype?.config?.css;
        return `${html}${estiloSimples(css) ? LETRA.replace("*LETRA", `*${raiz.style.getPropertyValue("--ms-letra") || 1}`) + (estiloDeFabrica(css) ? "" : NO_MEIO) : ""}${lado === "reviewAnswer" ? GESTO : SEM_GESTO}`;
    });
    api.hooks.webviewDidReceiveBridgeCommand.append((r, cmd) => {
        const [, acao, valor] = /^sophos:(mira|arrastar):([013])$/.exec(cmd) ?? [];
        if (!acao) return r;
        for (const b of acoes.querySelectorAll("[data-ms-ease]")) b.classList.toggle("ms-apaga", valor !== "0" && b.dataset.msEase !== valor);
        if (acao === "arrastar" && valor !== "0") void api.reviewer.answerCard(Number(valor));
        return [true, undefined];
    });

    return {
        comecar, cincoMinutos, arrumar, estudarCartoes, revisarAgora, novosDoDeck,
        parar() {
            window.speechSynthesis?.cancel();
            sessao = null;
            esconder(false);
            fim?.close();
            cima.remove();
            veu.remove();
            acoes.remove();
            document.querySelector(".reviewer-bar")?.classList.remove("ms-tem");
            raiz.classList.remove("ms-estudo");
            raiz.style.removeProperty("--ms-cartao");
        },
    };
}
