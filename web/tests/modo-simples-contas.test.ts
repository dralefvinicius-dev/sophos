import { expect, test } from "bun:test";

import * as c from "../src/minhas-extensoes/modo-simples-contas.js";

const no = (deckId: number, name: string, n: number[], children: unknown[] = []) => ({ deckId: BigInt(deckId), name, filtered: false, newCount: n[0], learnCount: n[1], reviewCount: n[2], children });

test("tempo: usa o ritmo da pessoa e 9 segundos sem histórico", () => {
    expect(c.ritmo(0, 0)).toBe(9);
    expect(c.ritmo(200_000, 100)).toBe(2);
    expect(c.minutos(84, 9.3)).toBe(13);
    expect(c.minutos(1, 9)).toBe(1);
    expect(c.minutos(0, 9)).toBe(0);
    expect(c.cabemEm5Min(9)).toBe(33);
    expect(c.cabemEm5Min(100)).toBe(5);
});

test("primeiro uso: novos que cabem no tempo, com revisões suficientes para eles", () => {
    expect([15, 30, 60].map((m) => c.novosPara(m, 9))).toEqual([9, 18, 36]);
    expect(c.novosPara(15, 60)).toBe(1);
    expect([1, 2, 10].map((q) => c.novosEmCada(15, 9, q))).toEqual([9, 4, 1]);
    expect(c.novosEmCada(30, 9, 0)).toBe(18);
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
    expect(c.amanha({ vencem: 30, sobra: 400, novos: 900, limiteRevisoes: 200, limiteNovos: 15 })).toBe(215);
    expect(c.amanha({ vencem: 30, sobra: 0, novos: 3, limiteRevisoes: 200, limiteNovos: 15 })).toBe(33);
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
