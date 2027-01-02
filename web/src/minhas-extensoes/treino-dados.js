/*
 * Treino: o que é lido da coleção. Licença: GNU AGPL v3 ou posterior, a mesma do Anki.
 *
 * Só leitura: buscas no banco e os textos dos cartões, montados pelo próprio motor. Nenhuma
 * função daqui responde cartão, muda data ou grava na coleção.
 */
import { dataDoDia, juntarDias, juntarMemoria, materias, META_MINIMA, nivelDe, sequenciaComFolgas } from "./treino-contas.js";
import { preparar } from "./treino-perguntas.js";

const quieto = { alertOnError: false };
const VISTOS = 600, TODOS = 900, COMPANHIA = 300, DIA = 86400;
const MULTIPLA = "AllInOne (kprim, mc, sc)"; // o tipo de nota da extensão multiple-choice
const CASA = "case when c.odid then c.odid else c.did end";
const MARCAS = /^(leech|marked|sanguessuga|sophos_deck::.*)$/i;
const numeros = (ids) => ids.map(String).filter((x) => /^\d+$/.test(x)).join(",") || "0";

/** O texto que se lê na tela e a primeira imagem de um pedaço de cartão. */
function ler(no) {
    let t = "", img = null;
    (function andar(x) {
        if (x.nodeType === 3) t += x.data.replace(/\s+/g, " ");
        else if (x.nodeType === 1 || x.nodeType === 11) {
            if (/^(STYLE|SCRIPT|TEMPLATE|INPUT|TITLE)$/.test(x.tagName)) return;
            if (x.tagName === "IMG") img ??= x.getAttribute("src");
            const bloco = /^(BR|P|DIV|LI|TR|H[1-6]|HR|UL|OL|TABLE|BLOCKQUOTE)$/.test(x.tagName);
            if (bloco) t += "\n";
            x.childNodes.forEach(andar);
            if (bloco && x.tagName !== "BR") t += "\n";
            if (/^T[DH]$/.test(x.tagName)) t += " ";
        }
    })(no);
    return { t: t.replace(/\[\[type:[^\]]*\]\]|\[anki:[^\]]*\]|\[sound:[^\]]*\]/g, " ").split("\n").map((l) => l.replace(/\s+/g, " ").trim()).filter(Boolean).join("\n"), img };
}
const pagina = (html) => {
    const p = new DOMParser().parseFromString(html, "text/html");
    p.querySelectorAll(".sophos-fonte, .sophos-artigo, .sophos-nota").forEach((x) => x.remove()); // a fonte e o comentário não são a resposta
    return p;
};

/** Pergunta e resposta de um cartão já montado, ou null se ele não serve para jogo (fórmula, só áudio, imagem com partes tapadas). */
export function separar(frente, verso) {
    if (/\\\(|\\\[|\[latex\]|<anki-mathjax|image-occlusion/i.test(frente + verso)) return null;
    const f = pagina(frente), v = pagina(verso);
    if (f.querySelector(".cloze")) {
        const lacunas = [...v.querySelectorAll(".cloze")].map((x) => ler(x).t).filter(Boolean);
        f.querySelectorAll(".cloze").forEach((x) => { const dica = ler(x).t.replace(/^\[|\]$/g, ""); x.textContent = dica === "..." ? "_____" : `_____ (${dica})`; });
        const p = ler(f.body);
        return p.t && lacunas.length ? { pergunta: p.t, resposta: [...new Set(lacunas)].join(", "), inteiro: ler(v.body).t, imgP: p.img } : null;
    }
    const p = ler(f.body), risco = v.querySelector("hr#answer");
    let r;
    if (risco) {
        const resto = v.createRange();
        resto.setStartAfter(risco);
        resto.setEndAfter(v.body.lastChild);
        r = ler(resto.extractContents());
    } else {
        r = ler(v.body);
        if (p.t && r.t.startsWith(p.t)) r = { t: r.t.slice(p.t.length).trim(), img: r.img };
        if (r.img === p.img) r.img = null;
    }
    return (p.t || p.img) && (r.t || r.img) ? { pergunta: p.t, resposta: r.t, imgP: p.img, imgR: r.img } : null;
}

export function criarDados({ api }) {
    const { backend, db } = api, textos = new Map();

    const agora = async () => { const t = await backend.schedTimingToday({}, quieto); return { hoje: t.daysElapsed, viraEm: Number(t.nextDayAt), agora: Math.floor(Date.now() / 1000) }; };
    const lerMaterias = async () => materias(await backend.deckTree({ now: BigInt(Math.floor(Date.now() / 1000)) }, quieto));

    /** As notas do tipo múltipla escolha já trazem as opções prontas. */
    async function prontas(nids) {
        const tipo = await db.scalar("select id from notetypes where name=?", MULTIPLA);
        if (!tipo || !nids.length) return new Map();
        const nomes = (await db.all("select name from fields where ntid=? order by ord", tipo)).map(([x]) => String(x)), onde = (x) => nomes.indexOf(x);
        const linhas = await db.all(`select id, flds from notes where mid=? and id in (${numeros(nids)})`, tipo);
        return new Map(linhas.map(([id, flds]) => {
            const f = String(flds).split("\x1f"), t = (x) => ler(pagina(f[x] ?? "").body).t, opcoes = nomes.flatMap((x, i) => (/^Q_\d+$/.test(x) ? [t(i)] : [])), certas = t(onde("Answers")).split(/\s+/);
            const uteis = opcoes.map((o, i) => [o, certas[i] === "1"]).filter(([o]) => o);
            const serve = t(2) !== "0" && uteis.length >= 3 && uteis.filter(([, c]) => c).length === 1;
            return [String(id), serve ? { pergunta: t(onde("Question")), opcoes: uteis.map(([o]) => o), correta: uteis.findIndex(([, c]) => c), resposta: uteis.find(([, c]) => c)[0] } : null];
        }));
    }
    async function montar(linhas, mats) {
        const nomeDe = new Map(mats.flatMap((m) => m.dids.map((d) => [d, m.nome]))), multipla = await prontas(linhas.map((x) => x[1])), feitos = [];
        for (let i = 0; i < linhas.length; i += 80) {
            feitos.push(...await Promise.all(linhas.slice(i, i + 80).map(async ([cid, nid, did, tipo, tags, mod]) => {
                const chave = `${cid}:${mod}`;
                if (!textos.has(chave)) {
                    let x = multipla.get(String(nid));
                    if (x === undefined) {
                        const r = await backend.renderExistingCard({ cardId: BigInt(cid), browser: false, partialRender: false }, quieto).catch(() => null), junta = (nos) => nos.map((n) => (n.value.case === "text" ? n.value.value : n.value.value?.currentText ?? "")).join("");
                        x = r && separar(junta(r.questionNodes), junta(r.answerNodes));
                    }
                    textos.set(chave, x);
                }
                const x = textos.get(chave);
                return x && { ...x, cid: String(cid), nid: String(nid), materia: nomeDe.get(String(did)) ?? "", visto: Number(tipo) > 0, topicos: String(tags).trim().split(/\s+/).filter((t) => t && !MARCAS.test(t)) };
            })));
        }
        return feitos.filter(Boolean);
    }
    const buscar = (onde, limite, ...a) => db.all(`select c.id, c.nid, ${CASA}, c.type, n.tags, n.mod from cards c join notes n on n.id=c.nid where c.queue<>-1 and ${onde} order by random() limit ${limite}`, ...a);
    const filtro = ({ dids, tag, cids }) => (cids ? [`c.id in (${numeros(cids)})`] : tag ? ["instr(' '||n.tags||' ', ' '||?||' ')>0", tag] : dids ? [`${CASA} in (${numeros(dids)})`] : ["1"]);
    /**
     * Os cartões de um treino. `alvo`: os que podem cair; `base`: eles e mais alguns da mesma matéria, de onde
     * saem as respostas erradas. Em coleção grande, uma amostra.
     */
    async function rodada(escopo = {}) {
        const mats = await lerMaterias(), [onde, ...a] = filtro(escopo);
        const vistos = await buscar(`c.type<>0 and ${onde}`, VISTOS, ...a), novos = await buscar(`c.type=0 and ${onde}`, TODOS - vistos.length, ...a);
        const alvo = await montar([...vistos, ...novos], mats), ids = new Set(alvo.map((c) => c.cid));
        let resto = [];
        if ((escopo.cids || escopo.tag || alvo.length < 60) && alvo.length) {
            const nomes = new Set(alvo.map((c) => c.materia)), dids = mats.filter((m) => nomes.has(m.nome)).flatMap((m) => m.dids);
            const perto = dids.length && !escopo.dids ? await buscar(`${CASA} in (${numeros(dids)})`, COMPANHIA) : [], longe = perto.length < 60 ? await buscar("1", COMPANHIA) : [];
            resto = (await montar([...new Map([...perto, ...longe].filter(([c]) => !ids.has(String(c))).map((x) => [String(x[0]), x])).values()], mats));
        }
        const base = preparar([...alvo, ...resto]);
        return { alvo: base.lista.filter((c) => ids.has(c.cid)), base };
    }

    /** Quanto a pessoa lembraria hoje, pela mesma conta do gráfico "Recuperabilidade" do Anki. */
    const CHANCE = "extract_fsrs_retrievability(c.data, case when c.odue<>0 then c.odue else c.due end, c.ivl, ?1, ?2, ?3)";
    const linhaDeMemoria = (x) => ({ vistos: Number(x[0] ?? 0), novos: Number(x[1] ?? 0), soma: Number(x[2] ?? 0), medidos: Number(x[3] ?? 0) });
    async function memoria() {
        const t = await agora(), mats = await lerMaterias(), a = [t.hoje, t.viraEm, t.agora];
        const [porBaralho, porTags] = await Promise.all([
            db.all(`select d, sum(type<>0), sum(type=0), total(r), count(r) from (select ${CASA} d, c.type, ${CHANCE} r from cards c) group by d`, ...a),
            db.all(`select n.tags, sum(c.type<>0), 0, total(${CHANCE}), count(${CHANCE}) from cards c join notes n on n.id=c.nid where c.type<>0 and trim(n.tags)<>'' group by n.tags`, ...a),
        ]);
        const por = new Map(porBaralho.map(([d, ...x]) => [String(d), linhaDeMemoria(x)])), de = (dids) => juntarMemoria(dids.map((d) => por.get(d)).filter(Boolean));
        const etiquetas = new Map();
        for (const [tags, ...x] of porTags) for (const tag of new Set(String(tags).trim().split(/\s+/))) if (!MARCAS.test(tag)) etiquetas.set(tag, juntarMemoria([linhaDeMemoria(x), ...(etiquetas.has(tag) ? [etiquetas.get(tag)] : [])]));
        // sem mínimo, como o gráfico do Anki: um cartão visto já tem a chance dele, e a tela diz ao lado quantos foram vistos
        const vale = (x) => x.medidos > 0;
        const medidas = mats.map((m) => ({ ...m, ...de(m.dids), subs: m.subs.map((s) => ({ ...s, ...de(s.dids) })) }));
        // com a coleção dividida, o assunto é o deck; sem decks de dentro, valem as etiquetas
        let topicos = medidas.flatMap((m) => m.subs.filter(vale).map((s) => ({ ...s, materia: m.nome, escopo: { dids: s.dids } })));
        if (topicos.length < 2) topicos = [...etiquetas].filter(([, m]) => vale(m)).map(([tag, m]) => ({ nome: tag.split("::").at(-1).replaceAll("_", " "), escopo: { tag }, ...m }));
        return {
            total: juntarMemoria([...por.values()]), materias: medidas,
            topicos: topicos.length < 2 ? [] : topicos.sort((x, y) => x.lembra - y.lembra),
        };
    }
    /** Os cartões em que a pessoa mais apertou "De novo" nos últimos seis meses. */
    async function maisErrados(limite = 10) {
        const linhas = await db.all(`select r.cid, sum(r.ease=1) e, c.nid, ${CASA}, c.type, n.tags, n.mod from revlog r join cards c on c.id=r.cid join notes n on n.id=c.nid where r.ease>0 and r.id>? and c.queue<>-1 group by r.cid having e>1 order by e desc, count(*) limit ${limite * 2}`, Date.now() - 180 * DIA * 1000);
        const erros = new Map(linhas.map(([cid, e]) => [String(cid), Number(e)]));
        return (await montar(linhas.map(([cid, , ...x]) => [cid, ...x]), await lerMaterias())).map((c) => ({ ...c, erros: erros.get(c.cid) })).sort((a, b) => b.erros - a.erros).slice(0, limite);
    }

    /** Sequência, folgas, nível e os últimos sete dias. `guardar` recebe os dias já ganhos, para uma mudança de fuso não os apagar. */
    async function ritmo({ guardados = [], fechados = [] }, guardar) {
        const { viraEm } = await agora();
        const porDia = new Map((await db.all("select cast((?1 - id/1000)/86400 as int) d, count(distinct cid) from revlog where ease>0 and id/1000<?1 group by d", viraEm)).map(([d, q]) => [Number(d), Number(q)]));
        const dias = juntarDias({ porDia, guardados, fechados, viraEm }), s = sequenciaComFolgas([...dias].map((d) => -d), 0), hoje = porDia.get(0) ?? 0;
        const novos = [...dias].filter((d) => d < 800).map((d) => dataDoDia(viraEm, d)), tinha = new Set(guardados);
        if (novos.some((x) => !tinha.has(x))) guardar([...new Set([...guardados, ...novos])].sort().slice(-800));
        const semana = [6, 5, 4, 3, 2, 1, 0].map((d) => ({ q: porDia.get(d) ?? 0, cumprido: dias.has(d), folga: s.usadas.includes(-d), letra: "DSTQQSS"[new Date(`${dataDoDia(viraEm, d)}T12:00`).getDay()] }));
        const revisados = [...porDia.values()].reduce((t, q) => t + q, 0);
        return { ...s, hoje, faltam: Math.max(0, META_MINIMA - hoje), semana, revisados, ...nivelDe(revisados), isoDeHoje: dataDoDia(viraEm, 0) };
    }

    return { rodada, memoria, maisErrados, ritmo, lerMaterias };
}
