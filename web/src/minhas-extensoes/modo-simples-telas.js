/*
 * Modo simples: as abas de baixo e as telas "Mais" e "Baralhos".
 * Licença: GNU AGPL v3 ou posterior, a mesma do Anki.
 *
 * A barra continua sendo a do app: aqui só mudam os nomes, some a aba Sincronizar (que vira
 * "Cópia na nuvem" em Mais) e o toque em Mais abre esta tela em vez do menu técnico, que
 * continua inteiro em "Ferramentas do Anki".
 */
import { showMainMenu } from "$web/app/mainmenu";
import { addDeckDialog, removeDecksWithTooltip, renameDeckDialog } from "$web/app/decks";
import { onSync, syncAuth, syncState } from "$web/app/sync";
import { windows } from "$web/app/windows";

import { botao, cartoes, h, n, plural, ponte } from "./comum.js";
import { OBJETIVOS, quando } from "./modo-simples-contas.js";
import { desenho, icone } from "./modo-simples-estilo.js";

const quieto = { alertOnError: false };
/** As abas do app, na ordem dele, com o nome e o desenho daqui. A de sincronizar fica escondida. */
const ABAS = [["hoje", "Hoje", "hoje"], ["criar", "Criar", "criar"], ["cartoes", "Cartões"], ["progresso", "Progresso"], ["sinc"], ["mais", "Mais"]];
/** As abas que o app não tem: [nome, desenho, depois de qual entra]. Só aparecem com a extensão delas ligada. */
const NOSSAS = { decks: ["Decks", "decks", () => ponte.materias], treino: ["Treino", "raio", () => ponte.treino] };
const TITULO = { mais: "Mais", decks: "Decks", baralhos: "Decks", treino: "Treino", progresso: "Progresso", criar: "Criar" };

export function criarTelas({ api, ler, telaMudou, folha, ajustes, fotografar, estudar, maisNovos, refazerPerguntas, telaOriginal }) {
    const { backend } = api, raiz = document.documentElement;
    let tela = null, qual = null, chave = "", voltaPara = null, apagou = false, rodada = 0, abertas = [], sinc = {};
    const paradas = [windows.subscribe((l) => { abertas = l; }), syncState.subscribe((s) => { sinc = s; if (qual === "mais") void desenhar(); })];

    const linha = (desenho, texto, nota, onclick, extra) => h("button", { type: "button", class: "pe-rw", onclick }, desenho && h("span", { class: "ms-ic" }, icone(desenho)),
        h("span", { class: "pe-g" }, texto, nota && h("small", null, nota)), extra, h("span", { class: "pe-seta", "aria-hidden": "true" }, "›"));
    const cabeca = (titulo, voltar, direita) => h("header", { class: "ms-cab" }, voltar && h("button", { type: "button", class: "ms-rd", "aria-label": "Voltar", onclick: voltar }, icone("volta")), h("h1", { tabindex: "-1" }, titulo), direita);

    /** Fecha as janelas das outras abas. A de criar pergunta antes se houver texto; se a pessoa ficar, para aqui. */
    async function fecharJanelas() {
        for (const w of [...abertas].reverse()) {
            await w.handle.requestClose();
            if (abertas.some((x) => x.id === w.id)) return false;
        }
        return true;
    }

    // --- Mais
    async function telaMais() {
        const foto = await fotografar(), cfg = ler(), objetivo = OBJETIVOS.find((o) => o.id === cfg.inicio?.objetivo), agora = Date.now();
        const naNuvem = !syncAuth() ? "Entre na conta do AnkiWeb para guardar uma cópia" : !foto.nuvem ? "Os cartões ainda não foram enviados" : `Última: ${quando(foto.nuvem, agora)}`;
        const falta = foto.total > 0 && syncAuth() && (!foto.nuvem || sinc.required === "normal" || sinc.required === "full");
        return [
            cabeca("Mais"),
            h("div", { class: "pe-ls" },
                linha("livro", ponte.materias ? "Gerenciar decks" : "Decks", "Abrir, renomear, criar e apagar", () => void abrir("baralhos")),
                ponte.treino && linha("busca", "Cartões", "Ver, buscar, editar e apagar", () => api.actions.onBrowse()),
                linha("trazer", "Importar arquivo", "Cartões do Anki ou de outro app", () => void api.actions.onImport()),
                ponte.grupo && linha("grupo", "Decks em grupo", "Assinar ou publicar por um link", () => ponte.grupo.abrir(), ponte.grupo.temNova() && h("span", { class: "pe-pd am" }, "Nova")),
                ponte.vespera && linha("alvo", "Véspera da prova", "Monta uma revisão do que você mais erra", () => ponte.vespera())),
            h("div", { class: "pe-hd" }, "Seu estudo"),
            h("div", { class: "pe-ls" },
                linha("fogo", "Objetivo e tempo por dia", objetivo ? `${objetivo.nome}, ${cfg.inicio.minutos} minutos` : "Ainda não respondido", () => void refazerPerguntas()),
                linha("cog", "Ajustes", "Cartões novos, botões, dias leves e tema", () => void ajustes.abrir())),
            h("div", { class: "pe-hd" }, "Cópia dos seus cartões"),
            h("div", { class: "pe-ls" },
                linha("nuvem", "Cópia na nuvem", naNuvem, () => void onSync(), falta && h("span", { class: "pe-pd am" }, "Enviar")),
                linha("caixa", "Salvar cópia no aparelho", cfg.copia ? `Última: ${quando(cfg.copia, agora)}` : "Um arquivo com a coleção inteira", () => void api.actions.onExport())),
            h("div", { class: "pe-hd" }, "Anki"),
            h("div", { class: "pe-ls" }, linha("grade", "Ferramentas do Anki", "Todos os menus do Anki, extensões e perfis", (e) => showMainMenu(e.currentTarget, { title: "Ferramentas do Anki" }))),
        ];
    }

    // --- Baralhos
    const caminho = (nome) => nome.split("::").at(-1);
    function opcoes(b, nome) {
        const acao = (desenho, texto, fn, classe = "") => h("button", { type: "button", class: `pe-rw ${classe}`, onclick: () => { folha.fechar(); void fn(); } }, h("span", { class: "ms-ic" }, icone(desenho)), h("span", { class: "pe-g" }, texto));
        const did = BigInt(b.did);
        folha.abrir(b.nome, h("p", { class: "pe-s", style: "margin:-6px 4px 14px" }, b.total ? `${cartoes(b.total)}, ${n(b.vistos)} já ${b.vistos === 1 ? "visto" : "vistos"}` : "Sem cartões"),
            h("div", { class: "pe-ls" },
                b.falta > 0 && acao("ok", `Estudar agora (${cartoes(b.falta)})`, () => { fechar(); estudar(b); }),
                !b.filtrado && acao("mais", "Criar cartão neste deck", () => { fechar(); api.actions.openAddCards({ deckId: did }); }),
                acao("lap", "Renomear", () => renameDeckDialog(did).then(desenhar)),
                acao("cog", "Opções do Anki", () => api.actions.openDeckOptions(did)),
                acao("trazer", "Exportar", () => api.actions.onExport({ deckId: did }))),
            h("div", { class: "pe-ls", style: "margin-top:12px" }, acao("x", "Apagar deck", async () => {
                const aviso = b.filtrado ? "Os cartões voltam para os decks deles." : b.total ? `${b.total === 1 ? "O cartão dele também será apagado" : `Os ${cartoes(b.total)} dele também serão apagados`}. Dá para desfazer logo depois.` : "Ele está vazio.";
                if (!(await api.dialogs.askUser(`Apagar "${b.nome}"?\n\n${aviso}`, { yes: "Apagar", no: "Cancelar", danger: true, defaultNo: true }))) return;
                await removeDecksWithTooltip([did], nome);
                apagou = true;
                await desenhar();
            }, "ms-perigo")));
    }
    async function telaBaralhos() {
        const foto = await fotografar();
        const item = (b, nivel, nome) => [h("div", { class: "ms-br", style: `--nivel:${nivel}` }, linha(null, b.nome, b.filtrado ? "Deck temporário" : b.total ? `${cartoes(b.total)}, ${n(b.vistos)} já ${b.vistos === 1 ? "visto" : "vistos"}` : "Sem cartões", () => opcoes(b, nome), h("span", { class: "pe-v" }, b.falta ? `${n(b.falta)} hoje` : ""))),
            ...b.filhos.flatMap((f) => item(f, nivel + 1, `${nome}::${f.nome}`))];
        return [
            cabeca(ponte.materias ? "Gerenciar decks" : "Decks", () => (voltaPara === "hoje" ? fechar() : void abrir(voltaPara ?? "mais"))),
            h("div", { class: "pe-ls" }, foto.baralhos.length ? foto.baralhos.flatMap((b) => item(b, 0, b.nome)) : h("p", { class: "pe-s", style: "padding:18px 16px" }, "Nenhum deck ainda.")),
            apagou && h("p", { class: "pe-aviso ms-desfaz" }, h("span", null, "Deck apagado."), h("button", { type: "button", onclick: () => { apagou = false; void api.main.undoAction().then(desenhar); } }, "Desfazer")),
            h("div", { class: "pe-pilha" }, botao("Novo deck", () => void addDeckDialog().then(() => { apagou = false; return desenhar(); }), "q")),
            h("button", { type: "button", class: "ms-link", onclick: () => { fechar(); telaOriginal(); } }, "Ver a lista original do Anki"),
        ];
    }

    /** O que a aba Decks pede ao resto do app. */
    const acoes = {
        estudar: (b) => { fechar(); estudar(b); }, maisNovos, opcoes, gerenciar: () => void abrir("baralhos", { volta: "decks" }), importar: () => void api.actions.onImport(), redesenhar: () => void desenhar(),
        explorar: () => (qual === "decks" ? void desenhar() : void abrir("decks")),
    };
    async function telaDecks() {
        const foto = await fotografar();
        foto.chegaram = await ponte.materias.chegaram();
        return ponte.materias.telaDecks(foto, acoes);
    }
    const alturas = new Map();
    async function desenhar() {
        if (!tela) return;
        const minha = ++rodada, era = chave, onde = tela.scrollTop;
        try {
            const partes = await { decks: telaDecks, mais: telaMais, baralhos: telaBaralhos, treino: ponte.treino?.telaTreino, progresso: () => ponte.treino.telaProgresso({ abrirAjustes: () => void ajustes.abrir() }), criar: () => ponte.criar.telaCriar() }[qual]();
            if (minha !== rodada || !tela) return;
            chave = qual + (qual === "decks" ? ponte.materias.chave() : qual === "progresso" ? ponte.treino.lugar() : "");
            alturas.set(era, onde);
            tela.dataset.qual = qual;
            tela.setAttribute("aria-label", TITULO[qual]);
            tela.replaceChildren(...partes.filter(Boolean));
            // a mesma tela fica onde estava; quem volta um passo reencontra o lugar; tela nova começa do alto
            tela.scrollTop = era === chave ? onde : era.startsWith(`${chave}/`) ? alturas.get(chave) ?? 0 : 0;
            if (era !== chave) tela.querySelector("h1").focus({ preventScroll: true });
        } catch (erro) {
            console.error("Modo simples:", erro);
        }
    }
    async function abrir(nome, { deHoje = false, volta = deHoje ? "hoje" : null } = {}) {
        if (!(await fecharJanelas())) return;
        telaMudou();
        qual = nome;
        apagou = false;
        voltaPara = volta;
        if (!tela) {
            tela = h("section", { class: "pe ms-aba" });
            (document.querySelector(".app .main") ?? document.body).after(tela);
        }
        raiz.classList.add("ms-aba-aberta");
        if (deHoje) delete raiz.dataset.msAba;
        else raiz.dataset.msAba = nome === "baralhos" ? volta ?? "mais" : nome;
        await desenhar();
    }
    function fechar() {
        if (!tela) return;
        telaMudou();
        rodada++;
        qual = null;
        chave = "";
        tela.remove();
        tela = null;
        raiz.classList.remove("ms-aba-aberta");
        delete raiz.dataset.msAba;
    }

    // --- a barra de baixo
    function nomear() {
        const barra = document.querySelector("nav.tab-bar");
        raiz.classList.toggle("ms-com-treino", !!ponte.treino);
        if (!barra) return;
        const doApp = [...barra.querySelectorAll('.tab:not([data-ms="treino"], [data-ms="decks"])')];
        doApp.forEach((b, i) => {
            const [id, nome, figura] = ABAS[i] ?? [], svg = b.querySelector("svg.icon");
            if (b.dataset.ms || !id) return;
            b.dataset.ms = id;
            if (nome) b.setAttribute("aria-label", nome);
            if (figura && svg) { desenhosDoApp.set(svg, svg.innerHTML); svg.innerHTML = desenho(figura); }
        });
        let antes = doApp[0];
        for (const [id, [nome, figura, ligada]] of Object.entries(NOSSAS)) {
            let nossa = barra.querySelector(`[data-ms="${id}"]`);
            if (!ligada()) { nossa?.remove(); continue; }
            if (!nossa && doApp[1]) {
                // a aba nova é uma cópia da vizinha, para ter a mesma forma
                nossa = doApp[1].cloneNode(true);
                nossa.dataset.ms = id;
                nossa.removeAttribute("aria-current");
                nossa.setAttribute("aria-label", nome);
                nossa.querySelector("svg.icon").innerHTML = desenho(figura);
                antes.after(nossa);
            }
            antes = nossa ?? antes;
        }
    }
    const desenhosDoApp = new Map();
    /** Antes do app: Mais, Treino, Progresso e Criar abrem as nossas telas, e sair delas por outra aba as fecha. */
    function aoTocar(e) {
        const aba = e.target.closest?.("nav.tab-bar .tab");
        if (!aba) return;
        const { ms } = aba.dataset;
        if (ms === "mais" || (ponte.materias && ms === "decks") || (ponte.criar && ms === "criar") || (ponte.treino && (ms === "treino" || ms === "progresso"))) {
            e.stopImmediatePropagation();
            e.preventDefault();
            // tocar na aba em que já se está volta ao começo dela, como no iPhone
            const dentro = ms === "decks" ? ponte.materias : ms === "progresso" ? ponte.treino : null, fundo = qual === ms && chave !== ms;
            dentro?.raiz();
            if (qual !== ms || abertas.length) void abrir(ms);
            else if (fundo) void desenhar();
        } else {
            fechar();
        }
    }
    document.addEventListener("click", aoTocar, true);
    const vigia = new MutationObserver(nomear);
    const app = document.querySelector(".app");
    if (app) vigia.observe(app, { childList: true });
    nomear();
    api.hooks.stateDidChange.append((novo) => { if (novo !== "deckBrowser") fechar(); });
    api.hooks.deckBrowserDidRender.append(() => { nomear(); if (qual) void desenhar(); });

    return {
        abrir, fechar, atualizar: () => void desenhar(), aberta: () => !!qual,
        /** O Treino foi ligado ou desligado. */
        aoLigarTreino() {
            nomear();
            if (!ponte.treino && (qual === "treino" || qual === "progresso")) fechar();
        },
        /** As Matérias e decks foram ligadas, desligadas ou mudaram alguma coisa. */
        aoLigarMaterias() {
            nomear();
            if (!ponte.materias && qual === "decks") fechar();
            else if (qual === "decks") void desenhar();
        },
        abrirDeck(foto, did) { ponte.materias.abrirEm(foto, did, acoes); },
        /** O Criar rápido foi ligado, desligado ou mudou alguma coisa. */
        aoLigarCriar() {
            if (qual !== "criar") return;
            if (ponte.criar) void desenhar();
            else fechar();
        },
        parar() {
            fechar();
            vigia.disconnect();
            document.removeEventListener("click", aoTocar, true);
            document.querySelectorAll('nav.tab-bar [data-ms="treino"], nav.tab-bar [data-ms="decks"]').forEach((b) => b.remove());
            document.querySelectorAll("nav.tab-bar .tab").forEach((b) => { b.removeAttribute("aria-label"); delete b.dataset.ms; });
            for (const [svg, antes] of desenhosDoApp) svg.innerHTML = antes;
            raiz.classList.remove("ms-com-treino");
            for (const f of paradas) f();
        },
    };
}
