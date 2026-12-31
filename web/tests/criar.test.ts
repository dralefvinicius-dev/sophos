// License: GNU AGPL, version 3 or later; http://www.gnu.org/licenses/agpl.html
import { describe, expect, test } from "bun:test";

import { lerResposta, montarPedido } from "../src/minhas-extensoes/criar-ia.js";
import { antesDe88, materiaPelaLei } from "../src/minhas-extensoes/criar-leis.js";
import { semMarca, temCpf } from "../src/minhas-extensoes/criar-pessoal.js";
import { escolherVersoes, limparHtml, limparTexto, nomeDaLei, separar } from "../src/minhas-extensoes/criar-lei.js";
import { juntarPaginas, linhasDaPagina, semRepetidas } from "../src/minhas-extensoes/criar-pdf.js";
import { conferir, converter, criarIndice, dividir, escondido, emResumo, quantos, semCartao, sugerirDaLei, sugerirDoTexto } from "../src/minhas-extensoes/criar-sugestoes.js";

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
    test("o prazo do começo de uma lista também vira cartão, sem mexer no da lista", () => {
        const art20 = "Art. 20. Ao entrar em exercício, o servidor nomeado para cargo de provimento efetivo ficará sujeito a estágio probatório por período de 24 (vinte e quatro) meses, durante o qual a sua aptidão e capacidade serão objeto de avaliação para o desempenho do cargo, observados os seguinte fatores:\nI - assiduidade;\nII - disciplina;\nIII - capacidade de iniciativa;\nIV - produtividade;\nV - responsabilidade.";
        const feitos = sugerirDaLei(separar(art20), "Lei 8.112", TUDO) as any[], prazo = feitos.find((c) => /24/.test(escondido(c)));
        expect(feitos.map((c) => [c.tipo, !!c.lista])).toEqual([["lacuna", true], ["lacuna", false]]);
        expect(quantos(feitos[0])).toBe(5);
        expect(escondido(prazo)).toBe("24 (vinte e quatro) meses");
        expect(prazo).toMatchObject({ fonte: "Lei 8.112, art. 20", sim: true });
        expect(prazo.texto).toEndWith("(…)");
        expect(sugerirDaLei(separar(art20), "Lei 8.112", { ...TUDO, prazos: false })).toHaveLength(1);
        // sem prazo no começo, nada muda
        expect(sugerirDaLei(separar("Art. 5º É vedado ao servidor:\nI - faltar;\nII - mentir;\nIII - recusar fé;\nIV - promover festa."), "Lei X", TUDO)).toHaveLength(1);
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

const da = (texto: string, nome = "CTN", quer = TUDO) => sugerirDaLei(separar(texto), nome, quer) as any[];
const CTN_151 = `Art. 151. Suspendem a exigibilidade do crédito tributário:
I - moratória;
II - o depósito do seu montante integral;
III - as impugnações, os recursos e a manifestação de inconformidade, nos termos das leis reguladoras do processo tributário administrativo;
IV - a concessão de medida liminar em mandado de segurança.`;
const CTN_156 = `Art. 156. Extinguem o crédito tributário:
I - o pagamento;
IV - remissão;
IX - a decisão administrativa irreformável, assim entendida a definitiva na órbita administrativa, que não mais possa ser objeto de ação anulatória;`;
const CTN_97 = `Art. 97. Sòmente a lei pode estabelecer:
I - a instituição de tributos, ou a sua extinção;
II - a majoração de tributos, ou sua redução, ressalvado o disposto nos arts. 21, 26, 39, 57 e 65;
III - a definição do fato gerador da obrigação tributária principal, ressalvado o disposto no inciso I do § 3º do art. 52, e do seu sujeito passivo;
VI - as hipóteses de exclusão, suspensão e extinção de créditos tributários, ou de dispensa ou redução de penalidades.`;
const CTN_15 = `Art. 15. Somente a União, nos seguintes casos excepcionais, pode instituir empréstimos compulsórios:
I - guerra externa, ou sua iminência;
II - calamidade pública que exija auxílio federal impossível de atender com os recursos orçamentários disponíveis;
III - conjuntura que exija a absorção temporária de poder aquisitivo.`;

describe("listas da lei", () => {
    test("suspende, extingue ou exclui: uma pergunta para cada item, com resposta curta", () => {
        const s = da(CTN_151), e = da(CTN_156);
        expect(s.map((c) => c.verso)).toEqual(Array(4).fill("Suspensão da exigibilidade"));
        expect(e.map((c) => c.verso)).toEqual(Array(3).fill("Extinção"));
        expect(s[0]).toMatchObject({ frente: "Moratória: suspensão da exigibilidade, extinção ou exclusão do crédito tributário?", fonte: "CTN, art. 151, I", sim: true });
    });
    test("um item comprido não derruba a lista: entra resumido", () => {
        const [c] = da(CTN_97);
        expect(quantos(c)).toBe(4);
        expect(c.texto).toContain("II – a majoração de tributos, ou sua redução (…);");
        expect(c.texto).toContain("III – a definição do fato gerador da obrigação tributária principal (…);");
        const [cf] = da("Art. 3º Constituem objetivos fundamentais da República Federativa do Brasil:\nI - construir uma sociedade livre, justa e solidária;\nII - garantir o desenvolvimento nacional;\nIII - erradicar a pobreza e a marginalização e reduzir as desigualdades sociais e regionais;\nIV - promover o bem de todos, sem preconceitos de origem, raça, sexo, cor, idade e quaisquer outras formas de discriminação.", "Constituição");
        expect(quantos(cf)).toBe(4);
        expect(cf.texto).toEndWith("IV – promover o bem de todos (…).");
    });
    test("o que não dá para resumir aparece como (…) e não é cobrado", () => {
        const [c] = da("Art. 124. São solidàriamente obrigadas:\nI - as pessoas que tenham interêsse comum na situação que constitua o fato gerador da obrigação principal;\nII - as pessoas expressamente designadas por lei.");
        expect(c.texto).toContain("I – (…);");
        expect(escondido(c)).toBe("as pessoas expressamente designadas por lei");
    });
    test("o resumo não corta prazo nem deixa a frase pela metade", () => {
        expect(emResumo("interposição de recurso especial, em 20 (vinte) dias contados da ciência da decisão de segunda instância que negar provimento")).toBeNull();
        expect(emResumo("recusar, omitir ou retardar, sem justo motivo, providência que deva ordenar de ofício ou a requerimento da parte")).toBeNull();
    });
    test("lista de mais de doze itens vira blocos, sem perder nenhum", () => {
        const itens = Array.from({ length: 20 }, (_, i) => `${["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII", "XIII", "XIV", "XV", "XVI", "XVII", "XVIII", "XIX", "XX"][i]} - assunto de número ${"abcdefghijklmnopqrst"[i]}${"abcdefghijklmnopqrst"[i]};`), feitos = da(`Art. 22. Compete privativamente à União legislar sobre:\n${itens.join("\n")}`, "Lei X");
        expect(feitos.length).toBeGreaterThan(1);
        expect(feitos.reduce((t, c) => t + quantos(c), 0)).toBe(20);
        for (const c of feitos) expect(quantos(c)).toBeLessThanOrEqual(8);
    });
    test("diz o que ficou sem cartão", () => {
        const texto = `${CTN_151}\nArt. 200. As autoridades administrativas federais atuam em conjunto com as estaduais e municipais.`, lei = separar(texto);
        expect((semCartao(lei, sugerirDaLei(lei, "CTN", TUDO), "CTN") as any[]).map((x) => [x.rotulo, x.partes])).toEqual([["art. 200", []]]);
    });
});

describe("leis conhecidas", () => {
    test("o que a Constituição não manteve vem desmarcado, com o motivo", () => {
        const [c] = da(CTN_15);
        expect(c).toMatchObject({ aviso: "nota", sim: false });
        expect(c.cuidado).toContain("art. 148");
        expect(da(CTN_15, "Lei X")[0].cuidado).toBeUndefined();
    });
    test("reconhece a lei anterior a 1988 pelo nome, pelo número ou pelo cabeçalho", () => {
        expect(antesDe88("CTN")).toEqual({ ano: 1966 });
        expect(antesDe88("Lei 5.172")).toEqual({ ano: 1966 });
        expect(antesDe88("Decreto-Lei 200/67")).toEqual({ ano: 1967 });
        expect(antesDe88("Lei 4.320")).toEqual({ ano: null });
        expect(antesDe88("Lei 6.015", "LEI No 6.015, DE 31 DE DEZEMBRO DE 1973.")).toEqual({ ano: 1973 });
        for (const x of ["Constituição", "Lei 9.784", "Lei 8.112/90", "CPC", "LC 101", "Decreto 7.724", "Lei 13.105 de 2015", ""]) expect(antesDe88(x)).toBeNull();
    });
    test("sugere a matéria pela lei", () => {
        const lista = [["1", "Administrativo"], ["2", "Constitucional"], ["3", "Processo Civil"], ["4", "Tributário"], ["5", "Tributário › CTN"], ["6", "Civil"]].map(([did, nome]) => ({ did, nome }));
        expect(["CTN", "Lei 9.784", "CPC", "Constituição", "Código Civil"].map((x) => materiaPelaLei(x, lista))).toEqual(["5", "1", "3", "2", "6"]);
        expect(materiaPelaLei("Lei 99.999", lista)).toBeNull();
        expect(materiaPelaLei("", lista)).toBeNull();
    });
});

describe("certo ou errado", () => {
    test("não troca perto de ninguém, nenhum, só e algum", () => {
        const errados = (t: string) => da(t, "Lei X").filter((c) => c.tipo === "julgar" && !c.certo);
        const enche = "Art. 1º É vedada a delegação de atos normativos.\n";
        for (const t of ["Art. 5º Ninguém poderá ser compelido a associar-se ou a permanecer associado.", "Art. 10. O juiz não pode decidir, em grau algum de jurisdição, com base em fundamento a respeito do qual não se tenha dado às partes oportunidade de se manifestar.", "Art. 7º As associações só poderão ser dissolvidas por decisão judicial."]) expect(errados(enche + t).filter((c) => !c.fonte.endsWith("art. 1º"))).toEqual([]);
    });
    test("poderá e deverá não tomam conta da lista", () => {
        const muitos = Array.from({ length: 40 }, (_, i) => `Art. ${i + 10}. A autoridade ${i % 2 ? "poderá" : "deverá"} ouvir o órgão ${String.fromCharCode(97 + (i % 26))}${i}.`).join("\n");
        expect(da(muitos, "Lei X").length).toBeLessThanOrEqual(3);
    });
    test("certos e errados saem equilibrados", () => {
        const c = da(Array.from({ length: 12 }, (_, i) => `Art. ${i + 1}º É vedada a delegação do ato ${"abcdefghijkl"[i]}.`).join("\n"), "Lei X");
        expect(c.filter((x) => x.certo).length).toBe(6);
    });
});

describe("começo repetido", () => {
    const abre = "Art. 5º Todos são iguais perante a lei, sem distinção de qualquer natureza, garantindo-se aos brasileiros a inviolabilidade do direito à vida, nos termos seguintes:\n";
    test("o inciso que se explica sozinho dispensa o caput", () => {
        const [c] = da(`${abre}XL - a lei penal não retroagirá, salvo para beneficiar o réu;`, "Constituição");
        expect(c).toMatchObject({ texto: "A lei penal não retroagirá, salvo para beneficiar o réu.", fonte: "Constituição, art. 5º, XL" });
    });
    test("o que depende do caput continua com ele", () => {
        const [c] = da("Art. 7º São direitos dos trabalhadores:\nXXI - aviso prévio proporcional ao tempo de serviço, sendo no mínimo de trinta dias;", "Constituição");
        expect(c.texto).toStartWith("São direitos dos trabalhadores:");
    });
});

describe("repetido com outras palavras", () => {
    const notas = [{ nid: "54", texto: "Qual é o prazo para a Administração anular um ato que beneficia o destinatário?", some: "", todo: "Qual é o prazo para a Administração anular um ato que beneficia o destinatário? 5 anos, contados da prática do ato, salvo comprovada má-fé (Lei 9.784/1999, art. 54)." }], indice = criarIndice(notas as any) as any;
    const [c] = da("Art. 54. O direito da Administração de anular os atos administrativos de que decorram efeitos favoráveis para os destinatários decai em cinco anos, contados da data em que foram praticados, salvo comprovada má-fé.", "Lei 9.784");
    test("mesma lei, mesmo artigo e mesmo prazo: talvez já tenha", () => {
        expect(indice(c)).toBeNull();
        expect(indice.talvez(c, "Lei 9.784")?.nid).toBe("54");
    });
    test("outra lei com o mesmo número de artigo não conta", () => {
        expect(indice.talvez({ ...c, texto: "O condenado cumprirá a pena em cinco anos no estabelecimento penal.", some: [6, 7] }, "Lei 7.210")).toBeNull();
        expect(indice.talvez(da(CTN_151)[0], "CTN")).toBeNull();
    });
});

describe("texto que não é lei", () => {
    const do_ = (t: string) => sugerirDoTexto((separar(t) as any).soltas, () => "Aula", TUDO) as any[];
    test("ignora exemplo, julgado, ementa e questão", () => {
        for (const t of ["Outro exemplo é a taxa cobrada em trinta dias pelo município.", "João deixou de pagar o imposto por cinco anos.", "O STJ, no REsp 1.234.567, Rel. Min. Fulano de Tal, fixou o prazo de cinco anos.", "TRIBUTÁRIO. EXECUÇÃO FISCAL. PRAZO DE CINCO ANOS. RECURSO PROVIDO.", "(FGV – 2022 – Auditor) O prazo para lançar é de dez anos.", "O objetivo é a aprovação dos candidatos no concurso."]) expect(do_(t)).toEqual([]);
        expect(do_("Questão 12. Julgue o item.\n\nO prazo de decadência é de dez anos.\n\nGabarito: errado.\n\nO prazo de decadência é de cinco anos contados do fato.").map((c) => escondido(c))).toEqual(["cinco anos"]);
    });
    test("número de lei e data não são fração, e frase que continua a anterior fica de fora", () => {
        for (const t of ["A reforma foi feita pela EC 132/2023 no texto.", "O acordo foi assinado, página 11/215 do material.", "Contudo, o prazo passa a ser de trinta dias.", "Um contribuinte celebrou o contrato por dois anos."]) expect(do_(t)).toEqual([]);
        expect(lacunas("Art. 1º A pena é reduzida de 1/3 se o agente confessar o fato.")).toEqual(["1/3"]);
    });
    test("não inventa certo ou errado", () => expect(do_("É vedada a cobrança de imposto sobre livros. A autoridade poderá rever o lançamento.")).toEqual([]));
    test("definição e prazo de verdade continuam", () => {
        const c = do_("Taxa é um tributo vinculado a uma atividade estatal específica. O prazo para impugnar é de trinta dias contados da ciência.");
        expect(c.map((x) => x.tipo)).toEqual(["pergunta", "lacuna"]);
    });
});

describe("marca-d'água", () => {
    // 529.982.247-25 é um número de teste, não é de ninguém
    const NUM = "52998224725";
    test("tira o CPF e o nome, em qualquer lugar da página", () => {
        const sujo = `— página 1 —\n${NUM} - Fulana de Tal Exemplo\nO prazo é de trinta dias\n${NUM} - Fulana de Tal Exemplo\ncontados da ciência.\n529.982.247-25\nLicenciado para Fulana de Tal Exemplo\nfulana@exemplo.com.br`;
        expect(semMarca(sujo)).toBe("— página 1 —\nO prazo é de trinta dias\ncontados da ciência.");
        expect(limparTexto(sujo).texto).toBe("— página 1 —\nO prazo é de trinta dias contados da ciência.");
        expect(limparHtml(`<p>${NUM} - Fulana de Tal Exemplo</p><p>O prazo é de trinta dias.</p>`).texto).toBe("O prazo é de trinta dias.");
        expect(montarPedido({ texto: sujo })).not.toMatch(/52998224725|529\.982|Fulana/);
    });
    test("na mesma linha do conteúdo, só a marca sai", () => expect(semMarca(`Fulana de Tal Exemplo - ${NUM}\nO prazo é de ${NUM} - Fulana de Tal Exemplo trinta dias.`)).toBe("O prazo é de trinta dias."));
    test("processo, telefone e número de lei ficam", () => {
        for (const t of ["Processo 0001234-56.2020.8.26.0100", "Ligue 11987654321", "Lei 13.105, de 16 de março de 2015", "CNPJ 12.345.678/0001-95"]) { expect(semMarca(t)).toBe(t); expect(temCpf(t)).toBe(false); }
    });
    test("texto inclinado sobre a página fica de fora; página girada, não", () => {
        const reto = (str: string, y: number) => ({ str, transform: [10, 0, 0, 10, 50, y], width: 200, height: 10 }), torto = (str: string, y: number) => ({ str, transform: [7, 7, -7, 7, 50, y], width: 200, height: 10 });
        expect((linhasDaPagina([reto("O prazo para impugnar é de trinta dias", 700), torto("Fulana de Tal", 690), reto("contados da ciência do lançamento", 680)]) as any[]).map((l) => l.t)).toEqual(["O prazo para impugnar é de trinta dias", "contados da ciência do lançamento"]);
        expect(linhasDaPagina([torto("Tudo girado", 700), torto("continua aqui", 680)])).toHaveLength(2);
    });
});
