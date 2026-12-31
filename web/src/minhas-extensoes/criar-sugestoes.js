/*
 * Criar rápido: encontra no texto o que costuma cair em prova e monta as sugestões de cartão.
 * Licença: GNU AGPL v3 ou posterior, a mesma do Anki.
 *
 * Só sugere: nenhum cartão é gravado aqui. Um rascunho tem `tipo` ("lacuna", "julgar" ou "pergunta");
 * na lacuna, `some` são as posições das palavras escondidas em `texto`.
 */
import { normal, palavras } from "./treino-perguntas.js";

const UNIDADES = "um|uma|dois|duas|três|quatro|cinco|seis|sete|oito|nove|dez|onze|doze|treze|quatorze|catorze|quinze|dezesseis|dezessete|dezoito|dezenove|vinte|trinta|quarenta|cinq[uü]enta|sessenta|setenta|oitenta|noventa|cem|cento|duzent[oa]s|trezent[oa]s|quatrocent[oa]s|quinhent[oa]s|seiscent[oa]s|setecent[oa]s|oitocent[oa]s|novecent[oa]s|mil|milh(?:ão|ões)";
const NUM = `(?:\\d[\\d.,]*\\d|\\d|(?:${UNIDADES})(?:(?:\\s+e)?\\s+(?:${UNIDADES}))*)(?:\\s*\\([^()]{2,50}\\))?`;
const MEDIDA = "(?:dias?|m[êe]s|meses|bimestres?|trimestres?|semestres?|anos?|horas?|minutos?|semanas?)(?:\\s+(?:úteis|corridos|consecutivos|ininterruptos))?|sal[áa]rios?(?:\\s+|-)m[íi]nimos?|por\\s+cento|%(?:\\s*\\([^()]{2,50}\\))?|décimos?|avos|terços?|quartos?|quintos?|sextos?|vezes|vez|membros|parcelas|turnos|etapas|fases|sess(?:ão|ões)|legislaturas?";
const B = "(?<![\\wÀ-ÿ])", F = "(?![\\wÀ-ÿ])";
/** "30 (trinta) dias", "40 (quarenta anos)", "1/3 (um terço)" ou "seis anos e meio". */
const QUANTIA = `(?:\\d[\\d.,]*\\s*\\((?:${UNIDADES})(?:(?:\\s+e)?\\s+(?:${UNIDADES}))*\\s+(?:${MEDIDA})\\)|${NUM}\\s*(?:${MEDIDA})(?:\\s+e\\s+(?:${NUM}\\s+(?:${MEDIDA})|meio))?|\\d+/\\d+(?:\\s*\\([^()]{2,50}\\))?)`;
const PRAZO = new RegExp(`${B}(?:(?:R\\$\\s*[\\d.]+(?:,\\d+)?(?:\\s*\\([^()]{2,80}\\))?)|(?:(?:${QUANTIA}|${NUM})\\s+(?:a|e|ou|até)\\s+)?${QUANTIA}(?:\\s+(?:a|até)\\s+(?:a\\s+)?metade)?|maioria\\s+(?:absoluta|simples|relativa|qualificada)|metade)${F}`, "gi");
const EXCECAO = new RegExp(`${B}(salvo|exceto|ressalvad[oa]s?|excetuad[oa]s?|à exceção d[aeo]s?|com exceção d[aeo]s?|a não ser)${F},?\\s+([^.;:]+)`, "i");
/** Palavra da lei → a que a banca costuma pôr no lugar. */
const TROCAS = [
    ["é vedado", "é permitido"], ["é vedada", "é permitida"], ["são vedados", "são permitidos"], ["são vedadas", "são permitidas"], ["fica vedado", "fica permitido"], ["fica vedada", "fica permitida"], ["vedado", "permitido"], ["vedada", "permitida"], ["vedados", "permitidos"], ["vedadas", "permitidas"],
    ["não poderá", "poderá"], ["não poderão", "poderão"], ["não pode", "pode"], ["não podem", "podem"], ["poderá", "deverá"], ["poderão", "deverão"], ["deverá", "poderá"], ["deverão", "poderão"],
    ["é facultado", "é vedado"], ["é facultada", "é vedada"], ["será obrigatório", "será facultativo"], ["será obrigatória", "será facultativa"], ["é obrigatório", "é facultativo"], ["é obrigatória", "é facultativa"], ["obrigatoriamente", "facultativamente"],
    ["não dependerá de", "dependerá de"], ["dependerá de", "independerá de"], ["independe de", "depende de"], ["depende de", "independe de"], ["não se aplica", "aplica-se"], ["não se aplicam", "aplicam-se"], ["inalienáveis", "alienáveis"], ["irrenunciável", "renunciável"], ["imprescritível", "prescritível"], ["imprescritíveis", "prescritíveis"], ["inafiançável", "afiançável"], ["vitalício", "temporário"], ["prévia", "posterior"], ["prévio", "posterior"], ["improrrogável", "prorrogável"], ["prorrogável", "improrrogável"], ["gratuito", "oneroso"], ["gratuita", "onerosa"], ["sem prejuízo", "com prejuízo"],
].map(([a, b]) => [new RegExp(`${B}${a}${F}`, "i"), a, b]);
const EFEITO = new RegExp(`${B}ser(?:á|ão)\\s+((?:tornad[oa]s?|considerad[oa]s?|declarad[oa]s?)\\s+(?:sem efeito|nul[oa]s?|insubsistentes?|extint[oa]s?|desert[oa]s?)|exonerad[oa]s?|demitid[oa]s?|nul[oa]s?|cassad[oa]s?|suspens[oa]s?|arquivad[oa]s?)${F}`, "i");
const DEFINICAO = /^(?:(?:para|nos termos) (?:os |todos os )?(?:efeitos|fins|d)[^,]{0,60}, )?((?:o |a |os |as )?[a-zà-ÿ][^,.;:()]{2,70}?) (é|são) ((?:o|a|os|as|um|uma|aquel[ea]s?|tod[oa]s?|qualquer) .{12,})$/i;
const NAO_DEFINE = /^(?:(?:é|são|será|não|nenhum|quando|se|em|no|na|nos|nas|ao|aos|à|às|cabe|compete|este|esta|esse|essa|qualquer|todos?)\b)|\b(?:que|quando|cujo|cuja|poderá|deverá|será|serão|for|forem)\b/i;
const ENTENDE = /^(?:(?:para|nos termos) [^,]{0,70}, )?(?:entende-se|considera-se|compreende-se|entendem-se|consideram-se)(?: por| como)? ([^,;:]{3,60}?)[,:]? ((?:o|a|os|as|um|uma|aquel[ea]s?|tod[oa]s?|qualquer) .{12,})$/i;
/** Nas listas "para os fins desta Lei, considera-se:", cada item é uma definição. */
const TERMOS = /(?:considera|entende|compreende|define)(?:m)?-se[^:]*:\s*$|^(?:para|nos termos)[^:]*,\s*(?:considera|entende|compreende)[^:]*:\s*$/i, TERMO = /^([a-zà-ÿ][^–:]{2,60}?)\s*(?:[-–]|:)\s+(\S.{12,})$/i;
const SEM_GRACA = /^(?:esta lei|este decreto|esta emenda|esta constituição|revogam-se|ficam revogad|o poder executivo regulamentará)|\bentra(?:rá)? em vigor\b/i;

export const LONGO = 45, LONGA_RESPOSTA = 30, FOLGA = 12;
export const contarPalavras = (t) => (String(t).match(/\S+/g) ?? []).length;
const maiuscula = (t) => t.replace(/^(["“(]?)(\p{L})/u, (_, a, l) => a + l.toUpperCase());
const minuscula = (t) => (/^\p{Lu}{2}/u.test(t) ? t : t.replace(/^\p{Lu}/u, (l) => l.toLowerCase()));
const semPonta = (t) => t.replace(/[\s,;:.]+(?:e|ou)?\s*$/, "").trim();
export const frase = (t) => { const x = maiuscula(semPonta(t)); return /[!?…]$/.test(x) ? x : `${x}.`; };
const fichas = (t) => [...t.matchAll(/\S+/g)].map((m) => [m.index, m.index + m[0].length]);

/** As posições das palavras entre duas letras do texto. */
export function posicoes(texto, ini, fim) {
    return fichas(texto).flatMap(([a, b], i) => (a < fim && b > ini ? [i] : []));
}
/** O texto em pedaços { t, some }: a pontuação grudada na última palavra escondida continua à vista. */
export function pedacos(texto, some) {
    const s = new Set(some), saida = [];
    let fim = 0;
    fichas(texto).forEach(([a, b], i) => {
        const junto = s.has(i) && s.has(i - 1), antes = texto.slice(fim, a);
        if (s.has(i)) {
            const palavra = texto.slice(a, b), pe = s.has(i + 1) ? "" : /[.,;:!?)”"]+$/.exec(palavra)?.[0] ?? "", abre = junto ? "" : /^[(“"]+/.exec(palavra)?.[0] ?? "", meio = palavra.slice(abre.length, palavra.length - pe.length) || palavra;
            if (junto) saida.at(-1).t += antes + meio;
            else saida.push({ t: antes + abre, some: false }, { t: meio, some: true });
            // o parêntese que abriu dentro da parte escondida fecha dentro dela
            const dentro = pe.startsWith(")") && saida.at(-1).t.split("(").length > saida.at(-1).t.split(")").length ? 1 : 0;
            saida.at(-1).t += pe.slice(0, dentro);
            if (pe.slice(dentro)) saida.push({ t: pe.slice(dentro), some: false });
        } else saida.push({ t: antes + texto.slice(a, b), some: false });
        fim = b;
    });
    return saida.filter((p) => p.t).reduce((l, p) => { if (l.length && l.at(-1).some === p.some) l.at(-1).t += p.t; else l.push({ ...p }); return l; }, []);
}
export const escondido = (c) => pedacos(c.texto, c.some).filter((p) => p.some).map((p) => p.t).join(" … ");

const VALORES = [["um", 1], ["dois", 2], ["três", 3], ["quatro", 4], ["cinco", 5], ["seis", 6], ["oito", 8], ["dez", 10], ["doze", 12], ["quinze", 15], ["dezoito", 18], ["vinte", 20], ["trinta", 30], ["quarenta e cinco", 45], ["sessenta", 60], ["noventa", 90], ["cento e vinte", 120], ["cento e oitenta", 180]];
const TROCA_NUMERO = { um: "dois", uma: "duas", dois: "três", duas: "três", "três": "cinco", quatro: "seis", cinco: "dez", seis: "três", oito: "dez", dez: "quinze", doze: "dezoito", quinze: "trinta", dezoito: "vinte e um", vinte: "trinta", trinta: "sessenta", "quarenta e cinco": "sessenta", sessenta: "noventa", noventa: "cento e vinte", "cento e vinte": "noventa", "cento e oitenta": "noventa" };
const PARES = [["dias", "dia"], ["meses", "mês"], ["anos", "ano"], ["vezes", "vez"], ["horas", "hora"], ["semanas", "semana"]];
/** Um prazo parecido e errado, para o "certo ou errado". Null quando não dá para trocar sem estragar a frase. */
export function prazoErrado(trecho) {
    if (/^maioria absoluta$/i.test(trecho)) return "maioria simples";
    if (/^maioria (simples|relativa)$/i.test(trecho)) return "maioria absoluta";
    const m = new RegExp(`^(\\d+|(?:${UNIDADES})(?:(?:\\s+e)?\\s+(?:${UNIDADES}))*)(?:\\s*\\([^()]*\\))?\\s+([\\wÀ-ÿ]+)(.*)$`, "i").exec(trecho);
    if (!m) return null;
    let [, valor, medida, resto] = m;
    const extenso = /^\d+$/.test(valor) ? VALORES.find(([, v]) => v === Number(valor))?.[0] : valor.toLowerCase(), novo = TROCA_NUMERO[extenso];
    if (!novo || !new RegExp(`^(?:${MEDIDA})$`, "i").test(medida) || /^(?:terço|quinto|quarto|décimo|sexto|avo)/i.test(medida)) return null;
    if (/^uma?$/.test(extenso)) medida = PARES.find(([, um]) => um === medida.toLowerCase())?.[0] ?? null;
    return medida && `${novo} ${medida}${resto}`;
}

/** Nota do Planalto que pode mudar a resposta: "(prazo 3 anos - vide EMC nº 19)" ou "(Vide ADI 2.135)". */
const RESSALVA = /\s*\(([^()]*\b(?:vide|AD(?:I|In|IN|PF|C|O)s?|inconstitucional\w*|suspens[oa])\b[^()]*)\)/gi;
/** O começo de uma lista em poucas palavras: o assunto e o que a lista pede. */
export function encurtarCabeca(t) {
    const x = maiuscula(t.trim());
    if (contarPalavras(x) <= 24) return x;
    const ps = x.split(" "), virgula = x.lastIndexOf(","), fim = virgula > 0 && contarPalavras(x.slice(virgula + 1)) <= 14 ? x.slice(virgula + 1).trim() : ps.slice(-7).join(" ");
    const ate = x.slice(0, virgula > 0 ? virgula : x.length).indexOf(","), comeco = ate > 0 && contarPalavras(x.slice(0, ate)) <= 14 ? x.slice(0, ate) : ps.slice(0, 11).join(" ");
    return `${semPonta(comeco)} (…) ${fim}`;
}
/** A frase completa de uma peça: o inciso vem junto do texto que abre a lista. */
function inteira(d) {
    const abre = d.pai && /:\s*$/.test(d.pai) ? `${d.avo && /:\s*$/.test(d.avo) ? `${encurtarCabeca(d.avo)} ${minuscula(d.pai.trim())}` : d.pai.trim()}` : "";
    const pai = abre ? encurtarCabeca(abre) : d.tipo === "pena" ? `${semPonta(d.pai ?? "")}:` : "";
    if (!pai || pai === ":") return { t: frase(d.texto), base: 0 };
    const t = `${maiuscula(pai)} ${frase(d.texto).replace(/^\p{Lu}(?!\p{Lu})/u, (l) => (d.tipo === "pena" ? l : l.toLowerCase()))}`;
    return { t, base: pai.length + 1 };
}
/** Longo demais: fica a frase onde está o alvo e, se ainda não couber, sai o que vem depois da vírgula. */
function encurtar(texto, ini, fim) {
    if (contarPalavras(texto) <= LONGO) return { texto, ini, fim };
    const cortes = [0, ...[...texto.matchAll(/[.;](?=\s+\p{Lu})/gu)].map((m) => m.index + 2), texto.length], k = cortes.findIndex((x, i) => x <= ini && ini < (cortes[i + 1] ?? Infinity));
    let a = cortes[k], b = Math.max(cortes[k + 1] ?? texto.length, fim);
    let t = texto.slice(a, b).trimEnd();
    if (contarPalavras(t) > LONGO) {
        // só corta se sobrar a maior parte: sem o verbo principal, a frase não ensina nada
        const depois = [...texto.slice(fim, b).matchAll(/[,;](?=\s)/g)].map((m) => fim + m.index).filter((x) => contarPalavras(texto.slice(a, x)) <= LONGO && contarPalavras(texto.slice(a, x)) >= LONGO * 0.55);
        if (depois.length) { b = depois.at(-1); t = `${texto.slice(a, b)} (…)`; }
    }
    return { texto: `${a ? "(…) " : ""}${t}`, ini: ini - a + (a ? 4 : 0), fim: fim - a + (a ? 4 : 0) };
}
/** O ponto de "art. 39" e "nº" não termina frase: enquanto o texto é cortado, ele vira outro sinal do mesmo tamanho. */
const cobrir = (t) => t.replace(/(?<![\wÀ-ÿ])(arts?|incs?|al|cf|n|p|fls|ex|dr|dra|sr|sra)\.(?=\s)/gi, "$1\u2024");
const descobrir = (x) => (typeof x === "string" ? x.replaceAll("\u2024", ".") : Array.isArray(x) ? x.map(descobrir) : x && typeof x === "object" ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, descobrir(v)])) : x);
const lacuna = (texto, ini, fim, extra) => { const c = encurtar(texto, ini, fim); return { tipo: "lacuna", texto: c.texto, some: posicoes(c.texto, c.ini, c.fim), ...extra }; };

/** As sugestões de uma peça do texto. `quer` são as chaves da tela; `vez` alterna certo e errado. */
function daPeca(crua, quer, vez) {
    const notas = [...crua.texto.matchAll(RESSALVA)].map((m) => m[1].trim()), d = { ...crua, texto: cobrir(notas.length ? crua.texto.replace(RESSALVA, "") : crua.texto), pai: crua.pai && cobrir(crua.pai), avo: crua.avo && cobrir(crua.avo) };
    const saida = descobrir(achar(d.pai && TERMOS.test(d.pai) ? { ...d, termos: true } : d, quer, vez));
    return notas.length ? saida.map((c) => ({ ...c, nota: notas.join("; ") })) : saida;
}
function achar(d, quer, vez) {
    const { t, base } = inteira(d), sugestoes = [];
    if (SEM_GRACA.test(d.texto) || contarPalavras(d.texto) < 3) return [];
    if (quer.definicoes && (!d.pai || d.termos)) {
        const alvo = semPonta(d.termos ? d.texto : t), m = DEFINICAO.exec(alvo), e = !m && ENTENDE.exec(alvo);
        const termo = d.termos && TERMO.exec(alvo);
        if (termo) return [{ tipo: "pergunta", frente: `O que é ${minuscula(termo[1])}?`, verso: frase(termo[2]) }];
        if (m && !NAO_DEFINE.test(m[1]) && contarPalavras(m[1]) <= 7) sugestoes.push({ tipo: "pergunta", frente: `O que ${m[2].toLowerCase()} ${minuscula(m[1])}?`, verso: frase(m[3]) });
        else if (e && !/(?:ad|id)[oa]s?$/i.test(e[1])) sugestoes.push({ tipo: "pergunta", frente: `O que se entende por ${minuscula(e[1])}?`, verso: frase(e[2]) });
    }
    if (quer.prazos) {
        const achados = [...t.matchAll(PRAZO)].filter((m) => m.index >= base && !/^(?:um|uma) (?:vez|membros?)$/i.test(m[0]) && !/^(?:lei|n[ºo.]*|arts?\.?)$/i.test(t.slice(0, m.index).trim().split(" ").at(-1) ?? "")).slice(0, 2);
        achados.forEach((m, i) => {
            const falso = quer.julgar && i === 0 && !sugestoes.length && vez.n % 5 === 4 ? prazoErrado(m[0]) : null;
            if (falso) sugestoes.push({ tipo: "julgar", texto: encurtar(t, m.index, m.index + m[0].length).texto.replace(m[0], falso), certo: false, comentario: `O certo é "${m[0]}".` });
            else sugestoes.push(lacuna(t, m.index, m.index + m[0].length));
            vez.n++;
        });
    }
    if (quer.excecoes) {
        const x = EXCECAO.exec(t);
        // "ressalvado o disposto no art. 39" só manda ler outro artigo: não serve de pergunta
        if (x && x.index >= base && !/^(?:o disposto|o previsto|o estabelecido|a hipótese (?:do|prevista)|as hipóteses d[oa]s? (?:art|inc))/i.test(x[2])) {
            const ini = x.index + x[0].length - x[2].length, virgula = contarPalavras(x[2]) > 14 ? x[2].indexOf(",") : -1, conteudo = semPonta(virgula > 0 ? x[2].slice(0, virgula) : x[2]);
            if (contarPalavras(conteudo) <= 14 && contarPalavras(conteudo) > 1 && x.index > 12) sugestoes.push(lacuna(t, ini, ini + conteudo.length, { dica: "qual é a exceção?" }));
        }
        const f = EFEITO.exec(t);
        if (f && f.index >= base && !sugestoes.length) { const ini = f.index + f[0].length - f[1].length; sugestoes.push(lacuna(t, ini, ini + f[1].length, { dica: "qual é a consequência?" })); }
    }
    if (!sugestoes.length && (quer.excecoes || quer.julgar)) {
        const troca = TROCAS.map(([re, certo, errado]) => ({ m: re.exec(t.slice(base)), certo, errado })).filter((x) => x.m).sort((a, b) => a.m.index - b.m.index || b.certo.length - a.certo.length)[0];
        if (troca) {
            const ini = base + troca.m.index, fim = ini + troca.m[0].length;
            if (!quer.julgar) return [lacuna(t, ini, fim, { dica: `${troca.certo} ou ${troca.errado}?` })];
            const c = encurtar(t, ini, fim), certo = vez.j++ % 2 === 0, novo = /^\p{Lu}/u.test(troca.m[0]) ? maiuscula(troca.errado) : troca.errado;
            return [certo ? { tipo: "julgar", texto: c.texto, certo: true } : { tipo: "julgar", texto: c.texto.slice(0, c.ini) + novo + c.texto.slice(c.fim), certo: false, comentario: `A lei diz "${troca.m[0].toLowerCase()}", e não "${troca.errado}".` }];
        }
    }
    return sugestoes;
}
/** Uma lista ("São requisitos:"). Até três itens, uma pergunta só; daí em diante, um cartão para cada item que falta. */
function daLista(d, itens) {
    if (itens.length < 2 || itens.length > 12 || itens.some((i) => contarPalavras(i.texto) > 14)) return null;
    const limpo = (i) => semPonta(i.texto.replace(RESSALVA, "")) + (/:\s*$/.test(i.texto) ? " (…)" : ""), abre = d.avo || (d.pai && /:\s*$/.test(d.pai)) ? `${d.pai.trim()} ${minuscula(d.texto.trim())}` : d.texto, cabeca = encurtarCabeca(abre);
    if (itens.length <= 3) return { tipo: "pergunta", frente: `Complete a lista de ${itens.length} itens. ${cabeca}`, verso: itens.map((i) => `${i.rot} – ${limpo(i)}`).join("\n"), lista: itens.length };
    const some = [];
    let texto = cabeca;
    itens.forEach((i, k) => { texto += ` ${i.rot} –`; const de = contarPalavras(texto), t = limpo(i); some.push(...Array.from({ length: contarPalavras(t) }, (_, x) => de + x)); texto += ` ${t}${k < itens.length - 1 ? ";" : "."}`; });
    return { tipo: "lacuna", texto, some, cada: true, lista: itens.length };
}

const QUER = { prazos: true, excecoes: true, julgar: true, definicoes: true };
/** As sugestões de uma lei já separada. `nome` é o da lei; `consulta`, a data em que o texto foi copiado. */
export function sugerirDaLei(lei, nome, quer = QUER) {
    const vez = { n: 0, j: 0 }, saida = [];
    for (const a of lei.artigos) for (const d of a.disps) {
        const filhos = /:\s*$/.test(d.texto) ? a.disps.filter((x) => x.pai === d.texto && x.tipo !== "pena") : [];
        const lista = quer.definicoes && filhos.length ? daLista(d, filhos) : null;
        const novas = [...(lista ? [lista] : []), ...(filhos.length ? [] : daPeca(d, quer, vez))];
        for (const c of novas) saida.push({ ...c, fonte: `${nome}, ${d.rotulo}`, art: a.num, disp: d.rotulo.slice(a.rotulo.length).replace(/^, /, "") });
    }
    return saida.map(conferir);
}
/** As sugestões de um texto comum, frase por frase. `fonte(pagina)` diz de onde veio. */
export function sugerirDoTexto(soltas, fonte, quer = QUER) {
    const vez = { n: 0, j: 0 }, saida = [];
    soltas.forEach((p, i) => {
        for (const f of cobrir(p.texto).split(/(?<=[a-zà-ÿ\d)”"][.!?])\s+(?=[\p{Lu}“"])/u)) for (const c of daPeca({ texto: f, tipo: "solta", pai: null }, quer, vez)) saida.push({ ...c, fonte: fonte(p.pagina), art: p.pagina ?? 0, disp: `p${i}` });
    });
    return saida.map(conferir);
}

/** Quantas partes escondidas separadas há na lacuna. */
export const partesEscondidas = (some) => [...some].sort((a, b) => a - b).filter((x, i, l) => !i || l[i - 1] !== x - 1).length;
/** Quantos cartões o rascunho vira: com `cada`, um para cada parte escondida. */
export const quantos = (c) => (c.tipo === "lacuna" && c.cada ? partesEscondidas(c.some) : 1);
/** O aviso de um rascunho: "vazio", "nota", "longo" ou nenhum. Avisado, ele começa desmarcado. */
export function avisoDe(c) {
    if (c.tipo === "pergunta" ? !c.frente?.trim() || !c.verso?.trim() : !c.texto?.trim() || (c.tipo === "lacuna" && !c.some?.length)) return "vazio";
    if (c.nota) return "nota";
    if (c.tipo === "pergunta") return contarPalavras(c.frente) > LONGO || contarPalavras(c.verso) > (c.lista ? 44 : LONGA_RESPOSTA) ? "longo" : null;
    return contarPalavras(c.texto) > (c.cada ? 110 : /:/.test(c.texto) || c.texto.includes("(…)") ? LONGO + FOLGA : LONGO) ? "longo" : null;
}
export function conferir(c) {
    const aviso = avisoDe(c);
    return { ...c, aviso, sim: !aviso };
}
const LIGA = "e|ou|mas|salvo|ressalvad|observad|desde|hipótese|sendo|podendo|devendo|assegurad|não|condicionad|contad", CAUSA = "quando|com|mediante|desde|se|nos casos|nas hipóteses|para|por";
/** Sem prazo nem exceção para esconder, some o fim da frase, a partir de uma palavra com sentido. */
function esconderFim(texto) {
    const ps = texto.split(/\s+/), fim = ps.length - (ps.at(-1) === "(…)" ? 2 : 1);
    let i = Math.max(1, fim - 4);
    while (i < fim && /^(?:d?[eaoà]s?|d[eao]s?|n[ao]s?|a[os]?|e|ou|em|com|por|para|pel[ao]s?|que|se|um|uma)$/i.test(ps[i])) i++;
    return Array.from({ length: fim - i + 1 }, (_, k) => i + k);
}
/** Um cartão longo em dois menores. Devolve [] quando não há um bom lugar para cortar. */
export function dividir(c) {
    const comum = { fonte: c.fonte, art: c.art, disp: c.disp, nota: c.nota }, resposta = c.tipo === "pergunta" && contarPalavras(c.verso) >= contarPalavras(c.frente);
    if (c.cada || c.lista || (c.tipo === "julgar" && !c.certo)) return [];
    const longo = cobrir(c.tipo !== "pergunta" ? c.texto : resposta ? c.verso : c.frente);
    const cortes = [...longo.matchAll(/[;.](?=\s)|,(?=\s)/g)].map((m) => m.index + 1).filter((i) => contarPalavras(longo.slice(0, i)) > 5 && contarPalavras(longo.slice(i)) > 5);
    if (!cortes.length) return [];
    const forte = new RegExp(`^\\s(?:${resposta ? CAUSA : LIGA})`), meio = longo.length / 2, bons = cortes.filter((i) => /[;.]/.test(longo[i - 1]) || forte.test(longo.slice(i))), perto = bons.filter((i) => Math.abs(i - meio) < longo.length * 0.32);
    if (c.tipo === "julgar" && !perto.length) return [];
    const corte = (perto.length ? perto : cortes).reduce((a, b) => (Math.abs(b - meio) < Math.abs(a - meio) ? b : a)), partes = [longo.slice(0, corte), longo.slice(corte)].map(semPonta);
    if (c.tipo === "pergunta") return partes.map((p, i) => descobrir(conferir({ ...comum, tipo: "pergunta", frente: resposta ? `${c.frente} (parte ${i + 1} de 2)` : p, verso: resposta ? frase(p) : c.verso })));
    if (c.tipo === "julgar") return partes.map((p, i) => conferir({ ...comum, tipo: "julgar", texto: `${i ? "(…) " : ""}${i ? `${p.replace(/^\(…\)\s*/, "")}.` : frase(p)}`, certo: true })).map(descobrir);
    const salto = contarPalavras(longo.slice(0, corte)), daPrimeira = c.some.every((x) => x < salto), daSegunda = c.some.every((x) => x >= salto);
    return partes.map((p, i) => {
        const texto = i ? `(…) ${p.replace(/^\(…\)\s*/, "")}${/\(…\)$/.test(p) ? "" : "."}` : `${maiuscula(p)} (…)`;
        if (i ? daSegunda : daPrimeira) return conferir({ ...comum, tipo: "lacuna", texto, some: c.some.map((x) => (i ? x - salto + 1 : x)), dica: c.dica });
        const outro = achar({ texto: p, tipo: "solta", pai: null }, { prazos: true, excecoes: true }, { n: 0, j: 0 }).find((x) => x.tipo === "lacuna");
        const some = outro ? posicoes(texto, texto.indexOf(escondido(outro)), texto.indexOf(escondido(outro)) + escondido(outro).length) : [];
        return conferir({ ...comum, tipo: "lacuna", texto, some: some.length ? some : esconderFim(texto), dica: some.length ? outro.dica : undefined });
    }).map(descobrir);
}

/** Troca o tipo sem perder o que já foi escrito. */
export function converter(c, tipo) {
    if (c.tipo === tipo) return c;
    const lacunas = c.tipo === "lacuna" ? c : null, base = { fonte: c.fonte, art: c.art, disp: c.disp, nota: c.nota };
    if (tipo === "pergunta") return { ...base, tipo, frente: lacunas ? pedacos(c.texto, c.some).map((p) => (p.some ? "_____" : p.t)).join("") : c.texto, verso: lacunas ? maiuscula(escondido(c)) : c.certo ? "Certo" : `Errado. ${c.comentario ?? ""}`.trim(), comentario: lacunas ? c.comentario : undefined, volta: c };
    if (c.volta?.tipo === tipo) return { ...c.volta, comentario: c.volta.comentario };
    const texto = c.tipo === "pergunta" ? (c.volta?.texto ?? frase(`${c.frente.replace(/\?\s*$/, ":")} ${minuscula(c.verso)}`)) : c.texto;
    return tipo === "lacuna" ? { ...base, tipo, texto, some: c.volta?.some ?? [], volta: c } : { ...base, tipo, texto, certo: true, comentario: c.comentario, volta: c };
}

/** Para comparar com o que já existe: pergunta e lacuna viram o mesmo tipo de texto. */
export const assunto = (c) => (c.tipo === "pergunta" ? c.frente : c.texto) ?? "";
/** Um índice das notas da coleção: [{ nid, texto, some }] com o texto limpo da frente. */
export function criarIndice(notas) {
    const iguais = new Map(), porPalavra = new Map(), sacos = [];
    notas.forEach((n, i) => {
        const chave = normal(n.texto), saco = new Set(palavras(n.texto));
        if (chave) iguais.set(chave, [...(iguais.get(chave) ?? []), n]);
        sacos.push(saco);
        for (const p of saco) porPalavra.has(p) ? porPalavra.get(p).push(i) : porPalavra.set(p, [i]);
    });
    /** A nota igual ou quase igual, ou null. Lacuna diferente no mesmo artigo não é repetida. */
    return (c) => {
        const t = assunto(c), mesma = (n) => c.tipo !== "lacuna" || !n.some || normal(n.some) === normal(escondido(c));
        const exata = iguais.get(normal(t))?.find(mesma);
        if (exata) return exata;
        const saco = new Set(palavras(t)), soma = new Map();
        if (saco.size < 4) return null;
        for (const p of saco) for (const i of porPalavra.get(p) ?? []) soma.set(i, (soma.get(i) ?? 0) + 1);
        for (const [i, junto] of soma) if (junto / (saco.size + sacos[i].size - junto) >= 0.86 && mesma(notas[i]) && numeros(t) === numeros(notas[i].texto) && (c.tipo === "julgar") === !!notas[i].julgar) return notas[i];
        return null;
    };
}
const numeros = (t) => (t.match(/\d+/g) ?? []).join(",");
