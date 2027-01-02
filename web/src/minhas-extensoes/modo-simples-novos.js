/*
 * Quantos cartões novos por dia: a pessoa escolhe, por deck ou para todos, e vê a conta antes de salvar.
 * Ou um total só, dividido entre as matérias pelo Plano de estudo. Por deck, grava o limite do próprio deck, um recurso do Anki, que vale acima da configuração e do plano da prova.
 * Licença: GNU AGPL v3 ou posterior, a mesma do Anki.
 */
import { botao, cartoes, dias, h, n, plural, ponte } from "./comum.js";
import { comNovos, contaDosNovos, revisoesPara } from "./modo-simples-contas.js";
import { repartirTotal } from "./plano-contas.js";

const quieto = { alertOnError: false }, OPCOES = [10, 15, 20, 30], META = 20, TODOS = "todos", TOTAL = "total";

export function criarNovos({ api, ler, guardar, folha, fotografar, ajustes, aoMudar }) {
    const { backend } = api;

    const achar = (lista, did) => lista.reduce((t, b) => t ?? (b.did === did ? b : achar(b.filhos, did)), undefined);
    const comFilhos = (b) => [b, ...b.filhos.flatMap(comFilhos)];
    async function limiteDe(b) {
        const u = await backend.getDeckConfigsForUpdate({ did: BigInt(b.did) }, quieto), c = u.allConfig.map((x) => x.config).find((x) => x.id === u.currentDeck.configId);
        const plano = ponte.novosDoPlano, antes = plano?.total() ? plano.era(b.did) : undefined; // com o total ligado, o número do deck é o que havia antes dele
        const proprio = antes !== undefined ? antes : plano?.freado(b.did) ? plano.semFreio(b.did) : u.currentDeck.limits?.new;
        return { q: proprio ?? c.config.newPerDay, id: String(c.id), revisoes: c.config.reviewsPerDay };
    }
    /** "20 no total", "4 em cada deck" ou "em pausa", para a linha da tela Hoje. */
    async function resumo(foto) {
        const freio = ponte.novosDoPlano?.freio() ?? null, total = ponte.novosDoPlano?.total();
        if (freio !== null && comNovos(foto.baralhos).length) return freio ? "voltando aos poucos" : "em pausa";
        if (total && comNovos(foto.baralhos).length) return `${n(total.q)} no total`;
        const alvos = comNovos(foto.baralhos), qs = (await Promise.all(alvos.map(limiteDe))).map((x) => x.q);
        if (!qs.length) return null;
        return new Set(qs).size > 1 ? `${n(qs.reduce((t, x) => t + x, 0))} no total` : qs.length > 1 ? `${n(qs[0])} em cada ${ponte.materias ? "matéria" : "deck"}` : n(qs[0]);
    }

    async function gravar(alvos, q) {
        if (ponte.novosDoPlano?.total()) await ponte.novosDoPlano.definirTotal(null);
        const { antesNovos = {} } = ler(), velhos = {}, freados = [];
        for (const b of alvos.flatMap(comFilhos)) {
            const deck = await backend.getDeck({ did: BigInt(b.did) }, quieto);
            if (deck.kind.case !== "normal") continue;
            // com prova cadastrada, o valor de antes é o que havia antes do plano
            const doPlano = ponte.novosDoPlano?.era(b.did);
            const freado = !!ponte.novosDoPlano?.freado(b.did);
            velhos[b.did] = doPlano !== undefined ? doPlano : (freado ? ponte.novosDoPlano.semFreio(b.did) : deck.kind.value.newLimit) ?? null;
            if (freado) {
                freados.push(b.did);
                continue;
            }
            deck.kind.value.newLimit = q;
            await backend.updateDeck(deck, quieto);
        }
        if (freados.length) await ponte.novosDoPlano.porBaixoDoFreio(freados, q);
        guardar({ antesNovos: { ...velhos, ...antesNovos } });
        // os novos só entram se couberem no limite de revisões
        for (const [id, revisoes] of new Map((await Promise.all(alvos.map(limiteDe))).map((x) => [x.id, x.revisoes]))) {
            const cabe = revisoesPara(q, revisoes);
            if (cabe > revisoes) await ajustes.aplicar({ id, novo: false, lembrarAntes: true, mudancas: { reviewsPerDay: cabe } });
        }
    }
    /**
     * 20 novos por dia em cada deck, uma vez só, para quem ficou com menos por causa do tempo que respondeu no começo.
     * Muda a configuração, que vale também para os decks que ainda vão chegar; o limite próprio só onde já havia um.
     * Quem escolheu o número na folha "Novos por dia" fica com o seu.
     */
    async function porVinte(foto) {
        const { vinte, antesNovos = {} } = ler();
        if (vinte || ponte.novosDoPlano?.total()) return false;
        guardar({ vinte: true });
        const alvos = comNovos(foto.baralhos).filter((b) => !(b.did in antesNovos)), presets = new Map();
        for (const b of alvos) {
            const u = await backend.getDeckConfigsForUpdate({ did: BigInt(b.did) }, quieto), c = u.allConfig.map((x) => x.config).find((x) => x.id === u.currentDeck.configId);
            if (c.config.newPerDay < META) presets.set(String(c.id), c.config.reviewsPerDay);
        }
        for (const [id, revisoes] of presets) await ajustes.aplicar({ id, novo: false, lembrarAntes: true, mudancas: { newPerDay: META, reviewsPerDay: Math.max(revisoes, revisoesPara(META, revisoes)) } });
        const presos = [];
        for (const b of alvos) if ((await limiteDe(b)).q < META) presos.push(b);
        if (presos.length) await gravar(presos, META);
        return presets.size + presos.length > 0;
    }
    async function devolver(alvos) {
        const { antesNovos = {} } = ler(), resto = { ...antesNovos }, dids = alvos.flatMap(comFilhos).map((b) => b.did).filter((d) => d in antesNovos);
        for (const did of dids) {
            const deck = await backend.getDeck({ did: BigInt(did) }, quieto);
            if (ponte.novosDoPlano?.freado(did)) await ponte.novosDoPlano.porBaixoDoFreio([did], antesNovos[did] ?? null);
            else if (deck.kind.case === "normal") {
                deck.kind.value.newLimit = antesNovos[did] ?? undefined;
                await backend.updateDeck(deck, quieto);
            }
            delete resto[did];
        }
        guardar({ antesNovos: resto });
        await ponte.novosDoPlano?.devolver(dids);
    }

    async function abrir(escopo = TODOS) {
        const foto = await fotografar(), decks = comNovos(foto.baralhos), um = escopo === TODOS ? null : achar(foto.baralhos, escopo);
        if (!decks.length) return void api.dialogs.showWarning("Não há cartões novos nos seus decks.");
        const lista = um && !decks.includes(um) ? [um, ...decks] : decks, limites = new Map(await Promise.all(lista.map(async (b) => [b.did, (await limiteDe(b)).q])));
        const total = ponte.novosDoPlano?.total() ?? null, podeTotal = decks.length > 1 && !!ponte.novosDoPlano;
        let vale = um?.did ?? (decks.length > 1 ? (total ? TOTAL : TODOS) : decks[0].did), q = 0, mais = total?.mais ?? "";
        const alvos = () => (vale === TODOS || vale === TOTAL ? decks : lista.filter((b) => b.did === vale));

        const campo = h("input", { type: "number", inputmode: "numeric", min: 0, max: 999, "aria-label": "Novos por dia" });
        const fichas = h("div", { class: "ms-fichas", role: "group", "aria-label": "Sugestões" }, OPCOES.map((v) => h("button", { type: "button", "data-q": v, onclick: () => por(v) }, String(v))));
        const conta = h("div", { class: "pe-ls", role: "status" }), aviso = h("p", { class: "pe-s", style: "margin:10px 4px 0" });
        const linha = (a, b, sub) => h("div", { class: "pe-rw" }, h("span", { class: "pe-g" }, a, sub && h("small", null, sub)), h("span", { class: "pe-v" }, b));
        const min = (x) => `${n(Math.max(1, Math.round(x)))} min`;
        function por(v, digitando = false) {
            q = Math.min(999, Math.max(0, Math.round(Number(v) || 0)));
            if (!digitando) campo.value = q;
            for (const f of fichas.children) f.setAttribute("aria-pressed", String(Number(f.dataset.q) === q));
            if (vale === TOTAL) return contarTotal();
            const a = alvos(), r = contaDosNovos(a.map((b) => b.total - b.vistos), q, foto.segundos);
            const geral = decks.length > 1 && vale !== TODOS ? contaDosNovos(decks.map((b) => b.total - b.vistos), decks.map((b) => (b.did === vale ? q : limites.get(b.did))), foto.segundos) : null;
            conta.replaceChildren(...(q ? [
                a.length > 1 && linha("Novos por dia", n(r.novos), `${n(q)} em cada um dos ${n(a.length)} decks`),
                linha("Você vê todos em", dias(r.dias), `Faltam ${cartoes(r.faltam)}`),
                linha("Revisões que voltam", `até ${n(r.revisoes)} por dia`, "Cada cartão visto volta várias vezes"),
                linha("Tempo no dia mais cheio", `cerca de ${min(r.minutos)}`, geral && `Com os outros decks: ${n(geral.novos)} novos, cerca de ${min(geral.minutos)}`),
            ] : [linha("Cartões novos", "nenhum", "Só as revisões aparecem")]).filter(Boolean));
            const total = geral ?? r;
            aviso.textContent = total.novos > 30 ? `São ${n(total.novos)} novos por dia somando tudo. Passando de 30, as revisões se acumulam e fica mais fácil atrasar. Você pode salvar assim mesmo.` : "";
            aviso.hidden = !aviso.textContent;
        }
        /** O total dividido: quanto cabe a cada matéria hoje, e a conta de dias e minutos. */
        function contarTotal() {
            const partes = repartirTotal(q, decks.map((b) => ({ did: b.did, restam: b.total - b.vistos, peso: b.did === mais ? 2 : 1 }))), faltam = decks.reduce((t, b) => t + b.total - b.vistos, 0), r = contaDosNovos([faltam], q, foto.segundos);
            conta.replaceChildren(...(q ? [
                ...(ponte.novosDoPlano.divideDiferente() ? [linha("Divisão", "pelo plano", "A prova recebe primeiro. Quem está em recuperação espera a fila zerar")] : decks.map((b) => linha(b.nome, `${n(partes.get(b.did))} por dia`))),
                linha("Você vê todos em", dias(r.dias), `Faltam ${cartoes(faltam)}. Quando uma matéria acaba, a parte dela vai para as outras`),
                linha("Revisões que voltam", `até ${n(r.revisoes)} por dia`, "Cada cartão visto volta várias vezes"),
                linha("Tempo no dia mais cheio", `cerca de ${min(r.minutos)}`),
            ] : [linha("Cartões novos", "nenhum", "Só as revisões aparecem")]));
            aviso.textContent = q > 30 ? `Passando de 30 por dia, as revisões se acumulam e fica mais fácil atrasar. Você pode salvar assim mesmo.` : "";
            aviso.hidden = !aviso.textContent;
        }
        campo.oninput = () => por(campo.value, true);
        campo.onchange = () => por(campo.value);
        const restaurar = botao("Voltar ao número de antes", () => void fazer(() => (vale === TOTAL ? ponte.novosDoPlano.definirTotal(null) : devolver(alvos()))), "q");
        const darMais = h("label", { class: "pe-rw" }, h("span", { class: "pe-g" }, "Dar mais a", h("small", null, "Ela recebe o dobro das outras")), h("select", { "aria-label": "Dar mais a", onchange: (e) => { mais = e.target.value; por(q); } }, h("option", { value: "" }, "Nenhuma"), decks.map((b) => h("option", { value: b.did, selected: b.did === mais }, b.nome))));
        const trocar = () => {
            darMais.hidden = vale !== TOTAL;
            restaurar.hidden = vale === TOTAL ? !total : !alvos().flatMap(comFilhos).some((b) => b.did in (ler().antesNovos ?? {}));
            por(vale === TOTAL ? total?.q ?? META : vale === TODOS ? Math.max(...decks.map((b) => limites.get(b.did))) : limites.get(vale));
        };
        const seletor = lista.length > 1 && h("select", { "aria-label": "Vale para", onchange: (e) => { vale = e.target.value; trocar(); } }, podeTotal && h("option", { value: TOTAL }, "Total do dia"), decks.length > 1 && h("option", { value: TODOS }, `Cada um dos ${n(decks.length)}`), lista.map((b) => h("option", { value: b.did }, b.nome)));
        if (seletor) seletor.value = vale;
        const salvar = botao("Salvar", () => void fazer(() => (vale === TOTAL ? ponte.novosDoPlano.definirTotal({ q, mais: mais || null }) : gravar(alvos(), q))));
        async function fazer(fn) {
            salvar.disabled = restaurar.disabled = true;
            try {
                await fn();
                folha.fechar();
            } catch (erro) {
                salvar.disabled = restaurar.disabled = false;
                await api.dialogs.showError(erro);
            }
            await aoMudar();
        }
        trocar();
        folha.abrir("Novos por dia",
            h("div", { class: "pe-ls" }, seletor && h("label", { class: "pe-rw" }, h("span", { class: "pe-g" }, "Vale para"), seletor),
                h("div", { class: "pe-rw" }, h("span", { class: "pe-g" }, "Quantidade"), h("div", { class: "ms-passo" }, h("button", { type: "button", "aria-label": "Diminuir", onclick: () => por(q - 1) }, "−"), campo, h("button", { type: "button", "aria-label": "Aumentar", onclick: () => por(q + 1) }, "+"))), podeTotal && darMais),
            fichas, conta, aviso, h("div", { class: "pe-pilha" }, salvar, restaurar));
    }
    return { porVinte, abrir, resumo };
}
