/*
 * Treino: transforma cartões em perguntas de jogo. Só texto: nada aqui lê ou muda a coleção.
 * Licença: GNU AGPL v3 ou posterior, a mesma do Anki.
 *
 * Um cartão pronto para jogar: { cid, nid, materia, topicos, visto, pergunta, resposta, imgP, imgR, opcoes? }.
 * `pergunta` e `resposta` são texto puro; `imgP` e `imgR`, o nome do arquivo de imagem.
 */
const VAZIAS = new Set("a o as os um uma uns umas de do da dos das e ou em no na nos nas por pelo pela pelos pelas para com sem que se ao aos à às é são foi foram ser qual quais quem quando como onde porque quanto quantos sua seu suas seus isso isto ele ela eles elas entre sobre mais menos muito não sim há tem têm pode podem deve devem segundo cada já só também até lhe esse essa este esta".split(" ").map(normal));
const ABREVIADAS = /(?:^|[\s("])(?:art|arts|inc|incs|n|nº|ex|p|pp|par|dr|dra|prof|profa|cf|v|vs|op|cit|al|séc|min|rel|obs|fls|sr|sra|cap|ed|vol|[a-z])$/i;

export function normal(t) {
    return String(t).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9%]+/g, " ").trim();
}
/** As palavras que dizem do que o texto trata, sem plural nem gênero ("públicos" e "pública" contam como iguais). */
export const palavras = (t) => normal(t).split(" ").filter((p) => p && !VAZIAS.has(p) && (p.length > 2 || /\d/.test(p))).map((p) => (p.length > 4 ? p.replace(/(oes|aes|ao)$/, "").replace(/s$/, "").replace(/[aeo]$/, "") : p));
/** Palavras de qualquer pergunta: dizem o que se quer saber, e não sobre o quê. */
const DO_ENUNCIADO = new Set(palavras("relevância importância sentido característica principal conceito definição diferença diferencia exemplo classificação função papel significado significa consequência requisito espécie tipo natureza objetivo finalidade fundamento origem critério elemento aspecto ponto teoria princípio norma regra lei direito dois duas três quatro cinco seis sete oito dez primeiro primeira segunda consiste refere define explica cite caracteriza diz acontece serve pode possível exige garante implica citado previsto prevista art"));
const maiuscula = (t) => t.replace(/^(["“(]?)(\p{L})/u, (_, a, l) => a + l.toUpperCase());
const semPonto = (t) => t.replace(/[\s.;:,]+$/, "");

/** A primeira frase, sem cortar em "art. 5º" nem em "Ex.:". Longa demais, para na última pausa que couber. */
export function primeiraFrase(texto, limite = 140) {
    const t = texto.split("\n").map((x) => x.replace(/^\s*(R|Resposta)\s*[:.]\s+/i, "").trim()).filter(Boolean)[0] ?? "";
    let fim = t.length;
    for (const m of t.matchAll(/[.!?](?=\s|$)/g)) {
        if (m[0] === "." && (ABREVIADAS.test(t.slice(0, m.index)) || /^\.\s+[a-z\d]/.test(t.slice(m.index)))) continue;
        fim = m.index + 1;
        break;
    }
    const frase = t.slice(0, fim);
    if (frase.length <= limite) return frase;
    const parte = frase.slice(0, limite), pausa = Math.max(parte.lastIndexOf(", "), parte.lastIndexOf("; "), parte.lastIndexOf(": "), parte.lastIndexOf(" ("));
    return `${semPonto(parte.slice(0, pausa > 40 ? pausa : parte.lastIndexOf(" ")))}…`;
}

/** "A origem do Direito Administrativo se deu na França." vira "Na França.": repetir a pergunta entregaria a certa. */
export function semRepetir(resposta, pergunta) {
    const m = /^(.{6,110}?)\s(é que|foi que|significa que|significam que|consiste em|consistem em|se deu|se dá|é|são|foi|foram|significa|está|estão)\s+(?=\S{2,}|[aoeà]\s)/i.exec(resposta);
    // na comparação, o começo diz de qual dos dois a resposta fala
    if (!m || /diferen|distin|distingu|compar|versus| x /i.test(pergunta) || /(não|nunca|nem|também|só|que)$/i.test(m[1]) || /[.;:?!]/.test(m[1])) return resposta;
    const antes = palavras(m[1]), tema = new Set(palavras(pergunta));
    const resto = resposta.slice(m[0].length);
    if (!antes.length || antes.filter((p) => tema.has(p)).length / antes.length < 0.75 || palavras(resto).length < 1) return resposta;
    return maiuscula(resto);
}
/** O que aparece no jogo; o verso inteiro só depois de responder. */
export const curta = (c, limite) => primeiraFrase(semRepetir(c.resposta, c.pergunta), limite);

const OPOSTOS = { sim: "Não", nao: "Sim", certo: "Errado", errado: "Certo", certa: "Errada", errada: "Certa", verdadeiro: "Falso", falso: "Verdadeiro", verdadeira: "Falsa", falsa: "Verdadeira", correto: "Incorreto", incorreto: "Correto", correta: "Incorreta", incorreta: "Correta" };
const VALE = new Set(["sim", "certo", "certa", "verdadeiro", "verdadeira", "correto", "correta"]);
const PEDE_JULGAR = /^\s*(?:\(?(?:certo ou errado|verdadeiro ou falso|c ou e|v ou f|julgue(?: o item| a afirmação| a assertiva)?)\)?)\s*[:.?–—-]*\s*/i;
/** Cartão que já é de julgar: "Certo ou errado: ..." ou pergunta que se responde com sim ou não. */
export function deJulgar(c) {
    const m = /^(sim|n[ãa]o|cert[oa]|errad[oa]|verdadeir[oa]|fals[oa]|corret[oa]|incorret[oa])(?=\s*(?:[.,:;!–—-]|\n|$))/i.exec(c.resposta);
    if (!m || c.imgR) return null;
    const palavra = normal(m[1]), afirma = PEDE_JULGAR.test(c.pergunta) && palavra !== "sim" && palavra !== "nao";
    const porque = maiuscula(c.resposta.slice(m[0].length).replace(/^[\s.,:;!–—-]+/, ""));
    return { afirma, vale: VALE.has(palavra), dito: `${maiuscula(m[1].toLowerCase())}.`, oposto: `${OPOSTOS[palavra]}.`, porque, pergunta: afirma ? maiuscula(c.pergunta.replace(PEDE_JULGAR, "")) : c.pergunta };
}

/** "...define a forma de governo ou a forma de Estado?": a errada mais honesta é a outra que a pergunta oferece. */
export function outraDaPergunta(pergunta, certa) {
    const m = /(?:^|[.:;?]\s)([^.:;?]*)\sou\s([^?.;]{2,70})\?/i.exec(pergunta);
    if (!m) return null;
    const alvo = palavras(certa.replace(/\([^)]*\)/g, ""));
    if (!alvo.length || alvo.length > 5) return null;
    const antes = m[1].trim().split(/\s+/), depois = m[2].trim().split(/\s+/), k = semPonto(certa.replace(/\([^)]*\)/g, "")).trim().split(/\s+/).length;
    const igual = antes.map(normal).lastIndexOf(normal(depois[0]));
    const paralelas = igual >= 0 && antes.length - igual <= 7;
    const x = paralelas ? antes.slice(igual) : antes.slice(-k), y = paralelas ? depois : depois.slice(0, k);
    const tem = (lado) => { const s = new Set(palavras(lado.join(" "))); return alvo.every((p) => s.has(p)); };
    const ex = tem(x), ey = tem(y);
    if (ex === ey) return null;
    const outra = (ex ? y : x).join(" ").replace(/,$/, "");
    return palavras(outra).length ? `${maiuscula(outra)}.` : null;
}

const NUMEROS = { dia: [5, 8, 10, 15, 20, 30, 45, 60, 90, 120, 180], mes: [2, 3, 4, 6, 12, 18, 24], ano: [1, 2, 3, 4, 5, 8, 10, 15, 20], hora: [12, 24, 48, 72], "%": [5, 10, 15, 20, 25, 30, 50] };
const POR_EXTENSO = { 1: "um", 2: "dois", 3: "três", 4: "quatro", 5: "cinco", 6: "seis", 8: "oito", 10: "dez", 12: "doze", 15: "quinze", 20: "vinte", 30: "trinta", 60: "sessenta", 90: "noventa" };
const TROCAS = [["maioria absoluta", "maioria simples"], ["ex tunc", "ex nunc"], ["vinculado", "discricionário"], ["vinculada", "discricionária"], ["responsabilidade objetiva", "responsabilidade subjetiva"], ["dois terços", "três quintos"], ["2/3", "3/5"]];
/** A resposta certa com o prazo ou o termo trocado, como a banca faz. Só quando a troca com certeza a torna errada. */
export function trocada(certa, pergunta, sorte = Math.random) {
    const fora = certa.replace(/\([^)]*\)/g, (x) => " ".repeat(x.length)); // o que está entre parênteses é a fonte
    const m = /(?<![\d.,/º])(\d{1,3}|um|dois|três|quatro|cinco|seis|oito|dez|doze|quinze|vinte|trinta|sessenta|noventa)(\s?%|\s+(?:dias?|m[êe]s(?:es)?|anos?|horas?))(?![\p{L}])/iu.exec(fora);
    if (m) {
        const unidade = normal(m[2]).replace(/^(dia|ano|hora)s$/, "$1").replace(/^mes(es)?$/, "mes") || "%", extenso = !/\d/.test(m[1]);
        const vale = extenso ? Number(Object.keys(POR_EXTENSO).find((k) => normal(POR_EXTENSO[k]) === normal(m[1]))) : Number(m[1]);
        const dita = new Set(`${certa} ${pergunta}`.match(/\d+/g) ?? []);
        const perto = NUMEROS[unidade].filter((v) => v !== vale && !dita.has(String(v)) && (!extenso || POR_EXTENSO[v])).sort((a, b) => Math.abs(Math.log(a / vale)) - Math.abs(Math.log(b / vale))).slice(0, 3);
        if (perto.length) {
            const v = perto[Math.floor(sorte() * perto.length)], nome = unidade === "%" ? m[2] : ` ${{ dia: "dia", mes: v === 1 ? "mês" : "mes", ano: "ano", hora: "hora" }[unidade]}${v === 1 ? "" : unidade === "mes" ? "es" : "s"}`;
            return certa.slice(0, m.index) + (extenso ? (/^\p{Lu}/u.test(m[1]) ? maiuscula(POR_EXTENSO[v]) : POR_EXTENSO[v]) : v) + nome + certa.slice(m.index + m[0].length);
        }
    }
    for (const par of TROCAS) {
        const achados = par.map((t) => [...fora.matchAll(new RegExp(`(?<![\\p{L}\\d])${t}(?!\\p{L})`, "giu"))]);
        const i = achados.findIndex((a) => a.length === 1);
        if (i < 0 || achados[1 - i].length) continue;
        const [a] = achados[i], novo = par[1 - i];
        return certa.slice(0, a.index) + (/^\p{Lu}/u.test(a[0]) ? maiuscula(novo) : novo) + certa.slice(a.index + a[0].length);
    }
    return null;
}

const tipoDe = (p) => /(?:^|[\s:,.?])(o que|qual|quais|quem|quando|como|onde|por que|quant[oa]s?)\s/i.exec(p)?.[1].toLowerCase().replace("quais", "qual") ?? "outra";
/** O que se pergunta: "Qual princípio veda...?" pede um princípio. */
const nucleoDe = (p) => { const m = /(?:^|[\s:,.?])(?:qual|quais|que)\s+(?:(?:é|são|foi|foram|era|o|a|os|as)\s+)*(\p{L}{3,})/iu.exec(p); return m ? normal(m[1]).replace(/s$/, "") : ""; };
/** Resposta que é uma quantidade ("360 dias, contados..."): entre textos, ela se elimina na hora. */
const quantia = (t) => /^(?:em |ate |no prazo de |cerca de )?(?:\d+|um|dois|tres|quatro|cinco|seis|oito|dez|doze|quinze|vinte|trinta|sessenta|noventa) ?(?:%|dias?|mes(?:es)?|anos?|horas?)/.test(normal(t));
/** Resposta que é uma norma ("A Lei nº 8.429/1992.", "No art. 34, VII."): só confunde com outra norma. */
const norma = (t) => /^(?:n?[ao]s? )?(?:lei|leis|decreto|emenda|sumula|art|arts|artigo|artigos|cf|ec|lc|constituicao (?:federal )?de|\d+)\b/.test(normal(t));
/** Numa matéria com menos cartões que isto, ela inteira conta como um assunto só. */
const MATERIA_PEQUENA = 60;
const comum = (a, b) => { let q = 0; for (const p of a) if (b.has(p)) q++; return q; };
/** Prepara os cartões uma vez: textos curtos, palavras e o peso de cada uma (rara vale mais). */
export function preparar(cartoes) {
    const vezes = new Map();
    const lista = cartoes.map((c) => {
        const julgar = c.opcoes ? null : deJulgar(c), frase = julgar ? "" : c.imgR && !c.resposta ? "" : curta(c);
        const pp = new Set(palavras(c.pergunta)), pr = new Set(palavras(frase));
        for (const p of new Set([...pp, ...pr])) vezes.set(p, (vezes.get(p) ?? 0) + 1);
        return { ...c, julgar, frase, chave: normal(frase) || c.imgR || "", pp, pr, tipo: tipoDe(c.pergunta), nucleo: nucleoDe(c.pergunta), quantia: quantia(frase), lei: norma(frase), eco: comum(pr, pp) };
    });
    const peso = (p) => Math.log(1 + lista.length / (vezes.get(p) ?? 1));
    // a palavra mais rara da pergunta diz do que ela trata ("flexível", em "Constituição flexível"); a que está em muitos cartões não diz ("Súmula 331")
    const poucos = Math.max(6, lista.length * 0.04);
    for (const c of lista) c.rara = [...c.pp].filter((p) => !DO_ENUNCIADO.has(p) && !/^\d/.test(p) && vezes.get(p) <= poucos).reduce((a, p) => (a === null || peso(p) > peso(a) ? p : a), null);
    for (const c of lista) c.norma = Math.sqrt([...c.pp].reduce((t, p) => t + peso(p) ** 2, 0)) || 1;
    const porMateria = new Map();
    for (const c of lista) porMateria.set(c.materia, (porMateria.get(c.materia) ?? 0) + 1);
    return { lista, peso, porMateria, soltas: new Map() };
}
const parecidas = (a, b, peso) => [...a.pp].reduce((t, p) => t + (b.pp.has(p) ? peso(p) ** 2 : 0), 0) / (a.norma * b.norma);

/** As erradas possíveis de um cartão: [nota, cartão, eco, longe]. Veja as regras em `erradas`. */
function possiveis(c, { lista, peso }, quantas, sorte) {
    const notas = [], tema = [...c.pp].reduce((t, p) => t + peso(p), 0) || 1, inicio = normal(c.frase).split(" ")[0];
    for (const o of lista) {
        if (o.cid === c.cid || o.nid === c.nid || o.julgar || o.opcoes || !o.chave || o.chave === c.chave || !!o.frase !== !!c.frase) continue;
        const sim = parecidas(c, o, peso), junto = comum(o.pr, c.pr), menor = Math.min(o.pr.size, c.pr.size) || 1, eco = comum(o.pr, c.pp);
        const falaDoTema = [...c.pp].reduce((t, p) => t + (o.pr.has(p) ? peso(p) : 0), 0) / tema;
        if (sim > 0.6 || junto / menor > 0.6 || falaDoTema > 0.45 || (c.pp.size > 1 && c.rara && (o.pp.has(c.rara) || o.pr.has(c.rara)))) continue;
        const pede = c.nucleo && o.nucleo === c.nucleo;
        const longe = !!c.frase && !eco && (o.materia !== c.materia || sim < (quantas === 1 ? 0.22 : pede ? 0.05 : 0.12));
        if (longe && o.materia !== c.materia) continue;
        const tamanho = Math.abs(Math.log((o.frase.length + 12) / (c.frase.length + 12)));
        notas.push([(longe ? -6 : 0) + 3.5 * sim + (o.frase.toLowerCase().startsWith(`${inicio} `) ? 0.4 : 0) + (o.tipo === c.tipo ? 0.9 : 0) + (pede ? 0.9 : 0) - (o.quantia !== c.quantia ? 2 : 0) - (o.lei !== c.lei ? 1.5 : 0) + (o.materia === c.materia ? 0.8 : 0) + (c.topicos?.some((t) => o.topicos?.includes(t)) ? 0.8 : 0) + 0.2 * Math.min(eco, 2) - 2.4 * tamanho + sorte() * 0.5, o, eco, longe]);
    }
    return notas;
}
/**
 * A matéria inteira conta como um assunto só? Sim nas pequenas e naquelas em que os cartões não têm palavras em comum
 * (vocabulário, súmulas): ali nenhuma errada parece próxima, e qualquer uma da matéria serve. Medido em até 30 cartões.
 */
function umAssuntoSo(materia, base1) {
    if (base1.porMateria.get(materia) < MATERIA_PEQUENA) return true;
    if (!base1.soltas.has(materia)) {
        const daqui = base1.lista.filter((c) => c.materia === materia && c.frase && !c.julgar && !c.opcoes), passo = Math.max(1, Math.floor(daqui.length / 30));
        const amostra = daqui.filter((_, i) => i % passo === 0).slice(0, 30), sem = amostra.filter((c) => possiveis(c, base1, 3, () => 0).filter((x) => !x[3]).length < 3);
        base1.soltas.set(materia, sem.length > amostra.length / 2);
    }
    return base1.soltas.get(materia);
}

/**
 * Respostas de outros cartões que confundem: mesmo assunto, mesmo tipo de pergunta e tamanho próximo.
 * Fica de fora o que também poderia estar certo (pergunta ou resposta quase igual, ou cartão que trata do mesmo
 * termo perguntado) e o que é de outro assunto: nem a resposta nem a pergunta dele têm a ver com esta. Sozinha,
 * no "certo ou errado", a errada precisa estar mais perto ainda. O que está longe só serve quando a matéria é um assunto só.
 * `eco` é quantas palavras da pergunta a resposta repete: se só a certa repetisse, ela se entregaria.
 */
export function erradas(c, base1, quantas, sorte = Math.random) {
    const todas = possiveis(c, base1, quantas, sorte), notas = todas.some((x) => x[3]) && !umAssuntoSo(c.materia, base1) ? todas.filter((x) => !x[3]) : todas;
    notas.sort((a, b) => b[0] - a[0]);
    const escolhidas = [];
    const pegar = (serve, ate) => {
        for (const [, o, eco] of notas) {
            if (escolhidas.length >= ate) break;
            if (!serve(eco) || escolhidas.some((e) => comum(e.pr, o.pr) / (Math.min(e.pr.size, o.pr.size) || 1) > 0.6 || e.chave === o.chave)) continue;
            escolhidas.push(o);
        }
    };
    if (c.eco) pegar((eco) => eco >= c.eco, Math.ceil(quantas / 2));
    pegar(() => true, quantas);
    return escolhidas.map((o) => ({ t: o.frase, i: o.frase ? undefined : o.imgR }));
}

const completa = (c) => ({ t: c.inteiro ?? c.resposta, i: c.imgR });
/** Mesma cara para todas as opções: maiúscula no começo e ponto final em todas ou em nenhuma. Senão, a diferente se entrega. */
function igualar(opcoes) {
    const textos = opcoes.filter((o) => o.t), semPonto = textos.some((o) => !/[.…!?]$/.test(o.t));
    return opcoes.map((o) => (o.t ? { ...o, t: (o.t[0].toUpperCase() + o.t.slice(1)).replace(semPonto ? /\.$/ : /$^/, "") } : o));
}
const base = (c, pergunta = c.pergunta) => ({ cid: c.cid, materia: c.materia, pergunta, img: c.imgP });
/** Uma questão de certo ou errado: { ..., diz?, vale, certa, porque }. `diz` é a resposta mostrada; sem ela, julga-se a própria pergunta. */
export function questaoDeJulgar(c, base1, vale, sorte = Math.random) {
    const j = c.julgar;
    if (j) {
        const q = { ...base(c, j.pergunta), porque: { t: j.porque }, resto: true }; // o porquê já vem sem o "Não."
        if (j.afirma) return { ...q, vale: j.vale, certa: { t: j.dito } };
        return { ...q, diz: { t: vale ? j.dito : j.oposto }, vale, certa: { t: j.dito } };
    }
    const certa = { t: c.frase, i: c.frase ? undefined : c.imgR };
    const outra = vale ? null : c.frase && (outraDaPergunta(c.pergunta, c.frase) ?? trocada(c.frase, c.pergunta, sorte));
    const diz = vale ? certa : outra ? { t: outra } : erradas(c, base1, 1, sorte)[0];
    return diz ? { ...base(c), diz, vale, certa, porque: completa(c) } : null;
}
/** Uma questão de quatro opções: { ..., opcoes, certa: índice, porque }. Null se não houver três erradas. */
export function questaoDeOpcoes(c, base1, sorte = Math.random) {
    if (c.opcoes) {
        const ordem = embaralhar(c.opcoes.map((t, i) => [t, i]), sorte);
        return { ...base(c), opcoes: ordem.map(([t]) => ({ t })), certa: ordem.findIndex(([, i]) => i === c.correta), porque: completa(c) };
    }
    if (c.julgar || !c.chave) return null;
    const certa = { t: c.frase, i: c.frase ? undefined : c.imgR };
    const pronta = c.frase && (outraDaPergunta(c.pergunta, c.frase) ?? trocada(c.frase, c.pergunta, sorte));
    const outras = [...(pronta ? [{ t: pronta }] : []), ...erradas(c, base1, 3, sorte)].slice(0, 3);
    if (outras.length < 3) return null;
    const opcoes = embaralhar([certa, ...outras], sorte);
    return { ...base(c), opcoes: igualar(opcoes), certa: opcoes.indexOf(certa), porque: completa(c) };
}

export function embaralhar(lista, sorte = Math.random) {
    const v = [...lista];
    for (let i = v.length - 1; i > 0; i--) {
        const j = Math.floor(sorte() * (i + 1));
        [v[i], v[j]] = [v[j], v[i]];
    }
    return v;
}
/** Sorteia dando mais chance ao que a pessoa já viu e deixando para o fim o que acabou de cair. Uma vez cada nota. */
export function sortear(lista, recentes, sorte = Math.random) {
    const notas = new Set();
    return lista.map((c) => [sorte() ** (1 / (c.visto ? 3 : 1)) - (recentes?.has(c.cid) ? 1 : 0), c]).sort((a, b) => b[0] - a[0]).map(([, c]) => c).filter((c) => !notas.has(c.nid) && notas.add(c.nid));
}
/** Monta a rodada. `formato`: "julgar", "opcoes" ou "misto" (quatro opções; os de julgar, como são). */
export function montarQuestoes(cartoes, base1, { quantas, formato, recentes, sorte = Math.random }) {
    let ordem = sortear(cartoes, recentes, sorte);
    if (formato === "julgar") ordem = [...ordem.filter((c) => c.julgar).slice(0, Math.ceil(quantas / 2)), ...ordem.filter((c) => !c.julgar), ...ordem.filter((c) => c.julgar).slice(Math.ceil(quantas / 2))];
    const feitas = [], semErrada = [];
    let certas = 0;
    for (const c of ordem) {
        if (feitas.length === quantas) break;
        const vale = certas === feitas.length - certas ? sorte() < 0.5 : certas < feitas.length - certas;
        const q = formato === "julgar" ? questaoDeJulgar(c, base1, vale, sorte) : questaoDeOpcoes(c, base1, sorte) ?? (formato === "misto" ? questaoDeJulgar(c, base1, vale, sorte) : null);
        if (!q) {
            if (!vale && formato !== "opcoes") semErrada.push(c);
            continue;
        }
        if (q.vale) certas++;
        feitas.push(q);
    }
    // sem uma errada do mesmo assunto, o cartão só entra como certo, e só se a rodada não encheu
    for (const c of semErrada) {
        const q = feitas.length < quantas && questaoDeJulgar(c, base1, true, sorte);
        if (q) feitas.push(q);
    }
    return embaralhar(feitas, sorte);
}

/** Pares do Combinar: textos que cabem numa peça e que não se confundem uns com os outros. */
export function montarPares({ lista, peso }, cartoes, { quantos = 6, recentes, sorte = Math.random } = {}) {
    const cabe = (c, limite) => !c.julgar && !c.opcoes && c.chave && (c.pergunta || c.imgP) && c.pergunta.length <= limite && c.frase.length <= limite;
    const ids = new Set(cartoes.map((c) => c.cid)), aqui = lista.filter((c) => ids.has(c.cid));
    let bons = [];
    for (const limite of [60, 80, 110, 160]) if ((bons = aqui.filter((c) => cabe(c, limite))).length >= quantos * 4) break;
    const pares = [];
    for (const c of sortear(bons, recentes, sorte)) {
        if (pares.some((p) => p.chave === c.chave || normal(p.pergunta) === normal(c.pergunta) && !c.imgP || parecidas(p, c, peso) > 0.5 || comum(p.pr, c.pr) / (Math.min(p.pr.size, c.pr.size) || 1) > 0.6)) continue;
        pares.push(c);
        if (pares.length === quantos) break;
    }
    return pares.map((c) => ({ cid: c.cid, materia: c.materia, a: { t: c.pergunta, i: c.imgP }, b: { t: c.frase, i: c.frase ? undefined : c.imgR }, porque: completa(c) }));
}
