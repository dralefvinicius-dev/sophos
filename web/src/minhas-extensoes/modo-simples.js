/*
 * Modo simples: extensão do Sophos.
 * Licença: GNU AGPL v3 ou posterior, a mesma do Anki.
 *
 * Tela Hoje com um botão principal, estudo em tela cheia e Ajustes com cinco opções.
 * As telas originais do Anki não são alteradas: ficam escondidas ou ganham outro estilo
 * enquanto a extensão está ligada, e continuam a um toque (em "Mais"). Desligar devolve tudo.
 */
import { botao, cartoes, criarFolha, CSS_COMUM, dias, h, n, plural, ponte } from "./comum.js";
import { getMeta, setMeta } from "$web/app/profiles";
import { requestPersistentStorage, STORAGE_WARNING } from "$web/app/pwa";
import { onSync, syncAuth } from "$web/app/sync";
import { windows } from "$web/app/windows";

import { criarAjustes } from "./modo-simples-ajustes.js";
import * as contas from "./modo-simples-contas.js";
import { criarEstudo } from "./modo-simples-estudo.js";
import { comLetra, CSS, icone } from "./modo-simples-estilo.js";
import { criarInicio } from "./modo-simples-inicio.js";
import { criarJanelas } from "./modo-simples-janelas.js";
import { criarNovos } from "./modo-simples-novos.js";
import { criarTelas } from "./modo-simples-telas.js";
import { dataDeHoje, diasEntre } from "./plano-contas.js";
import { minutosDoDia, novosNoTempo, ritmoDe } from "./tempo-contas.js";
import { vigiarToqueDuplo } from "./toque-duplo.js";

const quieto = { alertOnError: false };
const DIA = 86400000;
const CSS_NATIVO = globalThis.CSS?.supports?.("-webkit-touch-callout", "none") ?? false;

export default {
    name: "Modo simples",
    setup(api) {
        const { backend, db } = api, raiz = document.documentElement;
        api.addStyle(comLetra(CSS_COMUM));
        api.addStyle(comLetra(CSS));
        raiz.classList.add("ms-on");
        /** No iPhone, -apple-system-body tem o tamanho de letra dos Ajustes; o padrão é 17 px. */
        function medirLetra() {
            if (!CSS_NATIVO) return;
            const regua = h("span", { style: "font:-apple-system-body;position:absolute;visibility:hidden" }, "a");
            document.body.append(regua);
            const px = parseFloat(getComputedStyle(regua).fontSize);
            regua.remove();
            if (px) raiz.style.setProperty("--ms-letra", String(Math.min(1.35, Math.max(0.9, px / 17)).toFixed(2)));
        }
        medirLetra();
        const aoVoltarAoApp = () => {
            if (document.visibilityState !== "visible") return;
            medirLetra();
            // com o app fechado o relógio para: ao abrir, confere quem já pode voltar
            if (dados?.volta && document.querySelector(".ms-topo")) void aoVoltar();
        };
        document.addEventListener("visibilitychange", aoVoltarAoApp);
        const guarda = vigiarToqueDuplo(), { telaMudou } = guarda;
        /** Os quatro botões do Anki, a não ser que a pessoa tenha escolhido dois nos Ajustes. */
        const ler = () => {
            const c = { motor: true, ...api.getConfig({}) };
            return { ...c, botoes: c.escolheuBotoes ? c.botoes : 4 };
        };
        const guardar = (mudancas) => api.setConfig({ ...ler(), ...mudancas });
        const folha = criarFolha(telaMudou);
        const topo = h("section", { class: "pe ms-topo", "aria-label": "Hoje" }), lista = h("section", { class: "pe ms-baralhos", "aria-label": "Decks" });
        const abertos = new Set();
        let dados = null, rodada = 0, perguntou = null;

        /** Sequência, folgas e nível, da extensão Treino. Null sem ela ou com a sequência desligada. */
        async function ritmoDoDia(falta) {
            try {
                const r = await ponte.treino?.ritmo();
                return r && !falta && (await ponte.treino.fecharDia(r)) ? await ponte.treino.ritmo() : r ?? null;
            } catch (erro) {
                console.error("Modo simples:", erro);
                return null;
            }
        }
        /** Uma opção da coleção, ou null se ela nunca foi mudada. */
        const lerDaColecao = (val) => backend.getConfigJson({ val }, quieto).then((r) => JSON.parse(new TextDecoder().decode(r.json)), () => null);
        /** Uma leitura da coleção para a tela Hoje. Nada é gravado. */
        async function fotografar() {
            const tempo = await backend.schedTimingToday({}, quieto), viraEm = Number(tempo.nextDayAt);
            const [arvore, porBaralho, estudo, dia, col, passado, juntos, antecipa] = await Promise.all([
                backend.deckTree({ now: BigInt(Math.floor(Date.now() / 1000)) }, quieto),
                db.all("select case when odid then odid else did end d, count(*), sum(type<>0) from cards group by d"),
                db.first("select sum(case when type=0 then time end), sum(type=0), sum(case when type in (1,2) then time end), sum(type=1) from revlog where id>? and ease>0", (viraEm - 90 * 86400) * 1000),
                db.all("select distinct cast((?1 - id/1000)/86400 as int) from revlog where ease>0", viraEm),
                db.first("select ls from col"),
                db.first("select count(*), min(id), sum(type=1 and ease>0) from revlog"),
                lerDaColecao("applyAllParentLimits"),
                lerDaColecao("collapseTime"),
            ]);
            const ritmo = await ritmoDoDia(contas.somarHoje(contas.baralhos(arvore, new Map())).falta);
            const cont = new Map(porBaralho.map(([d, total, vistos]) => [String(d), { total, vistos }])), todos = contas.baralhos(arvore, cont);
            const [msNovos, novos, msRevisoes, revisoes] = (estudo ?? []).map((x) => Number(x ?? 0));
            return {
                ritmo, /** O limite da matéria vale também dentro dos decks dela? */ juntos: juntos === true, /** Quantos segundos antes da hora o Anki já mostra quem está nos minutos. */ antecipa: Number(antecipa ?? 1200), hoje: tempo.daysElapsed, hojeISO: dataDeHoje(viraEm), viraEm, baralhos: todos, soma: contas.somarHoje(todos), segundos: ritmoDe({ msNovos, novos, msRevisoes, revisoes }),
                sequencia: contas.sequencia(dia.map(([d]) => d)), total: porBaralho.reduce((t, [, k]) => t + k, 0), nuvem: Number(col?.[0] ?? 0),
                veterano: contas.veterano(Number(passado?.[0] ?? 0), Number(passado?.[1] ?? 0), Date.now()), revisoes: Number(passado?.[2] ?? 0),
            };
        }

        /** O que vem amanhã, dentro dos limites de cada baralho: { novos, revisar, falta }. */
        async function cargaDeAmanha(foto) {
            const grupos = await db.all(`select case when odid then odid else did end d, sum(type=2 and queue in (2,-2,-3) and v<=?1), sum(type=2 and queue in (2,-2,-3) and v=?1+1), sum(type=0 and queue<>-1)
                from (select *, case when odid and odue then odue else due end v from cards) group by d`, foto.hoje);
            const por = new Map(grupos.map(([d, ...x]) => [String(d), x])), juntar = (b) => b.filhos.map(juntar).reduce((t, x) => t.map((v, k) => v + x[k]), por.get(b.did) ?? [0, 0, 0]);
            const partes = await Promise.all(foto.baralhos.filter((b) => !b.filtrado && b.total).map(async (b) => {
                const u = await backend.getDeckConfigsForUpdate({ did: BigInt(b.did) }, quieto), c = u.allConfig.map((x) => x.config).find((x) => x.id === u.currentDeck.configId).config;
                const [sobra, vencem, novos] = juntar(b);
                return contas.amanha({ vencem, sobra, novos, limiteRevisoes: u.currentDeck.limits.review ?? c.reviewsPerDay, limiteNovos: u.currentDeck.limits.new ?? c.newPerDay });
            }));
            return partes.reduce((t, x) => ({ novos: t.novos + x.novos, revisar: t.revisar + x.revisar, falta: t.falta + x.novos + x.revisar }), { novos: 0, revisar: 0, falta: 0 });
        }

        /** O que ainda volta hoje e espera a hora, em todos os decks ou só em alguns: { q, em, texto: "1 cartão às 21:40" }, ou null. */
        async function voltaDepois(dids) {
            const agora = Date.now(), so = dids ? ` and did in (${dids.map(BigInt).join(",")})` : "", [q, quando] = await db.first(`select count(*), min(due) from cards where queue=1 and due>?${so}`, Math.floor(agora / 1000));
            if (!Number(q)) return null;
            const em = Number(quando) * 1000, hora = contas.horaDaVolta(em, agora);
            return { q: Number(q), em, hora, texto: `${cartoes(Number(q))} ${contas.aPartirDe(Number(q), hora)}` };
        }
        /** A tela Hoje se refaz sozinha na hora em que o próximo cartão volta. */
        let despertador = 0;
        function acordarEm(volta) {
            clearTimeout(despertador);
            if (volta) despertador = setTimeout(() => document.querySelector(".ms-topo") && void aoVoltar(), Math.min(2 ** 31 - 1, Math.max(0, volta.em - Date.now()) + 1500));
        }
        const didsDe = (b) => [b.did, ...b.filhos.flatMap(didsDe)];
        const novosDe = async (b) => Number(await db.scalar(`select count(*) from cards where queue=0 and did in (${didsDe(b).map(BigInt).join(",")})`) ?? 0);
        const verNoAnki = (b) => void backend.setCurrentDeck({ did: BigInt(b.did) }, quieto).then(() => api.main.moveToState("overview"));
        /** O deck acabou por hoje: dá para liberar mais novos, com o recurso do próprio Anki. Vale só para hoje. */
        async function maisNovos(b) {
            const sobram = b.filtrado ? 0 : await novosDe(b), volta = await voltaDepois(didsDe(b));
            if (!sobram) return verNoAnki(b);
            const liberar = async (q) => {
                folha.fechar();
                try {
                    await backend.extendLimits({ deckId: BigInt(b.did), newDelta: q, reviewDelta: 0 }, quieto);
                    if (!(await estudo.comecar({ tipo: "baralho", nome: b.nome, fila: [b.did] }))) await api.dialogs.showWarning("Não deu para liberar mais cartões hoje. O limite de revisões por dia deste deck já foi atingido.");
                } catch (erro) {
                    await api.dialogs.showError(erro);
                }
            };
            folha.abrir(`${b.nome}: pronto por hoje`, h("p", { class: "pe-s", style: "margin:-6px 4px 0;font-size:.95rem" }, `${volta ? `${volta.q > 1 ? "Voltam" : "Volta"} ${volta.texto}. ` : ""}${sobram === 1 ? "Falta 1 cartão novo" : `Faltam ${n(sobram)} cartões novos`} neste deck. Cada um que você vê hoje volta como revisão nos próximos dias, então aumente aos poucos.`),
                h("div", { class: "pe-pilha" }, ...[...new Set([5, 10, 20].map((q) => Math.min(q, sobram)))].map((q, i) => botao(q === 1 ? "Ver mais 1 hoje" : `Ver mais ${n(q)} hoje`, () => void liberar(q), i ? "q" : "")), botao("Mudar os novos de todo dia", () => void escolha.abrir(b.did), "q"), h("button", { type: "button", class: "ms-link", onclick: () => { folha.fechar(); verNoAnki(b); } }, "Ver a tela do Anki")));
        }

        const escolha = criarNovos({ api, ler, guardar, folha, fotografar, ajustes: { aplicar: (x) => ajustes.aplicar(x) }, aoMudar: async () => { await ajustes.atualizar(); await aoVoltar(); } });
        const estudo = criarEstudo({ api, ler, guardar, telaMudou, folha, fotografar, cargaDeAmanha, voltaDepois, novosDe, maisNovos, botoesProntos: () => ajustes.botoesProntos() });
        const ajustes = criarAjustes({ api, ler, guardar, telaMudou, aoFechar: () => void aoVoltar(), refazerPerguntas, escolherNovos: () => void escolha.abrir() });
        const inicio = criarInicio({ api, ler, guardar, telaMudou, ajustes, aoFechar: () => { void aoVoltar(); telas.atualizar(); void avisarArmazenamento(); } });
        /** Das próximas vezes, as perguntas partem do que já foi respondido e dá para sair sem mudar nada. */
        async function refazerPerguntas(id) {
            const foto = await fotografar();
            const respondeu = !!ler().inicio?.objetivo, comecando = foto.total > 0 && !foto.veterano && !respondeu;
            await inicio.abrir(foto, comecando ? undefined : id ?? (respondeu && foto.total ? await ajustes.principal(foto.baralhos) : undefined));
        }
        const janelas = criarJanelas({ api });
        const telas = criarTelas({ api, ler, telaMudou, folha, ajustes, fotografar, refazerPerguntas, maisNovos, telaOriginal: () => mostrarOriginal(true), estudar: (b) => void estudo.comecar({ tipo: "baralho", nome: b.nome, fila: [b.did] }) });

        /** O aviso original de que o navegador pode apagar os dados, depois das perguntas em vez de por baixo delas. */
        async function avisarArmazenamento() {
            if (!ler().avisarArmazenamento) return;
            guardar({ avisarArmazenamento: undefined });
            if (!(await requestPersistentStorage())) await api.dialogs.showWarning(STORAGE_WARNING);
        }

        // --- a tela Hoje
        const mostrarOriginal = (sim) => {
            raiz.classList.toggle("ms-lista", sim);
            document.querySelector(".deck-browser .content")?.scrollTo(0, 0);
            telaMudou();
            desenhar();
        };
        const redondo = (nome, desenho, onclick) => h("button", { type: "button", class: "ms-rd", "aria-label": nome, onclick }, icone(desenho));

        /** Sem nenhum cartão, a tela só diz por onde começar. */
        function semCartoes() {
            const linha = (desenho, texto, nota, onclick) => h("button", { type: "button", class: "pe-rw", onclick }, h("span", { class: "ms-ic" }, icone(desenho)), h("span", { class: "pe-g" }, texto, h("small", null, nota)), h("span", { class: "pe-seta", "aria-hidden": "true" }, "›"));
            return h("div", { class: "ms-vazio" },
                h("header", { class: "ms-cab" }, h("h1", null, "Falta só o conteúdo"), redondo("Ajustes", "cog", () => void ajustes.abrir())),
                h("p", { class: "ms-in-nota" }, "Você ainda não tem cartões. Escolha por onde começar."),
                h("div", { class: "pe-ls" },
                    linha("trazer", "Importar arquivo", "Cartões do Anki ou de outro app: .apkg, .colpkg", () => void api.actions.onImport()),
                    linha("nuvem", "Entrar no AnkiWeb", "Baixa a coleção da sua conta", () => void onSync()),
                    linha("lap", "Criar o primeiro cartão", "Pergunta e resposta", () => api.actions.onAddCard())),
                h("button", { type: "button", class: "ms-link", onclick: () => mostrarOriginal(true) }, "Ver a tela do Anki"));
        }
        function cartaoDoDia(foto) {
            const { soma, segundos } = foto;
            if (!soma.falta) {
                const linha = h("p", { class: "pe-s" }, " ");
                cargaDeAmanha(foto).then((q) => {
                    const amanha = q.falta ? `Amanhã: cerca de ${cartoes(q.falta)}, ${minutosDoDia(q, segundos)} min.` : "Nada marcado para amanhã.";
                    linha.replaceChildren(...(foto.volta ? [`${foto.volta.q > 1 ? "Voltam" : "Volta"} ${foto.volta.texto}.`, h("br")] : []), amanha);
                }, console.error);
                return h("div", { class: "pe-cd ms-pronto" }, h("span", { class: "ms-ok" }, icone("ok")), h("div", null, h("h3", null, foto.volta ? "Pronto por enquanto" : "Pronto por hoje"), linha));
            }
            const cor = (classe, q, um, muitos) => q > 0 && h("span", null, h("i", { class: classe }), `${n(q)} ${q === 1 ? um : muitos}`);
            return h("div", { class: "pe-cd" },
                h("div", { class: "ms-dia" }, h("span", null, h("span", { class: "pe-num" }, n(soma.falta)), soma.falta === 1 ? "cartão" : "cartões"), h("span", { class: "pe-v" }, `cerca de ${minutosDoDia(soma, segundos)} min`)),
                h("div", { class: "ms-lg" }, cor("novo", soma.novos, "novo", "novos"), cor("apr", soma.aprendendo, "para rever agora", "para rever agora"), cor("rev", soma.revisar, "revisão", "revisões")),
                foto.volta && h("p", { class: "pe-s ms-volta-as" }, `${foto.volta.q > 1 ? "Voltam" : "Volta"} ${foto.volta.texto}.`),
                botao("Estudar agora", () => void estudo.comecar({ tipo: "tudo", nome: "Hoje", fila: foto.baralhos.filter((b) => b.falta).map((b) => b.did) })),
                minutosDoDia(soma, segundos) > 5 && botao("Só tenho 5 minutos", () => void estudo.cincoMinutos(foto), "q ms-menor"));
        }
        function pecas(foto) {
            const s = foto.sequencia, marcada = ler().dataDaProva, falta = marcada ? diasEntre(foto.hojeISO, marcada) : -1;
            // a data respondida no começo espera aqui até a pessoa dizer o que cai na prova
            const p = ponte.provas[0] ?? (falta >= 0 ? { falta: falta ? dias(falta) : "É hoje", nome: "Escolha os decks" } : null);
            const r = foto.ritmo, sequencia = (b, nota) => [h("small", null, icone("fogo"), "Sequência"), h("b", null, b), h("small", null, nota)];
            return h("div", { class: "ms-dois" },
                r ? h("button", { type: "button", class: "pe-cd", onclick: () => ponte.treino?.abrirSequencia() }, ...sequencia(r.dias ? dias(r.dias) : "Comece hoje", r.hojeConta ? (r.folgas ? plural(r.folgas, "folga guardada", "folgas guardadas") : "Hoje já conta") : `${r.faltam === 1 ? "Falta" : "Faltam"} ${cartoes(r.faltam)} hoje`))
                    : !ponte.treino && h("div", { class: "pe-cd" }, ...sequencia(s.dias ? dias(s.dias) : "Comece hoje", s.dias && !s.estudouHoje ? "Estude hoje para manter" : s.dias ? "Hoje já conta" : "1 cartão já vale")),
                ponte.novaProva && h("button", { type: "button", class: "pe-cd", onclick: () => (p?.id ? ponte.verProva(p.id) : ponte.novaProva(p && marcada)) }, h("small", null, icone("alvo"), "Prova"), h("b", null, p ? p.falta : "Cadastrar"), h("small", null, p ? p.nome : "Divide os novos até a data")));
        }
        function linhaDoBaralho(b, nivel = 0) {
            const aberto = abertos.has(b.did), pct = b.total ? Math.round((b.vistos / b.total) * 100) : 0;
            const estudar = () => (b.falta ? void estudo.comecar({ tipo: "baralho", nome: b.nome, fila: [b.did] }) : void maisNovos(b));
            const linha = h("div", { class: "ms-br", style: `--nivel:${nivel}` },
                h("button", { type: "button", class: "pe-rw", onclick: estudar, "aria-label": `${b.nome}: ${b.falta ? `${cartoes(b.falta)} hoje` : "nada para hoje"}, ${pct}% já começado` },
                    h("span", { class: "pe-g" }, b.nome, b.total > 0 && h("small", null, `${n(b.vistos)} de ${n(b.total)} já vistos`), b.total > 0 && h("span", { class: "ms-pb" }, h("i", { style: `width:${pct}%` }))), h("span", { class: "pe-v" }, b.falta ? `${n(b.falta)} hoje` : "✓"), !b.filhos.length && h("span", { class: "pe-seta", "aria-hidden": "true" }, "›")),
                b.filhos.length > 0 && h("button", { type: "button", class: "ms-abre", "aria-expanded": String(aberto), "aria-label": `${aberto ? "Recolher" : "Mostrar"} os decks de ${b.nome}`, onclick: () => { aberto ? abertos.delete(b.did) : abertos.add(b.did); desenhar(); } }, icone("baixo")));
            return [linha, ...(aberto ? b.filhos.flatMap((f) => linhaDoBaralho(f, nivel + 1)) : [])];
        }
        /** O tempo escolhido no começo ainda vale? Cada baralho a mais soma outro limite de novos. */
        async function conferirTempo(foto) {
            const { inicio: resposta, semDividir = 0 } = ler(), q = contas.comNovos(foto.baralhos).length;
            if (!resposta?.minutos || q < 2 || q <= semDividir) return null;
            const usos = await ajustes.presetsDe(foto.baralhos), id = usos[0].id;
            if (usos.some((x) => x.id !== id || x.proprio)) return null;
            const { novos } = await ajustes.valores(id, foto.baralhos), cada = contas.novosEmCada(resposta.minutos, foto.segundos, q);
            return novos * q > novosNoTempo(resposta.minutos, foto.segundos) * 1.25 && cada < novos ? { id, q, soma: novos * q, cada, minutos: resposta.minutos } : null;
        }
        function avisoDeTempo({ id, q, soma, cada, minutos }) {
            const dividir = botao(`Usar ${n(cada)} em cada`, async () => {
                dividir.disabled = true;
                try {
                    await ajustes.aplicar({ id, novo: false, lembrarAntes: true, mudancas: { newPerDay: cada } });
                } catch (erro) {
                    console.error("Modo simples:", erro);
                    await api.dialogs.showWarning(`Não deu para salvar: ${api.dialogs.errorMessage(erro)}`);
                }
                await aoVoltar();
            });
            return h("div", { class: "pe-cd ms-copia" }, h("h3", null, `São ${n(soma)} novos por dia em ${n(q)} decks`), h("p", { class: "pe-s" }, `É mais do que cabe nos seus ${minutos} minutos, contando as revisões que vêm depois.`),
                h("div", { class: "pe-dupla" }, botao("Deixar assim", () => { guardar({ semDividir: q }); dados.acerto = null; desenhar(); }, "q"), dividir));
        }
        /** Quem importou os cartões antes de responder às perguntas ainda está com os valores de fábrica do Anki. */
        const faltaPlano = (foto) => foto.total > 0 && !ler().inicio?.objetivo && !ler().inicio?.semPlano;
        const avisoDePlano = () => h("div", { class: "pe-cd ms-copia" }, h("h3", null, "Monte o seu plano"), h("p", { class: "pe-s" }, "São três perguntas. O app acerta quantos cartões novos por dia cabem no seu tempo."),
            h("div", { class: "pe-dupla" }, botao("Agora não", () => { guardar({ inicio: { ...ler().inicio, semPlano: true } }); desenhar(); }, "q"), botao("Responder", () => void inicio.abrir(dados))));
        /** Entrou na conta, mas a coleção nunca foi enviada: sem isto, a pessoa acha que já tem cópia. */
        function avisoDeNuvem(foto) {
            if (!foto.total || foto.nuvem || !syncAuth() || Date.now() < (ler().adiarNuvem ?? 0)) return null;
            return h("div", { class: "pe-cd ms-copia" }, h("h3", null, "Falta enviar os cartões"), h("p", { class: "pe-s" }, "Você entrou no AnkiWeb, mas os cartões continuam só neste aparelho."),
                h("div", { class: "pe-dupla" }, botao("Agora não", () => { guardar({ adiarNuvem: Date.now() + 3 * DIA }); desenhar(); }, "q"), botao("Enviar", () => void onSync().then(aoVoltar))));
        }
        /** Um baralho assinado tem versão nova. */
        function avisoDeGrupo() {
            const a = ponte.grupo?.aviso();
            return a && h("div", { class: "pe-cd ms-copia" }, h("h3", null, `Versão nova de "${a.nome}"`), h("p", { class: "pe-s" }, `${a.autor} mudou o deck. Veja o que mudou antes de atualizar.`),
                h("div", { class: "pe-dupla" }, botao("Depois", () => { a.adiar(); desenhar(); }, "q"), botao("Ver", a.ver)));
        }
        function avisoDeCopia(foto) {
            const cfg = ler(), ultima = Math.max(cfg.copia ?? 0, foto.nuvem), agora = Date.now();
            if (!foto.total || agora - ultima < 7 * DIA || agora < (cfg.adiarCopia ?? 0) || (!ultima && foto.sequencia.dias < 3)) return null;
            return h("div", { class: "pe-cd ms-copia" }, h("h3", null, "Guarde uma cópia"), h("p", { class: "pe-s" }, ultima ? `A última foi em ${contas.quando(ultima, agora)}. Se o ícone for apagado, o que não tem cópia se perde.` : "Você ainda não fez nenhuma. Se o ícone for apagado, os cartões se perdem."),
                h("div", { class: "pe-dupla" }, botao("Agora não", () => { guardar({ adiarCopia: agora + 7 * DIA }); desenhar(); }, "q"), botao("Fazer cópia", () => void api.actions.onExport())));
        }
        /** O que a tela Hoje das Matérias e decks pede ao resto do app. */
        const acoes = {
            estudar: (b) => void estudo.comecar({ tipo: "baralho", nome: b.nome, fila: [b.did] }), maisNovos, revisarAgora: () => estudo.revisarAgora(dados), cincoMinutos: () => estudo.cincoMinutos(dados), novosDoDeck: estudo.novosDoDeck,
            novosPorDia: () => void escolha.abrir(), ajustes: () => void ajustes.abrir(), pronto: () => cartaoDoDia(dados), get dataDaProva() { return ler().dataDaProva; },
            /** Abre a aba Decks: no começo dela, ou no lugar que já foi escolhido. */
            explorar(noLugar) { if (!noLugar) ponte.materias.raiz(); void telas.abrir("decks"); },
        };
        function desenhar() {
            if (!dados) return;
            if (raiz.classList.contains("ms-lista")) {
                topo.replaceChildren(h("div", { class: "ms-volta" }, h("button", { type: "button", class: "pe-bt q ms-menor", onclick: () => mostrarOriginal(false) }, "‹ Voltar para Hoje")));
                lista.replaceChildren();
                return;
            }
            lista.classList.toggle("mt-baixo", !!ponte.materias);
            if (ponte.materias && dados.total) {
                const nova = ponte.materias.telaHoje(dados, acoes), avisos = [ponte.materias.avisoDeOrganizar(dados.chegaram), faltaPlano(dados) && avisoDePlano()];
                topo.replaceChildren(...[...nova.topo, ...avisos].filter(Boolean));
                lista.replaceChildren(...[...nova.lista, dados.acerto && !ponte.provas.length && avisoDeTempo(dados.acerto), avisoDeGrupo(), avisoDeNuvem(dados) ?? avisoDeCopia(dados)].filter(Boolean));
                return;
            }
            topo.replaceChildren(...(dados.total ? [h("header", { class: "ms-cab" }, h("h1", null, "Hoje"), redondo("Ajustes", "cog", () => void ajustes.abrir())), ...(faltaPlano(dados) ? [avisoDePlano()] : []), cartaoDoDia(dados), pecas(dados), ...(dados.ritmoDosNovos ? [h("div", { class: "pe-ls ms-novos" }, h("button", { type: "button", class: "pe-rw", onclick: () => void escolha.abrir() }, h("span", { class: "pe-g" }, "Novos por dia"), h("span", { class: "pe-v" }, dados.ritmoDosNovos), h("span", { class: "pe-seta", "aria-hidden": "true" }, "›")))] : []), ...(dados.acerto && !ponte.provas.length ? [avisoDeTempo(dados.acerto)] : [])] : [semCartoes()]));
            lista.replaceChildren(...(dados.baralhos.length && !(ponte.materias && !dados.total) ? [
                h("div", { class: "pe-hd" }, "Decks", h("button", { type: "button", onclick: () => void telas.abrir("baralhos", { deHoje: true }) }, "Gerenciar")),
                h("div", { class: "pe-ls" }, dados.baralhos.flatMap((b) => linhaDoBaralho(b))),
            ] : []), ...[avisoDeGrupo(), avisoDeNuvem(dados) ?? avisoDeCopia(dados)].filter(Boolean));
        }
        function encaixar() {
            const area = document.querySelector(".deck-browser .content");
            if (area && topo.parentElement !== area) area.append(topo, lista);
            return !!area;
        }
        async function aoVoltar() {
            if (!encaixar()) return;
            const minha = ++rodada;
            desenhar();
            try {
                if (await estudo.arrumar()) return; // apagou o baralho dos 5 minutos: a lista vai ser refeita
                const novos = await fotografar();
                novos.volta = await voltaDepois();
                acordarEm(novos.volta);
                novos.acerto = await conferirTempo(novos);
                novos.ritmoDosNovos = await escolha.resumo(novos).catch(() => null);
                novos.chegaram = await ponte.materias?.chegaram().catch(() => null);
                if (minha !== rodada) return;
                dados = novos;
                desenhar();
                void janelas.sairDoPadrao(dados);
                if (dados.total) {
                    if (await ponte.materias?.limiteDaMateria()) return void api.main.reset(); // o que falta hoje em cada deck é outro
                    await ajustes.cuidarDosPassos();
                    await ajustes.cuidarDoMotor(dados.revisoes);
                    if (await escolha.porVinte(dados)) return void api.main.reset();
                }
                await perguntarSeFalta();
            } catch (erro) {
                console.error("Modo simples:", erro);
            }
        }
        /**
         * As perguntas abrem sozinhas uma vez: com a coleção vazia, ou logo depois de importar.
         * Quem já estuda há tempo no Anki só vê o convite na tela Hoje.
         */
        async function perguntarSeFalta() {
            const vez = dados?.total ? "com cartões" : "vazia";
            if (!dados || perguntou === vez || abertas || telas.aberta() || raiz.classList.contains("ms-lista") || !document.querySelector(".ms-topo") || document.querySelector(".dialog-backdrop, .progress-backdrop, dialog[open]")) return;
            const { inicio: resposta } = ler();
            if (dados.total ? dados.veterano || !faltaPlano(dados) || resposta?.vistas : resposta) return;
            perguntou = vez;
            if (dados.total) guardar({ inicio: { ...resposta, vistas: true } });
            await inicio.abrir(dados);
        }
        let abertas = 0;
        const semJanelas = windows.subscribe((l) => {
            const fechou = abertas && !l.length;
            abertas = l.length;
            if (fechou && document.querySelector(".ms-topo")) setTimeout(() => void perguntarSeFalta(), 350);
        });
        ponte.aoMudar = (limites) => {
            if (ponte.provas.length && ler().dataDaProva) guardar({ dataDaProva: undefined });
            if (limites) return void aoVoltar(); // o freio ou o total mudou o que falta hoje
            if (document.querySelector(".ms-topo")) desenhar();
        };
        ponte.estudarCartoes = (cids, nome) => estudo.estudarCartoes(cids, nome);
        /** Um jogo terminou ou a sequência foi ligada ou desligada: a tela que estiver aberta se atualiza. */
        ponte.aoTreinar = () => { telas.atualizar(); ajustes.atualizar(); void aoVoltar(); };
        ponte.aoLigarTreino = () => { telas.aoLigarTreino(); void aoVoltar(); };
        ponte.aoLigarMaterias = () => { telas.aoLigarMaterias(); ajustes.atualizar(); void aoVoltar(); };
        /** Do Progresso: estuda um deck, ou oferece mais novos se ele já acabou por hoje. */
        ponte.estudarDeck = async (did) => {
            const foto = await fotografar(), achar = (l) => l.reduce((t, b) => t ?? (b.did === did ? b : achar(b.filhos)), undefined), b = achar(foto.baralhos);
            if (!b) return;
            if (!b.falta) return void maisNovos(b);
            telas.fechar();
            await estudo.comecar({ tipo: "baralho", nome: b.nome, fila: [did] });
        };
        ponte.aoLigarCriar = () => { telas.aoLigarCriar(); void aoVoltar(); };
        ponte.aoMudarGrupo = () => { telas.atualizar(); void aoVoltar(); };
        api.hooks.deckBrowserDidRender.append(aoVoltar);
        api.hooks.profileDidOpen.append(() => {
            dados = null;
            perguntou = null;
            telas.fechar();
            inicio.fechar();
            // na primeira visita, as perguntas ficam no lugar das boas-vindas, que só oferecem o AnkiWeb
            if (ler().inicio || syncAuth() || getMeta("welcomed", false)) return;
            setMeta("welcomed", true);
            if (getMeta("storageWarned", false)) return;
            setMeta("storageWarned", true);
            guardar({ avisarArmazenamento: true });
        });
        api.hooks.stateDidChange.append((novo) => { if (novo !== "deckBrowser") raiz.classList.remove("ms-lista"); });

        // qualquer arquivo .colpkg baixado pelo app conta como cópia, venha de onde vier
        const aoBaixar = (e) => {
            const a = e.target.closest?.("a[download]");
            if (!a || !/\.colpkg$/i.test(a.download)) return;
            guardar({ copia: Date.now() });
            desenhar();
            ajustes.atualizar();
        };
        document.addEventListener("click", aoBaixar, true);

        api.setConfigAction(() => void ajustes.abrir());
        api.onUnload(() => {
            rodada++;
            clearTimeout(despertador);
            Object.assign(ponte, { aoMudar: null, estudarCartoes: null, aoTreinar: null, aoLigarTreino: null, aoLigarCriar: null, aoMudarGrupo: null, aoLigarMaterias: null, estudarDeck: null });
            document.removeEventListener("click", aoBaixar, true);
            document.removeEventListener("visibilitychange", aoVoltarAoApp);
            raiz.style.removeProperty("--ms-letra");
            guarda.parar();
            folha.fechar();
            inicio.fechar();
            ajustes.fechar();
            estudo.parar();
            semJanelas();
            telas.parar();
            janelas.parar();
            topo.remove();
            lista.remove();
            raiz.classList.remove("ms-on", "ms-lista");
        });
        if (document.querySelector(".deck-browser")) void aoVoltar();
    },
};
