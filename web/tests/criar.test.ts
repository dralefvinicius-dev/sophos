// License: GNU AGPL, version 3 or later; http://www.gnu.org/licenses/agpl.html
import { describe, expect, test } from "bun:test";

import { lerResposta, montarPedido } from "../src/minhas-extensoes/criar-ia.js";
import { escolherVersoes, limparHtml, limparTexto, nomeDaLei, separar } from "../src/minhas-extensoes/criar-lei.js";
import { juntarPaginas, linhasDaPagina, semRepetidas } from "../src/minhas-extensoes/criar-pdf.js";
import { conferir, converter, criarIndice, dividir, escondido, quantos, sugerirDaLei, sugerirDoTexto } from "../src/minhas-extensoes/criar-sugestoes.js";

const TUDO = { prazos: true, excecoes: true, julgar: true, definicoes: true };
const PLANALTO = `<p>Art. 13.&nbsp; A posse dar-se-á pela assinatura do respectivo termo.</p>
<p><strike>§ 1<sup>o</sup> A posse ocorrerá no prazo de trinta dias, prorrogável por mais trinta dias.</strike></p>
<p>§ 1<sup>o</sup>&nbsp; A posse ocorrerá no prazo de trinta dias contados da publicação do ato de provimento. <a href="x">(Redação dada pela Lei nº 9.527, de 10.12.97)</a></p>
<p><span style="text-decoration: line-through">§ 2º Texto antigo.</span></p>
<p>§ 3º A posse poderá dar-se mediante procuração específica.</p>`;
const lacunas = (texto: string, quer = TUDO) => sugerirDaLei(separar(texto), "Lei X", quer).filter((c: any) => c.tipo === "lacuna").map((c: any) => escondido(c));

describe("ler a lei", () => {
    test("o que está riscado fica de fora, e a nota de redação também", () => {
        const r = limparHtml(PLANALTO);
        expect(r.revogados).toBe(2);
        expect(r.comRisco).toBe(true);
        expect(r.texto).not.toMatch(/prorrogável|Texto antigo|Redação dada/);
        expect(r.texto).toContain("§ 1º A posse ocorrerá no prazo de trinta dias contados");
    });
    test("separa artigo, parágrafo, inciso e alínea com o endereço de cada um", () => {
        const lei = separar(limparTexto("Art. 5º São direitos:\nI - a vida;\nII - a liberdade:\na) de ir;\nb) de vir;\nParágrafo único. O prazo é de dez dias.\nArt. 6º-A. Outro.").texto);
        expect(lei.ehLei).toBe(true);
        expect(lei.artigos.map((a: any) => a.rotulo)).toEqual(["art. 5º", "art. 6º-A"]);
        expect(lei.artigos[0].disps.map((d: any) => d.rotulo)).toEqual(["art. 5º", "art. 5º, I", "art. 5º, II", "art. 5º, II, a", "art. 5º, II, b", "art. 5º, parágrafo único"]);
    });
    test("sem o risco, o parágrafo repetido espera a escolha da pessoa", () => {
        const lei = separar(limparTexto("Art. 1º A posse:\n§ 1º O prazo é de trinta dias.\n§ 1º O prazo é de dez dias.").texto);
        expect(lei.repetidos).toHaveLength(1);
        expect(lei.repetidos[0].versoes).toHaveLength(2);
        escolherVersoes(lei, { [lei.repetidos[0].chave]: 1 });
        expect(lei.artigos[0].disps.find((d: any) => d.rot === "§ 1º" || /§ 1º/.test(d.rotulo)).texto).toContain("dez dias");
    });
    test("acha o nome da lei e não inventa quando não há", () => {
        expect(nomeDaLei("LEI Nº 8.112, DE 11 DE DEZEMBRO DE 1990\nArt. 1º X")).toBe("Lei 8.112");
        expect(nomeDaLei("Art. 13. A posse")).toBe("");
    });
    test("ADCT e texto aprovado por decreto não se misturam com a parte principal", () => {
        const cf = separar("Ato das Disposições Constitucionais Transitórias\nEmendas\nÍndice\nTexto compilado\nPreâmbulo\nArt. 1º A República.\nArt. 2º São Poderes.\nArt. 3º Objetivos.\nATO DAS DISPOSIÇÕES CONSTITUCIONAIS TRANSITÓRIAS\nVigência\nArt. 1º. O Presidente prestará compromisso.\nArt. 2º. No dia 7 de setembro.");
        expect(cf.artigos.map((a: any) => a.rotulo)).toEqual(["art. 1º", "art. 2º", "art. 3º", "ADCT, art. 1º", "ADCT, art. 2º"]);
        expect(cf.repetidos).toHaveLength(0);
        const clt = separar("Art. 1º Fica aprovada a Consolidação.\nArt. 2º Este decreto entra em vigor.\nArt. 1º Esta Consolidação estatui.\nArt. 2º Considera-se empregador.\nArt. 3º Considera-se empregado.");
        expect(clt.artigos.map((a: any) => a.rotulo)).toEqual(["parte 1, art. 1º", "parte 1, art. 2º", "art. 1º", "art. 2º", "art. 3º"]);
        expect(clt.repetidos).toHaveLength(0);
    });
    test("artigo 1.000 não é recomeço, e I-A não é o inciso I", () => {
        expect(separar("Art. 999. Um.\nArt. 1.000. Outro.\nArt. 1.001. Mais um.").artigos.map((a: any) => a.rotulo)).toEqual(["art. 999", "art. 1.000", "art. 1.001"]);
        const { artigos } = separar("Art. 92. São órgãos:\nI - o Supremo Tribunal Federal;\nI-A o Conselho Nacional de Justiça;\nII - A União;\nIII-B - o outro;");
        expect(artigos[0].disps.slice(1).map((d: any) => [d.rot, d.texto])).toEqual([["I", "o Supremo Tribunal Federal;"], ["I-A", "o Conselho Nacional de Justiça;"], ["II", "A União;"], ["III-B", "o outro;"]]);
    });
    test("o ordinal vira º só onde é ordinal", () => {
        expect(limparTexto("Art. 1o No dia 7 de setembro de 1993 o eleitorado definirá, na forma do art. 5 o e do § 2o.").texto).toBe("Art. 1º No dia 7 de setembro de 1993 o eleitorado definirá, na forma do art. 5º e do § 2º.");
    });
    test("parágrafo que sobrou vazio não vira escolha", () => {
        const { artigos, repetidos } = separar("Art. 75. É prorrogada a cobrança.\n§ 1º\n§ 2º Um texto.\n§ 1º O texto que vale.\n§ 2º");
        expect(repetidos).toHaveLength(0);
        expect(artigos[0].disps.map((d: any) => d.texto)).toEqual(["É prorrogada a cobrança.", "O texto que vale.", "Um texto."]);
    });
    test("colar a mesma lei duas vezes não dobra nada", () => {
        const lei = "Art. 1º O prazo é de dez dias.\nArt. 2º Outro prazo.", duas = separar(`${lei}\n${lei}`);
        expect(duas.artigos).toHaveLength(2);
        expect(duas.repetidos).toHaveLength(0);
    });
    test("texto comum não vira lei", () => expect(separar("Mandado de segurança é a ação que protege direito líquido e certo.").ehLei).toBe(false));
});

describe("sugerir", () => {
    test("esconde o prazo, a exceção e a pena inteira", () => {
        expect(lacunas("Art. 1º A posse ocorrerá no prazo de trinta dias contados da publicação.")).toEqual(["trinta dias"]);
        expect(lacunas("Art. 1º É vedada a acumulação de cargos, salvo autorização em lei.")).toEqual(["autorização em lei"]);
        expect(lacunas("Art. 121. Matar alguém:\nPena - reclusão, de 20 (vinte) a 40 (quarenta) anos.")).toEqual(["20 (vinte) a 40 (quarenta) anos"]);
        expect(lacunas("Art. 1º A pena é aumentada de 1/3 (um terço) até a metade se houver arma.")).toEqual(["1/3 (um terço) até a metade"]);
    });
    test("o ponto de \"art.\" não corta a frase", () => {
        for (const c of sugerirDaLei(separar("Art. 1º O recurso será recebido, salvo na hipótese do art. 39 desta Lei, sem efeito suspensivo."), "Lei X", TUDO) as any[]) expect(c.texto).not.toMatch(/art\.$/);
    });
    test("chave desligada não sugere aquilo", () => expect(lacunas("Art. 1º O prazo é de trinta dias contados da publicação.", { ...TUDO, prazos: false })).toEqual([]));
    test("errado traz a explicação do que a lei diz", () => {
        const errados = Array.from({ length: 6 }, (_, i) => `Art. ${i + 1}º A autoridade poderá delegar a competência do órgão ${"abcdef"[i]}.`);
        for (const c of (sugerirDaLei(separar(errados.join("\n")), "Lei X", TUDO) as any[]).filter((x) => x.tipo === "julgar" && !x.certo)) expect(c.comentario).toMatch(/"/);
    });
    test("a fonte traz a lei e o endereço; em texto comum, a página", () => {
        expect((sugerirDaLei(separar("Art. 9º X.\n§ 2º O prazo é de cinco dias contados da ciência."), "Lei X", TUDO) as any[])[0].fonte).toBe("Lei X, art. 9º, § 2º");
        const lei = separar("— página 7 —\nO prazo para impetrar é de cento e vinte dias contados da ciência do ato.");
        expect((sugerirDoTexto(lei.soltas, (p: number) => `Aula, página ${p}`, TUDO) as any[])[0].fonte).toBe("Aula, página 7");
    });
});

describe("conferir, dividir e converter", () => {
    test("avisa do vazio e do longo", () => {
        expect(conferir({ tipo: "lacuna", texto: "Sem nada escondido", some: [] } as any).aviso).toBe("vazio");
        const longo = conferir({ tipo: "lacuna", texto: Array.from({ length: 80 }, (_, i) => `palavra${i}`).join(" "), some: [3] } as any);
        expect(longo.aviso).toBe("longo");
        expect(longo.sim).toBe(false);
    });
    test("dividir mantém a parte escondida", () => {
        const texto = `${"O servidor em exercício no órgão de origem será removido de ofício para a nova sede da repartição".split(" ").join(" ")}; ${"o prazo para a mudança é de trinta dias contados da publicação do ato de remoção no diário oficial da União".split(" ").join(" ")}; ${"e a ajuda de custo será paga em parcela única antes do deslocamento para a nova sede do servidor e da família".split(" ").join(" ")}.`, i = texto.split(" ").indexOf("trinta");
        const partes = dividir({ tipo: "lacuna", texto, some: [i, i + 1], fonte: "F" } as any) as any[];
        expect(partes.length).toBeGreaterThan(1);
        expect(partes.some((p) => /trinta dias/.test(escondido(p)))).toBe(true);
        for (const p of partes) expect(p.some.length).toBeGreaterThan(0);
    });
    test("cada parte escondida pode ser um cartão", () => expect(quantos({ tipo: "lacuna", texto: "a b c d e", some: [0, 2, 4], cada: true } as any)).toBe(3));
    test("ir e voltar de tipo não perde as palavras", () => {
        const c = { tipo: "lacuna", texto: "O prazo é de trinta dias.", some: [4, 5], fonte: "F" } as any, p = converter(c, "pergunta") as any;
        expect(p.frente).toContain("_____");
        expect((converter(p, "lacuna") as any).some).toEqual([4, 5]);
    });
    test("repetido: igual e quase igual; outra lacuna na mesma frase não é repetida", () => {
        const igual = criarIndice([{ nid: "1", texto: "A posse ocorrerá no prazo de trinta dias contados da publicação do ato", some: "trinta dias" }] as any), t = "A posse ocorrerá no prazo de trinta dias contados da publicação do ato";
        expect(igual({ tipo: "lacuna", texto: t, some: [6, 7] } as any)?.nid).toBe("1");
        expect(igual({ tipo: "lacuna", texto: t, some: [1] } as any)).toBeFalsy();
        expect(igual({ tipo: "pergunta", frente: "Quem nomeia o ministro?", verso: "O Presidente." } as any)).toBeFalsy();
    });
});

describe("ajuda da IA", () => {
    test("o pedido leva o texto, a fonte e o formato", () => {
        const p = montarPedido({ texto: "O prazo é de dez dias.", fonte: "Aula 3", materia: "Tributário" });
        for (const x of ["O prazo é de dez dias.", "Aula 3", "Tributário", "Lacuna:", "Certo ou errado:"]) expect(p).toContain(x);
    });
    test.each([
        ["formato pedido", "Lacuna: O prazo é de {{dez dias}}.\nFonte: art. 1º\n\nPergunta: O que é posse?\nResposta: A aceitação do cargo.", 2],
        ["com asteriscos e numeração", "1. **Lacuna:** O prazo é de {{c1::dez dias::prazo}}.\n\n2. **Pergunta:** O que é posse?\n   **Resposta:** A aceitação.", 2],
        ["JSON", '```json\n[{"tipo":"lacuna","texto":"São {{três}} poderes."},{"pergunta":"X?","resposta":"Y"}]\n```', 2],
        ["tabela", "| Frente | Verso |\n|---|---|\n| X? | Y |\n| Z? | W |", 2],
        ["conversa", "Claro! Me envie o texto.", 0],
        ["JSON quebrado", '[{"pergunta": "x", ', 0],
        ["vazia", "", 0],
    ])("lê: %s", (_nome, texto, q) => expect(lerResposta(texto as string).cartoes).toHaveLength(q as number));
    test("mostra o que não entendeu e o aviso", () => {
        const r = lerResposta("Aqui estão:\n\nPergunta: X?\nResposta: Y\n\nAVISO: o art. 9 parece revogado.");
        expect(r.perdidas).toEqual(["Aqui estão:"]);
        expect(r.aviso).toBe("o art. 9 parece revogado.");
    });
});

describe("PDF", () => {
    const item = (str: string, x: number, y: number, width = str.length * 5) => ({ str, transform: [10, 0, 0, 10, x, y], width, height: 10 });
    const linha = (t: string, vao = 12) => ({ t, vao });
    test("junta os pedaços da mesma linha", () => expect(linhasDaPagina([item("Art. 1º", 50, 700, 35), item("A posse", 90, 700), item("segunda linha", 50, 688)]).map((l: any) => l.t)).toEqual(["Art. 1º A posse", "segunda linha"]));
    test("tira o cabeçalho e o número, mas não o conteúdo de página curta", () => {
        const cheia = (n: number) => [linha("Curso de Direito"), ...Array.from({ length: 8 }, (_, i) => linha(`conteúdo próprio ${"abcdefgh"[i]} da página ${"xyzw"[n]}`)), linha(`Página ${n + 1} de 4`)];
        for (const p of semRepetidas([0, 1, 2, 3].map(cheia))) expect(p.map((l: any) => l.t).join()).not.toMatch(/Curso|Página/);
        expect(semRepetidas([1, 2, 3, 4].map((n) => [linha(`Tema ${n}`), linha(`O prazo ${n} é de dez dias`)])).every((p: any) => p.length === 2)).toBe(true);
    });
    test("marca de que página veio", () => expect(juntarPaginas([[linha("um")], [linha("dois")]], 5)).toBe("— página 5 —\num\n\n— página 6 —\ndois"));
});
