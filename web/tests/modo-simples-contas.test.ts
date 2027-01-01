import { expect, test } from "bun:test";

import * as c from "../src/minhas-extensoes/modo-simples-contas.js";
import * as t from "../src/minhas-extensoes/tempo-contas.js";

const no = (deckId: number, name: string, n: number[], children: unknown[] = []) => ({ deckId: BigInt(deckId), name, filtered: false, newCount: n[0], learnCount: n[1], reviewCount: n[2], children });

test("tempo: conta as respostas do dia; sem histórico, 9 segundos cada e duas por cartão novo", () => {
    expect(t.ritmoDe({})).toEqual({ novo: 18, revisao: 9 });
    expect(t.ritmoDe({ msNovos: 600_000, novos: 20, msRevisoes: 200_000, revisoes: 100 })).toEqual({ novo: 60, revisao: 2 });
    expect(t.ritmoDe({ msNovos: 600_000, novos: 19, msRevisoes: 1, revisoes: 19 })).toEqual(t.PADRAO);
    expect(t.minutosDoDia({ novos: 80 }, t.PADRAO)).toBe(24);
    expect(t.minutosDoDia({ novos: 13, aprendendo: 5, revisar: 20 }, t.PADRAO)).toBe(8);
    expect(t.minutosDoDia({ revisar: 1 }, t.PADRAO)).toBe(1);
    expect(t.minutosDoDia({}, t.PADRAO)).toBe(0);
    expect(c.cabemEm5Min(t.PADRAO)).toBe(33);
    expect(c.cabemEm5Min({ novo: 100, revisao: 100 })).toBe(5);
});

test("as revisões de cada novo crescem com os dias, até 10", () => {
    expect([0, 7, 63, 230, 1000].map((d) => t.revisoesPorNovo(d))).toEqual([0, 1.9, 5.8, 10, 10]);
    expect(t.revisoesPorNovo()).toBe(10);
    expect(t.revisoesPorNovo(45)).toBeGreaterThan(4);
    for (let d = 1; d < 260; d++) expect(t.revisoesPorNovo(d)).toBeGreaterThanOrEqual(t.revisoesPorNovo(d - 1));
    expect(Math.round(t.minutosDoRitmo(14, t.PADRAO, 63))).toBe(16);
    expect(t.novosNoTempo(15, t.PADRAO, 63)).toBe(12);
    expect(t.minutosDoRitmo(t.novosNoTempo(30, t.PADRAO, 90), t.PADRAO, 90)).toBeLessThanOrEqual(30);
});

test("primeiro uso: novos que cabem no tempo, com revisões suficientes para eles", () => {
    expect([15, 30, 60].map((m) => t.novosNoTempo(m, t.PADRAO))).toEqual([8, 16, 33]);
    expect(t.novosNoTempo(15, { novo: 60, revisao: 60 })).toBe(1);
    expect([1, 2, 10].map((q) => c.novosEmCada(15, t.PADRAO, q))).toEqual([8, 4, 1]);
    expect(c.novosEmCada(30, t.PADRAO, 0)).toBe(16);
    expect(c.revisoesPara(9)).toBe(200);
    expect(c.revisoesPara(36)).toBe(360);
    expect(c.revisoesPara(9, 9999)).toBe(9999);
});

test("sequência: hoje em aberto não quebra; um dia faltando, sim", () => {
    expect(c.sequencia([0, 1, 2, 4])).toEqual({ dias: 3, estudouHoje: true });
    expect(c.sequencia([1, 2])).toEqual({ dias: 2, estudouHoje: false });
    expect(c.sequencia([2, 3])).toEqual({ dias: 0, estudouHoje: false });
    expect(c.sequencia([])).toEqual({ dias: 0, estudouHoje: false });
});

test("baralhos: soma os de dentro e esconde o Padrão vazio", () => {
    const raiz = { children: [no(1, "Padrão", [0, 0, 0]), no(2, "Direito", [5, 1, 10], [no(3, "Civil", [2, 0, 4])])] };
    const lista = c.baralhos(raiz, new Map([["2", { total: 10, vistos: 4 }], ["3", { total: 10, vistos: 8 }]]));
    expect(lista.map((b) => b.nome)).toEqual(["Direito"]);
    expect([lista[0].falta, lista[0].total, lista[0].vistos]).toEqual([16, 20, 12]);
    expect(c.somarHoje(lista)).toEqual({ novos: 5, aprendendo: 1, revisar: 10, falta: 16 });
    expect(c.baralhos({ children: [no(1, "Padrão", [0, 0, 0])] }, new Map())).toHaveLength(0);
});

test("amanhã respeita os limites", () => {
    expect(c.amanha({ vencem: 30, sobra: 400, novos: 900, limiteRevisoes: 200, limiteNovos: 15 })).toEqual({ novos: 15, revisar: 200 });
    expect(c.amanha({ vencem: 30, sobra: 0, novos: 3, limiteRevisoes: 200, limiteNovos: 15 })).toEqual({ novos: 3, revisar: 30 });
});

test("dias leves: vai e volta sem perder o que já estava", () => {
    expect(c.gravarDiasLeves([false, false, false, false, false, false, true], [])).toEqual([1, 1, 1, 1, 1, 1, 0.5]);
    expect(c.gravarDiasLeves([true, false, false, false, false, false, false], [0, 1, 1, 1, 1, 1, 1])[0]).toBe(0);
    expect(c.gravarDiasLeves(Array(7).fill(false), [1, 1, 1, 1, 1, 1, 0.5])).toEqual([]);
    expect(c.lerDiasLeves([])).toEqual(Array(7).fill(false));
    expect(c.lerDiasLeves([1, 1, 1, 1, 1, 1, 0.5])[6]).toBe(true);
});

test("letra maior só no estilo de fábrica", () => {
    expect(c.estiloDeFabrica(".card {\n    font-family: arial;\n    font-size: 20px;\n    text-align: center;\n}")).toBe(true);
    expect(c.estiloDeFabrica(".card { font-family: Georgia; font-size: 18px; }")).toBe(false);
    expect(c.estiloDeFabrica(undefined)).toBe(false);
});

test("o visual básico segue o desenho do app; o personalizado fica igual", () => {
    const dele = ".card { font-family: -apple-system, system-ui, Arial, sans-serif; font-size: 20px; line-height: 1.45; text-align: left; color: black; background-color: white; }\n.nightMode.card { color: #f2f2f2; background-color: #1c1c1e; }\nul { padding-left: 1.2em; margin: 0.4em 0; }";
    expect(c.estiloSimples(dele)).toBe(true);
    expect(c.estiloSimples(".card {\n    font-family: arial;\n    font-size: 20px;\n    text-align: center;\n    color: black;\n    background-color: white;\n}")).toBe(true);
    for (const mudanca of [["color: black", "color: navy"], ["-apple-system", "Georgia"], ["text-align: left", "text-align: justify"], ["20px", "32px"], ["background-color: white", "background-color: #fffbe6"], ["line-height: 1.45;", "line-height: 1.45; border: 2px solid;"], ["ul {", ".dica {"], ["ul {", "ul { color: red;"], [".nightMode", "@import url(x.css);\n.nightMode"]])
        expect([mudanca[1], c.estiloSimples(dele.replace(mudanca[0], mudanca[1]))]).toEqual([mudanca[1], false]);
    for (const nada of ["", undefined, "ul { margin: 0; }", ".card {"]) expect(c.estiloSimples(nada)).toBe(false);
});

test("voz: sem código, sem áudio e só a resposta no verso", () => {
    expect(c.textoFalado("<style>.card{}</style>Prazo de <b>posse</b>?<br>[...] dias", "pergunta")).toBe("Prazo de posse?. lacuna dias");
    expect(c.textoFalado("Prazo?<hr id=answer>30 dias&nbsp;[anki:play:a:0]", "resposta")).toBe("30 dias");
});

test("data da cópia em palavras", () => {
    const agora = new Date(2026, 11, 31, 15, 0).getTime();
    expect(c.quando(new Date(2026, 11, 31, 14, 5).getTime(), agora)).toBe("hoje, 14h05");
    expect(c.quando(new Date(2026, 11, 30, 23, 10).getTime(), agora)).toBe("ontem, 23h10");
    expect(c.quando(new Date(2026, 2, 12, 9, 0).getTime(), agora)).toBe("12 de março");
});

test("prazo do botão em português claro", () => {
    expect(c.prazo("<10min(s)")).toBe("<10 min");
    expect(c.prazo("6,2mês(es)")).toBe("6,2 meses");
    expect(c.prazo("1mês(es)")).toBe("1 mês");
    expect(c.prazo("\u20681\u2069dia(s)")).toBe("1 dia");
    expect(c.prazo("3d")).toBe("3 dias");
    expect(c.prazo("1,1ano(s)")).toBe("1,1 anos");
    expect(c.prazo("Agora")).toBe("Agora");
    expect(c.prazo(undefined)).toBe("");
});

test("cartão novo volta em dias: só os passos de fábrica são trocados", () => {
    expect(c.comPassosDeFabrica({ learnSteps: [1, 10], relearnSteps: [10] })).toBe(true);
    for (const x of [{ learnSteps: [], relearnSteps: [] }, { learnSteps: [5], relearnSteps: [10] }, { learnSteps: [1, 10], relearnSteps: [20] }]) expect(c.comPassosDeFabrica(x)).toBe(false);
});
test("prazo em horas sai redondo, e a hora da volta diz o dia", () => {
    expect(c.prazo("5,1h")).toBe("5 horas");
    expect(c.prazo("1h")).toBe("1 hora");
    const agora = new Date(2027, 0, 4, 20, 0).getTime();
    expect(c.horaDaVolta(agora + 95 * 60000, agora)).toBe("às 21:35");
    expect(c.horaDaVolta(agora + 5 * 3600000, agora)).toBe("amanhã");
});

test("quando a matéria acaba", () => {
    expect(c.diasParaVerTudo(393, 4)).toBe(99);
    expect(c.diasParaVerTudo(4, 4)).toBe(1);
});

test("a conta dos novos por dia: dias, revisões e minutos", () => {
    const um = c.contaDosNovos([393], 20, t.PADRAO), quatro = c.contaDosNovos([393], 4, t.PADRAO);
    expect([um.dias, um.novos, um.faltam]).toEqual([20, 20, 393]);
    expect(um.revisoes).toBeGreaterThan(55);
    expect(um.minutos).toBeGreaterThan(quatro.minutos);
    expect(c.contaDosNovos([393, 100], [20, 0], t.PADRAO).novos).toBe(20);
    expect(c.contaDosNovos([5], 30, t.PADRAO)).toMatchObject({ dias: 1, novos: 5 });
});

test("De novo em 10 minutos; os outros em dias, como o FSRS marcou", () => {
    const vazios = () => ({ again: {}, hard: {}, good: {}, easy: {} });
    const rodar = (states: any) => { new Function("states", "customData", c.SEM_MINUTOS)(states, vazios()); return states; };
    const m = { stability: 1, difficulty: 5 }, rev = (scheduledDays: number) => ({ review: { scheduledDays, elapsedDays: 0, easeFactor: 2.5, lapses: 1, leeched: false, memoryState: m } }), apr = (scheduledSecs: number) => ({ learning: { remainingSteps: 0, scheduledSecs, elapsedSecs: 0, memoryState: m } });
    const novo = rodar({ again: { normal: apr(18360) }, hard: { normal: rev(1) }, good: { normal: rev(2) }, easy: { normal: rev(6) } });
    expect(novo.again.normal.learning.scheduledSecs).toBe(600);
    expect([novo.hard, novo.good, novo.easy].map((x: any) => x.normal.review.scheduledDays)).toEqual([1, 2, 6]);
    const antigo = rodar({ again: { filtered: { rescheduling: { originalState: rev(2) } } }, hard: { normal: rev(8) }, good: { normal: rev(12) }, easy: { normal: rev(20) } }).again.filtered.rescheduling.originalState;
    expect([antigo.review, antigo.relearning.learning.scheduledSecs, antigo.relearning.review.scheduledDays, antigo.relearning.review.lapses]).toEqual([undefined, 600, 2, 1]);
    const fraco = rodar({ again: { normal: { relearning: { review: rev(1).review, learning: apr(300).learning } } }, hard: { normal: apr(7200) }, good: { normal: { relearning: { review: { ...rev(3).review, lapses: 4 }, learning: apr(30000).learning } } }, easy: { normal: rev(1) } });
    expect(fraco.again.normal.relearning.learning.scheduledSecs).toBe(600);
    expect([fraco.hard.normal.review.scheduledDays, fraco.good.normal.review.scheduledDays, fraco.good.normal.review.lapses, fraco.hard.normal.learning]).toEqual([1, 1, 4, undefined]);
});
test("quem espera a hora", () => {
    expect([c.aPartirDe(1, "às 18:08"), c.aPartirDe(2, "às 18:08"), c.aPartirDe(2, "amanhã")]).toEqual(["às 18:08", "a partir das 18:08", "amanhã"]);
});

const botoes = ["again", "hard", "good", "easy"], memo = { stability: 2, difficulty: 5 };
const passo = (secs: number) => ({ normal: { learning: { remainingSteps: 2, scheduledSecs: secs, elapsedSecs: 0, memoryState: memo } } });
const emDias = (scheduledDays: number) => ({ normal: { review: { scheduledDays, elapsedDays: 3, lapses: 2, memoryState: memo } } });
function responder(js: string, states: any, dado: any = {}) {
    const customData: any = Object.fromEntries(botoes.map((b) => [b, { ...dado }]));
    new Function("states", "customData", "ctx", js)(states, customData, {});
    return { states, customData };
}
test("com passos, o Difícil seguido vai de 6 a 30 minutos e sai no terceiro; depois do primeiro, o Bom também sai do dia", () => {
    const facil = () => ({ normal: { review: { scheduledDays: 9, elapsedDays: 0, memoryState: { stability: 9, difficulty: 4 } } } });
    const rodar = (current: any, dado: any = {}) => responder(c.COM_PASSOS, { current, again: passo(60), hard: passo(360), good: passo(600), easy: facil() }, dado);
    const um = rodar({ normal: { new: { position: 1 } } }, { outro: 5 }), dois = rodar(passo(60), um.customData.hard), tres = rodar(passo(60), dois.customData.hard);
    expect(um.states.hard).toEqual(passo(360));
    expect(dois.states.hard).toEqual(passo(1800));
    expect(tres.states.hard.normal.learning).toBeUndefined();
    expect(tres.states.hard.normal.review).toMatchObject({ scheduledDays: 1, memoryState: memo });
    for (const r of [um, dois, tres]) {
        expect([r.states.again, r.states.easy]).toEqual([passo(60), facil()]);
        for (const b of ["again", "good", "easy"]) expect(r.customData[b]).toEqual({ outro: 5 });
    }
    expect(tres.customData.hard).toEqual({ outro: 5 });
    expect(um.states.good).toEqual(passo(600));
    for (const r of [dois, tres]) expect(r.states.good.normal.review).toMatchObject({ scheduledDays: 2, memoryState: memo });
    // errou ou acertou no meio: a conta recomeça
    expect(rodar(passo(60), dois.customData.again).states.hard).toEqual(passo(360));
});
test("Difícil duas vezes seguidas em cartão de dias: o prazo não passa do anterior, e a memória é a do FSRS", () => {
    for (const js of [c.COM_PASSOS, c.SEM_MINUTOS]) {
        const rodar = (era: number, dado: any = {}) => responder(js, { current: emDias(era), again: js === c.COM_PASSOS ? { normal: { relearning: { review: emDias(1).normal.review, learning: passo(600).normal.learning } } } : emDias(1), hard: emDias(18), good: emDias(30), easy: emDias(50) }, dado);
        const um = rodar(10), dois = rodar(10, um.customData.hard);
        expect(um.states.hard).toEqual(emDias(18));
        expect(dois.states.hard).toEqual(emDias(10));
        expect([dois.states.good, dois.states.easy]).toEqual([emDias(30), emDias(50)]);
        expect(rodar(10, dois.customData.hard).states.hard).toEqual(emDias(10));
        for (const b of ["again", "good", "easy"]) expect(rodar(10, dois.customData[b]).states.hard).toEqual(emDias(18));
        expect(rodar(40, um.customData.hard).states.hard).toEqual(emDias(18)); // nunca aumenta
        expect(rodar(10, { dif: 2 }).states.hard).toEqual(emDias(18)); // os minutos não contam aqui
    }
});

// A ordem dos botões: um FSRS de bolso faz os prazos que o motor faria, e o texto do app roda por cima.
const W = [0.212, 1.2931, 2.3065, 8.2956, 6.4133, 0.8334, 3.0194, 0.001, 1.8722, 0.1666, 0.796, 1.4835, 0.0614, 0.2629, 1.6483, 0.6014, 1.8729, 0.5425, 0.0912, 0.0658, 0.1542];
const entre = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x)), FATOR = 0.9 ** (-1 / W[20]) - 1, D0 = (g: number) => W[4] - Math.exp(W[5] * (g - 1)) + 1;
function memoria(m: any, g: number, t: number) {
    if (!m) return { stability: W[g - 1], difficulty: entre(D0(g), 1, 10) };
    const { stability: S, difficulty: D } = m, R = (1 + FATOR * t / S) ** -W[20];
    let n = t < 1 ? S * Math.max(g > 1 ? 1 : 0, Math.exp(W[17] * (g - 3 + W[18])) * S ** -W[19])
        : g === 1 ? Math.min(W[11] * D ** -W[12] * ((S + 1) ** W[13] - 1) * Math.exp(W[14] * (1 - R)), S / Math.exp(W[17] * W[18]))
        : S * (1 + Math.exp(W[8]) * (11 - D) * S ** -W[9] * (Math.exp(W[10] * (1 - R)) - 1) * (g === 2 ? W[15] : 1) * (g === 4 ? W[16] : 1));
    return { stability: entre(n, 0.001, 36500), difficulty: entre(W[7] * D0(4) + (1 - W[7]) * (D - W[6] * (g - 3) * (10 - D) / 9), 1, 10) };
}
/** As cinco situações que o motor entrega: `minutosDoAnki` diz se há passos de 1 e 10 minutos. */
function situacoes(c0: any, t: number, minutosDoAnki: boolean, meta: number, maximo: number) {
    const m = botoes.map((_, i) => memoria(c0.m, i + 1, t)), ivl = m.map((x) => x.stability / FATOR * (meta ** (-1 / W[20]) - 1));
    const rev = (i: number, dias: number, lapses = c0.lapses) => ({ scheduledDays: entre(Math.round(dias), 1, maximo), elapsedDays: 0, easeFactor: 2.5, lapses, leeched: false, memoryState: m[i] });
    const apr = (i: number, secs: number, passos: number) => ({ remainingSteps: passos, scheduledSecs: Math.floor(secs), elapsedSecs: 0, memoryState: m[i] });
    if (c0.tipo === "review") {
        const h = entre(Math.round(ivl[1]), 1, maximo), b = entre(Math.max(Math.round(ivl[2]), h + 1), 1, maximo), e = entre(Math.max(Math.round(ivl[3]), b + 1), 1, maximo), volta = rev(0, ivl[0], c0.lapses + 1);
        const again = minutosDoAnki ? { relearning: { review: volta, learning: apr(0, 600, 1) } } : ivl[0] < 0.5 ? { relearning: { review: volta, learning: apr(0, ivl[0] * 86400, 0) } } : { review: volta };
        return { current: { normal: { review: { ...rev(0, c0.ivl), scheduledDays: c0.ivl, elapsedDays: t } } }, again: { normal: again }, hard: { normal: { review: rev(1, h) } }, good: { normal: { review: rev(2, b) } }, easy: { normal: { review: rev(3, e) } } };
    }
    const re = c0.tipo === "relearning", curto = (i: number, secs: number, passos: number) => re ? { relearning: { review: rev(i, ivl[i]), learning: apr(i, secs, passos) } } : { learning: apr(i, secs, passos) };
    const sem = (i: number) => ivl[i] < 0.5 ? curto(i, ivl[i] * 86400, 0) : { review: rev(i, ivl[i]) }, [a, h, b] = re ? [600, 900, 0] : c0.passos === 2 ? [60, 330, 600] : [60, 600, 0];
    return { current: { normal: c0.tipo === "new" ? { new: { position: 1 } } : curto(0, a, c0.passos) }, again: { normal: minutosDoAnki ? curto(0, a, re ? 1 : 2) : sem(0) }, hard: { normal: minutosDoAnki ? curto(1, h, c0.passos) : sem(1) }, good: { normal: minutosDoAnki && b ? curto(2, b, 1) : minutosDoAnki ? { review: rev(2, ivl[2]) } : sem(2) }, easy: { normal: { review: rev(3, Math.max(ivl[3], 1)) } } };
}
const segundos = (s: any) => { const e = s.normal, l = e.relearning?.learning ?? e.learning; return l ? l.scheduledSecs : e.review.scheduledDays * 86400; };
/** Percorre uma sequência de botões e devolve os quatro prazos de cada tela. */
function percorrer(js: string, notas: number[], { meta = 0.9, maximo = 36500, atraso = () => 0 } = {}) {
    let c0: any = { tipo: "new", passos: 2, lapses: 0, ivl: 0, m: null }, dado: any = {}, t = 0;
    return [...notas, 0].map((g) => {
        const states: any = situacoes(c0, t, js === c.COM_PASSOS, meta, maximo), puro = structuredClone(states), tela = { era: c0, t, dado, seg: [] as number[], puro: [] as number[], memoria: true, g };
        const r = responder(js, states, dado);
        tela.seg = botoes.map((b) => segundos(states[b]));
        tela.puro = botoes.map((b) => segundos(puro[b]));
        const mem = (s: any) => { const e = s.normal; return (e.relearning?.learning ?? e.learning ?? e.review).memoryState; };
        tela.memoria = botoes.every((b) => JSON.stringify(mem(states[b])) === JSON.stringify(mem(puro[b])));
        if (g) {
            const b = botoes[g - 1], e = states[b].normal, curto = e.relearning?.learning ?? e.learning;
            c0 = { tipo: e.review ? "review" : e.relearning ? "relearning" : "learning", passos: curto?.remainingSteps ?? 0, lapses: (e.review ?? e.relearning?.review)?.lapses ?? 0, ivl: e.review?.scheduledDays ?? 0, m: mem(states[b]) };
            dado = r.customData[b];
            t = e.review ? e.review.scheduledDays + atraso() : 0;
        }
        return tela;
    });
}
const DIA = 86400, TETO = 36500 * DIA, todas4 = Array.from({ length: 256 }, (_, a) => [64, 16, 4, 1].map((d) => 1 + (Math.floor(a / d) % 4)));
let semente = 5;
const sorte = () => (semente = (semente * 16807) % 2147483647) / 2147483647;
const longas = Array.from({ length: 300 }, () => Array.from({ length: 10 }, () => [1, 2, 2, 2, 3, 3, 3, 3, 4][Math.floor(sorte() * 9)]));
for (const [nome, js] of [["com os minutos do Anki", c.COM_PASSOS], ["sem repetir no mesmo dia", c.SEM_MINUTOS]] as const) {
    test(`os quatro botões ficam sempre em ordem, ${nome}`, () => {
        const ruins: string[] = [];
        let telas = 0;
        for (const meta of [0.9, 0.8, 0.95]) for (const [lista, atraso] of [[todas4, () => 0], [longas, () => (sorte() < 0.4 ? Math.round(sorte() * 30) : 0)]] as const) for (const notas of lista) {
            percorrer(js, notas, { meta, atraso }).forEach((x, i) => {
                const [de, di, bo, fa] = x.seg, nota = (erro: string) => ruins.push(`${erro}: ${meta} ${notas.slice(0, i).join("")} → ${x.seg.map((s) => (s < DIA ? `${s / 60} min` : `${s / DIA} d`)).join(" | ")}`);
                telas++;
                if (de > di) nota("De novo depois do Difícil");
                if (di > bo) nota("Difícil depois do Bom");
                if (di === bo && bo !== DIA && bo !== TETO) nota("Difícil igual ao Bom");
                if (bo >= fa && bo !== TETO) nota("Bom não é antes do Fácil");
                if (!x.memoria) nota("mudou a memória do FSRS");
                if (x.dado.dif && bo < DIA) nota("depois de um Difícil, o Bom não tirou do dia");
                const real = Math.max(x.era.ivl, x.t);
                if (x.era.tipo === "review" && x.dado.dd >= 2 && (bo > DIA * Math.max(real + 1, Math.round(real * 2.5)) || fa > DIA * Math.max(real + 2, Math.round(real * 4)))) nota("salto depois de dois Difíceis");
                if (x.era.tipo === "review" && !x.dado.dd && x.seg.slice(1).join() !== x.puro.slice(1).join()) nota("mexeu num prazo que é do FSRS");
            });
        }
        expect(telas).toBeGreaterThan(10000);
        expect(ruins.slice(0, 5)).toEqual([]);
    });
}
test("as três primeiras telas do cartão novo, e o prazo máximo", () => {
    const t = percorrer(c.COM_PASSOS, [2, 2, 2]).map((x) => x.seg);
    expect(t[0].slice(0, 3)).toEqual([60, 330, 600]);
    expect(t[1]).toEqual([60, 1800, DIA, 2 * DIA]);
    expect(t[2]).toEqual([60, DIA, DIA, 2 * DIA]);
    for (const js of [c.COM_PASSOS, c.SEM_MINUTOS]) for (const x of percorrer(js, Array(14).fill(3), { maximo: 60 })) expect(Math.max(...x.seg)).toBeLessThanOrEqual(60 * DIA);
});
test("o app reconhece os seus agendamentos, também os antigos, e não mexe no da pessoa", () => {
    for (const js of [c.COM_PASSOS, c.SEM_MINUTOS, "// Sophos: Difícil repetido sai do dia\nx"]) expect(c.agendamentoNosso(js)).toBe(true);
    expect([c.agendamentoNosso(""), c.agendamentoNosso("states.hard = states.good")]).toEqual([false, false]);
});
