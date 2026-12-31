/*
 * Criar rápido: o pedido que a pessoa copia para o Claude e a leitura da resposta que ela traz.
 * Licença: GNU AGPL v3 ou posterior, a mesma do Anki.
 *
 * O app não fala com nenhuma IA: a pessoa copia o pedido e cola a resposta. Por isso a leitura
 * aceita mais de um formato e diz o que não entendeu, em vez de falhar.
 */
import { semMarca } from "./criar-pessoal.js";
import { conferir, posicoes } from "./criar-sugestoes.js";

/** O pedido. Sem texto, a pessoa anexa o arquivo na conversa. */
export function montarPedido({ texto = "", fonte = "", materia = "" }) {
    return `Transforme o material abaixo em cartões de memorização para concurso público.

Regras:
- Um fato por cartão, curto e direto. Cada cartão tem que se entender sozinho, sem o texto ao lado.
- Dê preferência a prazos, números, exceções (salvo, exceto, vedado), conceitos, competências e diferenças que as bancas trocam.
- Use só o que está no material. Não complete com o que você sabe e não invente artigo nem julgado.
- Se algo no material parecer revogado, desatualizado ou contraditório, não faça cartão disso: avise no fim, depois da palavra AVISO:
- Pergunta com até 30 palavras e uma resposta só, com até 8. Dois prazos no mesmo artigo viram dois cartões.
- Nada de "Cite", "Quais são" ou "O que diz o artigo". Em lista que a prova mistura, pergunte item por item: "A moratória suspende, extingue ou exclui o crédito tributário?"
- Na lacuna, esconda um trecho só, com até 5 palavras. A pergunta não pode entregar a resposta.
- Não faça cartão de exemplo, caso hipotético, nome de ministro, número de processo nem data de julgamento. Enunciado de questão não é regra: use só o que o gabarito ou o comentário confirmar.
- Misture os três tipos: lacuna, pergunta e certo ou errado. No certo ou errado, faça metade certa e metade errada, e explique o erro.
- Em "Fonte", escreva de onde saiu o cartão (artigo, parágrafo, página ou tópico)${fonte ? `. O material é: ${fonte}` : ""}.
${materia ? `- A matéria é ${materia}.\n` : ""}
Responda só com os cartões, exatamente neste formato, com uma linha em branco entre eles:

Lacuna: A posse ocorrerá no prazo de {{trinta dias}}, contados da publicação do ato de provimento.
Fonte: art. 13, § 1º

Pergunta: O que é exercício?
Resposta: O efetivo desempenho das atribuições do cargo público ou da função de confiança.
Fonte: art. 15

Certo ou errado: A posse não pode ser feita por procuração.
Resposta: Errado
Explicação: Pode, com procuração específica.
Fonte: art. 13, § 3º

${texto.trim() ? `Material:\n"""\n${semMarca(texto).trim()}\n"""` : "O material está no arquivo que vou anexar nesta conversa."}`;
}

const CAMPOS = [[/^(?:lacuna|cloze|omiss[ãa]o)$/, "lacuna"], [/^(?:pergunta|frente|quest[ãa]o|front|question|q|p)$/, "frente"], [/^(?:certo ou errado|certo\/errado|julgue|afirma[çc][ãa]o|assertiva|verdadeiro ou falso|item|c\/e)$/, "julgar"],
    [/^(?:resposta|verso|gabarito|back|answer|a|r)$/, "verso"], [/^(?:explica[çc][ãa]o|coment[áa]rio|justificativa|observa[çc][ãa]o|obs|extra)$/, "comentario"], [/^(?:fonte|refer[êe]ncia|source|artigo|base legal)$/, "fonte"], [/^(?:etiquetas?|tags?|tipo|type)$/, "outro"]];
const campoDe = (nome) => CAMPOS.find(([re]) => re.test(nome.toLowerCase().replace(/[*_`#\d.)\s-]+$|^[*_`#\d.)\s-]+/g, "").trim()))?.[1] ?? null;
const limpar = (t) => String(t ?? "").replace(/\*\*(.+?)\*\*/g, "$1").replace(/(^|\s)[*_`]([^*_`]+)[*_`](?=\s|[.,;:!?]|$)/g, "$1$2").replace(/<br\s*\/?>/gi, "\n").replace(/<\/?[a-z][^>]*>/gi, "").replace(/[ \t]+/g, " ").trim();
const FUROS = /\{\{\s*(?:c\d+::)?([\s\S]+?)(?:::([^{}]*))?\s*\}\}|\[\[\s*([\s\S]+?)\s*\]\]/g;

/** Um cartão a partir dos campos lidos, ou null se faltar o principal. */
function montar(x) {
    const fonte = limpar(x.fonte), comentario = limpar(x.comentario), comum = { fonte, ...(comentario ? { comentario } : {}) };
    const furado = x.lacuna ?? (FUROS.test(x.frente ?? "") ? x.frente : null);
    FUROS.lastIndex = 0;
    if (furado) {
        const some = [];
        let texto = "", dica, fim = 0;
        const cru = /\{\{|\[\[/.test(furado) ? String(furado).replace(/[*`]+/g, "") : String(furado).replace(/\*\*(.+?)\*\*/g, "{{$1}}");
        for (const m of cru.matchAll(FUROS)) {
            texto += cru.slice(fim, m.index);
            const de = texto.length;
            texto += m[1] ?? m[3];
            some.push([de, texto.length]);
            dica ??= m[2];
            fim = m.index + m[0].length;
        }
        texto = `${texto}${cru.slice(fim)}`.replace(/\s/g, " ");
        const sobra = texto.length - texto.trimStart().length;
        texto = texto.trim();
        const palavras = [...new Set(some.flatMap(([a, b]) => posicoes(texto, a - sobra, b - sobra)))].sort((a, b) => a - b);
        // "_____" com a resposta ao lado também é uma lacuna
        if (!palavras.length && /_{3,}/.test(texto) && x.verso) { const i = texto.search(/_{3,}/), r = limpar(x.verso), t = texto.replace(/_{3,}/, r); return { tipo: "lacuna", texto: t, some: posicoes(t, i, i + r.length), ...comum }; }
        return texto ? { tipo: "lacuna", texto, some: palavras, ...(dica ? { dica: limpar(dica) } : {}), ...comum } : null;
    }
    const verso = limpar(x.verso), sentenca = limpar(x.julgar ?? ""), m = /^(certo|errado|verdadeiro|falso|correto|incorreto|c|e)\b[\s.:,;–-]*/i.exec(verso);
    const pede = /^\s*(?:certo ou errado|verdadeiro ou falso|julgue[^:]*)\s*[:.?–-]*\s*/i;
    if (sentenca || pede.test(x.frente ?? "")) {
        const texto = sentenca || limpar(x.frente).replace(pede, "");
        if (!texto || !m) return texto ? { tipo: "pergunta", frente: texto, verso, ...comum } : null;
        const resto = verso.slice(m[0].length).trim();
        return { tipo: "julgar", texto, certo: /^(?:certo|verdadeiro|correto|c)$/i.test(m[1]), ...comum, ...(resto || comentario ? { comentario: [resto, comentario].filter(Boolean).join(" ") } : {}) };
    }
    const frente = limpar(x.frente);
    return frente || verso ? { tipo: "pergunta", frente, verso, ...comum } : null;
}
function deJson(texto) {
    const cerca = /```(?:json)?\s*([\s\S]*?)```/i.exec(texto)?.[1] ?? texto, ini = cerca.search(/[[{]/), fim = Math.max(cerca.lastIndexOf("]"), cerca.lastIndexOf("}"));
    if (ini < 0 || fim < ini || /^\{\{|^\[\[/.test(cerca.slice(ini))) return null;
    try {
        const lido = JSON.parse(cerca.slice(ini, fim + 1).replace(/[“”]/g, '"').replace(/,\s*([\]}])/g, "$1")), lista = Array.isArray(lido) ? lido : Object.values(lido).find(Array.isArray) ?? [lido];
        return lista.filter((x) => x && typeof x === "object").map((x) => {
            const c = {}, tipo = String(x.tipo ?? x.type ?? "");
            for (const [k, v] of Object.entries(x)) { const campo = /^(?:texto|text)$/i.test(k) ? (/lacuna|cloze/i.test(tipo) ? "lacuna" : /certo|errado|verdadeiro|julg/i.test(tipo) ? "julgar" : "frente") : campoDe(k); if (campo && campo !== "outro") c[campo] = typeof v === "boolean" ? (v ? "Certo" : "Errado") : String(v ?? ""); }
            if (/certo|errado|verdadeiro|julg/i.test(tipo) && c.frente && !c.julgar) { c.julgar = c.frente; delete c.frente; }
            return c;
        });
    } catch { return null; }
}
/** Tabela do Markdown ou linhas separadas por tabulação. */
function deTabela(texto) {
    const linhas = texto.split("\n").map((l) => l.trim()), barras = linhas.filter((l) => /^\|.*\|$/.test(l)), partir = (l) => l.replace(/^\||\|$/g, "").split("|").map((x) => x.trim());
    const corpo = barras.length > 2 ? barras.map(partir).filter((l) => !l.every((x) => /^:?-{2,}:?$/.test(x))) : linhas.filter((l) => l.split("\t").length >= 2).map((l) => l.split("\t").map((x) => x.trim()));
    if (corpo.length < 2 && !(corpo.length && !barras.length)) return null;
    const nomes = corpo[0].map(campoDe), cabeca = nomes.filter(Boolean).length >= 2, ordem = cabeca ? nomes : ["frente", "verso", "fonte", "comentario"];
    return corpo.slice(cabeca ? 1 : 0).map((l) => Object.fromEntries(l.flatMap((v, i) => (ordem[i] && ordem[i] !== "outro" ? [[ordem[i], v]] : []))));
}
const ROTULO = /^\s*(?:[-*•>#]+\s*)?(?:\d{1,3}\s*[.)]\s*)?[*_`]*\s*([A-Za-zÀ-ÿ/ ]{1,22}?)\s*(?:\d{1,3})?\s*[*_`]*\s*:\s*[*_`]*\s*(.*)$/;
function deLinhas(texto) {
    const cartoes = [], perdidas = [];
    let atual = null, campo = null, aviso = null;
    for (const l of texto.split("\n")) {
        if (/^\s*(?:```|---+\s*$|===+\s*$)/.test(l)) { campo = null; continue; }
        const a = /^\s*[*_#]*\s*AVISOS?\s*[*_]*\s*:\s*[*_]*\s*(.*)$/i.exec(l);
        if (a) { aviso = a[1]; atual = campo = null; continue; }
        if (aviso !== null) { aviso += `\n${l}`; continue; }
        const m = ROTULO.exec(l), nome = m && campoDe(m[1]);
        if (nome) {
            if (/^(?:lacuna|frente|julgar)$/.test(nome) || !atual) cartoes.push((atual = {}));
            campo = nome;
            atual[nome] = m[2];
        } else if (atual && campo && l.trim()) atual[campo] += `\n${l.trim()}`;
        else if (!l.trim()) { if (atual && campo && /\S/.test(atual[campo])) campo = null; }
        else perdidas.push(l.trim());
    }
    return { cartoes, perdidas, aviso: aviso?.trim() || null };
}

/** Lê a resposta: { cartoes, perdidas, aviso }. `perdidas` são as linhas que não viraram cartão. */
export function lerResposta(texto) {
    const t = String(texto ?? "").replace(/\r\n?/g, "\n").replace(/\u00a0/g, " ").trim();
    if (!t) return { cartoes: [], perdidas: [], aviso: null };
    const linhas = deLinhas(t);
    let achados = linhas.cartoes.filter((c) => c.lacuna || c.frente || c.julgar), { perdidas } = linhas;
    if (!achados.length) {
        achados = deJson(t) ?? deTabela(t) ?? [];
        if (achados.length) perdidas = [];
    }
    if (!achados.length) {
        // só frases com {{lacuna}}, uma por linha
        achados = t.split("\n").filter((l) => /\{\{.+?\}\}/.test(l)).map((l) => ({ lacuna: l.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, "") }));
        if (achados.length) perdidas = t.split("\n").filter((l) => l.trim() && !/\{\{.+?\}\}/.test(l));
    }
    const cartoes = achados.map((x) => montar(x)).filter(Boolean).map(conferir);
    return { cartoes, perdidas: perdidas.slice(0, 40), aviso: linhas.aviso };
}
