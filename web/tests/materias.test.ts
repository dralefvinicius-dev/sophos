import { describe, expect, test } from "bun:test";

import { semNumero } from "../src/minhas-extensoes/comum.js";
import { caminhoAte, comCartoes, contarDecks, deckDaEtiqueta, deckDaVez, novosProprios, paraTrocar, planoDeArrumar, taparLacunas, vencidos } from "../src/minhas-extensoes/materias-contas.js";

const deck = (did: string, nome: string, q: any = {}, filhos: any[] = []) => {
    const proprios = { total: q.total ?? 0, vistos: q.vistos ?? 0 };
    return {
        did, nome, filtrado: !!q.filtrado, novos: q.novos ?? 0, aprendendo: q.aprendendo ?? 0, revisar: q.revisar ?? 0, falta: (q.novos ?? 0) + (q.aprendendo ?? 0) + (q.revisar ?? 0), proprios, filhos,
        total: filhos.reduce((t, f) => t + f.total, proprios.total), vistos: filhos.reduce((t, f) => t + f.vistos, proprios.vistos),
    };
};
const LISTA = [
    deck("1", "Administrativo", { novos: 0, revisar: 5 }, [deck("11", "Estado", { total: 22, vistos: 22, revisar: 5 }), deck("12", "Fontes", { total: 21, vistos: 3 })]),
    deck("2", "Constitucional", { novos: 12 }, [deck("21", "Noções", { total: 24, vistos: 0, novos: 12 }), deck("22", "Constitucionalismo", { total: 43, vistos: 12, novos: 12 })]),
    deck("3", "Solto", { total: 9, vistos: 0, novos: 9 }),
    deck("4", "Só 5 minutos", { filtrado: true, total: 3, novos: 3 }),
];

describe("matérias e decks", () => {
    test("o número da ordem some só no começo do nome", () => {
        expect(semNumero("01 - Noções gerais")).toBe("Noções gerais");
        expect(semNumero("12 – Poderes")).toBe("Poderes");
        expect(semNumero("8112 - Servidores")).toBe("8112 - Servidores"); // número de lei não é ordem
        expect(semNumero("Lei 14.133")).toBe("Lei 14.133");
        expect(semNumero("01 - ")).toBe("01 - ");
    });
    test("conta matérias, decks e cartões sem os temporários", () => {
        expect(contarDecks(LISTA as any)).toEqual({ materias: 3, decks: 4, cartoes: 22 + 21 + 24 + 43 + 9 });
        expect(vencidos(LISTA[0] as any)).toBe(5);
        expect(comCartoes(LISTA as any).map(({ b, materia }: any) => [b.nome, materia?.nome ?? null])).toEqual([["Estado", "Administrativo"], ["Fontes", "Administrativo"], ["Noções", "Constitucional"], ["Constitucionalismo", "Constitucional"], ["Solto", null]]);
    });
    test("o deck da vez: o escolhido, senão o começado, senão o primeiro", () => {
        expect(deckDaVez(LISTA as any, "21")!.b.nome).toBe("Noções");
        expect(deckDaVez(LISTA as any, undefined)!.b.nome).toBe("Constitucionalismo");
        expect(deckDaVez(LISTA as any, "12")!.b.nome).toBe("Constitucionalismo"); // a matéria dele já cumpriu os novos de hoje
        expect(deckDaVez(LISTA as any, "99")!.b.nome).toBe("Constitucionalismo"); // foi apagado
        expect(deckDaVez([LISTA[2]] as any, null)).toMatchObject({ novos: 9, materia: null });
        expect(deckDaVez([LISTA[0]] as any, null)).toBeNull();
        expect(deckDaVez([LISTA[3]] as any, null)).toBeNull();
    });
    test("cartões direto na matéria não emprestam os novos dos decks de dentro", () => {
        const m = deck("5", "Mista", { total: 10, vistos: 7, novos: 20 }, [deck("51", "A", { total: 30, novos: 20 })]);
        expect(novosProprios(m as any)).toBe(3);
        expect(deckDaVez([m] as any, null)).toMatchObject({ novos: 3 });
    });
    test("Trocar mostra só quem ainda tem cartão nunca visto", () => {
        expect(paraTrocar(LISTA as any).map((x: any) => [x.materia.nome, x.decks.map((d: any) => [d.b.nome, d.restam])])).toEqual([["Administrativo", [["Fontes", 18]]], ["Constitucional", [["Noções", 24], ["Constitucionalismo", 31]]], ["Solto", [["Solto", 9]]]]);
    });
    test("acha o caminho até um deck", () => {
        expect(caminhoAte(LISTA as any, "22")!.map((b: any) => b.nome)).toEqual(["Constitucional", "Constitucionalismo"]);
        expect(caminhoAte(LISTA as any, "99")).toBeNull();
    });
    test("tapa as lacunas, com ou sem dica", () => {
        expect(taparLacunas("O prazo é de {{c1::cinco::número}} {{c2::anos}}.")).toBe("O prazo é de _____ _____.");
    });
});

describe("arrumar os cartões que chegaram com o deck marcado", () => {
    test("lê a etiqueta", () => {
        expect(deckDaEtiqueta("sophos_deck::Direito_Constitucional::01_-_Noções_gerais")).toEqual(["Direito Constitucional", "01 - Noções gerais"]);
        expect(deckDaEtiqueta("sophos_deck::Direito_Constitucional")).toBeNull();
        expect(deckDaEtiqueta("direito::civil")).toBeNull();
    });
    const nota = (nid: string, tag: string, ...cartoes: [string, string][]) => ({ nid, tags: ["lei", tag], cartoes: cartoes.map(([cid, did]) => ({ cid, did })) });
    test("separa por deck, aproveita o que já existe e não move quem já está lá", () => {
        const decks = [{ did: "1", nome: "Constitucional" }, { did: "2", nome: "Constitucional::Noções gerais" }];
        const g = planoDeArrumar([
            nota("a", "sophos_deck::constitucional::01_-_Noções_gerais", ["10", "1"], ["11", "1"]), nota("b", "sophos_deck::Constitucional::Noções_gerais", ["12", "2"]),
            nota("c", "sophos_deck::Constitucional::02_-_Poder_Constituinte", ["13", "1"]), { nid: "d", tags: ["solta"], cartoes: [{ cid: "14", did: "1" }] },
        ], decks);
        expect(g.map((x: any) => [x.partes.at(-1), x.did, x.mover, x.notas])).toEqual([["01 - Noções gerais", "2", ["10", "11"], 2], ["02 - Poder Constituinte", undefined, ["13"], 1]]);
    });
    test("o nome sem acento ou em maiúsculas é o mesmo deck", () => {
        const g = planoDeArrumar([nota("a", "sophos_deck::TRIBUTARIO::legislacao_tributaria", ["10", "1"])], [{ did: "1", nome: "Tributário" }, { did: "2", nome: "Tributário::01 - Legislação Tributária" }]);
        expect(g.map((x: any) => x.did)).toEqual(["2"]);
    });
});
