/*
 * Baralhos em grupo: as contas, sem tela nem motor. Licença: GNU AGPL v3 ou posterior, a mesma do Anki.
 *
 * A lista de um baralho publicado é { v, nome, raiz, tipos: [{ nome, campos }], notas: [[guid, tipo, campos, etiquetas]] },
 * com os campos como o Anki os guarda (separados por \x1f) e as etiquetas separadas por espaço.
 *
 * O que o app lembra de cada nota de um baralho assinado é uma palavra só:
 *   "h"     o resumo do texto que o grupo publicou, igual ao daqui
 *   "h:l"   o mesmo, e o resumo de como ele ficou aqui (o que é perigoso sai na chegada)
 *   "x"     a pessoa apagou; não volta sozinha
 *   "s…"    saiu do grupo e foi pausada pelo app; "t…" saiu, mas já estava pausada
 */
export const SEP = "\u001f";
export const ID = /^[a-z2-7]{20}$/;

/** Um resumo curto do texto (53 bits). Serve para saber se mudou, não para segurança. */
export function resumo(t) {
    let a = 0xdeadbeef, b = 0x41c6ce57;
    for (let i = 0; i < t.length; i++) {
        const c = t.charCodeAt(i);
        a = Math.imul(a ^ c, 2654435761);
        b = Math.imul(b ^ c, 1597334677);
    }
    a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
    b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
    return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}

// --- o link
const semAcento = (t) => String(t).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
export const montarLink = (origem, nome, id) => `${origem}/?grupo=${[semAcento(nome).slice(0, 40).replace(/-$/, ""), id].filter(Boolean).join("-")}`;
/** O id dentro de um link, de uma mensagem com o link no meio ou do código sozinho. Null se não houver. */
export function lerLink(texto) {
    const t = String(texto ?? "").trim(), m = /[?&]grupo=([a-z0-9-]+)/i.exec(t)?.[1] ?? (/^[a-z0-9-]+$/i.test(t) ? t : ""), id = m.toLowerCase().split("-").at(-1);
    return ID.test(id) ? id : null;
}

// --- etiquetas
const SO_MINHAS = new Set(["marked", "leech"]);
export const etiquetas = (t) => String(t ?? "").split(/\s+/).filter(Boolean);
export const etiquetasDoGrupo = (t) => etiquetas(t).filter((x) => !SO_MINHAS.has(x.toLowerCase())).sort().join(" ");
/** As do grupo mais as que a pessoa pôs. */
export function juntarEtiquetas(minhas, doGrupo) {
    const tem = new Map();
    for (const x of [...etiquetas(minhas), ...etiquetas(doGrupo)]) if (!tem.has(x.toLowerCase())) tem.set(x.toLowerCase(), x);
    return [...tem.values()].sort();
}

// --- o que o app lembra de uma nota
export function lerMarca(m) {
    if (!m) return null;
    if (m === "x") return { apagada: true };
    const saiu = /^[st]\./.test(m) ? m[0] : null, [grupo, aqui = grupo] = (saiu ? m.slice(2) : m).split(":");
    return { grupo, aqui, saiu: !!saiu, pausada: saiu === "s" };
}
export const escreverMarca = ({ grupo, aqui, saiu, pausada }) => `${saiu ? (pausada ? "s." : "t.") : ""}${grupo}${aqui && aqui !== grupo ? `:${aqui}` : ""}`;

/**
 * O que muda ao trazer uma versão. `lista` é a do grupo, `marcas` o que o app lembra (vazio ao assinar)
 * e `aqui` um Map de guid para { nid, flds, tags } com as notas da coleção.
 */
export function comparar(lista, marcas, aqui) {
    const r = { novas: [], corrigidas: [], conflitos: [], sairam: [], voltaram: [], etiquetas: 0, minhas: [], iguais: 0, apagadas: 0 }, vistas = new Set();
    for (const nota of lista.notas) {
        const [guid, , flds, tags] = nota, marca = lerMarca(marcas[guid]), local = aqui.get(guid), h = resumo(flds);
        vistas.add(guid);
        if (!local) {
            if (marca) r.apagadas++; // foi apagada aqui de propósito
            else r.novas.push({ guid, nota });
            continue;
        }
        if (marca?.saiu) r.voltaram.push({ guid, nota, local, pausada: marca.pausada });
        const meu = resumo(local.flds), igual = meu === h || meu === marca?.aqui, mudou = !marca || marca.apagada || marca.grupo !== h;
        if (meu !== h && mudou) (igual ? r.corrigidas : r.conflitos).push({ guid, nota, local });
        else if (!igual) r.minhas.push({ guid, nota, local });
        else if (juntarEtiquetas(local.tags, tags).join(" ") !== juntarEtiquetas(local.tags, "").join(" ")) r.etiquetas++;
        else r.iguais++;
    }
    for (const [guid, m] of Object.entries(marcas)) {
        const marca = lerMarca(m), local = aqui.get(guid);
        if (!vistas.has(guid) && local && !marca.apagada && !marca.saiu) r.sairam.push({ guid, local });
    }
    return r;
}
/** Quantas notas de um baralho meu mudaram, entraram ou saíram desde a última publicação. */
export function mudancasDesde(lista, marcas) {
    let q = 0;
    const agora = new Set();
    for (const [guid, , flds, tags] of lista.notas) {
        agora.add(guid);
        if (marcas[guid] !== resumo(`${flds}\n${etiquetasDoGrupo(tags)}`)) q++;
    }
    return q + Object.keys(marcas).filter((g) => !agora.has(g)).length;
}
export const marcasDaLista = (lista) => Object.fromEntries(lista.notas.map(([guid, , flds, tags]) => [guid, resumo(`${flds}\n${etiquetasDoGrupo(tags)}`)]));

// --- o texto de uma nota
const entidades = { nbsp: " ", lt: "<", gt: ">", quot: '"', "#39": "'", amp: "&" };
/** Só o que se lê, numa linha: sem etiquetas HTML, lacunas nem sons. */
export const textoLimpo = (t) => String(t ?? "").replace(/<(script|style)[\s\S]*?(<\/\1>|$)/gi, "").replace(/<br\s*\/?>|<\/(?:p|div|li|tr|h\d)>/gi, " ").replace(/<img\b[^>]*>/gi, " ").replace(/<[^>]*>/g, "").replace(/\[sound:[^\]]*\]/g, " ")
    .replace(/&(nbsp|lt|gt|quot|#39|amp);/g, (_, x) => entidades[x]).replace(/\{\{c\d+::([\s\S]*?)(?:::[^{}]*?)?\}\}/g, "$1").replace(/\s+/g, " ").trim();
/** Os campos que se mostram: { principal, resposta, fonte, outros } (o texto inteiro do artigo fica de fora). */
export function partesDaNota(flds, campos = []) {
    const f = String(flds).split(SEP), t = f.map(textoLimpo), achar = (nome) => campos.findIndex((c) => c.toLowerCase() === nome), fonte = achar("fonte"), artigo = achar("artigo"), furada = /\{\{c\d+::/.test(f[0]);
    const oclusao = /image-occlusion:/.test(f[0]), resto = t.map((x, i) => i).filter((i) => i > 0 && i !== fonte && i !== artigo && t[i]);
    const resposta = furada ? -1 : resto[0] ?? -1;
    return {
        principal: oclusao ? (fonte > 0 && t[fonte]) || t[2] || "Imagem com partes escondidas" : t[0] || (/<img/i.test(f[0]) ? "Imagem" : "Sem texto"),
        resposta: resposta < 0 || oclusao ? "" : t[resposta], fonte: fonte > 0 ? t[fonte] : "", outros: oclusao ? "" : resto.filter((i) => i !== resposta).map((i) => t[i]).join(" "), artigo: artigo > 0 ? t[artigo] : "", imagem: /<img/i.test(flds),
    };
}

/** As diferenças entre dois textos, palavra por palavra: [{ t, k }] com k 0 (igual), -1 (saiu) ou 1 (entrou). */
export function diferencas(antes, depois) {
    const a = antes.split(/\s+/).filter(Boolean), b = depois.split(/\s+/).filter(Boolean);
    let i = 0, fa = a.length, fb = b.length;
    while (i < fa && i < fb && a[i] === b[i]) i++;
    while (fa > i && fb > i && a[fa - 1] === b[fb - 1]) { fa--; fb--; }
    const ma = a.slice(i, fa), mb = b.slice(i, fb), passos = [];
    if (ma.length * mb.length > 160_000 || !ma.length || !mb.length) passos.push(...ma.map((t) => [t, -1]), ...mb.map((t) => [t, 1]));
    else {
        const L = Array.from({ length: ma.length + 1 }, () => new Uint16Array(mb.length + 1));
        for (let x = ma.length - 1; x >= 0; x--) for (let y = mb.length - 1; y >= 0; y--) L[x][y] = ma[x] === mb[y] ? L[x + 1][y + 1] + 1 : Math.max(L[x + 1][y], L[x][y + 1]);
        let x = 0, y = 0;
        while (x < ma.length || y < mb.length) {
            if (x < ma.length && y < mb.length && ma[x] === mb[y]) { passos.push([ma[x], 0]); x++; y++; }
            else if (y >= mb.length || (x < ma.length && L[x + 1][y] >= L[x][y + 1])) passos.push([ma[x++], -1]);
            else passos.push([mb[y++], 1]);
        }
    }
    const juntos = [];
    for (const [t, k] of [...a.slice(0, i).map((x) => [x, 0]), ...agrupar(passos), ...a.slice(fa).map((x) => [x, 0])]) {
        if (juntos.at(-1)?.k === k) juntos.at(-1).t += ` ${t}`;
        else juntos.push({ t, k });
    }
    return juntos;
}
/** Uma palavra curta igual no meio de duas trocas ("30 dias úteis" / "15 dias corridos") atrapalha mais do que ajuda. */
function agrupar(passos) {
    const saida = [];
    let menos = [], mais = [], ponte = [];
    const soltar = () => { saida.push(...menos.map((t) => [t, -1]), ...mais.map((t) => [t, 1])); menos = []; mais = []; };
    for (const [t, k] of passos) {
        if (k === 0) { ponte.push(t); continue; }
        if (ponte.length) {
            if (ponte.length === 1 && ponte[0].length <= 3 && (menos.length || mais.length)) { menos.push(...ponte); mais.push(...ponte); }
            else { soltar(); saida.push(...ponte.map((x) => [x, 0])); }
            ponte = [];
        }
        (k < 0 ? menos : mais).push(t);
    }
    soltar();
    return [...saida, ...ponte.map((x) => [x, 0])];
}

/** Confere o que veio da internet antes de usar. */
export function listaValida(l) {
    const texto = (x) => typeof x === "string";
    return !!l && l.v === 1 && texto(l.nome) && texto(l.raiz) && Array.isArray(l.tipos) && l.tipos.every((t) => texto(t?.nome) && Array.isArray(t.campos) && t.campos.every(texto))
        && Array.isArray(l.notas) && l.notas.length > 0 && l.notas.every((x) => Array.isArray(x) && texto(x[0]) && x[0].length > 0 && Number.isInteger(x[1]) && !!l.tipos[x[1]] && texto(x[2]) && texto(x[3]))
        && new Set(l.notas.map((x) => x[0])).size === l.notas.length;
}
/** Um nome de baralho que ainda não existe aqui. `usados` tem os nomes em minúsculas. */
export function nomeLivre(nome, autor, usados) {
    const base = nome.replace(/::+/g, " ").replace(/["\u001f]/g, "").replace(/\s+/g, " ").trim() || "Deck do grupo", quem = autor.replace(/::+/g, " ").replace(/["\u001f]/g, "").trim(), com = quem ? `${base} (${quem})` : `${base} (grupo)`;
    for (const x of [base, com]) if (!usados.has(x.toLowerCase())) return x;
    for (let i = 2; ; i++) if (!usados.has(`${com} ${i}`.toLowerCase())) return `${com} ${i}`;
}
