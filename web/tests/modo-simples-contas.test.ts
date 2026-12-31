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
    const rodar = (states: any) => { new Function("states", c.DE_NOVO)(states); return states; };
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

test("com passos, o Difícil repetido sai do dia; a primeira vez e os outros botões são os do Anki", () => {
    const passo = (secs: number) => ({ normal: { learning: { remainingSteps: 2, scheduledSecs: secs, elapsedSecs: 0, memoryState: { stability: 2, difficulty: 5 } } } });
    const rodar = (current: any, dado: any = {}) => {
        const states: any = { current, again: passo(60), hard: passo(360), good: passo(600), easy: { normal: { review: { scheduledDays: 9 } } } };
        const customData: any = Object.fromEntries(["again", "hard", "good", "easy"].map((b) => [b, { ...dado }]));
        new Function("states", "customData", "ctx", c.DIFICIL_SAI)(states, customData, {});
        return { states, customData };
    };
    for (const s of [rodar({ normal: { new: { position: 1 } } }), rodar(passo(60), { outro: 5 })]) {
        expect(s.states.hard).toEqual(passo(360));
        expect(s.customData.hard.dif).toBe(1);
        expect(s.customData.again.dif).toBeUndefined();
    }
    for (const s of [rodar(passo(60), { dif: 1, outro: 5 }), rodar(passo(600), { outro: 5 })]) {
        expect(s.states.hard.normal.learning).toBeUndefined();
        expect(s.states.hard.normal.review).toMatchObject({ scheduledDays: 1, memoryState: { stability: 2 } });
        expect([s.states.again, s.states.good]).toEqual([passo(60), passo(600)]);
        expect(s.customData.hard).toEqual({ outro: 5 });
    }
    // cartão antigo: nada muda
    const v = { normal: { review: { scheduledDays: 5 } } }, states: any = { current: v, again: v, hard: v, good: v, easy: v };
    new Function("states", "customData", c.DIFICIL_SAI)(states, { again: {}, hard: {}, good: {}, easy: {} });
    expect(states.hard).toEqual(v);
});
