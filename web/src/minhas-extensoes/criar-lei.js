/*
 * Criar rápido: lê o texto colado e separa a lei em artigos, parágrafos, incisos e alíneas.
 * Licença: GNU AGPL v3 ou posterior, a mesma do Anki.
 *
 * Só texto: nada aqui lê a coleção nem mexe na tela. O que o Planalto mostra riscado fica de
 * fora e é contado; o que aparece duas vezes sem o risco vira pergunta para a pessoa.
 */
import { semMarca } from "./criar-pessoal.js";

const ENTIDADES = { nbsp: " ", amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", ordm: "º", ordf: "ª", deg: "°", sect: "§", ndash: "–", mdash: "—", hellip: "…", laquo: "«", raquo: "»", ldquo: "“", rdquo: "”", lsquo: "‘", rsquo: "’", ccedil: "ç", Ccedil: "Ç", middot: "·", bull: "•", shy: "", para: "¶", frac12: "½", frac14: "¼" };
const ACENTOS = { acute: "\u0301", grave: "\u0300", circ: "\u0302", tilde: "\u0303", uml: "\u0308" };
const desfazer = (t) => t.replace(/&(#x?[\da-f]+|[a-z]+\d*);?/gi, (tudo, e) => {
    if (e[0] === "#") { const c = /^#x/i.test(e) ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10); return c > 0 && c < 0x110000 ? String.fromCodePoint(c) : ""; }
    if (e in ENTIDADES) return ENTIDADES[e];
    const [, letra, sinal] = /^([a-z])(acute|grave|circ|tilde|uml)$/i.exec(e) ?? [];
    return letra ? (letra + ACENTOS[sinal]).normalize("NFC") : tudo;
});
const BLOCO = /^(p|div|br|li|ul|ol|tr|table|tbody|thead|h[1-6]|hr|blockquote|section|article|header|footer|center|dd|dt|dl|pre)$/, SEM_FIM = /^(br|hr|img|input|meta|link|col|wbr|area|base)$/, PULAR = /^(script|style|head|title|template|svg|noscript)$/;

/** O HTML copiado em linhas de pedaços { t, risco }. Não monta página: nada do que foi colado é executado. */
export function linhasDoHtml(html) {
    const linhas = [], pilha = [];
    let atual = [];
    const quebra = () => { if (atual.some((p) => p.t.trim())) linhas.push(atual); atual = []; };
    for (const m of String(html).replace(/<!--[\s\S]*?-->|<!\[[^>]*>|<\?[^>]*>/g, "").matchAll(/<(\/?)([a-z][a-z0-9]*)((?:"[^"]*"|'[^']*'|[^>"'])*)>|[^<]+|</gi)) {
        const [tudo, fecha, nome, resto] = m, tag = nome?.toLowerCase();
        if (!tag) {
            if (pilha.some((x) => x.pular)) continue;
            let t = desfazer(tudo).replace(/[\s\u00a0]+/g, " ");
            // o ordinal do Planalto é um "o" sobrescrito
            if (pilha.some((x) => x.tag === "sup")) t = t.replace(/^\s*([oa])\s*$/i, (_, x) => (x.toLowerCase() === "o" ? "º" : "ª"));
            if (t) atual.push({ t, risco: pilha.some((x) => x.risco) });
        } else if (fecha) {
            const i = pilha.findLastIndex((x) => x.tag === tag);
            if (i >= 0) pilha.length = i;
            if (BLOCO.test(tag)) quebra();
        } else {
            if (BLOCO.test(tag)) quebra();
            else if (tag === "td" || tag === "th") atual.push({ t: " ", risco: false });
            if (!SEM_FIM.test(tag) && !/\/\s*$/.test(resto)) pilha.push({ tag, pular: PULAR.test(tag), risco: /^(s|strike|del)$/.test(tag) || /text-decoration(?:-line)?\s*:[^;"']*line-through/i.test(resto) });
        }
    }
    quebra();
    return linhas;
}

const MARCA_DE_NOTA = "Reda[çc][ãa]o|Inclu[íi]d|Acrescid|Acrescentad|Revogad|Vide|Vig[êe]ncia|Regulament|Renumerad|Produ[çc][ãa]o de efeito|Promulga|Vetad|Express[ãa]o|Declarad|Suprimid|Alterad|Restabelecid|Convertid|Execu[çc][ãa]o suspensa|Parte mantida|Mantid|Prorroga[çc]|Norma|NR\\b";
const NOTA = new RegExp(`\\s*\\(\\s*(?:${MARCA_DE_NOTA})(?:[^()]|\\([^()]*\\))*\\)`, "gi"), SUPREMO = /\bAD(?:I|In|IN|PF|C|O)s?\b|inconstitucional|cautelar|suspens/;
const REVOGADO = /\(?\s*(?:revogad[oa]s?|vetad[oa]s?|suprimid[oa]s?)\b/i;
const espacos = (t) => t.replace(/[\s\u00a0]+/g, " ").trim();
/** Tira as notas "(Redação dada pela Lei...)" e acerta o ordinal. As que falam de decisão do Supremo ficam: podem mudar a resposta. */
export const semNotas = (t) => espacos(t.replace(NOTA, (nota) => (SUPREMO.test(nota) ? espacos(` ${nota}`).replace(/^/, " ") : " ")).replace(/\(\s+/g, "(").replace(/\s+\)/g, ")").replace(/(\d)(?:o|\s?°)(?=[\s,.;:)\-–—]|$)/g, "$1º").replace(/((?:\barts?\.?|\bartigos?|§)\s*[1-9]) o(?=[\s,.;:)\-–—]|$)/gi, "$1º").replace(/\s+([,.;:])/g, "$1").replace(/([;:])\s*[.;]+$/, "$1").replace(/(?:[\s.]*(?<![\wÀ-ÿ])(?:Vig[êe]ncia|Vide|Regulamento|Produção de efeitos?)[\s.]*)+$/, (x, i, tudo) => (/[.;:]\s*$/.test(tudo.slice(0, i)) || /^\s*\./.test(x) ? (/^\s*\./.test(x) ? "." : "") : i > 20 ? "" : x)));

const ART = /^(?:Art\.?|ART\.?|Artigo|ARTIGO)\s*(\d{1,3}(?:\.\d{3})?|\d{1,4})\s*[ºª]?\s*(?:[-–]\s*([A-Z]{1,2})(?![\wÀ-ÿ]))?\s*[.\-–—:]*\s*/;
const PAR = /^§\s*(\d{1,3})\s*[ºª]?\s*(?:[-–]\s*([A-Z])(?![\wÀ-ÿ]))?\s*[.\-–—:]*\s*/, UNICO = /^Par[áa]grafo\s+[úu]nico\s*[.\-–—:]*\s*/i;
// "I-A o Conselho" é o inciso I-A; "I - A União" é o inciso I
const INC = /^([IVXLCDM]+-[A-Z](?=\s+[a-zà-ÿ])|[IVXLCDM]+(?:-[A-Z])?(?=\s*[-–—]|[.)]\s))\s*(?:[-–—.)]\s*)?/, ALI = /^([a-z]{1,2})\s*\)\s*/, PENA = /^Penas?\s*[-–—:]\s*/i;
const TITULO = /^(?:LIVRO|T[ÍI]TULO|CAP[ÍI]TULO|SE[ÇC][ÃA]O|SUBSE[ÇC][ÃA]O|PARTE|ANEXO)\b/i, PAGINA = /^— página (\d+) —$/, ADCT = /^ATO DAS DISPOSI[ÇC][ÕO]ES CONSTITUCIONAIS TRANSIT[ÓO]RIAS$/i;
const comeca = (l) => ART.test(l) || PAR.test(l) || UNICO.test(l) || INC.test(l) || ALI.test(l) || PENA.test(l) || TITULO.test(l) || PAGINA.test(l) || ADCT.test(l);
const EMENDA = /(?:^|\s)(?:d[oae]s?|n[oa]s?|a[os]?|à|às|e|ou|pel[oa]s?|com|em|o|os|as|que|c\/c|cit\.|caput)$|,$/i;
const TERMINA = /[.;:!?…]["”')]?$|\)$/;

/** Junta as linhas quebradas no meio da frase, como as de um PDF. Linha em branco separa parágrafos. */
export function juntarLinhas(texto) {
    const saida = [];
    let branco = true;
    for (const crua of String(texto).split(/\r?\n|\u2028/)) {
        const l = espacos(crua), antes = saida.at(-1);
        if (!l) { branco = true; continue; }
        const nova = !antes || PAGINA.test(antes) || PAGINA.test(l) || (comeca(l) ? ART.test(l) && !branco && EMENDA.test(antes) ? false : true : branco ? TERMINA.test(antes) || !/^[a-zà-ÿ]/.test(l) : TITULO.test(antes) || ADCT.test(antes) ? true : TERMINA.test(antes) && !/^[a-zà-ÿ(]/.test(l) ? true : antes.length < 45 && /^[A-ZÀ-Ý]/.test(l));
        if (nova) saida.push(l);
        else saida[saida.length - 1] = /[a-zà-ÿ]-$/.test(antes) && /^[a-zà-ÿ]/.test(l) ? antes.slice(0, -1) + l : `${antes} ${l}`;
        branco = false;
    }
    return saida;
}

/** O que sobra de uma linha depois de tirar as notas; vazio quando ela só diz que foi revogada. */
function limparLinha(l) {
    const fim = /\((?:[^()]|\([^()]*\))*\)\s*[.;]?\s*$/.exec(l);
    const revogada = REVOGADO.test(fim?.[0] ?? "") && /^\(\s*(?:revogad|vetad|suprimid)/i.test(fim[0]);
    if (revogada) return { texto: "", revogada: true };
    const texto = semNotas(l), miolo = texto.replace(ART, "").replace(PAR, "").replace(UNICO, "").replace(INC, "").replace(ALI, "");
    return REVOGADO.test(miolo) && miolo.length < 24 ? { texto: "", revogada: true } : { texto, revogada: false };
}

/** Texto limpo a partir do que veio da área de transferência com formatação. */
export function limparHtml(html) {
    let revogados = 0, comRisco = false;
    const saida = [];
    for (const linha of linhasDoHtml(html)) {
        const tudo = espacos(linha.map((p) => p.t).join("")), vale = espacos(linha.filter((p) => !p.risco).map((p) => p.t).join(""));
        const riscado = linha.some((p) => p.risco && p.t.trim());
        comRisco ||= riscado;
        // o risco que não cobre a linha toda some; se só sobrou a nota ou o rótulo, a linha inteira saiu
        const sobra = semNotas(vale), miolo = sobra.replace(ART, "").replace(PAR, "").replace(UNICO, "").replace(INC, "").replace(ALI, "").replace(/[\s.;:,()\-–—]+/g, "");
        if (riscado && !miolo) { revogados++; continue; }
        const { texto, revogada } = limparLinha(riscado ? vale : tudo);
        if (revogada) { revogados++; continue; }
        if (texto) saida.push(texto);
    }
    return { texto: semMarca(saida.join("\n")), revogados, comRisco };
}
/** O mesmo para texto sem formatação. */
export function limparTexto(texto) {
    let revogados = 0;
    const saida = [];
    for (const l of juntarLinhas(semMarca(texto))) {
        const r = limparLinha(l);
        if (r.revogada) revogados++;
        else if (r.texto) saida.push(r.texto);
    }
    return { texto: saida.join("\n"), revogados, comRisco: false };
}

const NOMES = [
    [/CONSTITUI[ÇC][ÃA]O (?:DA REP[ÚU]BLICA|FEDERAL)/i, () => "Constituição"],
    [/LEI COMPLEMENTAR\s*(?:N[ºo°.]*\s*)?([\d.]+)/i, (m) => `LC ${m[1]}`], [/DECRETO-LEI\s*(?:N[ºo°.]*\s*)?([\d.]+)/i, (m) => `Decreto-Lei ${m[1]}`],
    [/\bLEI\s*(?:N[ºo°.]*\s*)?([\d.]{3,})/i, (m) => `Lei ${m[1]}`], [/\bDECRETO\s*(?:N[ºo°.]*\s*)?([\d.]{3,})/i, (m) => `Decreto ${m[1]}`],
];
/** O nome da lei, se ele estiver escrito antes do primeiro artigo. */
export function nomeDaLei(texto) {
    const topo = String(texto).split("\n").slice(0, 60), fim = topo.findIndex((l) => ART.test(l)), cabeca = topo.slice(0, fim < 0 ? 0 : fim).join("\n");
    for (const [padrao, nome] of NOMES) { const m = padrao.exec(cabeca); if (m) return nome(m).replace(/[.\s]+$/, ""); }
    return "";
}
const ateNove = (x) => /^[1-9]$/.test(x); // "1.000" é mil, não um
const ordinal = (x, letra) => `${x}${ateNove(x) ? "º" : ""}${letra ? `-${letra}` : ""}`;

/**
 * A lei em peças: artigos: [{ num, rotulo, disps: [{ rot, tipo, texto, rotulo, pai }] }]. `rotulo` é o que vai na fonte
 * ("art. 13, § 1º") e `pai`, o texto que introduz a lista. Fora de lei, cada parágrafo é uma peça da página.
 */
/**
 * Diz a que parte da norma cada linha pertence: "" para a principal. A numeração recomeça no ADCT
 * e nos decretos que aprovam outro texto (a CLT, por exemplo), e "art. 1º" ali é outro artigo.
 */
function partesDe(linhas) {
    const partes = [{ nome: "", q: 0 }], onde = [];
    let atual = partes[0], ultimo = 0, primeiro = null;
    const nova = (nome) => { partes.push(atual = { nome, q: 0 }); ultimo = 0; primeiro = null; };
    linhas.forEach((l, i) => {
        const m = ART.exec(l);
        // no menu do Planalto o nome do ADCT é só um link: o título de verdade vem colado aos artigos
        if (ADCT.test(l) && (atual.q || linhas.slice(i + 1, i + 4).some((x) => ART.test(x)))) nova("ADCT");
        else if (m) {
            const num = Number(m[1].replace(".", "")), corpo = espacos(l.slice(m[0].length));
            if (num === 1 && !m[2]) {
                if (ultimo > 1 && corpo !== primeiro) nova(null);
                primeiro ??= corpo;
            }
            ultimo = num;
            atual.q++;
        }
        onde.push(atual);
    });
    const semNome = partes.filter((p) => p.nome !== "ADCT"), principal = semNome.reduce((a, b) => (b.q > a.q ? b : a));
    semNome.forEach((p, i) => { p.nome = p === principal ? "" : `parte ${i + 1}`; });
    return onde.map((p) => p.nome);
}
export function separar(texto) {
    const artigos = [], por = new Map(), soltas = [];
    let art = null, par = null, inc = null, ultimo = null, pagina = null, titulo = "", parte = "";
    const guardar = (d) => {
        const chave = [art.num, par?.rot, inc?.rot, d.tipo === "alinea" && d.rot, d.tipo === "pena" && "pena"].filter(Boolean).join("/");
        d.chave = d.tipo === "caput" ? `${art.num}` : chave;
        d.versoes = null;
        const igual = por.get(d.chave);
        if (igual && !igual.texto && !igual.versoes) igual.texto = d.texto; // só o rótulo tinha sobrado da versão antiga
        else if (igual && !d.texto) { ultimo = d; d.repetido = null; return; }
        else if (igual) (igual.versoes ??= [igual.texto]).push(d.texto);
        else { por.set(d.chave, d); art.disps.push(d); }
        ultimo = d;
        ultimo.repetido = igual ?? null;
    };
    const rotulo = (...p) => [art.rotulo, ...p].filter(Boolean).join(", ");
    const linhas = juntarLinhas(texto), partes = partesDe(linhas);
    for (const [i, l] of linhas.entries()) {
        let m;
        if (partes[i] !== parte) { parte = partes[i]; art = par = inc = ultimo = null; }
        if ((m = PAGINA.exec(l))) { pagina = Number(m[1]); continue; }
        if (ADCT.test(l)) continue;
        if ((m = ART.exec(l))) {
            const num = `${parte ? `${parte}-` : ""}${m[1]}${m[2] ? `-${m[2]}` : ""}`, tem = artigos.find((a) => a.num === num);
            par = inc = null;
            art = tem ?? { num, rotulo: `${parte ? `${parte}, ` : ""}art. ${ordinal(m[1], m[2])}`, titulo, pagina, disps: [] };
            if (!tem) artigos.push(art);
            guardar({ tipo: "caput", rot: "", rotulo: art.rotulo, texto: l.slice(m[0].length), inicio: `Art. ${ordinal(m[1], m[2])}${ateNove(m[1]) && !m[2] ? "" : "."}`, pai: null });
        } else if (TITULO.test(l)) {
            titulo = l;
            ultimo = null;
        } else if (art && (m = PAR.exec(l) ?? UNICO.exec(l))) {
            par = { rot: m[1] ? `§ ${ordinal(m[1], m[2])}` : "parágrafo único", texto: l.slice(m[0].length) };
            inc = null;
            guardar({ tipo: "par", rot: par.rot, rotulo: rotulo(par.rot), texto: par.texto, inicio: m[1] ? par.rot : "Parágrafo único.", pai: null });
        } else if (art && (m = INC.exec(l))) {
            inc = { rot: m[1], texto: l.slice(m[0].length) };
            guardar({ tipo: "inc", rot: inc.rot, rotulo: rotulo(par?.rot, inc.rot), texto: inc.texto, inicio: `${inc.rot} –`, pai: par?.texto ?? art.disps[0]?.texto ?? null });
        } else if (art && (m = ALI.exec(l))) {
            guardar({ tipo: "alinea", rot: m[1], rotulo: rotulo(par?.rot, inc?.rot, m[1]), texto: l.slice(m[0].length), inicio: `${m[1]})`, pai: inc?.texto ?? par?.texto ?? art.disps[0]?.texto ?? null, avo: inc ? par?.texto ?? art.disps[0]?.texto ?? null : null });
        } else if (art && (m = PENA.exec(l))) {
            inc = null; // a pena é do artigo ou do parágrafo, não do último inciso
            guardar({ tipo: "pena", rot: "pena", rotulo: rotulo(par?.rot, "pena"), texto: l, inicio: "", pai: par?.texto ?? art.disps[0]?.texto ?? null });
        } else if (ultimo && !TERMINA.test(ultimo.texto) && !/^[A-ZÀ-Ý]/.test(l)) {
            const alvo = ultimo.repetido ?? ultimo;
            if (ultimo.repetido) alvo.versoes[alvo.versoes.length - 1] += ` ${l}`;
            else alvo.texto += ` ${l}`;
        } else {
            soltas.push({ texto: l, pagina });
            if (art && l.length < 90 && !TERMINA.test(l)) ultimo = null;
        }
    }
    const ehLei = artigos.length > 0 && artigos.reduce((t, a) => t + a.disps.length, 0) >= soltas.length / 4;
    return { ehLei, artigos: ehLei ? artigos : [], soltas: ehLei ? [] : juntarSoltas(texto), repetidos: ehLei ? artigos.flatMap((a) => a.disps).filter((d) => d.versoes && new Set(d.versoes.map(espacos)).size > 1) : [] };
}
/** Texto comum: um parágrafo por peça, com a página de onde veio. */
function juntarSoltas(texto) {
    let pagina = null;
    return juntarLinhas(texto).flatMap((l) => {
        const m = PAGINA.exec(l);
        if (m) pagina = Number(m[1]);
        return m ? [] : [{ texto: l, pagina }];
    });
}
/** Fica com a versão escolhida em cada trecho repetido: `escolhas` diz, por chave, o número da versão. */
export function escolherVersoes(lei, escolhas) {
    for (const d of lei.repetidos) d.texto = d.versoes[escolhas[d.chave] ?? 0];
    for (const a of lei.artigos) for (const d of a.disps) {
        if (d.tipo === "caput" || d.tipo === "par") continue;
        const partes = d.chave.split("/");
        const pai = a.disps.find((x) => x.chave === partes.slice(0, -1).join("/")) ?? a.disps.find((x) => x.tipo === "caput");
        if (pai) d.pai = pai.texto;
        if (d.avo) d.avo = pai?.pai ?? d.avo;
    }
    return lei;
}
