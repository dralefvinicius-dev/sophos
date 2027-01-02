import assert from "node:assert/strict";
import { test } from "bun:test";
import * as c from "../src/minhas-extensoes/plano-contas.js";

const arvore = (pais) => {
    const todos = Object.keys(pais);
    const acima = (d) => (pais[d] ? [pais[d], ...acima(pais[d])] : []);
    return { acima, abaixo: (d) => todos.filter((x) => x === d || acima(x).includes(d)) };
};
const T = arvore({ dir: null, adm: "dir", con: "dir", por: null });
const ids = (n, p) => new Set(Array.from({ length: n }, (_, i) => `${p}${i}`));

test("recuperação: os números das opções fecham com a fila", () => {
    const o = c.opcoesDeRecuperacao(800, Array(14).fill(30), 10);
    assert.deepEqual(o.map((x) => [x.dias, x.cota, x.doDia, x.total]), [[3, 267, 30, 297], [7, 115, 30, 145], [14, 58, 30, 88]]);
    for (const x of o) assert.ok(x.cota * x.dias >= 800 && x.cota * (x.dias - 1) < 800);
    assert.equal(c.precisaRecuperar(800, 30), true);
    assert.equal(c.precisaRecuperar(60, 30), false);
    assert.equal(c.precisaRecuperar(15, 1), false);
});
test("recuperação: faltar um dia empurra o fim, sem aumentar a cota", () => {
    const rec = { inicio: 100, dias: 7, cota: 115, ini: 800, fila: { 100: 800 } };
    assert.equal(c.andamento(rec, 685, 101).passou, false);
    const falta = c.andamento(rec, 800, 101);
    assert.deepEqual([falta.dia, falta.fim, falta.passou], [2, 8, true]);
    const g = c.graficoDaFila(rec, 685, 101);
    assert.deepEqual([g[0].valor, g[1].valor, g[1].hoje, g.at(-1).valor], [800, 685, true, 0]);
});
test("prova: 945 em 63 dias = 15; com 5 dias perdidos, 17", () => {
    const p = { id: "a", data: "2027-03-14", reta: 10 };
    assert.deepEqual(c.faseDaProva(p, "2026-12-31"), { faltam: 73, aprender: 63, fase: "aprender" });
    assert.equal(c.contaDaProva(945, 63, 20).porDia, 15);
    assert.equal(c.contaDaProva(945, 58, 20).porDia, 17);
    assert.deepEqual(c.contaDaProva(945, 63, 10), { porDia: 15, cabe: false, fora: 315 });
    assert.equal(c.faseDaProva(p, "2027-03-03").fase, "aprender");
    assert.equal(c.faseDaProva(p, "2027-03-04").fase, "reta");
    assert.equal(c.faseDaProva(p, "2027-03-14").fase, "reta");
    assert.equal(c.faseDaProva(p, "2027-03-15").fase, "passou");
});
test("duas provas: o cartão em comum conta uma vez, na prova mais próxima", () => {
    const provas = [{ id: "longe", data: "2027-05-01", reta: 10 }, { id: "perto", data: "2027-02-01", reta: 10 }];
    const a = ids(100, "x"), b = new Set([...a, ...ids(50, "y")]);
    const r = c.repartirNovos(provas, new Map([["perto", a], ["longe", b]]), "2026-12-31");
    assert.deepEqual([r.get("perto").proprios.size, r.get("longe").proprios.size], [100, 50]);
});
test("limites: sub-baralhos, prova e recuperação juntos", () => {
    const baralhoDoNovo = new Map([...[...ids(600, "a")].map((i) => [i, "adm"]), ...[...ids(345, "c")].map((i) => [i, "con"])]);
    const base = { arvore: T, atrasados: new Map([["adm", 500], ["con", 300]]), vencemHoje: new Map([["adm", 18], ["con", 12]]), baralhoDoNovo, hojeISO: "2026-12-31" };
    const p = { id: "p", tipo: "baralhos", dids: ["dir"], data: "2027-03-14", reta: 10, porDia: 15 };
    const partes = new Map([["p", { proprios: new Set(baralhoDoNovo.keys()) }]]);
    const l = c.limitesDoPlano({ ...base, recs: [], provas: [p], partes });
    assert.deepEqual([l.get("dir"), l.get("adm"), l.get("con"), l.get("por")], [{ new: 15 }, { new: 10 }, { new: 6 }, undefined]);
    const r = c.limitesDoPlano({ ...base, recs: [{ did: "dir", cota: 115 }], provas: [p], partes });
    assert.deepEqual([r.get("dir"), r.get("adm"), r.get("con")], [{ review: 145, new: 0 }, { review: 90, new: 0 }, { review: 56, new: 0 }]);
    const so = c.limitesDoPlano({ ...base, recs: [], provas: [{ ...p, dids: ["adm"], porDia: 30 }], partes: new Map([["p", { proprios: ids(600, "a") }]]) });
    assert.deepEqual([so.get("adm"), so.get("dir"), so.get("con")], [{ new: 30 }, { newMin: 30 }, undefined]);
    const reta = c.limitesDoPlano({ ...base, recs: [], provas: [{ ...p, data: "2027-01-05" }], partes: new Map([["p", { proprios: new Set() }]]) });
    assert.deepEqual(reta.get("dir"), { new: 0 });
});
test("limites com matéria e decks: o deck aberto recebe a parte inteira da matéria, e a matéria segura a conta", () => {
    const baralhoDoNovo = new Map([...[...ids(600, "a")].map((i) => [i, "adm"]), ...[...ids(345, "c")].map((i) => [i, "con"])]);
    const base = { arvore: T, recs: [], atrasados: new Map(), vencemHoje: new Map(), baralhoDoNovo, hojeISO: "2026-12-31", juntos: true };
    const p = { id: "p", tipo: "baralhos", dids: ["dir"], data: "2027-03-14", reta: 10, porDia: 15 }, partes = new Map([["p", { proprios: new Set(baralhoDoNovo.keys()) }]]);
    const l = c.limitesDoPlano({ ...base, provas: [p], partes });
    assert.deepEqual([l.get("dir"), l.get("adm"), l.get("con"), l.get("por")], [{ new: 15 }, { new: 15 }, { new: 15 }, undefined]);
    // decks escolhidos um a um não têm a matéria na prova: cada um fica com a parte dele
    const dois = c.limitesDoPlano({ ...base, provas: [{ ...p, dids: ["adm", "con"] }], partes });
    assert.equal(dois.get("adm").new + dois.get("con").new, 15);
    // na reta final ninguém recebe novo
    const reta = c.limitesDoPlano({ ...base, provas: [{ ...p, data: "2027-01-05" }], partes: new Map([["p", { proprios: new Set() }]]) });
    assert.deepEqual([reta.get("dir"), reta.get("adm"), reta.get("con")], [{ new: 0 }, { new: 0 }, { new: 0 }]);
});
test("limites: volta exatamente ao que era e respeita mudança feita à mão", () => {
    const um = c.decidirCampo(null, undefined, 145, false);
    assert.deepEqual(um, { valor: 145, guardado: { era: null, posto: 145 }, solto: false });
    const dois = c.decidirCampo(145, um.guardado, 120, false);
    assert.deepEqual(dois.guardado, { era: null, posto: 120 });
    assert.equal(c.decidirCampo(120, dois.guardado, undefined, false).valor, null);
    assert.equal(c.decidirCampo(0, { era: 0, posto: 0 }, undefined, false).valor, 0);
    assert.deepEqual(c.decidirCampo(50, dois.guardado, 120, false), { valor: 50, guardado: undefined, solto: true });
    assert.deepEqual(c.decidirCampo(50, undefined, 120, true), { valor: 50, guardado: undefined, solto: true });
});
test("carga e pergunta", () => {
    const g = c.cargaPorDia([10, 10, 10, 10, 10, 10], 40, 15, 3);
    assert.deepEqual(g.map((x) => x.novos), [15, 15, 10, 0, 0, 0]);
    assert.deepEqual(g.map((x) => x.revisoes), [10, 25, 25, 20, 25, 25]);
    assert.equal(c.devePerguntar(17, { porDia: 15 }), true);
    assert.equal(c.devePerguntar(18, { porDia: 15, mantido: 17 }), false);
    assert.equal(c.devePerguntar(20, { porDia: 15, mantido: 17 }), true);
});
test("provas que dividem cartões: só muda quem teve a conta alterada", () => {
    const a = { id: "a", porDia: 15 }, b = { id: "b", porDia: 27 }, m = (o) => new Map(Object.entries(o));
    assert.deepEqual(c.ajustarVizinhas([a], [a, b], m({ a: 15 }), m({ a: 6, b: 27 })), [{ id: "a", porDia: 6 }, b]);
    assert.deepEqual(c.ajustarVizinhas([a, b], [a], m({ a: 17, b: 27 }), m({ a: 17 })), [a]);
    const k = { id: "a", porDia: 10, mantido: 15 };
    assert.deepEqual(c.ajustarVizinhas([k], [k, b], m({ a: 15 }), m({ a: 12, b: 27 })), [{ id: "a", porDia: 10, mantido: 12 }, b]);
    assert.deepEqual(c.ajustarVizinhas([k], [k, b], m({ a: 15 }), m({ a: 6, b: 27 })), [{ id: "a", porDia: 6 }, b]);
});

test("limites: a soma dos decks é a conta da prova, todo dia, e nenhum cartão fica de fora", () => {
    const quatro = arvore({ adm: null, con: null, civ: null, tri: null });
    const falta = new Map([["adm", 242], ["con", 397], ["civ", 141], ["tri", 97]]);
    const p = { id: "p", tipo: "baralhos", dids: [...falta.keys()], data: "2027-03-14", reta: 10, porDia: 14 };
    let dias = 0;
    for (; [...falta.values()].some((n) => n); dias++) {
        const baralhoDoNovo = new Map([...falta].flatMap(([d, n]) => [...ids(n, d)].map((i) => [i, d])));
        const l = c.limitesDoPlano({ arvore: quatro, recs: [], provas: [p], partes: new Map([["p", { proprios: new Set(baralhoDoNovo.keys()) }]]), atrasados: new Map(), vencemHoje: new Map(), baralhoDoNovo, hojeISO: "2026-12-31" });
        const hoje = [...falta.keys()].map((d) => l.get(d).new);
        if (!dias) assert.deepEqual(hoje, [4, 6, 2, 2]);
        assert.equal(hoje.reduce((a, b) => a + b), 14);
        for (const d of falta.keys()) falta.set(d, Math.max(0, falta.get(d) - l.get(d).new));
        assert.ok(dias < 70);
    }
    assert.ok(dias <= 63, String(dias));
});

test("freio: para com mais de 50, volta em três dias e respeita quem liberou", () => {
    assert.equal(c.passoDoFreio(null, 50, 10), null);
    const para = c.passoDoFreio(null, 51, 10);
    assert.deepEqual(para, { nivel: 0, dia: 10 });
    assert.equal(c.passoDoFreio(para, 90, 11), para);
    const um = c.passoDoFreio(para, 50, 11);
    assert.deepEqual(um, { nivel: 1, dia: 11 });
    assert.equal(c.passoDoFreio(um, 3, 11), um);
    const dois = c.passoDoFreio(um, 3, 12);
    assert.deepEqual([dois, c.passoDoFreio(dois, 3, 13), c.passoDoFreio(dois, 60, 13)], [{ nivel: 2, dia: 12 }, null, { nivel: 0, dia: 13 }]);
    const livre = { liberado: true };
    assert.deepEqual([c.passoDoFreio(livre, 80, 14), c.passoDoFreio(livre, 20, 14)], [livre, null]);
    assert.deepEqual([0, 1, 2].map((k) => c.comFreio(20, k)), [0, 7, 14]);
});
test("total do dia: divide, dá o dobro a uma, e a parte de quem acabou vai para as outras", () => {
    const d = (...r) => r.map((restam, i) => ({ did: "abcd"[i], restam, peso: 1 })), v = (m) => [...m.values()];
    assert.deepEqual(v(c.repartirTotal(20, d(242, 397, 141, 97))), [5, 5, 5, 5]);
    assert.deepEqual(v(c.repartirTotal(20, d(242, 397, 141, 97).map((x) => ({ ...x, peso: x.did === "b" ? 2 : 1 })))), [4, 8, 4, 4]);
    assert.deepEqual(v(c.repartirTotal(20, d(242, 397, 0, 2))), [9, 9, 0, 2]);
    assert.deepEqual(v(c.repartirTotal(20, d(3, 0, 0, 2))), [3, 0, 0, 2]);
    assert.deepEqual(v(c.repartirTotal(20, d(242, 397, 141, 97).map((x) => ({ ...x, plano: x.did === "a" ? 14 : 0 })))), [16, 2, 1, 1]);
    for (let q = 0; q < 60; q++) for (const r of [[1, 2, 3, 4], [50, 0, 7, 1], [9, 9, 9, 9]]) {
        const p = v(c.repartirTotal(q, d(...r)));
        assert.equal(p.reduce((t, x) => t + x, 0), Math.min(q, r.reduce((t, x) => t + x, 0)));
        assert.ok(p.every((x, i) => x <= r[i]));
    }
});
test("total e recuperação juntos: quem recupera não recebe novos, e a soma continua a mesma", () => {
    const base = { arvore: T, atrasados: new Map([["adm", 500]]), vencemHoje: new Map(), baralhoDoNovo: new Map(), hojeISO: "2026-12-31", provas: [], partes: new Map(), total: { q: 20, mais: null }, raizes: ["dir", "por"], restam: new Map([["adm", 100], ["con", 100], ["por", 100]]) };
    const l = c.limitesDoPlano({ ...base, recs: [] }), r = c.limitesDoPlano({ ...base, recs: [{ did: "dir", cota: 50 }] });
    assert.deepEqual([l.get("dir").new, l.get("por").new], [10, 10]);
    // o deck de dentro só sobe se for menor, e quem foi deixado em zero continua em zero
    assert.deepEqual(l.get("adm"), { newMin: 10, zeroFica: true });
    assert.deepEqual([r.get("dir").new, r.get("adm").new, r.get("por").new], [0, 0, 20]);
});
