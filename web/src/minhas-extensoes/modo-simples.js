/*
 * Modo simples: extensão do Sophos.
 * Licença: GNU AGPL v3 ou posterior, a mesma do Anki.
 *
 * Tela Hoje com um botão principal, estudo em tela cheia e Ajustes com cinco opções.
 * As telas originais do Anki não são alteradas: ficam escondidas enquanto a extensão está
 * ligada e continuam a um toque ("Gerenciar", "Opções avançadas"). Desligar devolve tudo.
 */
import { botao, cartoes, criarFolha, CSS_COMUM, dias, h, n, ponte } from "./comum.js";
import { getMeta, setMeta } from "$web/app/profiles";
import { requestPersistentStorage, STORAGE_WARNING } from "$web/app/pwa";
import { onSync, syncAuth } from "$web/app/sync";

import { criarAjustes } from "./modo-simples-ajustes.js";
import * as contas from "./modo-simples-contas.js";
import { criarEstudo } from "./modo-simples-estudo.js";
import { comLetra, CSS, icone } from "./modo-simples-estilo.js";
import { criarInicio } from "./modo-simples-inicio.js";
import { dataDeHoje, diasEntre } from "./plano-contas.js";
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
        const aoVoltarAoApp = () => document.visibilityState === "visible" && medirLetra();
        document.addEventListener("visibilitychange", aoVoltarAoApp);
        const guarda = vigiarToqueDuplo(), { telaMudou } = guarda;
        const ler = () => ({ botoes: 2, ...api.getConfig({}) });
        const guardar = (mudancas) => api.setConfig({ ...ler(), ...mudancas });
        const folha = criarFolha(telaMudou);
        const topo = h("section", { class: "pe ms-topo", "aria-label": "Hoje" }), lista = h("section", { class: "pe ms-baralhos", "aria-label": "Baralhos" });
        const abertos = new Set();
        let dados = null, rodada = 0, perguntou = false;

        /** Uma leitura da coleção para a tela Hoje. Nada é gravado. */
        async function fotografar() {
            const tempo = await backend.schedTimingToday({}, quieto), viraEm = Number(tempo.nextDayAt);
            const [arvore, porBaralho, estudo, dia, col] = await Promise.all([
                backend.deckTree({ now: BigInt(Math.floor(Date.now() / 1000)) }, quieto),
                db.all("select case when odid then odid else did end d, count(*), sum(type<>0) from cards group by d"),
                db.first("select sum(t), count(*) from (select sum(time) t from revlog where id>?2 and ease>0 group by cid, cast((?1 - id/1000)/86400 as int))", viraEm, (viraEm - 30 * 86400) * 1000),
                db.all("select distinct cast((?1 - id/1000)/86400 as int) from revlog where ease>0", viraEm),
                db.first("select ls from col"),
            ]);
            const cont = new Map(porBaralho.map(([d, total, vistos]) => [String(d), { total, vistos }])), todos = contas.baralhos(arvore, cont);
            return {
                hoje: tempo.daysElapsed, hojeISO: dataDeHoje(viraEm), viraEm, baralhos: todos, soma: contas.somarHoje(todos), segundos: contas.ritmo(estudo?.[0] ?? 0, estudo?.[1] ?? 0),
                sequencia: contas.sequencia(dia.map(([d]) => d)), total: porBaralho.reduce((t, [, k]) => t + k, 0), nuvem: Number(col?.[0] ?? 0),
            };
        }

        /** Quantos cartões vêm amanhã, dentro dos limites de cada baralho. */
        async function cargaDeAmanha(foto) {
            const grupos = await db.all(`select case when odid then odid else did end d, sum(type=2 and queue in (2,-2,-3) and v<=?1), sum(type=2 and queue in (2,-2,-3) and v=?1+1), sum(type=0 and queue<>-1)
                from (select *, case when odid and odue then odue else due end v from cards) group by d`, foto.hoje);
            const por = new Map(grupos.map(([d, ...x]) => [String(d), x])), juntar = (b) => b.filhos.map(juntar).reduce((t, x) => t.map((v, k) => v + x[k]), por.get(b.did) ?? [0, 0, 0]);
            const partes = await Promise.all(foto.baralhos.filter((b) => !b.filtrado && b.total).map(async (b) => {
                const u = await backend.getDeckConfigsForUpdate({ did: BigInt(b.did) }, quieto), c = u.allConfig.map((x) => x.config).find((x) => x.id === u.currentDeck.configId).config;
                const [sobra, vencem, novos] = juntar(b);
                return contas.amanha({ vencem, sobra, novos, limiteRevisoes: u.currentDeck.limits.review ?? c.reviewsPerDay, limiteNovos: u.currentDeck.limits.new ?? c.newPerDay });
            }));
            return partes.reduce((t, x) => t + x, 0);
        }

        const estudo = criarEstudo({ api, ler, guardar, telaMudou, folha, fotografar, cargaDeAmanha });
        const ajustes = criarAjustes({ api, ler, guardar, telaMudou, aoFechar: () => void aoVoltar(), refazerPerguntas: async (id) => inicio.abrir(await fotografar(), id) });
        const inicio = criarInicio({ api, ler, guardar, telaMudou, ajustes, aoFechar: () => { void aoVoltar(); void avisarArmazenamento(); } });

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
                    linha("trazer", "Trazer do Anki", "Arquivo .colpkg ou .apkg", () => void api.actions.onImport()),
                    linha("nuvem", "Entrar no AnkiWeb", "Baixa a coleção da sua conta", () => void onSync()),
                    linha("lap", "Criar o primeiro cartão", "Pergunta e resposta", () => api.actions.onAddCard())),
                h("button", { type: "button", class: "ms-link", onclick: () => mostrarOriginal(true) }, "Ver a tela do Anki"));
        }
        function cartaoDoDia(foto) {
            const { soma, segundos } = foto;
            if (!soma.falta) {
                const linha = h("p", { class: "pe-s" }, " ");
                cargaDeAmanha(foto).then((q) => { linha.textContent = q ? `Amanhã: cerca de ${cartoes(q)}, ${contas.minutos(q, segundos)} min.` : "Nada marcado para amanhã."; }, console.error);
                return h("div", { class: "pe-cd ms-pronto" }, h("span", { class: "ms-ok" }, icone("ok")), h("div", null, h("h3", null, "Pronto por hoje"), linha));
            }
            const cor = (classe, q, um, muitos) => h("span", null, h("i", { class: classe }), `${n(q)} ${q === 1 ? um : muitos}`);
            return h("div", { class: "pe-cd" },
                h("div", { class: "ms-dia" }, h("span", null, h("span", { class: "pe-num" }, n(soma.falta)), soma.falta === 1 ? "cartão" : "cartões"), h("span", { class: "pe-v" }, `cerca de ${contas.minutos(soma.falta, segundos)} min`)),
                h("div", { class: "ms-lg" }, cor("novo", soma.novos, "novo", "novos"), cor("apr", soma.aprendendo, "aprendendo", "aprendendo"), cor("rev", soma.revisar, "revisão", "revisões")),
                botao("Estudar agora", () => void estudo.comecar({ tipo: "tudo", nome: "Hoje", fila: foto.baralhos.filter((b) => b.falta).map((b) => b.did) })),
                contas.minutos(soma.falta, segundos) > 5 && botao("Só tenho 5 minutos", () => void estudo.cincoMinutos(foto), "q ms-menor"));
        }
        function pecas(foto) {
            const s = foto.sequencia, marcada = ler().dataDaProva, falta = marcada ? diasEntre(foto.hojeISO, marcada) : -1;
            // a data respondida no começo espera aqui até a pessoa dizer o que cai na prova
            const p = ponte.provas[0] ?? (falta >= 0 ? { falta: falta ? dias(falta) : "É hoje", nome: "Escolha os baralhos" } : null);
            return h("div", { class: "ms-dois" },
                h("div", { class: "pe-cd" }, h("small", null, icone("fogo"), "Sequência"), h("b", null, s.dias ? dias(s.dias) : "Comece hoje"), h("small", null, s.dias && !s.estudouHoje ? "Estude hoje para manter" : s.dias ? "Hoje já conta" : "1 cartão já vale")),
                ponte.novaProva && h("button", { type: "button", class: "pe-cd", onclick: () => (p?.id ? ponte.verProva(p.id) : ponte.novaProva(p && marcada)) }, h("small", null, icone("alvo"), "Prova"), h("b", null, p ? p.falta : "Cadastrar"), h("small", null, p ? p.nome : "Divide os novos até a data")));
        }
        function linhaDoBaralho(b, nivel = 0) {
            const aberto = abertos.has(b.did), pct = b.total ? Math.round((b.vistos / b.total) * 100) : 0;
            const estudar = () => (b.falta ? void estudo.comecar({ tipo: "baralho", nome: b.nome, fila: [b.did] }) : void backend.setCurrentDeck({ did: BigInt(b.did) }, quieto).then(() => api.main.moveToState("overview")));
            const linha = h("div", { class: "ms-br", style: `--nivel:${nivel}` },
                h("button", { type: "button", class: "pe-rw", onclick: estudar, "aria-label": `${b.nome}: ${b.falta ? `${cartoes(b.falta)} hoje` : "nada para hoje"}, ${pct}% já começado` },
                    h("span", { class: "pe-g" }, b.nome, b.total > 0 && h("span", { class: "ms-pb" }, h("i", { style: `width:${pct}%` }))), h("span", { class: "pe-v" }, b.falta ? n(b.falta) : "✓"), !b.filhos.length && h("span", { class: "pe-seta", "aria-hidden": "true" }, "›")),
                b.filhos.length > 0 && h("button", { type: "button", class: "ms-abre", "aria-expanded": String(aberto), "aria-label": `${aberto ? "Recolher" : "Mostrar"} os baralhos de ${b.nome}`, onclick: () => { aberto ? abertos.delete(b.did) : abertos.add(b.did); desenhar(); } }, icone("baixo")));
            return [linha, ...(aberto ? b.filhos.flatMap((f) => linhaDoBaralho(f, nivel + 1)) : [])];
        }
        /** O tempo escolhido no começo ainda vale? Cada baralho a mais soma outro limite de novos. */
        async function conferirTempo(foto) {
            const { inicio: resposta, semDividir = 0 } = ler(), q = contas.comNovos(foto.baralhos).length;
            if (!resposta?.minutos || q < 2 || q <= semDividir) return null;
            const usos = await ajustes.presetsDe(foto.baralhos), id = usos[0].id;
            if (usos.some((x) => x.id !== id || x.proprio)) return null;
            const { novos } = await ajustes.valores(id, foto.baralhos), cada = contas.novosEmCada(resposta.minutos, foto.segundos, q);
            return novos * q > contas.novosPara(resposta.minutos, foto.segundos) * 1.25 && cada < novos ? { id, q, soma: novos * q, cada, minutos: resposta.minutos } : null;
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
            return h("div", { class: "pe-cd ms-copia" }, h("h3", null, `São ${n(soma)} novos por dia em ${n(q)} baralhos`), h("p", { class: "pe-s" }, `É mais do que cabe nos seus ${minutos} minutos, contando as revisões que vêm depois.`),
                h("div", { class: "pe-dupla" }, botao("Deixar assim", () => { guardar({ semDividir: q }); dados.acerto = null; desenhar(); }, "q"), dividir));
        }
        function avisoDeCopia(foto) {
            const cfg = ler(), ultima = Math.max(cfg.copia ?? 0, foto.nuvem), agora = Date.now();
            if (!foto.total || agora - ultima < 7 * DIA || agora < (cfg.adiarCopia ?? 0) || (!ultima && foto.sequencia.dias < 3)) return null;
            return h("div", { class: "pe-cd ms-copia" }, h("h3", null, "Guarde uma cópia"), h("p", { class: "pe-s" }, ultima ? `A última foi em ${contas.quando(ultima, agora)}. Se o ícone for apagado, o que não tem cópia se perde.` : "Você ainda não fez nenhuma. Se o ícone for apagado, os cartões se perdem."),
                h("div", { class: "pe-dupla" }, botao("Agora não", () => { guardar({ adiarCopia: agora + 7 * DIA }); desenhar(); }, "q"), botao("Fazer cópia", () => void api.actions.onExport())));
        }
        function desenhar() {
            if (!dados) return;
            if (raiz.classList.contains("ms-lista")) {
                topo.replaceChildren(h("div", { class: "ms-volta" }, h("button", { type: "button", class: "pe-bt q ms-menor", onclick: () => mostrarOriginal(false) }, "‹ Voltar para Hoje")));
                lista.replaceChildren();
                return;
            }
            topo.replaceChildren(...(dados.total ? [h("header", { class: "ms-cab" }, h("h1", null, "Hoje"), redondo("Ajustes", "cog", () => void ajustes.abrir())), cartaoDoDia(dados), pecas(dados), ...(dados.acerto && !ponte.provas.length ? [avisoDeTempo(dados.acerto)] : [])] : [semCartoes()]));
            lista.replaceChildren(...(dados.baralhos.length ? [
                h("div", { class: "pe-hd" }, "Baralhos", h("button", { type: "button", onclick: () => mostrarOriginal(true) }, "Gerenciar")),
                h("div", { class: "pe-ls" }, dados.baralhos.flatMap((b) => linhaDoBaralho(b))),
                h("p", { class: "pe-ft" }, "O número é o que falta hoje. A barra mostra quanto do baralho você já começou."),
            ] : []), ...[avisoDeCopia(dados)].filter(Boolean));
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
                novos.acerto = await conferirTempo(novos);
                if (minha !== rodada) return;
                dados = novos;
                desenhar();
                if (!dados.total && !ler().inicio && !perguntou && !raiz.classList.contains("ms-lista")) {
                    perguntou = true;
                    await inicio.abrir(dados);
                }
            } catch (erro) {
                console.error("Modo simples:", erro);
            }
        }
        ponte.aoMudar = () => {
            if (ponte.provas.length && ler().dataDaProva) guardar({ dataDaProva: undefined });
            if (document.querySelector(".ms-topo")) desenhar();
        };
        api.hooks.deckBrowserDidRender.append(aoVoltar);
        api.hooks.profileDidOpen.append(() => {
            dados = null;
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
            ponte.aoMudar = null;
            document.removeEventListener("click", aoBaixar, true);
            document.removeEventListener("visibilitychange", aoVoltarAoApp);
            raiz.style.removeProperty("--ms-letra");
            guarda.parar();
            folha.fechar();
            inicio.fechar();
            ajustes.fechar();
            estudo.parar();
            topo.remove();
            lista.remove();
            raiz.classList.remove("ms-on", "ms-lista");
        });
        if (document.querySelector(".deck-browser")) void aoVoltar();
    },
};
