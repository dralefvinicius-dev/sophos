import { expect, test } from "bun:test";

import * as c from "../src/minhas-extensoes/modo-simples-contas.js";
import * as t from "../src/minhas-extensoes/tempo-contas.js";

const no = (deckId: number, name: string, n: number[], children: unknown[] = []) => ({ deckId: BigInt(deckId), name, filtered: false, newCount: n[0], learnCount: n[1], reviewCount: n[2], children });

test("tempo: conta as respostas do dia; sem histórico, 9 segundos cada e duas por cartão novo", () => {
    expect(t.ritmoDe({})).toEqual({ novo: 18, revisao: 9 });
    expect(t.ritmoDe({ msNovos: 600_000, novos: 20, msRevisoes: 200_000, revisoes: 100 })).toEqual({ novo: 30, revisao: 2 });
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
