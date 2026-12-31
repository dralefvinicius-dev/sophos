/*
 * Cores da Memória: extensão para o Anki Anywhere.
 * Licença: GNU AGPL v3 ou posterior, a mesma do Anki.
 *
 * 1. No estudo: faixa com a fase do cartão (cores do gráfico "Contagem de
 *    Cartões" do Anki), a chance de você lembrar agora (FSRS) e o intervalo.
 * 2. Nos baralhos: barra com as fases e o acerto dos últimos 30 dias.
 * 3. No Painel: um símbolo de cor em cada cartão.
 * 4. "Véspera da prova": monta um baralho filtrado sem precisar digitar filtro.
 * 5. Ajustes: botões de resposta coloridos, "More" em português, tela de baralho
 *    filtrado cabendo no celular e otimização do FSRS sem a verificação lenta.
 */
import { ponte } from "./comum.js";

export const FASES = {
    novo: { nome: "Novo", plural: "Novos", cor: "#6baed6", sinal: "🔵" },
    aprendendo: { nome: "Aprendendo", plural: "Aprendendo", cor: "#fd8d3c", sinal: "🟠" },
    reaprendendo: { nome: "Reaprendendo", plural: "Reaprendendo", cor: "#fb6a4a", sinal: "🔴" },
    recente: { nome: "Recente", plural: "Recentes", cor: "#74c476", sinal: "🌱" },
    maduro: { nome: "Maduro", plural: "Maduros", cor: "#31a354", sinal: "🌳" },
};
const ORDEM = Object.keys(FASES);
const BOA = "#31a354", MEDIA = "#e0a800", RUIM = "#e5484d";

/** A fase do cartão, pela mesma regra do gráfico do Anki: maduro a partir de 21 dias. */
export function fase(tipo, intervalo) {
    if (tipo === 0) return "novo";
    if (tipo === 1) return "aprendendo";
    if (tipo === 3) return "reaprendendo";
    return intervalo >= 21 ? "maduro" : "recente";
}

/** Cor da chance de lembrar, comparada com a retenção que você escolheu. */
export function corDaMemoria(chance, desejada = 0.9) {
    if (chance >= desejada - 0.05) return BOA;
    return chance >= desejada - 0.2 ? MEDIA : RUIM;
}

export function duracao(dias) {
    const n = (v) => String(Math.round(v * 10) / 10).replace(".", ",");
    if (dias < 1) return "menos de 1 dia";
    if (dias < 31) return dias === 1 ? "1 dia" : `${Math.round(dias)} dias`;
    if (dias < 365) return `${n(dias / 30.4)} ${dias / 30.4 < 1.95 ? "mês" : "meses"}`;
    return `${n(dias / 365)} ${dias / 365 < 1.95 ? "ano" : "anos"}`;
}

/** Soma a cada baralho os números dos sub-baralhos dele. */
export function somarArvore(raiz, porBaralho) {
    const total = new Map();
    (function somar(no) {
        const soma = Object.fromEntries([...ORDEM, "acertos", "respostas"].map((k) => [k, 0]));
        const juntar = (outro) => {
            for (const k in soma) soma[k] += outro?.[k] ?? 0;
        };
        juntar(porBaralho.get(String(no.deckId)));
        for (const filho of no.children) juntar(somar(filho));
        total.set(String(no.deckId), soma);
        return soma;
    })(raiz);
    return total;
}

const NOME_VESPERA = "Véspera da prova";
/** `ordem` é a do baralho filtrado do Anki: 1 aleatória, 4 mais falhas, 8 mais prováveis de esquecer. */
export const VESPERA = {
    errados: { nome: "O que errei nos últimos 7 dias", busca: "rated:7:1", ordem: 4 },
    esquecendo: { nome: "O que estou mais perto de esquecer", busca: "is:review -rated:1", ordem: 8 },
    dificeis: { nome: "O que já errei 3 vezes ou mais", busca: "prop:lapses>=3", ordem: 4 },
    vistos: { nome: "Tudo que estudei nos últimos 3 dias", busca: "rated:3", ordem: 1 },
};

/** Junta o filtro com o baralho escolhido; aspas e curingas do nome são escapados. */
export function montarBusca(busca, baralho) {
    return baralho ? `"deck:${baralho.replace(/["\\*_]/g, "\\$&")}" ${busca}` : busca;
}

/**
 * Cartões importados chegam sem a data da última revisão ("lrt"). Numa coleção
 * nova, o motor calcula 100% de chance para todos eles e a ordem vira sorteio.
 * cardStats grava a data que falta, a partir do histórico.
 */
export async function completarDatas(api, ids) {
    const escolhidos = new Set(ids.map(String));
    const linhas = await api.db.all(`select id from cards where type in (2, 3) and data not like '%"lrt"%'`);
    const faltam = linhas.map(([id]) => String(id)).filter((id) => escolhidos.has(id));
    for (let i = 0; i < faltam.length; i += 200) {
        await Promise.all(faltam.slice(i, i + 200).map((id) => api.backend.cardStats({ cid: BigInt(id) }, { alertOnError: false })));
    }
}

const PADRAO = { faixa: true, chance: true, baralhos: true, painel: true, botoes: true };

const CSS = `
.cm-faixa { display:flex; align-items:center; gap:.5rem; height:34px; padding:0 .75rem; font-size:.82rem; color:var(--fg);
    background:color-mix(in srgb, var(--cm) 16%, var(--canvas)); border-top:3px solid var(--cm); white-space:nowrap; overflow:hidden; }
.cm-fase { font-weight:700; display:inline-flex; align-items:center; gap:.35rem; }
.cm-fase::before, .cm-legenda span::before { content:""; width:.65rem; height:.65rem; border-radius:50%; background:var(--cm); flex:none; }
.cm-tempo { margin-left:auto; color:var(--fg-subtle); overflow:hidden; text-overflow:ellipsis; }
.cm-medidor { width:3.2rem; height:.45rem; border-radius:1rem; background:color-mix(in srgb, var(--fg) 18%, transparent); overflow:hidden; flex:none; }
.cm-medidor i { display:block; height:100%; background:var(--cm-r); }
.cm-baralho { display:flex; align-items:center; gap:.5rem; margin:-2px 0 8px 2.1rem; font-size:.72rem; line-height:1; color:var(--fg-subtle); }
.cm-barra { display:flex; flex:1; min-width:3rem; height:6px; border-radius:4px; overflow:hidden; background:var(--border-subtle); }
.cm-barra i { display:block; height:100%; min-width:2px; }
.cm-baralho b { color:var(--cm-r); font-weight:700; }
.cm-rodape { display:flex; flex-direction:column; align-items:center; gap:.8rem; margin-top:1rem; }
.cm-legenda { display:flex; flex-wrap:wrap; justify-content:center; gap:.35rem .8rem; font-size:.75rem; color:var(--fg-subtle); }
.cm-legenda[hidden] { display:none; } .cm-legenda span { display:inline-flex; align-items:center; gap:.3rem; }
.cm-rodape button { border-radius:2rem; padding:.55rem 1.1rem; }
.plugins .description.url { display:block; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.plugins .info { min-width:0; }
form.filtered .row, form.filtered .inline { min-width:0; flex-wrap:wrap; }
form.filtered select, form.filtered input[type=text] { max-width:100%; min-width:0; }
`;
const CSS_BOTOES = `
.reviewer-bar button.ease1 { color:#c62828; box-shadow:inset 0 -3px 0 #e5484d; } .night-mode .reviewer-bar button.ease1 { color:#ff8a80; }
.reviewer-bar button.ease2 { color:#a84f00; box-shadow:inset 0 -3px 0 #fd8d3c; } .night-mode .reviewer-bar button.ease2 { color:#ffb27a; }
.reviewer-bar button.ease3 { color:#1b7a3a; box-shadow:inset 0 -3px 0 #31a354; } .night-mode .reviewer-bar button.ease3 { color:#7fdc9a; }
.reviewer-bar button.ease4 { color:#1c5f94; box-shadow:inset 0 -3px 0 #6baed6; } .night-mode .reviewer-bar button.ease4 { color:#9fd0f0; }
`;

function criar(tag, classe, texto) {
    const e = document.createElement(tag);
    if (classe) e.className = classe;
    if (texto !== undefined) e.textContent = texto;
    return e;
}

export default {
    name: "Cores da Memória",
    setup(api) {
        const ler = () => ({ ...PADRAO, ...api.getConfig({}) });
        let cfg = ler();
        api.addStyle(CSS);
        const estiloBotoes = api.addStyle(cfg.botoes ? CSS_BOTOES : "");
        const quieto = { alertOnError: false };

        // --- estudo
        async function mostrarFaixa() {
            const tela = document.querySelector(".reviewer");
            const card = api.reviewer.card;
            if (!tela || !card || !cfg.faixa) {
                document.querySelector(".cm-faixa")?.remove();
                return;
            }
            let faixa = tela.querySelector(":scope > .cm-faixa");
            if (!faixa) {
                faixa = criar("div", "cm-faixa");
                tela.prepend(faixa);
            }
            const desenhar = (chance, desejada) => {
                const f = FASES[fase(card.ctype, card.interval)];
                faixa.style.setProperty("--cm", f.cor);
                const partes = [criar("span", "cm-fase", f.nome)];
                if (cfg.chance && chance !== undefined) {
                    faixa.style.setProperty("--cm-r", corDaMemoria(chance, desejada));
                    const medidor = criar("span", "cm-medidor");
                    const cheio = criar("i");
                    cheio.style.width = `${Math.round(chance * 100)}%`;
                    medidor.append(cheio);
                    partes.push(medidor, criar("span", "", `${Math.round(chance * 100)}% de lembrar`));
                }
                if (card.ctype === 2) partes.push(criar("span", "cm-tempo", `intervalo: ${duracao(card.interval)}`));
                faixa.replaceChildren(...partes);
            };
            desenhar();
            if (cfg.chance && card.ctype !== 0) {
                const dados = await api.backend.cardStats({ cid: card.id }, quieto);
                // a resposta pode chegar depois de você já ter passado de cartão
                if (api.reviewer.card?.id === card.id) {
                    // visto hoje, a chance é sempre perto de 100% e não diz nada: só aparece a partir do dia seguinte
                    const { nextDayAt } = await api.backend.schedTimingToday({}, quieto), vistoHoje = Number(dados.latestReview ?? 0) >= Number(nextDayAt) - 86400;
                    if (api.reviewer.card?.id === card.id) desenhar(vistoHoje ? undefined : dados.fsrsRetrievability, dados.desiredRetention);
                }
            }
        }
        api.hooks.reviewerDidShowQuestion.append(mostrarFaixa);
        api.hooks.reviewerDidShowAnswer.append(mostrarFaixa);

        // --- lista de baralhos
        let rodada = 0;
        async function pintarBaralhos() {
            const minha = ++rodada;
            const limpar = () => document.querySelectorAll(".cm-baralho").forEach((e) => e.remove());
            if (!cfg.baralhos) return limpar();
            const desde = Date.now() - 30 * 86400000;
            const [arvore, cartoes, respostas] = await Promise.all([
                api.backend.deckTree({ now: BigInt(Math.floor(Date.now() / 1000)) }, quieto),
                api.db.all(`select case when odid then odid else did end d, sum(type=0), sum(type=1), sum(type=3),
                    sum(type=2 and ivl<21), sum(type=2 and ivl>=21) from cards group by d`),
                api.db.all(`select case when c.odid then c.odid else c.did end d, sum(r.ease>1), count(*) from revlog r
                    join cards c on c.id=r.cid where r.id>? and r.type=1 and r.ease>0 group by d`, desde),
            ]);
            if (minha !== rodada) return;
            const porBaralho = new Map(cartoes.map(([d, ...n]) => [String(d), Object.fromEntries(ORDEM.map((k, i) => [k, n[i]]))]));
            for (const [d, acertos, total] of respostas) Object.assign(porBaralho.get(String(d)) ?? {}, { acertos, respostas: total });
            const somas = somarArvore(arvore, porBaralho);
            limpar();
            for (const link of document.querySelectorAll("tr.deck a.deck[href^='#deck-']")) {
                const s = somas.get(link.getAttribute("href").slice(6));
                const total = s && ORDEM.reduce((t, k) => t + s[k], 0);
                if (!total) continue;
                const linha = criar("div", "cm-baralho"), barra = criar("span", "cm-barra");
                barra.title = ORDEM.map((k) => `${FASES[k].plural}: ${s[k]}`).join(" · ");
                for (const k of ORDEM.filter((k) => s[k])) {
                    const pedaco = criar("i");
                    pedaco.style.cssText = `flex:${s[k]} 1 0; background:${FASES[k].cor}`;
                    barra.append(pedaco);
                }
                linha.append(barra);
                if (s.respostas) {
                    const taxa = s.acertos / s.respostas, valor = criar("b", "", `${Math.round(taxa * 100)}%`);
                    linha.style.setProperty("--cm-r", corDaMemoria(taxa));
                    valor.title = `${s.acertos} acertos em ${s.respostas} revisões nos últimos 30 dias`;
                    linha.append(valor);
                }
                link.closest("td").append(linha);
            }
            // sem nenhuma revisão ainda, não há % na tela para explicar
            for (const e of document.querySelectorAll(".cm-acerto")) e.hidden = !document.querySelector(".cm-baralho b");
        }
        api.hooks.deckBrowserDidRender.append(() => {
            traduzir();
            return pintarBaralhos();
        });
        api.hooks.deckBrowserWillRenderContent.append((area) => {
            const rodape = criar("div", "cm-rodape");
            if (cfg.baralhos) {
                const legenda = criar("div", "cm-legenda");
                for (const k of ORDEM) {
                    const item = criar("span", "", FASES[k].plural);
                    item.style.setProperty("--cm", FASES[k].cor);
                    legenda.append(item);
                }
                rodape.append(legenda, criar("div", "cm-legenda cm-acerto", "O % é o seu acerto nas revisões dos últimos 30 dias."));
            }
            const botao = criar("button", "", NOME_VESPERA);
            botao.type = "button";
            botao.onclick = () => void vespera();
            rodape.append(botao);
            area.append(rodape);
        });

        // --- painel
        // O app só chama browserDidFetchRow se houver uma coluna de extensão à mostra.
        // Marcamos colunas que já existem como sendo de extensão, sem mudar as colunas
        // salvas na coleção, e devolvemos a elas a ordenação do Anki.
        const marcadas = new Map();
        api.hooks.browserDidFetchColumns.append((colunas) => {
            colunas.forEach((coluna, i) => {
                if (!["template", "cardDue", "deck"].includes(coluna.key)) return;
                colunas[i] = coluna.clone();
                marcadas.set(coluna.key, colunas[i]);
                coluna.key = `cm-${coluna.key}`;
            });
        });
        api.hooks.browserWillSearch.append((busca) => {
            const coluna = marcadas.get(busca.sortColumn);
            if (coluna && (busca.notesMode ? coluna.sortingNotes : coluna.sortingCards)) {
                busca.order = { value: { case: "builtin", value: { column: busca.sortColumn, reverse: busca.reverse } } };
            }
        });
        api.hooks.browserDidFetchRow.append(async (id, ehNota, linha) => {
            if (!cfg.painel || ehNota || !linha.cells[0]) return;
            const r = await api.db.first("select type, ivl from cards where id=?", id);
            if (r) linha.cells[0].text = `${FASES[fase(r[0], r[1])].sinal} ${linha.cells[0].text}`;
        });

        // --- véspera da prova
        async function vespera() {
            const nomes = (await api.backend.getDeckNames({ skipEmptyDefault: true, includeFiltered: false }, quieto)).entries;
            const v = await api.dialogs.openForm([
                { key: "tipo", label: "O que revisar", type: "select", value: "errados", options: Object.entries(VESPERA).map(([value, x]) => ({ value, label: x.nome })) },
                { key: "baralho", label: "De qual deck", type: "select", value: "", options: [{ value: "", label: "Todos" }, ...nomes.map((d) => ({ value: d.name, label: d.name }))] },
                { key: "limite", label: "Máximo de cartões", type: "number", value: 100, min: 1, max: 9999, step: 1 },
            ], { title: NOME_VESPERA, text: "Os cartões voltam sozinhos ao deck original depois de estudados.", okLabel: "Montar" });
            if (!v) return;
            const x = VESPERA[v.tipo];
            const busca = montarBusca(x.busca, v.baralho);
            try {
                const todos = (await api.backend.getDeckNames({ skipEmptyDefault: false, includeFiltered: true }, quieto)).entries;
                const existente = todos.find((d) => d.name === NOME_VESPERA);
                // devolve os cartões da vez anterior, para que entrem na nova seleção
                if (existente) await api.backend.emptyFilteredDeck({ did: existente.id }, quieto);
                const achados = await api.backend.searchCards({ search: `${busca} -is:suspended -is:buried -deck:filtered`, order: { value: { case: "none", value: {} } } }, quieto);
                if (!achados.ids.length) {
                    await api.dialogs.showInfo("Nenhum cartão se encaixa agora. Ficam de fora os suspensos, os ocultos e os que já estão em outro deck filtrado.");
                    return;
                }
                if (x.ordem === 8) await completarDatas(api, achados.ids);
                const f = await api.backend.getOrCreateFilteredDeck({ did: existente?.id ?? 0n }, quieto);
                f.name = NOME_VESPERA;
                f.config.reschedule = true;
                f.config.searchTerms.length = 1;
                Object.assign(f.config.searchTerms[0], { search: busca, limit: Math.max(1, Number(v.limite) || 100), order: x.ordem });
                const { id } = await api.backend.addOrUpdateFilteredDeck(f, quieto);
                await api.backend.setCurrentDeck({ did: id }, quieto);
                api.main.moveToState("overview");
            } catch (erro) {
                await api.dialogs.showWarning(`Não deu para montar: ${api.dialogs.errorMessage(erro)}`);
            }
        }
        ponte.vespera = () => void vespera();
        api.hooks.mainMenuWillShow.append((secoes) => {
            secoes[3]?.items.splice(2, 0, { label: `${NOME_VESPERA}...`, action: () => void vespera() });
        });

        // --- ajustes
        function traduzir() {
            const item = [...document.querySelectorAll("nav button *")].find((e) => !e.children.length && e.textContent.trim() === "More");
            if (item) item.textContent = "Mais";
        }
        async function semVerificacaoLenta() {
            if (api.getConfig({}).verificacaoAjustada) return;
            await api.backend.setConfigJson({ key: "fsrsHealthCheck", valueJson: new TextEncoder().encode("false"), undoable: false }, quieto);
            api.setConfig({ ...api.getConfig({}), verificacaoAjustada: true });
        }
        api.hooks.profileDidOpen.append(semVerificacaoLenta);
        // instalada com o perfil já aberto, o aviso acima não chega
        if (document.querySelector(".deck-browser, .overview, .reviewer")) semVerificacaoLenta().catch(console.error);

        api.setConfigAction(async () => {
            const rotulos = { faixa: "Faixa de cor durante o estudo", chance: "Mostrar a chance de lembrar", baralhos: "Barra de cores nos decks", painel: "Símbolo de cor no Painel", botoes: "Botões de resposta coloridos" };
            const v = await api.dialogs.openForm(Object.entries(rotulos).map(([key, label]) => ({ key, label, type: "checkbox", value: cfg[key] })), { title: "Cores da Memória" });
            if (!v) return;
            api.setConfig({ ...api.getConfig({}), ...v });
            cfg = ler();
            estiloBotoes.textContent = cfg.botoes ? CSS_BOTOES : "";
            void mostrarFaixa();
            void pintarBaralhos();
        });
        api.onUnload(() => {
            rodada++;
            ponte.vespera = null;
            document.querySelectorAll(".cm-faixa, .cm-baralho, .cm-rodape").forEach((e) => e.remove());
        });
    },
};
