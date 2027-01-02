/*
 * Modo simples: Ajustes. Licença: GNU AGPL v3 ou posterior, a mesma do Anki.
 *
 * Cinco opções, gravadas no mesmo lugar das opções do Anki. Antes da primeira mudança, os
 * valores de cada configuração ficam guardados para o botão "Voltar aos valores de antes".
 */
import { themeSetting } from "$web/app/theme";

import { avisar, botao, h, plural, semAtalhos, ponte } from "./comum.js";
import { agendamentoNosso, COM_PASSOS, comNovos, comPassosDeFabrica, DIAS_DA_SEMANA, diasEntreAjustes, gravarDiasLeves, horaDeOtimizar, lerDiasLeves, OBJETIVOS, quando, REVISOES_PARA_OTIMIZAR, SEM_MINUTOS } from "./modo-simples-contas.js";
import { icone } from "./modo-simples-estilo.js";

const quieto = { alertOnError: false };
const CAMPOS = ["newPerDay", "reviewsPerDay", "desiredRetention", "easyDaysPercentages", "learnSteps", "relearnSteps"];
const DE_FABRICA = { learnSteps: [1, 10], relearnSteps: [10] }, SEM_PASSOS = { learnSteps: [], relearnSteps: [] };

export function criarAjustes({ api, ler, guardar, telaMudou, aoFechar, refazerPerguntas, escolherNovos }) {
    const { backend, db } = api;
    let tela = null, escolhido = null, fila = Promise.resolve(), estudando = false;
    api.hooks.stateWillChange.append((novo) => { estudando = novo === "review"; });

    const carregar = async () => backend.getDeckConfigsForUpdate({ did: (await backend.getCurrentDeck({}, quieto)).id }, quieto).catch(() => backend.getDeckConfigsForUpdate({ did: 1n }, quieto));
    const valores = (c) => Object.fromEntries(CAMPOS.map((k) => [k, c.config[k]]));
    /** Um baralho filtrado não tem configuração: nesse caso, usa qualquer baralho comum. */
    async function lerPresets() {
        const atual = (await backend.getCurrentDeck({}, quieto)).id, d = await backend.getDeck({ did: atual }, quieto).catch(() => null);
        const did = d?.kind.case === "normal" ? atual : 1n;
        return { did, u: did === atual ? await carregar() : await backend.getDeckConfigsForUpdate({ did }, quieto) };
    }
    /** Grava um preset sem trocar o do baralho aberto: o último da lista é o que fica valendo nele. */
    async function salvar(id, mudancas, { lembrarAntes = true, ligarFsrs = false } = {}) {
        const { did, u } = await lerPresets(), presets = u.allConfig.map((x) => x.config), alvo = presets.find((c) => String(c.id) === id), dele = presets.find((c) => c.id === u.currentDeck.configId);
        if (!alvo) return;
        const velhos = valores(alvo);
        Object.assign(alvo.config, mudancas);
        await backend.updateDeckConfigs({
            targetDeckId: did, configs: [...(alvo === dele ? [] : [alvo]), dele], removedConfigIds: [], mode: 0, cardStateCustomizer: u.cardStateCustomizer, limits: u.currentDeck.limits,
            newCardsIgnoreReviewLimit: u.newCardsIgnoreReviewLimit, fsrs: u.fsrs || ligarFsrs, applyAllParentLimits: u.applyAllParentLimits, fsrsReschedule: false, fsrsHealthCheck: u.fsrsHealthCheck,
        }, quieto);
        if (lembrarAntes) lembrar({ [id]: velhos });
    }
    /** Os valores de antes da primeira mudança. Quem guardou numa versão antiga do app só ganha os campos que faltam. */
    function lembrar(velhos) {
        const { antes = {} } = ler();
        guardar({ antes: { ...antes, ...Object.fromEntries(Object.entries(velhos).map(([id, v]) => [id, { ...v, ...antes[id] }])) } });
    }
    function gravar(id, mudancas, lembrarAntes = true) {
        fila = fila.then(() => salvar(id, mudancas, { lembrarAntes })).catch(async (erro) => {
            console.error(erro);
            avisar("Não deu para salvar", api.dialogs.errorMessage(erro));
        });
        return fila;
    }

    /** O que as perguntas do começo mostram e gravam. O FSRS só é ligado em quem ainda não tem histórico. */
    async function atuais(id, baralhos) {
        const [{ u }, usos] = await Promise.all([lerPresets(), presetsDe(baralhos)]), c = (u.allConfig.find((x) => String(x.config.id) === id) ?? u.allConfig[0]).config;
        return { id: String(c.id), fsrs: u.fsrs, lembrar: c.config.desiredRetention, novos: c.config.newPerDay, revisoes: c.config.reviewsPerDay, baralhos: usos.filter((x) => x.id === String(c.id)).length };
    }
    /** De cada baralho com cartões novos: a configuração que usa e se tem limite só dele. */
    const presetsDe = (baralhos) => Promise.all(comNovos(baralhos).map(async (b) => {
        const { value } = (await backend.getDeck({ did: BigInt(b.did) }, quieto)).kind;
        return { id: String(value.configId), proprio: value.newLimit !== undefined };
    }));
    /** A configuração que mais baralhos com cartões novos usam; a 1 é a de todo baralho novo. */
    async function principal(baralhos) {
        const usos = (await presetsDe(baralhos)).map((x) => x.id), vezes = (id) => usos.filter((x) => x === id).length;
        return [...usos].sort((a, b) => vezes(b) - vezes(a))[0] ?? "1";
    }
    async function aplicar({ id, novo, lembrarAntes, mudancas }) {
        await fila;
        await salvar(id, mudancas, { lembrarAntes, ligarFsrs: novo });
    }
    let tentou = false;
    /**
     * FSRS sempre ligado e otimizado, com as funções do próprio motor. A otimização só troca os parâmetros se os novos
     * preverem melhor o histórico da pessoa. Nada é remarcado: a mudança vale das próximas respostas em diante.
     */
    function cuidarDoMotor(revisoes) {
        if (ler().motor === false) return fila;
        fila = fila.then(async () => {
            const { did, u } = await lerPresets(), otimizar = !tentou && horaDeOtimizar({ revisoes, dias: u.daysSinceLastFsrsOptimize, ultima: ler().otimizado, agora: Date.now() });
            if (u.fsrs && !otimizar) return;
            if (estudando) return; // mudar a memória de um cartão aberto faria a resposta dele ser recusada; fica para a volta à tela Hoje
            tentou ||= otimizar;
            await backend.updateDeckConfigs({
                targetDeckId: did, configs: [u.allConfig.map((x) => x.config).find((c) => c.id === u.currentDeck.configId)], removedConfigIds: [], mode: otimizar ? 2 : 0, cardStateCustomizer: u.cardStateCustomizer,
                limits: u.currentDeck.limits, newCardsIgnoreReviewLimit: u.newCardsIgnoreReviewLimit, fsrs: true, applyAllParentLimits: u.applyAllParentLimits, fsrsReschedule: false, fsrsHealthCheck: false,
            }, quieto);
            if (otimizar) guardar({ otimizado: Date.now() });
            if (!u.fsrs) void acertarBotoes(); // o FSRS acabou de ser ligado, e o texto dos botões depende dele
        }).catch((erro) => console.error("Modo simples:", erro));
        return fila;
    }
    /**
     * De fábrica, o Anki mostra o cartão novo outra vez no mesmo dia (1 e 10 minutos) e só então passa para dias. É assim
     * que o app funciona. Quem desliga "Repetir no mesmo dia" vai direto para os dias, e o app tira só os passos de fábrica.
     */
    let prontos = null;
    /** Os passos e o texto dos botões, acertados uma vez antes de estudar: o Anki só lê esse texto ao abrir o estudo. */
    const botoesProntos = () => prontos ?? cuidarDosPassos(), cuidarDosPassos = () => (prontos = arrumarPassos());
    api.hooks.profileDidOpen.append(() => { prontos = null; });
    function arrumarPassos() {
        fila = fila.then(naoAdiantar).catch((erro) => console.error("Modo simples:", erro));
        if (ler().repetir !== false) {
            fila = fila.then(devolverPassos).catch((erro) => console.error("Modo simples:", erro));
            return acertarBotoes();
        }
        fila = fila.then(async () => {
            const { did, u } = await lerPresets(), presets = u.allConfig.map((x) => x.config), alvos = presets.filter((c) => comPassosDeFabrica(c.config));
            if (!u.fsrs || !alvos.length) return;
            const dele = presets.find((c) => c.id === u.currentDeck.configId), velhos = Object.fromEntries(alvos.map((c) => [String(c.id), valores(c)]));
            for (const c of alvos) Object.assign(c.config, SEM_PASSOS);
            await backend.updateDeckConfigs({
                targetDeckId: did, configs: [...alvos.filter((c) => c !== dele), dele], removedConfigIds: [], mode: 0, cardStateCustomizer: u.cardStateCustomizer, limits: u.currentDeck.limits,
                newCardsIgnoreReviewLimit: u.newCardsIgnoreReviewLimit, fsrs: u.fsrs, applyAllParentLimits: u.applyAllParentLimits, fsrsReschedule: false, fsrsHealthCheck: u.fsrsHealthCheck,
            }, quieto);
            lembrar(velhos);
        }).catch((erro) => console.error("Modo simples:", erro));
        return acertarBotoes();
    }
    /** Uma versão do app tirava os passos de fábrica por conta própria: devolve uma vez, só onde foi ela que tirou. */
    async function devolverPassos() {
        const { antes = {}, passosDeVolta } = ler();
        if (passosDeVolta) return;
        const { did, u } = await lerPresets(), presets = u.allConfig.map((x) => x.config), dele = presets.find((c) => c.id === u.currentDeck.configId);
        const alvos = presets.filter((c) => !c.config.learnSteps.length && !c.config.relearnSteps.length && antes[String(c.id)]?.learnSteps && comPassosDeFabrica(antes[String(c.id)]));
        if (alvos.length) {
            for (const c of alvos) Object.assign(c.config, DE_FABRICA);
            await backend.updateDeckConfigs({
                targetDeckId: did, configs: [...alvos.filter((c) => c !== dele), dele], removedConfigIds: [], mode: 0, cardStateCustomizer: u.cardStateCustomizer, limits: u.currentDeck.limits,
                newCardsIgnoreReviewLimit: u.newCardsIgnoreReviewLimit, fsrs: u.fsrs, applyAllParentLimits: u.applyAllParentLimits, fsrsReschedule: false, fsrsHealthCheck: u.fsrsHealthCheck,
            }, quieto);
        }
        guardar({ passosDeVolta: true });
    }
    /** De fábrica, com a fila vazia, o Anki adianta em até 20 minutos quem ainda ia voltar: "10 min" virava "agora". */
    async function naoAdiantar() {
        const p = await backend.getPreferences({}, quieto);
        if (p.scheduling?.learnAheadSecs !== 1200) return;
        p.scheduling.learnAheadSecs = 0;
        await backend.setPreferences(p, quieto);
    }
    /** Com passos, o Difícil insiste duas vezes e sai do dia; sem passos, o De novo volta em 10 minutos. Quem tem um agendamento personalizado seu fica como está. */
    function acertarBotoes() {
        fila = fila.then(async () => {
            const { u } = await lerPresets(), atual = u.cardStateCustomizer, nosso = agendamentoNosso(atual);
            if (atual.trim() && !nosso) return;
            const semPassos = u.allConfig.every((x) => !x.config.config.learnSteps.length && !x.config.config.relearnSteps.length), quer = !u.fsrs ? "" : semPassos ? SEM_MINUTOS : COM_PASSOS;
            if (quer !== atual) await backend.setConfigJson({ key: "cardStateCustomizer", valueJson: new TextEncoder().encode(JSON.stringify(quer)), undoable: false }, quieto);
        }).catch((erro) => console.error("Modo simples:", erro));
        return fila;
    }
    /** Só com o toque da pessoa. O histórico não muda; as próximas datas passam a usar o cálculo novo do Anki. */
    async function ligarFsrs(b, id, lembrar) {
        b.disabled = true;
        try {
            await aplicar({ id, novo: true, lembrarAntes: true, mudancas: { desiredRetention: lembrar } });
        } catch (erro) {
            console.error("Modo simples:", erro);
            avisar("Não deu para ligar", api.dialogs.errorMessage(erro));
        }
        await atualizar();
    }
    async function avancadas() {
        const { did } = await lerPresets();
        fechar();
        void api.actions.openDeckOptions(did);
    }

    const linha = (texto, controle, nota) => h("div", { class: "pe-rw" }, h("span", { class: "pe-g" }, texto, nota && h("small", null, nota)), controle);
    const abre = (texto, fn, nota) => h("button", { type: "button", class: "pe-rw", onclick: fn }, h("span", { class: "pe-g" }, texto, nota && h("small", null, nota)), h("span", { class: "pe-seta", "aria-hidden": "true" }, "›"));
    const lista = (nome, opcoes, valor, mudar) => {
        const s = h("select", { "aria-label": nome }, opcoes.map(([v, t]) => h("option", { value: v }, t)));
        s.value = valor;
        s.onchange = () => mudar(s.value);
        return s;
    };
    /** Menos, número e mais. Só grava quando a pessoa para de tocar. */
    function passo(nome, valor, de, ate, salto, mudar) {
        let hora = null;
        const campo = h("input", { type: "number", inputmode: "numeric", min: de, max: ate, "aria-label": nome, value: valor });
        const por = (v, ja) => {
            const x = Math.min(ate, Math.max(de, Math.round(Number(v) || 0)));
            campo.value = x;
            clearTimeout(hora);
            hora = setTimeout(() => mudar(x), ja ? 0 : 500);
        };
        campo.onchange = () => por(campo.value, true);
        return h("div", { class: "ms-passo" }, h("button", { type: "button", "aria-label": `Diminuir ${nome}`, onclick: () => por(Number(campo.value) - salto) }, "−"), campo, h("button", { type: "button", "aria-label": `Aumentar ${nome}`, onclick: () => por(Number(campo.value) + salto) }, "+"));
    }

    async function montar() {
        const { u } = await lerPresets(), cfg = ler(), objetivo = OBJETIVOS.find((o) => o.id === cfg.inicio?.objetivo);
        const usados = u.allConfig.filter((x) => x.useCount > 0 || x.config.id === u.currentDeck.configId);
        if (!usados.some((x) => String(x.config.id) === escolhido)) escolhido = String([...usados].sort((a, b) => b.useCount - a.useCount)[0].config.id);
        const preset = usados.find((x) => String(x.config.id) === escolhido).config, c = preset.config, id = escolhido, porcento = Math.round(c.desiredRetention * 100);
        const nuvem = Number(await db.scalar("select ls from col") ?? 0), ultima = Math.max(cfg.copia ?? 0, nuvem), agora = Date.now(), leves = lerDiasLeves(c.easyDaysPercentages);
        const revisoes = Number(await db.scalar("select count(*) from revlog where type=1 and ease>0") ?? 0), dias = u.daysSinceLastFsrsOptimize, otimizado = dias ? agora - dias * 86400000 : cfg.otimizado;
        const motor = h("input", { type: "checkbox", switch: "", class: "ms-chave", "aria-label": "FSRS sempre ligado e otimizado", onchange: () => { guardar({ motor: motor.checked }); void cuidarDoMotor(revisoes).then(atualizar); } });
        motor.checked = cfg.motor !== false;
        const estadoDoMotor = !motor.checked ? "Desligado: o app não mexe no FSRS" : otimizado ? `Última otimização: ${quando(otimizado, agora)}. Refaz a cada ${diasEntreAjustes(revisoes) === 7 ? "semana" : "mês"}` : `Otimiza sozinho com ${REVISOES_PARA_OTIMIZAR} revisões. Você tem ${revisoes}`;
        const comLimite = (await Promise.all((await backend.getDeckNames({ skipEmptyDefault: true, includeFiltered: false }, quieto)).entries.map((e) => backend.getDeck({ did: e.id }, quieto))))
            .filter((d) => d.kind.case === "normal" && String(d.kind.value.configId) === id && (d.kind.value.newLimit !== undefined || d.kind.value.reviewLimit !== undefined)).map((d) => d.name.split("::").at(-1));
        const restaurar = botao("Voltar aos valores de antes", async () => {
            const { antes = {} } = ler(), { [id]: velho, ...resto } = antes;
            await gravar(id, velho, false);
            guardar({ antes: resto, ...(velho.learnSteps?.length && { repetir: true }) });
            await cuidarDosPassos();
            await atualizar();
        }, "q");
        restaurar.hidden = !cfg.antes?.[id];
        const mudar = (m) => gravar(id, m).then(() => { restaurar.hidden = !ler().antes?.[id]; });
        const repete = h("input", { type: "checkbox", switch: "", class: "ms-chave", "aria-label": "Repetir no mesmo dia", onchange: () => {
            guardar({ repetir: repete.checked });
            void mudar(repete.checked ? DE_FABRICA : SEM_PASSOS).then(cuidarDosPassos);
        } });
        repete.checked = c.learnSteps.length > 0;
        const freio = ponte.novosDoPlano && h("input", { type: "checkbox", switch: "", class: "ms-chave", "aria-label": "Pausar novos quando atrasar", onchange: () => void ponte.novosDoPlano.ligarFreio(freio.checked) });
        if (freio) freio.checked = ponte.novosDoPlano.freioLigado();
        const retencoes = [...new Set([80, 85, 88, 90, 92, 95, porcento])].sort((a, b) => a - b).map((v) => [String(v), `${v}%`]);
        const nota = h("p", { class: "pe-ft" }), notaBotoes = () => { nota.textContent = ler().botoes === 4 ? "De novo: errei ou não lembrei. Difícil, Bom e Fácil: acertei, com mais ou menos esforço. Se errou, não use Difícil." : "Errei grava De novo e Acertei grava Bom. Você decide mais rápido, e o Anki calcula a data do mesmo jeito."; };
        const segmento = h("div", { class: "pe-sg ms-doisbt", role: "group", "aria-label": "Quantidade de botões" }, [2, 4].map((q) => h("button", { type: "button", "aria-pressed": String(ler().botoes === q), onclick: (e) => {
            guardar({ botoes: q, escolheuBotoes: true });
            for (const b of e.currentTarget.parentNode.children) b.setAttribute("aria-pressed", String(b === e.currentTarget));
            notaBotoes();
        } }, String(q))));
        notaBotoes();
        return [
            h("header", { class: "ms-cab" }, h("button", { type: "button", class: "ms-rd", "aria-label": "Voltar", onclick: fechar }, icone("volta")), h("h1", { tabindex: "-1" }, "Ajustes")),
            usados.length > 1 && h("div", { class: "pe-ls", style: "margin-bottom:12px" }, linha("Vale para", lista("Vale para", usados.map((x) => [String(x.config.id), `${x.config.name} (${plural(x.useCount, "deck", "decks")})`]), id, (v) => { escolhido = v; void atualizar(); }))),
            h("div", { class: "pe-ls" },
                comLimite.length ? abre("Novos por dia", escolherNovos, ponte.materias ? "Um total para o dia ou por matéria" : "Um total para o dia ou por deck") : linha("Novos por dia", passo("novos por dia", c.newPerDay, 0, 9999, 1, (v) => void mudar({ newPerDay: v })), ponte.materias ? "Em cada matéria" : "Em cada deck"),
                linha("Revisões por dia", passo("revisões por dia", c.reviewsPerDay, 0, 9999, 10, (v) => void mudar({ reviewsPerDay: v })), ponte.materias ? "Em cada matéria" : "Em cada deck"),
                linha("Lembrar de", u.fsrs ? lista("Lembrar de", retencoes, String(porcento), (v) => void mudar({ desiredRetention: Number(v) / 100 })) : h("button", { type: "button", class: "ms-ligar", onclick: (e) => void ligarFsrs(e.currentTarget, id, c.desiredRetention) }, "Ligar"), u.fsrs ? "Quanto maior, mais revisões" : "FSRS desligado. Ele calcula melhor a hora de cada cartão voltar"),
                linha("Botões", segmento)),
            nota,
            comLimite.length > 0 && h("p", { class: "pe-aviso", style: "margin-top:12px" }, (ponte.novosDoPlano?.freio() ?? null) !== null ? "Os novos estão em pausa por causa dos atrasados. O número que você escolheu volta sozinho." : ponte.novosDoPlano?.total() ? "O total de novos do dia está dividido entre as matérias. Para mudar, abra Novos por dia." : `${comLimite.slice(0, 3).join(", ")}${comLimite.length > 3 ? ` e mais ${comLimite.length - 3}` : ""}: ${comLimite.length === 1 ? "tem limite próprio, que vale" : "têm limite próprio, que vale"} no lugar destes. O Plano de estudo usa esse limite.`),
            h("div", { class: "pe-hd" }, "Motor do Anki"),
            h("div", { class: "pe-ls" }, h("label", { class: "pe-rw" }, h("span", { class: "pe-g" }, "FSRS sempre ligado e otimizado", h("small", null, estadoDoMotor)), motor),
                u.fsrs && h("label", { class: "pe-rw" }, h("span", { class: "pe-g" }, "Repetir no mesmo dia", h("small", null, "Como no Anki: o cartão novo volta em minutos e, se você acertar, passa para dias. Desligado, vai direto para dias")), repete),
                freio && h("label", { class: "pe-rw" }, h("span", { class: "pe-g" }, "Pausar novos quando atrasar", h("small", null, "Com mais de 50 atrasados, os novos param e voltam aos poucos")), freio)),
            h("div", { class: "pe-hd" }, "Dias leves"),
            h("div", { class: "pe-ls" }, h("p", { class: "pe-s", style: "padding:14px 16px 8px" }, "Menos revisões nos dias marcados. Vale para as próximas respostas, não para o que já está marcado."),
                h("div", { class: "ms-semana" }, DIAS_DA_SEMANA.map((d, i) => h("button", { type: "button", "aria-label": d, "aria-pressed": String(leves[i]), onclick: (e) => {
                    leves[i] = !leves[i];
                    e.currentTarget.setAttribute("aria-pressed", String(leves[i]));
                    void mudar({ easyDaysPercentages: gravarDiasLeves(leves, c.easyDaysPercentages) });
                } }, d[0])))),
            h("div", { class: "pe-pilha" }, restaurar),
            h("div", { class: "pe-hd" }, "Seu objetivo"),
            h("div", { class: "pe-ls" }, abre(objetivo ? `${objetivo.nome}, ${cfg.inicio.minutos} min` : "Objetivo e tempo por dia", () => void fila.then(() => refazerPerguntas(id)), "Ajusta os novos por dia com três perguntas")),
            ponte.treino && h("div", { class: "pe-hd" }, "Motivação"),
            ponte.treino && h("div", { class: "pe-ls" }, ponte.treino.chave()),
            h("div", { class: "pe-hd" }, "Aparência"),
            h("div", { class: "pe-ls" }, ponte.materias?.linhaDoNome(), linha("Tema", lista("Tema", [["follow", "Igual ao aparelho"], ["light", "Claro"], ["dark", "Escuro"]], localeTema(), (v) => themeSetting.set(v)))),
            h("div", { class: "pe-hd" }, "Seus dados"),
            h("div", { class: "pe-ls" }, linha("Última cópia", h("span", { class: "pe-v" }, ultima ? quando(ultima, agora) : "nenhuma"), "Guarde uma antes de apagar o ícone"), abre("Fazer cópia agora", () => { fechar(); void api.actions.onExport(); }, "Baixa a coleção inteira para os Arquivos")),
            h("div", { class: "pe-hd" }, "Anki"),
            h("div", { class: "pe-ls" }, abre("Opções avançadas", () => void avancadas(), "A tela completa do Anki"), abre("Estatísticas completas", () => { fechar(); api.actions.onStats(); })),
        ].filter(Boolean);
    }
    function localeTema() {
        let v = "follow";
        themeSetting.subscribe((x) => { v = x; })();
        return v;
    }
    async function atualizar() {
        if (!tela) return;
        const onde = tela.scrollTop, partes = await montar();
        tela?.replaceChildren(...partes);
        tela?.scrollTo(0, onde);
    }
    async function abrir() {
        if (tela) return;
        telaMudou();
        tela = h("dialog", { class: "pe ms-pagina", "aria-label": "Ajustes", onkeydown: semAtalhos, onclose: () => { tela?.remove(); tela = null; void fila.then(aoFechar); } });
        const partes = await montar();
        tela.append(...partes);
        document.body.append(tela);
        tela.showModal();
        tela.querySelector("h1").focus({ preventScroll: true });
        telaMudou();
    }
    function fechar() {
        if (!tela) return;
        telaMudou();
        document.activeElement?.blur?.();
        tela.close();
    }
    return { abrir, fechar, atualizar, aplicar, avancadas, valores: atuais, presetsDe, principal, cuidarDoMotor, cuidarDosPassos, botoesProntos };
}
