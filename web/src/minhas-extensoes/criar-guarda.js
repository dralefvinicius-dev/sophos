/*
 * Criar rápido: o que é gravado. Licença: GNU AGPL v3 ou posterior, a mesma do Anki.
 *
 * Os cartões entram pelo motor do Anki, como os do editor, em dois tipos de nota com os campos
 * "Fonte" e "Artigo". O texto da lei fica no próprio cartão: vai na cópia, na sincronização e
 * funciona sem internet. Os rascunhos ficam só neste aparelho até a pessoa aprovar.
 */
import { StockNotetype_Kind, StockNotetype_OriginalStockKind } from "@generated/anki/notetypes_pb";

import { criarIndice, escondido, pedacos } from "./criar-sugestoes.js";

const quieto = { alertOnError: false };
export const LACUNA = "Sophos: Lacuna", PERGUNTA = "Sophos: Pergunta";
const CAMPOS = { [LACUNA]: ["Texto", "Comentário", "Fonte", "Artigo"], [PERGUNTA]: ["Pergunta", "Resposta", "Comentário", "Fonte", "Artigo"] };
const CASA = "case when c.odid then c.odid else c.did end";
const PRIMEIRO = "case when instr(n.flds, char(31)) then substr(n.flds, 1, instr(n.flds, char(31))-1) else n.flds end";
const JULGUE = '<div class="sophos-ce">Certo ou errado?</div>';

export const semTags = (t) => String(t).replace(/<br\s*\/?>|<\/(?:p|div|li)>/gi, "\n").replace(/<(script|style)[\s\S]*?<\/\1>/gi, "").replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&");
export const comTags = (t) => String(t ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\{\{/g, "{ {").replace(/\}\}/g, "} }").replace(/\n/g, "<br>");
export const dataFalada = (iso) => iso.split("-").reverse().join("/");
export const apelido = (t) => String(t).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "texto";
const etiqueta = (t) => String(t).trim().replace(/::+/g, " ").replace(/[\s"“”]+/g, "_").replace(/^_+|_+$/g, "");

/** O texto da lacuna com as marcas do Anki. Com `cada`, cada parte escondida é um cartão. */
export function emLacuna(c) {
    let n = 0;
    return pedacos(c.texto, c.some).map((p) => (p.some ? `{{c${c.cada ? ++n : 1}::${comTags(p.t).replace(/::/g, ": :")}${c.dica && !c.cada ? `::${comTags(c.dica).replace(/::/g, ": :")}` : ""}}}` : comTags(p.t))).join("");
}
/** O caminho de volta: o rascunho de um campo gravado por aqui, ou null se a pessoa mudou o formato no editor do Anki. */
export function deLacuna(html) {
    if (/<(?!br\s*\/?>)[^>]+>/i.test(html)) return null;
    const some = [], numeros = [];
    let texto = "", fim = 0, dica;
    const crua = semTags(html).replace(/\n/g, " ");
    for (const m of crua.matchAll(/\{\{c(\d+)::([\s\S]*?)(?:::([\s\S]*?))?\}\}/g)) {
        texto += crua.slice(fim, m.index);
        const de = texto.length;
        texto += m[2];
        some.push([de, texto.length]);
        numeros.push(m[1]);
        dica ??= m[3];
        fim = m.index + m[0].length;
    }
    texto += crua.slice(fim);
    if (!some.length || /\{\{|\}\}/.test(texto)) return null;
    const diferentes = new Set(numeros).size, cada = diferentes > 1;
    if (cada && diferentes !== numeros.length) return null;
    const palavras = [...texto.matchAll(/\S+/g)].map((m) => [m.index, m.index + m[0].length]);
    return { tipo: "lacuna", texto, some: palavras.flatMap(([a, b], i) => (some.some(([x, y]) => a < y && b > x) ? [i] : [])), ...(cada ? { cada } : {}), ...(dica ? { dica } : {}) };
}
export function dePergunta(frente, verso) {
    if (frente.startsWith(JULGUE)) return /<(?!br\s*\/?>)/i.test(frente.slice(JULGUE.length)) ? null : { tipo: "julgar", texto: semTags(frente.slice(JULGUE.length)), certo: /^\s*certo/i.test(semTags(verso)) };
    return /<(?!br\s*\/?>)/i.test(frente + verso) ? null : { tipo: "pergunta", frente: semTags(frente), verso: semTags(verso) };
}
/** O artigo como vai no campo: cada peça num parágrafo, com o endereço dela. */
export function emArtigo({ chave, titulo, consulta, pecas }) {
    return `<div data-chave="${comTags(chave)}" data-titulo="${comTags(titulo).replace(/"/g, "&quot;")}" data-consulta="${consulta ?? ""}">${pecas.map((p) => `<p data-d="${comTags(p.disp).replace(/"/g, "&quot;")}">${comTags(`${p.inicio ? `${p.inicio} ` : ""}${p.texto}`)}</p>`).join("")}</div>`;
}
export function deArtigo(html) {
    const topo = /<div data-chave="([^"]*)" data-titulo="([^"]*)" data-consulta="([^"]*)">/.exec(html ?? "");
    if (!topo) return null;
    return { chave: semTags(topo[1]), titulo: semTags(topo[2]), consulta: topo[3], pecas: [...html.matchAll(/<p data-d="([^"]*)">([\s\S]*?)<\/p>/g)].map((m) => ({ disp: semTags(m[1]), texto: semTags(m[2]) })) };
}

const ESTILO = `
.sophos-ce { font-size: .7em; opacity: .7; margin-bottom: .6em; }
.cloze { font-weight: bold; color: #855700; } .nightMode .cloze { color: #FFD60A; }
.sophos-nota { font-size: .8em; margin-top: 1em; }
.sophos-fonte { font-size: .7em; opacity: .75; margin-top: 1.2em; }
.sophos-artigo { font-size: .7em; text-align: left; margin-top: .6em; }
`;
const VERSO = '{{#Comentário}}<div class="sophos-nota">{{Comentário}}</div>{{/Comentário}}\n{{#Fonte}}<div class="sophos-fonte">{{Fonte}}</div>{{/Fonte}}\n{{#Artigo}}<details class="sophos-artigo"><summary>Ver o texto da lei</summary>{{Artigo}}</details>{{/Artigo}}';

export function criarGuarda({ api }) {
    const { backend, db } = api;
    const texto = (b) => JSON.parse(new TextDecoder().decode(b)), bytes = (x) => new TextEncoder().encode(JSON.stringify(x));
    const lerConfig = (val) => backend.getConfigJson({ val }, quieto).then((r) => texto(r.json), () => undefined);

    /** Os nossos tipos de nota, se já existirem: Map de nome para id. */
    async function tipos() {
        const nomes = (await backend.getNotetypeNames({}, quieto)).entries;
        return new Map(nomes.filter((e) => e.name === LACUNA || e.name === PERGUNTA).map((e) => [e.name, e.id]));
    }
    /** "Sophos: Lacuna (grupo)" veio num baralho assinado: é o mesmo tipo, criado no app de outra pessoa. */
    async function tipoDe(ntid) {
        const t = await backend.getNotetype({ ntid }, quieto), nome = t.name.replace(/ \(grupo\)\+*$/, "");
        return CAMPOS[nome]?.join() === t.fields.map((c) => c.name).join() ? nome : undefined;
    }
    async function garantirTipos() {
        const tem = await tipos();
        for (const [nome, kind, campos, frente, meio] of [
            [LACUNA, StockNotetype_Kind.CLOZE, CAMPOS[LACUNA], "{{cloze:Texto}}", "{{cloze:Texto}}"],
            [PERGUNTA, StockNotetype_Kind.BASIC, CAMPOS[PERGUNTA], "{{Pergunta}}", "{{FrontSide}}\n\n<hr id=answer>\n\n{{Resposta}}"],
        ]) {
            if (tem.has(nome)) continue;
            const t = texto((await backend.getStockNotetypeLegacy({ kind }, quieto)).json), molde = t.flds[0];
            t.name = nome;
            t.id = 0;
            delete t.originalStockKind;
            t.flds = campos.map((name, ord) => ({ ...structuredClone(molde), name, ord, tag: null, id: null, preventDeletion: false, collapsed: name === "Artigo", excludeFromSearch: name === "Artigo" }));
            t.tmpls = [{ ...t.tmpls[0], name: kind === StockNotetype_Kind.CLOZE ? "Lacuna" : "Cartão", ord: 0, id: null, qfmt: frente, afmt: `${meio}\n${VERSO}` }];
            t.css = `${t.css.replace(/\.cloze\s*\{[^}]*\}|\.nightMode \.cloze\s*\{[^}]*\}/g, "").trim()}\n${ESTILO}`;
            tem.set(nome, (await backend.addNotetypeLegacy({ json: bytes(t) }, quieto)).id);
        }
        return tem;
    }
    const camposDe = (c, artigo) => (c.tipo === "lacuna"
        ? [emLacuna(c), comTags(c.comentario), comTags(c.fonte), artigo]
        : [c.tipo === "julgar" ? JULGUE + comTags(c.texto) : comTags(c.frente), c.tipo === "julgar" ? (c.certo ? "Certo" : "Errado") : comTags(c.verso), comTags(c.comentario), comTags(c.fonte), artigo]);

    /** Várias mudanças numa ação só, que "Desfazer" tira de uma vez. */
    async function deUmaVez(nome, fn) {
        const { val } = await backend.addCustomUndoEntry({ val: nome }, quieto);
        try {
            const r = await fn();
            await backend.mergeUndoEntries({ val }, quieto);
            return r;
        } catch (erro) {
            await backend.mergeUndoEntries({ val }, quieto).then(() => backend.undo({}, quieto)).catch(() => {});
            throw erro;
        }
    }
    /** Importar um baralho não avança o contador de posição do motor, e os novos entrariam na frente dos importados. A conta é a mesma do "Verificar banco de dados" do Anki. */
    async function irParaOFimDaFila() {
        const fim = Number(await db.scalar("select max(due)+1 from cards where type=0") ?? 0), agora = Number(await lerConfig("nextPos") ?? 0);
        if (fim > agora) await backend.setConfigJson({ key: "nextPos", valueJson: bytes(fim), undoable: true }, quieto);
    }
    /** Criar por aqui não muda o tipo de nota que o editor do Anki abre. */
    async function semMexerNoEditor(did, fn) {
        const chaves = ["curModel", `_deck_${did}_lastNotetype`], antes = await Promise.all(chaves.map(lerConfig)), r = await fn();
        for (const [i, key] of chaves.entries()) {
            if (antes[i] !== undefined) await backend.setConfigJson({ key, valueJson: bytes(antes[i]), undoable: true }, quieto);
            else await backend.removeConfig({ val: key }, quieto).catch(() => {});
        }
        return r;
    }
    /** Grava os cartões aprovados. Devolve { nids, cids }. */
    async function salvar({ cartoes, artigos, did, materia, lei }) {
        const tags = [[etiqueta(materia), etiqueta(lei)].filter(Boolean).join("::")].filter(Boolean);
        const nids = await deUmaVez("Criar cartões", () => semMexerNoEditor(did, async () => {
            const ids = await garantirTipos(), pedidos = [];
            for (const c of cartoes) {
                const note = await backend.newNote({ ntid: ids.get(c.tipo === "lacuna" ? LACUNA : PERGUNTA) }, quieto), artigo = artigos?.[c.chave];
                note.fields = camposDe(c, artigo ? emArtigo(artigo) : "");
                note.tags = tags;
                pedidos.push({ note, deckId: BigInt(did) });
            }
            await irParaOFimDaFila();
            return (await backend.addNotes({ requests: pedidos }, quieto)).nids;
        }));
        return { nids: nids.map(String), cids: await cartoesDe(nids) };
    }
    const cartoesDe = async (nids) => (await db.all(`select id from cards where nid in (${nids.map(String).join(",") || 0}) order by due, ord`)).map(([x]) => String(x));
    /** O tipo de nota de imagem do Anki. O que veio num baralho assinado só serve se for o único: o motor não cria outro. */
    async function deImagem() {
        let doGrupo = null;
        for (const { id, name } of (await backend.getNotetypeNames({}, quieto)).entries) {
            if ((await backend.getNotetype({ ntid: id }, quieto)).config?.originalStockKind !== StockNotetype_OriginalStockKind.IMAGE_OCCLUSION) continue;
            if (!/ \(grupo\)\+*$/.test(name)) return id;
            doGrupo ??= id;
        }
        return doGrupo;
    }
    /** Uma imagem com partes escondidas, no tipo de nota do próprio Anki. */
    async function salvarImagem({ dados, oclusao, fonte, did, materia }) {
        const nome = (await backend.addMediaFile({ desiredName: `sophos-${Date.now()}.jpg`, data: dados }, quieto)).val;
        const nids = await deUmaVez("Criar cartões", () => semMexerNoEditor(did, async () => {
            if (!(await deImagem())) await backend.addImageOcclusionNotetype({}, quieto);
            const note = await backend.newNote({ ntid: await deImagem() }, quieto);
            note.fields = note.fields.map((_, i) => [oclusao, `<img src="${nome}">`, "", comTags(fonte), ""][i] ?? "");
            note.tags = [etiqueta(materia)].filter(Boolean);
            await irParaOFimDaFila();
            return (await backend.addNotes({ requests: [{ note, deckId: BigInt(did) }] }, quieto)).nids;
        }));
        return { nids: nids.map(String), cids: await cartoesDe(nids) };
    }

    /** O que já existe na coleção, para avisar dos repetidos. */
    async function indice() {
        const linhas = await db.all(`select n.id, ${PRIMEIRO}, n.flds from notes n`);
        return criarIndice(linhas.map(([id, f, flds]) => {
            const cru = String(f), julgar = cru.startsWith(JULGUE), t = semTags(julgar ? cru.slice(JULGUE.length) : cru), furos = [...t.matchAll(/\{\{c\d+::([\s\S]*?)(?:::[\s\S]*?)?\}\}/g)].map((m) => m[1]);
            return { nid: String(id), texto: t.replace(/\{\{c\d+::([\s\S]*?)(?:::[\s\S]*?)?\}\}/g, "$1"), some: furos.join(" … "), julgar, todo: semTags(String(flds).split("\x1f").filter((x) => !x.startsWith("<div data-chave=")).join(" ")).replace(/\{\{c\d+::([\s\S]*?)(?:::[\s\S]*?)?\}\}/g, "$1") };
        }).filter((x) => x.texto.trim() && !/image-occlusion:/.test(x.texto)));
    }
    /** Pergunta, resposta e baralho de uma nota, para mostrar o cartão repetido. */
    async function verNota(nid) {
        const [linha] = await db.all(`select c.id, ${CASA} from cards c where c.nid=? order by c.ord limit 1`, Number(nid));
        if (!linha) return null;
        const nota = await backend.getNote({ nid: BigInt(nid) }, quieto), deck = await backend.getDeck({ did: BigInt(linha[1]) }, quieto), f = nota.fields.map((x) => semTags(x).trim()), furada = /\{\{c\d+::/.test(f[0]);
        return { cid: String(linha[0]), baralho: deck.name.split("::")[0], frente: f[0].replace(/\{\{c\d+::([\s\S]*?)(?:::[\s\S]*?)?\}\}/g, "$1").replace(/^Certo ou errado\?\s*/, ""), verso: furada ? "" : f[1] ?? "" };
    }

    // --- a fonte, durante o estudo
    /** A nota de um cartão nosso: { nid, tipo, rascunho, fonte, comentario, artigo }. Null para qualquer outra. */
    async function abrirNota(nid) {
        const nota = await backend.getNote({ nid: BigInt(nid) }, quieto), nome = await tipoDe(nota.notetypeId);
        if (!nome) return null;
        const f = nota.fields, base = nome === LACUNA ? 1 : 2, rascunho = nome === LACUNA ? deLacuna(f[0]) : dePergunta(f[0], f[1]);
        return { nota, nome, base, rascunho: rascunho && { ...rascunho, fonte: semTags(f[base + 1] ?? ""), comentario: semTags(f[base] ?? "") || undefined }, artigo: deArtigo(f[base + 2]) };
    }
    async function atualizarNota({ nota, nome, base }, c) {
        const novos = camposDe(c, nota.fields[base + 2] ?? "");
        if ((nome === LACUNA) !== (c.tipo === "lacuna")) throw new Error("Este cartão não pode mudar de tipo depois de salvo.");
        const partes = nome === LACUNA ? new Set([...novos[0].matchAll(/\{\{c(\d+)::/g)].map((m) => Number(m[1]) - 1)) : null;
        await deUmaVez("Corrigir cartão", async () => {
            nota.fields = novos;
            await backend.updateNotes({ notes: [nota], skipUndoEntry: false }, quieto);
            const sobra = partes ? (await db.all("select id, ord from cards where nid=?", Number(nota.id))).filter(([, ord]) => !partes.has(Number(ord))) : [];
            if (sobra.length) await backend.removeCards({ cardIds: sobra.map(([id]) => BigInt(id)) }, quieto);
        });
    }
    /** Os cartões do mesmo artigo, com a chance de lembrar hoje (a conta do gráfico do Anki). */
    async function doArtigo(chave) {
        const t = await backend.schedTimingToday({}, quieto);
        const linhas = await db.all(`select c.id, n.id, ${PRIMEIRO}, c.type, extract_fsrs_retrievability(c.data, case when c.odue<>0 then c.odue else c.due end, c.ivl, ?1, ?2, ?3), c.ord
            from cards c join notes n on n.id=c.nid where instr(n.flds, ?4)>0 order by n.id, c.ord limit 200`, t.daysElapsed, Number(t.nextDayAt), Math.floor(Date.now() / 1000), `data-chave="${comTags(chave)}"`);
        return linhas.map(([cid, nid, f, tipo, r, ord]) => {
            const alvo = Number(ord) + 1, t = semTags(String(f)).replace(/\{\{c(\d+)::([\s\S]*?)(?:::[\s\S]*?)?\}\}/g, (_, k, x) => (Number(k) === alvo ? "_____" : x)).replace(/^Certo ou errado\?\s*/, "").replace(/\s+/g, " ").trim();
            return { cid: String(cid), nid: String(nid), texto: t, novo: Number(tipo) === 0, chance: r === null || Number(tipo) === 0 ? null : Number(r) };
        });
    }

    // --- rascunhos, só neste aparelho
    const arquivo = (id) => `rascunho-${id}.json`;
    async function rascunhos() {
        const nomes = (await api.files.list()).filter((x) => x.startsWith("rascunho-")), lidos = await Promise.all(nomes.map(async (x) => { try { return JSON.parse(await (await api.files.get(x)).text()); } catch { return null; } }));
        return lidos.filter((r) => r?.cartoes?.length).sort((a, b) => b.criado - a.criado);
    }
    const guardarRascunho = (r) => api.files.put(arquivo(r.id), new Blob([JSON.stringify(r)], { type: "application/json" }));
    const apagarRascunho = (id) => api.files.remove(arquivo(id));
    const leisUsadas = async () => [...new Set((await db.all("select distinct tags from notes where mid in (select id from notetypes where name in (?1, ?2))", LACUNA, PERGUNTA)).flatMap(([t]) => String(t).trim().split(/\s+/)).filter((t) => t.includes("::")).map((t) => t.split("::").at(-1).replaceAll("_", " ")))].slice(0, 20);

    /** O deck em que entrou o último cartão desta lei, ou null. A etiqueta "Matéria::Lei" vai na cópia e na sincronização. */
    async function materiaUsada(lei) {
        const t = etiqueta(lei);
        if (!t) return null;
        const did = await db.scalar(`select ${CASA} from cards c join notes n on n.id=c.nid where n.mid in (select id from notetypes where name in (?1, ?2)) and instr(lower(n.tags)||' ', lower(?3))>0 order by n.id desc limit 1`, LACUNA, PERGUNTA, `::${t} `);
        return did === null || did === undefined ? null : String(did);
    }

    /** Quantos novos por dia esta matéria mostra: o menor limite entre ela e as de cima. */
    async function novosPorDia(did) {
        const nome = (await backend.getDeck({ did: BigInt(did) }, quieto)).name.split("::"), acima = nome.map((_, i) => nome.slice(0, i + 1).join("::")), todos = (await backend.getDeckNames({ skipEmptyDefault: false, includeFiltered: false }, quieto)).entries.filter((d) => acima.includes(d.name));
        const limites = await Promise.all(todos.map(async (d) => { const u = await backend.getDeckConfigsForUpdate({ did: d.id }, quieto); return u.currentDeck.limits.new ?? u.allConfig.map((x) => x.config).find((c) => c.id === u.currentDeck.configId).config.newPerDay; }));
        return limites.length ? Math.min(...limites) : 0;
    }

    return { salvar, salvarImagem, materiaUsada, novosPorDia, indice, verNota, abrirNota, atualizarNota, doArtigo, rascunhos, guardarRascunho, apagarRascunho, leisUsadas, escondido };
}
