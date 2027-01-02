/*
 * Treino: o conteúdo das abas Treino e Progresso e a folha da Sequência.
 * Licença: GNU AGPL v3 ou posterior, a mesma do Anki.
 */
import { SearchNode } from "@generated/anki/search_pb";

import { cartoes, criarFolha, dias, h, n, plural, ponte } from "./comum.js";
import { icone } from "./modo-simples-estilo.js";
import { FOLGAS_MAX, META_MINIMA, relogio } from "./treino-contas.js";

const porcento = (x) => `${Math.round(x * 100)}%`;

export function criarTelasDoTreino({ api, dados, jogos, ler, guardar, telaMudou, mudou }) {
    const folha = criarFolha(telaMudou, "tr-folha");
    /** Onde a pessoa está no Progresso: [], [matéria] ou [matéria, deck], pelos ids. */
    let lugar = [];
    const cabeca = (titulo, direita) => h("header", { class: "ms-cab" }, h("h1", { tabindex: "-1" }, titulo), direita);
    const seta = () => h("span", { class: "pe-seta", "aria-hidden": "true" }, "›");
    const linha = (desenho, texto, nota, onclick, valor) => h("button", { type: "button", class: "pe-rw", onclick }, desenho && h("span", { class: "ms-ic" }, icone(desenho)), h("span", { class: "pe-g" }, texto, nota && h("small", null, nota)), valor && h("span", { class: "pe-v" }, valor), seta());

    /** O que mais precisa de treino: assuntos (etiqueta ou subbaralho) e, sem eles, os próprios cartões. */
    async function pontosFracos(memoria, quantos) {
        if (memoria.topicos.length) {
            const lista = memoria.topicos.slice(0, quantos);
            return { linhas: lista.map((t) => linha(null, t.nome, t.materia, () => jogos.topico(t.nome, t.escopo), porcento(t.lembra))), nota: "A porcentagem é quanto você lembraria hoje." };
        }
        const erradas = await dados.maisErrados(10);
        if (!erradas.length) return null;
        return {
            linhas: erradas.slice(0, quantos).map((c) => h("button", { type: "button", class: "pe-rw", onclick: () => verCartao(c) }, h("span", { class: "pe-g" }, h("span", { class: "tr-corta" }, c.pergunta || "(imagem)"), h("small", null, `${plural(c.erros, "vez", "vezes")} em "De novo"`)), seta())),
            treinar: h("button", { type: "button", class: "pe-bt q ms-menor", style: "margin-top:12px", onclick: () => jogos.cartoes(erradas.map((c) => c.cid), "O que mais erro") }, erradas.length === 1 ? "Treinar esse cartão" : `Treinar ${erradas.length === 10 ? "os 10 que mais erro" : `esses ${n(erradas.length)}`}`),
        };
    }
    function verCartao(c) {
        folha.abrir("Este cartão", h("div", { class: "pe-ls" }, h("div", { class: "tr-resp" }, h("b", null, c.pergunta || "(imagem)"), h("p", { class: "era" }, c.inteiro ?? c.resposta ?? ""))),
            h("div", { class: "pe-pilha" }, h("button", { type: "button", class: "pe-bt", onclick: () => { folha.fechar(); jogos.cartoes([c.cid], "Treino"); } }, "Treinar"), h("button", { type: "button", class: "pe-bt q", onclick: () => { folha.fechar(); abrirCartoes("parsableText", `cid:${c.cid}`); } }, "Abrir para editar")));
    }
    const abrirCartoes = (tipo, valor) => api.actions.openBrowser({ search: new SearchNode({ filter: { case: tipo, value: valor } }) });

    // --- a aba Treino
    async function telaTreino() {
        const [mats, memoria] = await Promise.all([dados.lerMaterias(), dados.memoria()]), cfg = ler();
        const atual = mats.find((m) => m.id === cfg.materia), escopo = atual ? { id: atual.id, dids: atual.dids } : {};
        const temCartoes = mats.length > 0, meio = cfg.simulado?.questoes?.length ? cfg.simulado : null, recorde = cfg.recordes?.[atual?.id ?? "todas"];
        if (!temCartoes) return [cabeca("Treino"), h("p", { class: "pe-aviso" }, "Os jogos usam os seus cartões. Crie ou importe alguns para começar.")];
        const escolha = h("select", { "aria-label": "Matéria do treino", onchange: () => { guardar({ materia: escolha.value || null }); mudou(); } }, h("option", { value: "" }, "Todas"), mats.map((m) => h("option", { value: m.id }, m.nome)));
        escolha.value = atual?.id ?? "";
        const fracos = await pontosFracos(memoria, 5);
        return [
            cabeca("Treino"),
            mats.length > 1 && h("label", { class: "pe-ls pe-rw tr-materia" }, h("span", null, "Matéria"), escolha, icone("baixo")),
            h("div", { class: "pe-ls" },
                linha("par", "Combinar", "6 pares contra o relógio", () => jogos.combinar(escopo), recorde && relogio(recorde)),
                linha("ok", "Certo ou errado", "No formato da banca", () => jogos.julgar(escopo)),
                linha("rel", "Simulado", meio ? `Continuar: questão ${n(meio.i + 1)} de ${n(meio.questoes.length)}` : "Escolha matérias, questões e tempo", () => jogos.simulado(escopo))),
            h("p", { class: "pe-ft" }, "O treino não altera as datas das suas revisões."),
            fracos && [h("div", { class: "pe-hd" }, "O que você mais erra"), h("div", { class: "pe-ls" }, fracos.linhas), fracos.nota && h("p", { class: "pe-ft" }, fracos.nota), fracos.treinar],
            !fracos && [h("div", { class: "pe-hd" }, "O que você mais erra"), h("p", { class: "pe-ft", style: "margin-top:0 !important" }, "Conforme você estuda, os cartões que você mais erra aparecem aqui, prontos para treinar.")],
        ].flat();
    }

    // --- a aba Progresso
    function anel(parte) {
        const e = h("span");
        const volta = 2 * Math.PI * 47;
        e.innerHTML = `<svg viewBox="0 0 112 112" aria-hidden="true"><circle cx="56" cy="56" r="47" fill="none" stroke="var(--pe-cinza)" stroke-width="13"/>${parte === null ? "" : `<circle cx="56" cy="56" r="47" fill="none" stroke="var(--pe-barra)" stroke-width="13" stroke-linecap="round" stroke-dasharray="${(volta * parte).toFixed(1)} ${volta.toFixed(1)}" transform="rotate(-90 56 56)"/>`}</svg>`;
        return e.firstChild;
    }
    const jaVistos = (x) => `${n(x.vistos)} de ${n(x.vistos + x.novos)} já ${x.vistos === 1 ? "visto" : "vistos"}`;
    /** O anel com a média da chance de lembrar hoje. Sem mínimo: aparece desde o primeiro cartão visto, como no Anki. */
    function cartaoDoAnel(x) {
        const sabe = x.medidos > 0, semFsrs = x.vistos > 0 && !sabe;
        return h("div", { class: "pe-cd tr-anel" }, anel(sabe ? x.lembra : null), h("div", null, h("b", null, sabe ? porcento(x.lembra) : "—"), h("small", null, semFsrs ? "O cálculo de memória do Anki (FSRS) está desligado. Ligue em Ajustes para ver quanto você lembraria hoje."
            : sabe ? `é quanto você lembraria hoje ${x.vistos === 1 ? "do cartão" : `dos ${cartoes(x.vistos)}`} que já viu` : "Você ainda não viu nenhum cartão. Quando começar, aparece aqui quanto você lembraria hoje.")));
    }
    /** Uma matéria ou um deck: o nome, quantos já vistos, a barra e a porcentagem. */
    function linhaDeMemoria(x, onclick, destino) {
        const vale = x.medidos > 0;
        return h("button", { type: "button", class: "pe-rw", "aria-label": `${x.nome}: ${vale ? porcento(x.lembra) : "ainda não começou"}. ${destino}`, onclick },
            h("span", { class: "tr-largo" }, x.nome, h("small", null, x.vistos ? jaVistos(x) : cartoes(x.novos)), vale && h("span", { class: "tr-barra", style: "display:block" }, h("i", { style: `width:${Math.round(x.lembra * 100)}%` }))), vale && h("span", { class: "pe-v" }, porcento(x.lembra)), seta());
    }
    const ir = (...para) => { lugar = para; mudou(); };
    const voltar = (nome, para) => h("button", { type: "button", class: "tr-volta", onclick: () => ir(...para) }, icone("volta"), h("span", null, nome));
    const faltaVer = (q) => `${q === 1 ? "Falta ver 1 cartão" : `Faltam ver ${cartoes(q)}`}. ${q === 1 ? "Ele não entra" : "Eles não entram"} na conta.`;
    function paginaDaMateria(x) {
        const com = x.subs.filter((s) => s.vistos).sort((a, b) => (a.lembra ?? 2) - (b.lembra ?? 2)), sem = x.subs.filter((s) => !s.vistos), linhas = (l) => h("div", { class: "pe-ls" }, l.map((s) => linhaDeMemoria(s, () => ir(x.id, s.id), "Abrir o deck")));
        return [
            voltar("Progresso", []), cabeca(x.nome), cartaoDoAnel(x), x.novos > 0 && h("p", { class: "pe-ft" }, faltaVer(x.novos)),
            com.length > 0 && [h("div", { class: "pe-hd" }, "Por deck", com.length > 1 && h("small", null, "do que mais esquece")), linhas(com)],
            sem.length > 0 && [h("div", { class: "pe-hd" }, "Ainda não começados", h("small", null, plural(sem.length, "deck", "decks"))), linhas(sem)],
        ].flat();
    }
    function paginaDoDeck(x, materia) {
        return [
            materia ? voltar(materia.nome, [materia.id]) : voltar("Progresso", []), cabeca(x.nome), cartaoDoAnel(x),
            h("p", { class: "pe-ft" }, x.novos ? faltaVer(x.novos) : materia ? "Você já viu todos deste deck." : "Você já viu todos."),
            h("div", { class: "pe-pilha" }, h("button", { type: "button", class: "pe-bt", onclick: () => void ponte.estudarDeck(x.id) }, "Estudar este deck"), h("button", { type: "button", class: "pe-bt q ms-menor", onclick: () => jogos.topico(x.nome, { dids: x.dids }) }, "Treinar este deck")),
            h("div", { class: "pe-ls", style: "margin-top:16px" }, linha(null, "Ver os cartões", null, () => abrirCartoes("deck", x.caminho), n(x.vistos + x.novos))),
        ];
    }
    async function telaProgresso({ abrirAjustes }) {
        const [m, r] = await Promise.all([dados.memoria(), ler().semSequencia ? null : dados.ritmo(ler(), guardarDias)]), t = m.total;
        const materia = lugar.length ? m.materias.find((x) => x.id === lugar[0]) : null, deck = lugar[1] ? materia?.subs.find((s) => s.id === lugar[1]) : null;
        if (deck) return paginaDoDeck(deck, materia);
        if (materia) return materia.subs.length ? paginaDaMateria(materia) : paginaDoDeck(materia);
        lugar = [];
        const fracos = t.vistos ? await pontosFracos(m, 3) : null;
        // sem o Modo simples, o Progresso abre numa folha: tocar na matéria leva direto aos cartões dela
        const abrir = (x) => (ponte.estudarDeck ? ir(x.id) : abrirCartoes("deck", x.caminho));
        return [
            cabeca("Progresso"), cartaoDoAnel(t),
            t.vistos > 0 && !t.medidos && h("button", { type: "button", class: "pe-bt q", style: "margin-top:12px", onclick: abrirAjustes }, "Abrir Ajustes"),
            t.novos > 0 && h("p", { class: "pe-ft" }, faltaVer(t.novos)),
            m.materias.length > 0 && [h("div", { class: "pe-hd" }, "Por matéria"), h("div", { class: "pe-ls" }, m.materias.map((x) => linhaDeMemoria(x, () => abrir(x), "Abrir")))],
            fracos && [h("div", { class: "pe-hd" }, "Onde você mais esquece"), h("div", { class: "pe-ls" }, fracos.linhas), fracos.treinar ?? h("button", { type: "button", class: "pe-bt q ms-menor", style: "margin-top:12px", onclick: () => jogos.topico(m.topicos[0].nome, m.topicos[0].escopo) }, `Treinar ${m.topicos[0].nome}`)],
            r && [h("div", { class: "pe-hd" }, "Seu ritmo"), h("div", { class: "pe-ls" }, linha("fogo", r.dias ? `${dias(r.dias)} ${r.dias === 1 ? "de sequência" : "seguidos"}` : "Comece uma sequência", `Nível ${n(r.nivel)}, ${folgas(r)}`, () => void sequencia()))],
            h("div", { class: "pe-hd" }, "Anki"), h("div", { class: "pe-ls" }, linha("barras", "Estatísticas completas", "Todos os gráficos do Anki", () => api.actions.onStats())),
            h("p", { class: "pe-ft" }, "A porcentagem é uma estimativa de memória, não a nota da prova."),
        ].flat();
    }

    // --- a folha da Sequência
    const folgas = (r) => (r.folgas ? `${plural(r.folgas, "folga guardada", "folgas guardadas")}` : "nenhuma folga guardada");
    const guardarDias = (guardados) => guardar({ guardados });
    function chave() {
        const c = h("input", { type: "checkbox", switch: "", class: "ms-chave", "aria-label": "Mostrar sequência e nível", onchange: () => { guardar({ semSequencia: !c.checked }); folha.fechar(); mudou(); } });
        c.checked = !ler().semSequencia;
        return h("label", { class: "pe-rw" }, h("span", { class: "pe-g" }, "Mostrar sequência e nível", h("small", null, "Desligado, nada disso aparece")), c);
    }
    async function sequencia() {
        const r = await dados.ritmo(ler(), guardarDias), maior = Math.max(META_MINIMA, ...r.semana.map((d) => d.q));
        const hoje = r.hojeConta ? "Hoje já conta" : r.hoje ? `Hoje: ${n(r.hoje)} de ${n(META_MINIMA)} cartões` : `Estude ${n(META_MINIMA)} cartões hoje para contar`;
        folha.abrir("Sequência",
            h("div", { class: "tr-dias" }, h("span", { class: "pe-num" }, n(r.dias)), h("div", null, h("b", null, r.dias === 1 ? "dia" : "dias seguidos"), h("small", null, hoje))),
            h("div", { class: "pe-cd" }, h("div", { class: "tr-semana", role: "img", "aria-label": `Cartões por dia na última semana: ${r.semana.map((d) => n(d.q)).join(", ")}` }, r.semana.map((d, i) => h("div", { class: `${d.cumprido ? "sim" : d.folga ? "folga" : ""} ${i === 6 ? "hoje" : ""}` }, h("span", null, d.folga ? "folga" : d.q ? n(d.q) : ""), h("i", { style: `height:${Math.round((d.q / maior) * 84)}px` }), h("span", null, d.letra)))),
                h("small", { style: "margin-top:10px" }, `Conta o dia com pelo menos ${n(META_MINIMA)} cartões, ou com todos os do dia, se forem menos.`)),
            h("div", { class: "pe-cd", style: "margin-top:12px" }, h("div", { class: "ms-dia" }, h("b", null, maiusculo(folgas(r))), h("span", { class: "pe-v" }, `${n(r.folgas)} de ${n(FOLGAS_MAX)}`)), h("small", { style: "margin-top:4px" }, r.paraFolga ? `Faltou um dia? O app usa uma sozinho. ${r.paraFolga === 1 ? "Falta 1 dia" : `Faltam ${n(r.paraFolga)} dias`} para ganhar a próxima.` : "Faltou um dia? O app usa uma sozinho.")),
            h("div", { class: "pe-cd", style: "margin-top:12px" }, h("b", null, `Nível ${n(r.nivel)}`), h("div", { class: "pe-pb" }, h("i", { style: `width:${Math.round(r.parte * 100)}%` })), h("div", { class: "ms-dia", style: "margin-top:6px" }, h("small", null, `${plural(r.revisados, "cartão revisado", "cartões revisados")}`), h("small", null, `${r.falta === 1 ? "falta" : "faltam"} ${n(r.falta)} para o ${n(r.nivel + 1)}`)), h("small", { style: "margin-top:6px" }, "Vale cartão revisado, não acerto. Assim, compensa ser sincero nos botões.")),
            h("div", { class: "pe-ls", style: "margin-top:12px" }, chave()));
    }
    const maiusculo = (t) => t[0].toUpperCase() + t.slice(1);

    return { telaTreino, telaProgresso, sequencia, chave, guardarDias, fechar: folha.fechar, lugar: () => lugar.map((x) => `/${x}`).join(""), raiz: () => { lugar = []; } };
}
