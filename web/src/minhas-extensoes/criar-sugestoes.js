/*
 * Criar rápido: encontra no texto o que costuma cair em prova e monta as sugestões de cartão.
 * Licença: GNU AGPL v3 ou posterior, a mesma do Anki.
 *
 * Só sugere: nenhum cartão é gravado aqui. Um rascunho tem `tipo` ("lacuna", "julgar" ou "pergunta");
 * na lacuna, `some` são as posições das palavras escondidas em `texto`.
 */
import { cuidadosDaLei, grupoDaLista, padraoDaLei } from "./criar-leis.js";
import { normal, palavras } from "./treino-perguntas.js";

const UNIDADES = "um|uma|dois|duas|três|quatro|cinco|seis|sete|oito|nove|dez|onze|doze|treze|quatorze|catorze|quinze|dezesseis|dezessete|dezoito|dezenove|vinte|trinta|quarenta|cinq[uü]enta|sessenta|setenta|oitenta|noventa|cem|cento|duzent[oa]s|trezent[oa]s|quatrocent[oa]s|quinhent[oa]s|seiscent[oa]s|setecent[oa]s|oitocent[oa]s|novecent[oa]s|mil|milh(?:ão|ões)";
const NUM = `(?:\\d[\\d.,]*\\d|\\d|(?:${UNIDADES})(?:(?:\\s+e)?\\s+(?:${UNIDADES}))*)(?:\\s*\\([^()]{2,50}\\))?`;
const MEDIDA = "(?:dias?|m[êe]s|meses|bimestres?|trimestres?|semestres?|anos?|horas?|minutos?|semanas?)(?:\\s+(?:úteis|corridos|consecutivos|ininterruptos))?|sal[áa]rios?(?:\\s+|-)m[íi]nimos?|por\\s+cento|%(?:\\s*\\([^()]{2,50}\\))?|décimos?|avos|terços?|quartos?|quintos?|sextos?|vezes|vez|membros|parcelas|turnos|etapas|fases|sess(?:ão|ões)|legislaturas?";
const B = "(?<![\\wÀ-ÿ])", F = "(?![\\wÀ-ÿ])";
/** "30 (trinta) dias", "40 (quarenta anos)", "1/3 (um terço)" ou "seis anos e meio". "EC 132/2023" e "10/03/2019" não são frações. */
const QUANTIA = `(?:\\d[\\d.,]*\\s*\\((?:${UNIDADES})(?:(?:\\s+e)?\\s+(?:${UNIDADES}))*\\s+(?:${MEDIDA})\\)|${NUM}\\s*(?:${MEDIDA})(?:\\s+e\\s+(?:${NUM}\\s+(?:${MEDIDA})|meio))?|(?<![\\d/.])\\d{1,2}/\\d{1,2}(?![\\d/])(?:\\s*\\([^()]{2,50}\\))?)`;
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
/** Trocar só "poderá" por "deverá" vira vício: a pessoa decora o truque, e não a regra. */
const MODAL = /^(?:poder|dever)(?:á|ão)$/i, NEGA = /^não /i;
/** Perto destas palavras, a troca faz uma frase torta, que se entrega pela gramática. */
const TRAVA = new RegExp(`${B}(?:ninguém|nenhuma?|nem|só|somente|sòmente|apenas|unicamente|jamais|nunca|nada|sequer|senão)${F}`, "i"), ALGUM = new RegExp(`${B}alguma?${F}`, "i");
function travada(t, ini, fim, palavra) {
    if (!MODAL.test(palavra) && !NEGA.test(palavra)) return false;
    const antes = t.slice(0, ini).split(/[.;]\s/).at(-1), depois = t.slice(fim).split(/[.;](?:\s|$)/)[0];
    return TRAVA.test(`${antes} ${depois}`) || ALGUM.test(depois);
}
/** A conta da lista toda: quantos saíram certos, errados e só com "poderá" ou "deverá". */
const novaVez = () => ({ n: 0, certos: 0, errados: 0, modais: 0, artigo: null, noArtigo: 0 });
const cabeModal = (vez) => vez.noArtigo < 1 && vez.modais < Math.max(2, (vez.certos + vez.errados) * 0.25);

/** Um começo que só apresenta a lista ("nos termos seguintes:"). O item que é uma frase completa dispensa esse começo. */
const GENERICA = /(?:nos termos seguintes|nos seguintes termos|\bo seguinte|(?:os|as|aos|às) seguintes (?:princípios|regras|normas|preceitos|disposições|diretrizes)(?: \S+){0,2})\s*:\s*$/i;
const VERBO = new RegExp(`${B}(?:é|são|há|haverá|será|serão|pode|podem|deve|devem|cabe|compete|constitu(?:i|em)|dependem?|independem?|tem|têm|terá|terão|pertencem?|ficam?|[a-zà-ÿ]{3,}(?:ará|erá|irá|arão|erão|irão)|[a-zà-ÿ]+-se-(?:á|ão))${F}`, "gi");
const VAGO = /^(?:os?|as?) (?:prazos?|decis(?:ão|ões)|pedidos?|recursos?|multas?|pagamentos?|valor(?:es)?|alíquotas?|percentua(?:l|is)|requerimentos?|notificaç(?:ão|ões)|atos?|medidas?|benefícios?|penas?|parcelas?|saldos?|processos?|disposto) (?:é|são|será|serão|pode|podem|poderá|poderão|deve|devem|deverá|deverão|não)(?![\wÀ-ÿ])|^(?:est[ea]s?|ess[ea]s?|aquel[ea]s?|tais|tal|el[ea]s?)(?![\wÀ-ÿ])|(?<![\wÀ-ÿ])(?:nest[ea]|dest[ea]|ness[ea]|dess[ea]) (?:caso|hipótese|artigo|inciso)|(?<![\wÀ-ÿ])(?:referid|mencionad|aludid)[oa]/i;
/** O item se entende sem o começo da lista? Precisa de um verbo que não esteja preso a "que", "quando" ou "se". */
export function seExplica(texto) {
    if (contarPalavras(texto) < (/:\s*$/.test(texto) ? 3 : 5) || VAGO.test(texto.trim())) return false;
    return [...texto.matchAll(VERBO)].some((m) => !/(?<![\wÀ-ÿ])(?:que|quando|se|onde|quem|cuj[oa]s?)(?![\wÀ-ÿ])/i.test(texto.slice(0, m.index).split(/[,;:]/).at(-1)));
}
/** O que abre uma lista, já sem o começo que não faz falta. */
const abertura = (cabeca, avo) => (avo && /:\s*$/.test(avo) && !(GENERICA.test(avo) && seExplica(cabeca)) ? `${encurtarCabeca(avo)} ${minuscula(cabeca.trim())}` : maiuscula(cabeca.trim()));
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
    if (d.tipo !== "pena" && GENERICA.test(d.pai ?? "") && seExplica(d.texto)) return { t: frase(d.texto), base: 0 };
    const abre = d.pai && /:\s*$/.test(d.pai) ? abertura(d.pai, d.avo) : "";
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
            if (falso) vez.errados++;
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
    if (!sugestoes.length && quer.trocas !== false && (quer.excecoes || quer.julgar)) {
        const achadas = TROCAS.map(([re, certo, errado]) => ({ m: re.exec(t.slice(base)), certo, errado })).filter((x) => x.m).map((x) => ({ ...x, ini: base + x.m.index, fim: base + x.m.index + x.m[0].length, modal: MODAL.test(x.certo) }))
            // "poderá" dentro de "não poderá" é a mesma palavra: vale a mais longa
            .filter((x, _, l) => !l.some((y) => y !== x && y.ini <= x.ini && y.fim >= x.fim && y.certo.length > x.certo.length));
        const troca = achadas.sort((a, b) => a.modal - b.modal || a.ini - b.ini)[0];
        if (troca && (!troca.modal || cabeModal(vez))) {
            const { ini, fim } = troca, presa = travada(t, ini, fim, troca.m[0]);
            if (!quer.julgar) {
                if (presa) return [];
                if (troca.modal) { vez.modais++; vez.noArtigo++; }
                return [lacuna(t, ini, fim, { dica: `${troca.certo} ou ${troca.errado}?` })];
            }
            // o trecho preso só serve como item certo, e só enquanto houver errados para equilibrar
            const certo = presa || vez.certos <= vez.errados;
            if (presa && vez.certos > vez.errados) return [];
            if (troca.modal) { vez.modais++; vez.noArtigo++; }
            vez[certo ? "certos" : "errados"]++;
            const c = encurtar(t, ini, fim), novo = /^\p{Lu}/u.test(troca.m[0]) ? maiuscula(troca.errado) : troca.errado;
            return [certo ? { tipo: "julgar", texto: c.texto, certo: true } : { tipo: "julgar", texto: c.texto.slice(0, c.ini) + novo + c.texto.slice(c.fim), certo: false, comentario: `A lei diz "${troca.m[0].toLowerCase()}", e não "${troca.errado}".` }];
        }
    }
    return sugestoes;
}
const CURTO = 14, ITENS = 8, NO_BLOCO = 100, ITEM_INTEIRO = 30;
/** O que costuma vir depois do principal: "ressalvado o disposto...", "nos termos da lei...". Data e prazo não entram aqui: são a resposta. */
const DEPOIS = "ressalvad|salvo|exceto|excetuad|sem |com |n[oa]s? (?!data|prazo|dia|momento|máximo|mínimo)|observad|desde que |quando |se |mediante |inclusive|bem como|assim |conforme|segundo|sob |ou (?:d[aeo]s?|para|por|a|o) |e d[aeo]s? |para |que |cuj|independente|assegurad|vedad|sendo |incluíd|proferid|ainda que|a fim |dentre |entre |tais |decorrent|relativ";
const SOLTO = /^(?:pel[oa]s?|por|n[oa]s?|nest[ea]|ness[ea]|em|com|sem|para|mediante|após|durante|quando|se|sob) /i;
/** Assim termina um corte que deixou a frase pela metade: preposição, ligação ou verbo sem o complemento. */
const PELA_METADE = /(?<![\wÀ-ÿ])(?:e|ou|d[aeo]s?|a|o|as|os|que|em|n[oa]s?|com|por|para|se|quando|porque|salvo|exceto|ressalvad[oa]s?|[a-zà-ÿ]{2,}(?:ar|er|ir))$/i;
/** Um item comprido só com a parte principal e "(…)", ou null quando o corte estragaria o sentido. */
export function emResumo(texto) {
    const cortes = [...texto.matchAll(new RegExp(`[,;]\\s+(?=${DEPOIS})|\\s+(?=(?:nos termos|na forma|a que se refere|de que trata|previst[oa]s? n|desde que|quando) )`, "gi"))].map((m) => semPonta(texto.slice(0, m.index)));
    const verbo = seExplica(texto);
    const bom = cortes.filter((t) => {
        const q = contarPalavras(t), fim = t.split(/,\s+/).slice(1).at(-1);
        return q <= CURTO && (q > 1 || t.length > 6) && !(q < 5 && /^(?:em|n[oa]s?) /i.test(t)) && !(fim && (contarPalavras(fim) < 2 || SOLTO.test(fim))) && !PELA_METADE.test(t) && (!verbo || seExplica(`${t} (…) (…) (…) (…)`));
    }).at(-1);
    return bom ? `${bom} (…)` : null;
}
const limpo = (i) => semPonta(i.texto.replace(RESSALVA, "")) + (/:\s*$/.test(i.texto) ? " (…)" : "");
const cuidado = (itens, avisos) => { const x = itens.map((i) => avisos[i.chave]).find(Boolean); return x ? { cuidado: x } : {}; };
/**
 * Uma lista ("São requisitos:"). Até três itens, uma pergunta só; daí em diante, um cartão para cada item que
 * falta, em blocos quando a lista é grande. O item comprido entra resumido; se não der, aparece como "(…)" e não é cobrado.
 * `cobre` diz que peças da lei a lista já pergunta.
 */
function daLista(d, itens, avisos = {}) {
    if (itens.length < 2) return [];
    // frases completas ("é livre a manifestação do pensamento") não são itens de decorar: cada uma vira cartão sozinha
    if (GENERICA.test(d.texto) && itens.filter((i) => seExplica(i.texto)).length * 2 > itens.length) return [];
    const partes = itens.map((i) => { const t = limpo(i); return { i, t: /:\s*$/.test(i.texto) ? null : contarPalavras(t) <= CURTO ? t : emResumo(t) }; }), boas = partes.filter((p) => p.t), cabeca = encurtarCabeca(abertura(d.texto, d.avo || (d.pai && /:\s*$/.test(d.pai) ? d.pai : null)));
    if (!boas.length) return [];
    if (partes.length <= 3 && boas.length === partes.length) return [{ tipo: "pergunta", frente: `Complete a lista de ${partes.length} itens. ${cabeca}`, verso: partes.map((p) => `${p.i.rot} – ${p.t}`).join("\n"), lista: partes.length, cobre: itens.map((i) => i.rotulo), ...cuidado(itens, avisos) }];
    const total = contarPalavras(cabeca) + partes.reduce((t, p) => t + 2 + contarPalavras(p.t ?? "(…)"), 0), blocos = partes.length <= 12 && total <= NO_BLOCO ? 1 : Math.max(Math.ceil(partes.length / ITENS), Math.ceil(total / NO_BLOCO)), tamanho = Math.ceil(partes.length / blocos), saida = [];
    for (let de = 0; de < partes.length; de += tamanho) {
        const bloco = partes.slice(de, de + tamanho), pede = bloco.filter((p) => p.t), some = [];
        if (!pede.length) continue;
        let texto = de ? `${cabeca} (…)` : cabeca;
        bloco.forEach((p, k) => {
            texto += ` ${p.i.rot} –`;
            const inicio = contarPalavras(texto), t = p.t ?? "(…)";
            if (p.t) some.push(...Array.from({ length: contarPalavras(t) }, (_, x) => inicio + x));
            texto += ` ${t}${k < bloco.length - 1 ? ";" : de + tamanho < partes.length ? "; (…)" : "."}`;
        });
        saida.push({ tipo: "lacuna", texto, some, cada: true, lista: bloco.length, cobre: pede.map((p) => p.i.rotulo), ...cuidado(bloco.map((p) => p.i), avisos) });
    }
    return saida;
}
/** Nos grupos que a prova mistura, uma pergunta para cada item: "Moratória: suspensão, extinção ou exclusão?" */
function porGrupo(grupo, itens, avisos) {
    return itens.filter((i) => !/:\s*$/.test(i.texto)).flatMap((i) => {
        const t = limpo(i), x = contarPalavras(t) <= ITEM_INTEIRO ? t : emResumo(t);
        return x ? [{ tipo: "pergunta", frente: `${maiuscula(x)}: ${grupo.pergunta}`, verso: grupo.resposta, onde: i, ...cuidado([i], avisos) }] : [];
    });
}

/** O prazo que está no começo da lista ("por período de 24 meses, observados os seguintes fatores:"): a lista não o cobra. */
const prazoDaCabeca = (d) => daPeca({ ...d, texto: `${d.texto.replace(/:\s*$/, "")}: (…)` }, { prazos: true }, novaVez()).map((c) => ({ ...c, texto: c.texto.replace(/\(…\)\.$/, "(…)") }));

const QUER = { prazos: true, excecoes: true, julgar: true, definicoes: true };
/** As sugestões de uma lei já separada. `nome` é o da lei; `consulta`, a data em que o texto foi copiado. */
export function sugerirDaLei(lei, nome, quer = QUER) {
    const vez = novaVez(), saida = [], avisos = cuidadosDaLei(nome);
    for (const a of lei.artigos) {
        vez.noArtigo = 0;
        for (const d of a.disps) {
            const filhos = /:\s*$/.test(d.texto) ? a.disps.filter((x) => x.pai === d.texto && x.tipo !== "pena") : [], grupo = quer.definicoes && filhos.length > 1 && grupoDaLista(d.texto);
            const listas = grupo ? porGrupo(grupo, filhos, avisos) : quer.definicoes ? daLista(d, filhos, avisos) : [];
            const novas = [...listas, ...(!filhos.length ? daPeca(d, quer, vez).map((c) => ({ ...c, ...cuidado([d], avisos) })) : quer.prazos ? prazoDaCabeca(d) : [])];
            for (const { onde = d, ...c } of novas) saida.push({ ...c, fonte: `${nome}, ${onde.rotulo}`, art: a.num, disp: onde.rotulo.slice(a.rotulo.length).replace(/^, /, "") });
        }
    }
    return saida.map(conferir);
}
/** O que ficou sem nenhum cartão, por artigo: [{ rotulo, partes, texto }]. `partes` vazio quer dizer o artigo todo. */
export function semCartao(lei, cartoes, nome) {
    const tem = new Set(cartoes.flatMap((c) => [c.fonte.slice(nome.length + 2), ...(c.cobre ?? [])]));
    return lei.artigos.flatMap((a) => {
        const abre = (d) => /:\s*$/.test(d.texto) && a.disps.some((x) => x.pai === d.texto), pecas = a.disps.filter((d) => !abre(d) && contarPalavras(d.texto) >= 3 && !SEM_GRACA.test(d.texto)), faltam = pecas.filter((d) => !tem.has(d.rotulo));
        if (!faltam.length) return [];
        const todo = faltam.length === pecas.length;
        return [{ rotulo: a.rotulo, partes: todo ? [] : faltam.map((d) => d.rotulo.slice(a.rotulo.length).replace(/^, /, "") || "caput"), texto: (todo ? a.disps : faltam).map((d) => `${d.inicio} ${d.texto}`.trim()).join("\n") }];
    });
}

/** Em aula e resumo há frase que não é regra: julgado, ementa, enunciado de questão e exemplo. */
const JULGADO = /\b(?:STF|STJ|TST|TSE|STM|TRF|TRT|TJ[A-Z]{2}|TNU)\b[^.]{0,40}\d|\b(?:R[Ee]sp|EREsp|AREsp|AgRg|AgInt|RMS|RHC|HC|RE|ARE|ADI|ADIn|ADC|ADPF|ADO|MS|RCL|Rcl)\s*(?:n[º°.]*\s*)?\d|\b(?:Rel(?:ator[a]?)?|Min(?:istr[oa])?)\b\.?:?\s+(?:Min\.?\s+)?(?:para (?:o )?acórdão\s+)?\p{Lu}|\bDJ[Ee]?\b|\b[Jj](?:ulgad[oa]|ulg)?\.? (?:em )?\d|\[\d+\]|\bInformativo\s+(?:n\S*\s*)?\d|\b(?:[1-6]ª|Primeira|Segunda|Terceira|Quarta|Quinta|Sexta) (?:Turma|Seção)\b|\bacórdão\b|\bementa\b/u;
const EXEMPLO = /\b(?:por exemplo|exemplos?|ex\.|imagin[ea]\w*|suponh\w+|hipotétic\w+|digamos|consider(?:e|emos) (?:que|a seguinte|o seguinte|um|uma)|vejamos|observe|fict[íi]ci\w+|(?:um|uma|cert[oa]|determinad[oa]) (?:contribuinte|empresa|pessoa|cidad[ãa]o|cidadã|servidora?|município|estado|consumidora?|comerciante)|Fulano|Beltrano|Mévio|Tício|Caio|João|José|Maria|Pedro|Paulo|Ana)\b/iu;
const FALA = /\b(?:aula|concurseir\w+|professor\w*|pessoal|galera|prova|banca|questões|questão|gabarito|alternativa|assertiva|enunciado|cobrad[oa]s?|capítulo|tópico|próxim[oa] (?:página|item)|você|vocês|nós vimos|veremos|estudamos|vamos)\b/i;
const DATA = /\b(?:em|de|dia) \d{1,2}(?:º)?(?:\/\d{1,2}\/\d{2,4}| de (?:janeiro|fevereiro|março|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro))/i;
/** Frase que continua a anterior: sozinha num cartão, ninguém entende. */
const CONTINUA = /^(?:contudo|logo|assim|portanto|porém|entretanto|todavia|então|isso|isto|além d|ainda|também|ness[ea]|nest[ea]|dess[ea]|dest[ea]|ess[ea]s?|est[ea]s?|el[ea]s?|ou seja|trata-se|como (?:se|a|o)|já |aqui|agora|hoje|por (?:isso|fim)|em (?:conclusão|resumo|suma)|antes d|depois d)(?![\wÀ-ÿ])/i;
const COMECA_QUESTAO = /^\W*(?:quest(?:ão|ões)\b\W*\d*|\d{1,3}\s*[.)–-]\s*\(|\((?:[A-ZÀ-Ý][\wÀ-ÿ/. -]*[-–/, ]+)*(?:19|20)\d\d\b[^)]*\)|\(?(?:CESPE|CEBRASPE|FCC|FGV|VUNESP|ESAF|IBFC|QUADRIX|AOCP|IDECAN|CONSULPLAN|IADES|FUNDATEC|OBJETIVA)\b)|\b(?:julgue (?:o|os|a) (?:ite(?:m|ns)|próxim|seguinte|assertiva)|assinale a (?:alternativa|opção)|é correto afirmar|marque a (?:alternativa|opção))/i;
const ACABA_QUESTAO = /^\W*(?:coment[áa]rios?|resolu[çc][ãa]o)\b/i, GABARITO = /^\W*(?:gabarito|resposta)\b/i, ALTERNATIVA = /^\(?[a-e]\s*\)\s|^\(\s*[ceCE ]?\s*\)/;
const gritada = (t) => { const l = t.match(/\p{L}/gu) ?? []; return l.length > 12 && l.filter((x) => /\p{Lu}/u.test(x)).length > l.length * 0.45; };
/** Os parágrafos sem as questões: do enunciado até o comentário ou o gabarito. */
function semQuestoes(soltas) {
    let dentro = 0;
    return soltas.map((p) => {
        const t = p.texto.trim();
        if (COMECA_QUESTAO.test(t)) { dentro = 12; return null; }
        if (ACABA_QUESTAO.test(t)) { dentro = 0; return p; }
        if (GABARITO.test(t)) { dentro = 0; return null; }
        if (dentro) { dentro--; return null; }
        return ALTERNATIVA.test(t) ? null : p;
    });
}
/**
 * As sugestões de um texto comum, frase por frase. `fonte(pagina)` diz de onde veio. Aqui não há "certo ou
 * errado": ninguém garante que a frase é uma regra, e virar o sentido dela ensinaria coisa errada.
 */
export function sugerirDoTexto(soltas, fonte, quer = QUER) {
    const vez = novaVez(), saida = [], pede = { ...quer, julgar: false, trocas: false };
    semQuestoes(soltas).forEach((p, i) => {
        if (!p || gritada(p.texto)) return;
        for (const f of cobrir(p.texto).split(/(?<=[a-zà-ÿ\d)”"][.!?])\s+(?=[\p{Lu}“"])/u)) {
            if (JULGADO.test(f) || EXEMPLO.test(f) || FALA.test(f) || DATA.test(f) || CONTINUA.test(f.trim()) || gritada(f) || /\?\s*$/.test(f)) continue;
            for (const c of daPeca({ texto: f, tipo: "solta", pai: null }, pede, vez)) if (c.tipo !== "pergunta" || !FRACO.test(c.frente)) saida.push({ ...c, fonte: fonte(p.pagina), art: p.pagina ?? 0, disp: `p${i}` });
        }
    });
    return saida.map(conferir);
}
/** "O que é o objetivo?", "O que é isso?": a pergunta não diz do que trata. */
const FRACO = /^O que (?:é|são|se entende por) (?:(?:o|a|os|as|um|uma|uns|umas|outr[oa]s?|primeir[oa]|segund[oa]|últim[oa]|principal|grande) )*(?:exemplos?|casos?|pontos?|detalhes?|aspectos?|dicas?|temas?|assuntos?|objetivos?|ideias?|regras?|questões|questão|diferenças?|respostas?|problemas?|resultado|motivos?|razão|isso|isto|aquilo|el[ea]s?|aqui|hoje|agora|outro|outra|tudo|nada|resumo|conclusão|entendimento|posição|seguinte|como|já)(?![\wÀ-ÿ])/i;

/** Quantas partes escondidas separadas há na lacuna. */
export const partesEscondidas = (some) => [...some].sort((a, b) => a - b).filter((x, i, l) => !i || l[i - 1] !== x - 1).length;
/** Quantos cartões o rascunho vira: com `cada`, um para cada parte escondida. */
export const quantos = (c) => (c.tipo === "lacuna" && c.cada ? partesEscondidas(c.some) : 1);
/** O aviso de um rascunho: "vazio", "nota", "longo" ou nenhum. Avisado, ele começa desmarcado. */
export function avisoDe(c) {
    if (c.tipo === "pergunta" ? !c.frente?.trim() || !c.verso?.trim() : !c.texto?.trim() || (c.tipo === "lacuna" && !c.some?.length)) return "vazio";
    if (c.nota || c.cuidado) return "nota";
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
    const comum = { fonte: c.fonte, art: c.art, disp: c.disp, nota: c.nota, cuidado: c.cuidado }, resposta = c.tipo === "pergunta" && contarPalavras(c.verso) >= contarPalavras(c.frente);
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
        const outro = achar({ texto: p, tipo: "solta", pai: null }, { prazos: true, excecoes: true }, novaVez()).find((x) => x.tipo === "lacuna");
        const some = outro ? posicoes(texto, texto.indexOf(escondido(outro)), texto.indexOf(escondido(outro)) + escondido(outro).length) : [];
        return conferir({ ...comum, tipo: "lacuna", texto, some: some.length ? some : esconderFim(texto), dica: some.length ? outro.dica : undefined });
    }).map(descobrir);
}

/** Troca o tipo sem perder o que já foi escrito. */
export function converter(c, tipo) {
    if (c.tipo === tipo) return c;
    const lacunas = c.tipo === "lacuna" ? c : null, base = { fonte: c.fonte, art: c.art, disp: c.disp, nota: c.nota, cuidado: c.cuidado };
    if (tipo === "pergunta") return { ...base, tipo, frente: lacunas ? pedacos(c.texto, c.some).map((p) => (p.some ? "_____" : p.t)).join("") : c.texto, verso: lacunas ? maiuscula(escondido(c)) : c.certo ? "Certo" : `Errado. ${c.comentario ?? ""}`.trim(), comentario: lacunas ? c.comentario : undefined, volta: c };
    if (c.volta?.tipo === tipo) return { ...c.volta, comentario: c.volta.comentario };
    const texto = c.tipo === "pergunta" ? (c.volta?.texto ?? frase(`${c.frente.replace(/\?\s*$/, ":")} ${minuscula(c.verso)}`)) : c.texto;
    return tipo === "lacuna" ? { ...base, tipo, texto, some: c.volta?.some ?? [], volta: c } : { ...base, tipo, texto, certo: true, comentario: c.comentario, volta: c };
}

/** Para comparar com o que já existe: pergunta e lacuna viram o mesmo tipo de texto. */
export const assunto = (c) => (c.tipo === "pergunta" ? c.frente : c.texto) ?? "";
/** Os números com medida de um texto, num formato só: "5 (cinco) anos" e "cinco anos" viram "5 ano". */
function quantias(texto) {
    const t = normal(texto).replace(/(\d) (?:[a-z]+ ){1,5}?(?=(?:dia|mes|ano|hora|semana|minuto)s?\b|meses\b)/g, "$1 "), valor = (x) => (/^\d/.test(x) ? x : PRONTOS.get(x));
    return new Set([...t.matchAll(MEDIDAS)].map((m) => [valor(m[1]), m[2].replace(/^mes(?:es)?$/, "mes").replace(/s$/, (s) => (m[2].startsWith("mes") ? s : ""))]).filter(([v]) => v).map(([v, u]) => `${v} ${u}`));
}
const PRONTOS = new Map([...VALORES, ["uma", 1], ["duas", 2], ["catorze", 14], ["vinte e quatro", 24], ["trinta e seis", 36], ["quarenta e oito", 48], ["setenta e duas", 72]].map(([t, v]) => [normal(t), String(v)]));
const MEDIDAS = new RegExp(`\\b(\\d+|${[...PRONTOS.keys()].sort((a, b) => b.length - a.length).join("|")}) (dias?|mes(?:es)?|anos?|horas?|semanas?|minutos?|por cento|%)(?![a-z])`, "g");
/** Um índice das notas da coleção: [{ nid, texto, some, todo }] com o texto limpo da frente; `todo` junta a resposta e a fonte. */
export function criarIndice(notas) {
    const iguais = new Map(), porPalavra = new Map(), sacos = [], inteiros = notas.map((n) => n.todo ?? n.texto);
    notas.forEach((n, i) => {
        const chave = normal(n.texto), saco = new Set(palavras(n.texto));
        if (chave) iguais.set(chave, [...(iguais.get(chave) ?? []), n]);
        sacos.push(saco);
        for (const p of saco) porPalavra.has(p) ? porPalavra.get(p).push(i) : porPalavra.set(p, [i]);
    });
    let tudo = null;
    /**
     * Uma nota que talvez pergunte a mesma coisa com outras palavras: a mesma lei e o mesmo artigo com o mesmo número
     * ou as mesmas palavras; ou, em qualquer lugar, o mesmo número e quase todas as palavras. Null se não houver.
     */
    const talvez = (c, lei) => {
        tudo ??= inteiros.map((t) => { const p = new Set(palavras(t)); return { p, q: quantias(t), n: normal(t), a: new Set([...t.matchAll(/\bart(?:s|igos?)?\b\.?\s*(\d[\d.]*)/gi)].map((m) => m[1].replace(/\D/g, ""))), t: t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase() }; });
        const padrao = padraoDaLei(lei), art = String(c.art ?? "").replace(/-.*|\D/g, ""), resposta = c.tipo === "lacuna" && !c.cada ? escondido(c) : c.tipo === "pergunta" ? c.verso : "", pede = quantias(resposta), alvo = [...new Set(palavras(`${assunto(c)} ${c.tipo === "pergunta" ? c.verso : ""}`))].filter((p) => !/\d/.test(p));
        if (alvo.length < 3) return null;
        let melhor = null;
        tudo.forEach((x, i) => {
            const mesmo = !!padrao && !!art && x.a.has(art) && padrao.test(x.t), numero = [...pede].some((q) => x.q.has(q));
            if (!mesmo && !numero) return;
            const junto = alvo.filter((p) => x.p.has(p)).length / alvo.length, basta = mesmo ? (numero ? 0.15 : 0.34) : 0.5;
            if (junto >= basta && junto + (mesmo ? 1 : 0) > (melhor?.nota ?? 0)) melhor = { nota: junto + (mesmo ? 1 : 0), i };
        });
        return melhor && notas[melhor.i];
    };
    /** A nota igual ou quase igual, ou null. Lacuna diferente no mesmo artigo não é repetida. */
    return Object.assign((c) => {
        const t = assunto(c), mesma = (n) => c.tipo !== "lacuna" || !n.some || normal(n.some) === normal(escondido(c));
        const exata = iguais.get(normal(t))?.find(mesma);
        if (exata) return exata;
        const saco = new Set(palavras(t)), soma = new Map();
        if (saco.size < 4) return null;
        for (const p of saco) for (const i of porPalavra.get(p) ?? []) soma.set(i, (soma.get(i) ?? 0) + 1);
        for (const [i, junto] of soma) if (junto / (saco.size + sacos[i].size - junto) >= 0.86 && mesma(notas[i]) && numeros(t) === numeros(notas[i].texto) && (c.tipo === "julgar") === !!notas[i].julgar) return notas[i];
        return null;
    }, { talvez });
}
const numeros = (t) => (t.match(/\d+/g) ?? []).join(",");
