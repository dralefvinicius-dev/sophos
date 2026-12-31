// License: GNU AGPL, version 3 or later; http://www.gnu.org/licenses/agpl.html
import { describe, expect, test } from "bun:test";

import { dataDoDia, haQuantos, juntarDias, juntarMemoria, materias, nivelDe, relogio, sequenciaComFolgas } from "../src/minhas-extensoes/treino-contas.js";
import * as q from "../src/minhas-extensoes/treino-perguntas.js";

const seq = (texto: string) => sequenciaComFolgas([...texto].flatMap((c, i) => (c === "x" ? [i] : [])), texto.length - 1);
describe("sequência com folgas", () => {
    test("conta dias seguidos e hoje em aberto não quebra", () => {
        expect(seq("xxx")).toMatchObject({ dias: 3, hojeConta: true, folgas: 0, paraFolga: 3 });
        expect(seq("xxx-")).toMatchObject({ dias: 3, hojeConta: false, usadas: [] });
        expect(seq("-")).toMatchObject({ dias: 0, folgas: 0, paraFolga: 6 });
    });
    test("sem folga, faltar um dia zera", () => {
        expect(seq("xxxxx-x")).toMatchObject({ dias: 1, folgas: 0 });
        expect(seq("xxx--")).toMatchObject({ dias: 0 });
    });
    test("seis dias dão uma folga, usada sozinha quando falta", () => {
        expect(seq("xxxxxx")).toMatchObject({ dias: 6, folgas: 1, paraFolga: 6 });
        expect(seq("xxxxxx-x")).toMatchObject({ dias: 7, folgas: 0, usadas: [6] });
        expect(seq("xxxxxx--x")).toMatchObject({ dias: 1, folgas: 0, usadas: [] });
    });
    test("guarda no máximo duas", () => {
        expect(seq("x".repeat(30))).toMatchObject({ dias: 30, folgas: 2, paraFolga: 0 });
        expect(seq(`${"x".repeat(30)}--x`)).toMatchObject({ dias: 31, folgas: 0, usadas: [30, 31] });
        expect(seq(`${"x".repeat(30)}---x`)).toMatchObject({ dias: 1 });
    });
    test("quem quebrou recomeça a contar os seis do zero", () => {
        expect(seq("xxxx-xxxxx")).toMatchObject({ dias: 5, folgas: 0, paraFolga: 1 });
        expect(seq("xxxx-xxxxxx")).toMatchObject({ dias: 6, folgas: 1 });
    });
});

describe("dias da sequência", () => {
    const vira = Math.floor(new Date(2027, 0, 1, 4, 0, 0).getTime() / 1000); // hoje é 31/12/2026 até as 4h de 1º/1
    test("a madrugada é do dia anterior", () => {
        expect(dataDoDia(vira, 0)).toBe("2026-12-31");
        expect(dataDoDia(vira, 31)).toBe("2026-11-30");
        expect(haQuantos(vira, "2026-12-25")).toBe(6);
        expect(haQuantos(vira, dataDoDia(vira, 200))).toBe(200);
    });
    test("menos de 10 cartões só conta em dia fechado", () => {
        const porDia = new Map([[0, 9], [1, 10], [2, 4], [3, 4]]);
        expect([...juntarDias({ porDia, guardados: [], fechados: ["2026-12-29"], viraEm: vira })].sort()).toEqual([1, 2]);
    });
    test("mudar de fuso não apaga dia ganho; hoje só vale pela conta de agora", () => {
        const porDia = new Map([[0, 3], [2, 25]]);
        expect([...juntarDias({ porDia, guardados: ["2026-12-31", "2026-12-30", "2026-12-29"], fechados: [], viraEm: vira })].sort()).toEqual([1, 2]);
    });
});

test("níveis contam cartões revisados", () => {
    expect(nivelDe(0)).toEqual({ nivel: 1, falta: 100, parte: 0 });
    expect(nivelDe(99).nivel).toBe(1);
    expect(nivelDe(100)).toMatchObject({ nivel: 2, falta: 200 });
    expect(nivelDe(2340)).toMatchObject({ nivel: 7, falta: 460 });
});
test("relógio e média de memória", () => {
    expect([0, 9.9, 60, 1799].map(relogio)).toEqual(["0:00", "0:09", "1:00", "29:59"]);
    expect(juntarMemoria([{ vistos: 2, novos: 1, soma: 1.8, medidos: 2 }, { vistos: 2, novos: 0, soma: 0.6, medidos: 1 }])).toMatchObject({ vistos: 4, novos: 1, medidos: 3, lembra: expect.closeTo(0.8, 5) });
    expect(juntarMemoria([]).lembra).toBeNull();
});
test("matérias: baralhos de cima; com um só, os de dentro", () => {
    const no = (deckId: number, name: string, total: number, children: unknown[] = [], filtered = false) => ({ deckId, name, totalIncludingChildren: total, children, filtered });
    expect(materias(no(0, "", 0, [no(1, "Padrão", 0), no(2, "Civil", 5), no(3, "Penal", 2), no(4, "Filtro", 3, [], true)])).map((m: { nome: string }) => m.nome)).toEqual(["Civil", "Penal"]);
    expect(materias(no(0, "", 0, [no(2, "OAB", 7, [no(3, "Civil", 5, [no(5, "Posse", 2)]), no(4, "Penal", 2)])]))).toMatchObject([{ nome: "Civil", caminho: "OAB::Civil", dids: ["3", "5"] }, { nome: "Penal" }]);
});

describe("perguntas dos jogos", () => {
    test("primeira frase não corta em abreviação", () => {
        expect(q.primeiraFrase("Conforme o art. 5º da Constituição. Depois vem mais.")).toBe("Conforme o art. 5º da Constituição.");
        expect(q.primeiraFrase("R: É a inserção no plano (ex.: a lei). Fim")).toBe("É a inserção no plano (ex.: a lei).");
        expect(q.primeiraFrase(`${"palavra ".repeat(30)}fim.`).length).toBeLessThanOrEqual(141);
    });
    test("a resposta que repete a pergunta é encurtada, menos em comparação", () => {
        expect(q.semRepetir("A origem do Direito Administrativo se deu na França.", "Onde se deu a origem do Direito Administrativo?")).toBe("Na França.");
        const r = "A Constituição escrita é formalizada em um único documento.";
        expect(q.semRepetir(r, "Qual a diferença entre Constituição escrita e não escrita?")).toBe(r);
    });
    test("reconhece cartão de julgar", () => {
        expect(q.deJulgar({ pergunta: "Certo ou errado: o prazo é de 15 dias.", resposta: "Errado. É de 30." })).toMatchObject({ afirma: true, vale: false, pergunta: "O prazo é de 15 dias.", porque: "É de 30." });
        expect(q.deJulgar({ pergunta: "A lei retroage?", resposta: "Não." })).toMatchObject({ afirma: false, vale: false, dito: "Não.", oposto: "Sim." });
        expect(q.deJulgar({ pergunta: "Qual é a regra?", resposta: "Não há regra." })).toBeNull();
    });
    test("a errada sai da própria pergunta ou de um prazo trocado", () => {
        expect(q.outraDaPergunta("O princípio federativo define a forma de governo ou a forma de Estado?", "A forma de Estado.")).toBe("A forma de governo.");
        expect(q.outraDaPergunta("Ele anula ou revoga?", "Anula.")).toBe("Revoga.");
        expect(q.outraDaPergunta("O que a lei permite ou proíbe?", "Depende do caso concreto.")).toBeNull();
        const t = q.trocada("5 anos, contados do ato (Lei 9.784/1999, art. 54).", "Qual o prazo?", () => 0.5)!;
        expect(t).toMatch(/^\d+ anos, contados do ato \(Lei 9\.784\/1999, art\. 54\)\.$/);
        expect(t.startsWith("5 ")).toBe(false);
        expect(q.trocada("Devido processo legal.", "O quê?")).toBeNull();
    });
    // respostas sem palavras em comum: o app recusa, de propósito, pares e opções parecidos entre si
    const baralho = [
        ["O que é a usucapião?", "Aquisição da propriedade pela posse prolongada."], ["Quem nomeia o inventariante?", "O juiz do inventário."],
        ["Para que serve o penhor?", "Garantir dívida com coisa móvel."], ["Quando começa a personalidade?", "Com o nascimento com vida."],
        ["O que extingue a hipoteca?", "O pagamento da obrigação principal."], ["Como se prova o casamento?", "Pela certidão do registro."],
        ["Quem responde pelos vícios ocultos?", "O alienante, mesmo sem saber deles."], ["O que caracteriza o comodato?", "Empréstimo gratuito de bem infungível."],
        ["Qual o efeito da novação?", "Substitui o débito antigo por outro novo."], ["Onde se abre a sucessão?", "No último domicílio do falecido."],
        ["O que é a servidão predial?", "Utilidade de um prédio em favor do vizinho."], ["Quem pode ser tutor?", "Parente consanguíneo ou pessoa idônea."],
    ].map(([pergunta, resposta], i) => ({ cid: `${i}`, nid: `${i}`, materia: "Civil", visto: i % 2 === 0, pergunta, resposta }));
    test("quatro opções diferentes, com a certa no meio delas", () => {
        const b = q.preparar(baralho), lista = q.montarQuestoes(b.lista, b, { quantas: 10, formato: "opcoes" });
        expect(lista).toHaveLength(10);
        for (const x of lista) {
            expect(new Set(x.opcoes.map((o: { t: string }) => o.t)).size).toBe(4);
            expect(baralho.find((c) => c.cid === x.cid)!.resposta).toBe(x.opcoes[x.certa].t);
        }
    });
    test("certo ou errado: metade certa, e a errada nunca é a resposta do cartão", () => {
        const b = q.preparar(baralho), lista = q.montarQuestoes(b.lista, b, { quantas: 10, formato: "julgar" });
        expect(lista.filter((x: { vale: boolean }) => x.vale)).toHaveLength(5);
        for (const x of lista) expect(x.diz.t === baralho.find((c) => c.cid === x.cid)!.resposta).toBe(x.vale);
    });
    test("cartões de julgar entram primeiro", () => {
        const b = q.preparar([...baralho, ...[1, 2, 3].map((i) => ({ ...baralho[0], cid: `j${i}`, nid: `j${i}`, pergunta: `Certo ou errado: afirmação ${i}.`, resposta: "Certo." }))]);
        expect(q.montarQuestoes(b.lista, b, { quantas: 6, formato: "julgar" }).filter((x: { cid: string }) => x.cid.startsWith("j"))).toHaveLength(3);
    });
    test("com poucos cartões, não inventa opção", () => {
        const b = q.preparar(baralho.slice(0, 3));
        expect(q.montarQuestoes(b.lista, b, { quantas: 10, formato: "opcoes" })).toHaveLength(0);
        expect(q.montarPares(b, b.lista)).toHaveLength(3);
    });
    test("resposta que fala do tema perguntado não serve de errada", () => {
        const b = q.preparar([...baralho, { cid: "a", nid: "a", materia: "Civil", visto: false, pergunta: "O que é a continuidade administrativa?", resposta: "O dever de não parar." }, { cid: "b", nid: "b", materia: "Civil", visto: false, pergunta: "O que implica esse princípio?", resposta: "A continuidade administrativa impede a greve total." }]);
        expect(q.erradas(b.lista.find((c: { cid: string }) => c.cid === "a"), b, 12).some((x: { t: string }) => /continuidade/.test(x.t))).toBe(false);
    });
    test("numa matéria grande, a errada é do mesmo assunto; sem nenhuma, o cartão só entra como certo", () => {
        const flores = ["rosa", "lirio", "cravo", "dalia", "violeta", "azaleia", "hortensia"], usos = ["vaso", "jardim", "estufa", "varanda", "canteiro", "sacada", "horta", "quintal", "terraco", "muro"];
        const flor = Array.from({ length: 70 }, (_, i) => ({ cid: `f${i}`, nid: `f${i}`, materia: "Civil", visto: false, pergunta: `Como cresce ${flores[i % 7]} em ${usos[i % 10]}?`, resposta: `Com ${["adubo", "agua", "sombra", "sol"][i % 4]} e ${["poda", "calcario", "areia", "turfa", "palha"][i % 5]} ${i}y.` }));
        const so = { cid: "s", nid: "s", materia: "Civil", visto: false, pergunta: "Quem nomeia o curador do ausente?", resposta: "O juiz." }, b = q.preparar([...flor, so]), c = b.lista.find((x: { cid: string }) => x.cid === "s");
        expect(q.erradas(c, b, 3)).toHaveLength(0);
        expect(q.questaoDeOpcoes(c, b)).toBeNull();
        expect(q.montarQuestoes([c], b, { quantas: 1, formato: "julgar" })).toMatchObject([{ vale: true }]);
    });
    test("a errada não vem de outro cartão sobre o mesmo termo", () => {
        const b = q.preparar([...baralho, { cid: "a", nid: "a", materia: "Civil", visto: false, pergunta: "Qual a relevância da impessoalidade?", resposta: "Garantir atos voltados ao interesse público." }, { cid: "b", nid: "b", materia: "Civil", visto: false, pergunta: "Quais os sentidos da impessoalidade?", resposta: "Isonomia e vedação à promoção pessoal." }]);
        expect(q.erradas(b.lista.find((c: { cid: string }) => c.cid === "a"), b, 12).some((x: { t: string }) => /Isonomia/.test(x.t))).toBe(false);
    });
    test("quando a certa repete a pergunta, alguma errada também repete", () => {
        const b = q.preparar([...baralho, { cid: "a", nid: "a", materia: "Civil", visto: false, pergunta: "O que o contrato de depósito exige do depositário?", resposta: "Guardar a coisa do contrato com zelo." }, { cid: "b", nid: "b", materia: "Civil", visto: false, pergunta: "O que marca a fiança?", resposta: "Ser um contrato acessório e gratuito." }]);
        expect(q.erradas(b.lista.find((c: { cid: string }) => c.cid === "a"), b, 3).some((x: { t: string }) => /contrato/.test(x.t))).toBe(true);
    });
    test("na lacuna, a resposta completa é a frase inteira", () => {
        const b = q.preparar([...baralho, { cid: "l", nid: "l", materia: "Civil", visto: true, pergunta: "A posse de boa-fé gera direito aos […].", resposta: "frutos percebidos", inteiro: "A posse de boa-fé gera direito aos frutos percebidos." }]);
        expect(q.questaoDeOpcoes(b.lista.find((c: { cid: string }) => c.cid === "l"), b)).toMatchObject({ porque: { t: "A posse de boa-fé gera direito aos frutos percebidos." } });
    });
    test("a opção certa não se entrega pela maiúscula nem pelo ponto", () => {
        const b = q.preparar([...baralho, { cid: "l", nid: "l", materia: "Civil", visto: true, pergunta: "A posse de boa-fé gera direito aos […].", resposta: "frutos percebidos" }]);
        const { opcoes, certa } = q.questaoDeOpcoes(b.lista.find((c: { cid: string }) => c.cid === "l"), b)!;
        expect(opcoes[certa].t).toBe("Frutos percebidos");
        expect(opcoes.every((o: { t: string }) => /^[A-ZÀ-Ú]/.test(o.t) && !o.t.endsWith("."))).toBe(true);
    });
    test("respostas parecidas não viram pares diferentes", () => {
        const b = q.preparar([1, 2, 3, 4, 5, 6].map((i) => ({ ...baralho[0], cid: `p${i}`, nid: `p${i}`, pergunta: `Pergunta de número ${i}?` })));
        expect(q.montarPares(b, b.lista).length).toBe(1);
    });
    test("um prazo não aparece entre respostas que não são prazo", () => {
        const b = q.preparar([...baralho, { cid: "z", nid: "z", materia: "Civil", visto: false, pergunta: "Qual o prazo do pedido?", resposta: "360 dias, contados do protocolo." }]);
        for (const c of b.lista.filter((c: { cid: string }) => c.cid !== "z")) expect(q.erradas(c, b, 3).some((o: { t: string }) => /360/.test(o.t))).toBe(false);
    });
    test("os pares não se confundem", () => {
        const b = q.preparar(baralho), pares = q.montarPares(b, b.lista);
        expect(pares).toHaveLength(6);
        expect(new Set(pares.map((p: { b: { t: string } }) => p.b.t)).size).toBe(6);
    });
});

test("matéria em que os cartões não têm palavras em comum também rende questões", () => {
    const silabas = ["ba", "co", "di", "fu", "ge", "li", "mo", "nu", "pa", "re", "si", "to"], nome = (i, k) => [0, 1, 2].map((j) => silabas[(i * (j + 3) + k + Math.floor(i / 12 ** j)) % 12]).join("") + "x".repeat(i % 3);
    const moldes = {
        sumulas: (i) => [`Súmula ${i + 10} do TST`, `Trata de ${nome(i, 1)} e ${nome(i, 5)}.`],
        vocabulario: (i) => [nome(i, 2), nome(i, 7)],
        frase: (i) => [`Como se diz ${nome(i, 3)} em inglês?`, nome(i, 9)],
    };
    for (const [quem, molde] of Object.entries(moldes)) {
        const cartoes = Array.from({ length: 200 }, (_, i) => ({ cid: String(i), nid: String(i), materia: "m", topicos: [], visto: false, pergunta: molde(i)[0], resposta: molde(i)[1] }));
        const base1 = q.preparar(cartoes);
        for (const formato of ["opcoes", "julgar"]) expect([quem, formato, q.montarQuestoes(base1.lista, base1, { quantas: 20, formato }).length]).toEqual([quem, formato, 20]);
    }
});
