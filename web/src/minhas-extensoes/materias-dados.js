/*
 * Matérias e decks: o que é lido e gravado. Licença: GNU AGPL v3 ou posterior, a mesma do Anki.
 *
 * Duas mudanças na coleção, e só estas: o limite do dia passa a valer para a matéria inteira (uma
 * opção do próprio Anki) e, com o toque da pessoa, os cartões que chegaram com o deck marcado vão para
 * o deck deles. Data, histórico e prazo de cada cartão não mudam, e mover se desfaz de uma vez.
 */
import { n } from "./comum.js";
import { semTags } from "./criar-guarda.js";
import { ETIQUETA, mesmoNome, planoDeArrumar, taparLacunas } from "./materias-contas.js";
import { separar } from "./treino-dados.js";

const quieto = { alertOnError: false };
const CASA = "case when c.odid then c.odid else c.did end";
/** O motor só lembra das últimas 30 ações: juntar em partes deixa o Desfazer voltar tudo de uma vez. */
const POR_VEZ = 12;
const LIMITE = "applyAllParentLimits";

export function criarDadosDasMaterias({ api, ler, guardar }) {
    const { backend, db } = api;
    const opcao = (val) => backend.getConfigJson({ val }, quieto).then((r) => JSON.parse(new TextDecoder().decode(r.json)) === true, () => false);
    const gravarOpcao = (key, v) => backend.setConfigJson({ key, valueJson: new TextEncoder().encode(JSON.stringify(v)), undoable: false }, quieto);

    /**
     * Sem isto, abrir um deck de dentro daria 20 novos nele, mesmo com os 20 da matéria já vistos. Liga uma vez só: quem
     * desligar depois, nas opções do Anki, fica com a escolha dele. Devolve se mudou alguma coisa.
     */
    async function limiteDaMateria() {
        if (ler().limite) return false;
        const era = await opcao(LIMITE);
        if (!era) await gravarOpcao(LIMITE, true);
        guardar({ limite: { era } });
        return !era;
    }
    /** Ao desligar a extensão, a opção volta ao que era. */
    async function devolverLimite() {
        const { limite } = ler();
        if (!limite) return;
        guardar({ limite: undefined });
        if (!limite.era) await gravarOpcao(LIMITE, false);
    }

    /** As perguntas de um deck, sem as dos decks de dentro dele. Uma nota pode virar mais de um cartão. */
    async function notasDe(did) {
        const linhas = await db.all(`select n.id, n.flds, min(c.id), count(*), sum(c.type<>0) from cards c join notes n on n.id=c.nid where ${CASA}=${BigInt(did)} group by n.id order by n.id`);
        return linhas.map(([nid, flds, cid, q, vistos]) => {
            const campos = String(flds).split("\x1f").map((f) => semTags(taparLacunas(f)).replace(/\[sound:[^\]]*\]/g, " ").replace(/\s+/g, " ").trim());
            return { nid: String(nid), cid: String(cid), texto: campos.find(Boolean) ?? "(imagem)", cartoes: Number(q), vistos: Number(vistos) };
        });
    }
    /** Pergunta e resposta para ler, montadas pelo motor. Null quando o cartão tem fórmula ou imagem tapada. */
    async function lerCartao(cid) {
        const r = await backend.renderExistingCard({ cardId: BigInt(cid), browser: false, partialRender: false }, quieto), junta = (nos) => nos.map((x) => (x.value.case === "text" ? x.value.value : x.value.value?.currentText ?? "")).join("");
        const x = separar(junta(r.questionNodes), junta(r.answerNodes));
        return x && { pergunta: x.pergunta || "(imagem)", resposta: x.inteiro ?? (x.resposta || "(imagem)") };
    }
    /** A descrição que o arquivo trouxe para o deck, se houver. */
    const descricao = (did) => backend.getDeck({ did: BigInt(did) }, quieto).then((d) => semTags(d.kind.value?.description ?? "").replace(/\s+/g, " ").trim(), () => "").then((t) => (t.length > 160 ? `${t.slice(0, 159).trimEnd()}…` : t));

    const nomes = async () => (await backend.getDeckNames({ skipEmptyDefault: false, includeFiltered: false }, quieto)).entries.map((e) => ({ did: String(e.id), nome: e.name }));
    /** Os cartões que chegaram com o deck marcado e ainda não estão nele: { grupos, cartoes, decks, nids }, ou null. */
    async function chegaram() {
        const notas = new Map();
        for (const [nid, tags, cid, did] of await db.all(`select n.id, n.tags, c.id, ${CASA} from notes n join cards c on c.nid=n.id where n.tags like ? order by n.id, c.ord`, `% ${ETIQUETA}::%`)) {
            const id = String(nid);
            if (!notas.has(id)) notas.set(id, { nid: id, tags: String(tags).trim().split(/\s+/), cartoes: [] });
            notas.get(id).cartoes.push({ cid: String(cid), did: String(did) });
        }
        if (!notas.size) return null;
        const grupos = planoDeArrumar([...notas.values()], await nomes()), total = grupos.reduce((t, g) => t + g.mover.length, 0);
        return total ? { grupos, cartoes: total, decks: grupos.filter((g) => g.mover.length).length, nids: [...notas.keys()], etiquetas: [...new Set([...notas.values()].flatMap((x) => x.tags.filter((t) => t.toLowerCase().startsWith(`${ETIQUETA}::`))))] } : null;
    }
    /** Cria os decks que faltam e leva cada cartão para o seu. Uma ação só para o Desfazer; se falhar no meio, volta tudo. */
    async function arrumar({ grupos, nids, etiquetas }) {
        const { val } = await backend.addCustomUndoEntry({ val: "Organizar em decks" }, quieto), juntar = () => backend.mergeUndoEntries({ val }, quieto);
        let passos = 0;
        const saiu = new Set((await db.all(`select distinct ${CASA} from cards c where c.id in (${grupos.flatMap((g) => g.mover).map(BigInt).join(",") || "0"})`)).map(([d]) => String(d)));
        const passo = async (feito) => { await feito; if (++passos % POR_VEZ === 0) await juntar(); };
        try {
            for (const g of grupos) {
                if (!g.mover.length) continue;
                let { did } = g;
                if (!did) {
                    const todos = await nomes(), materia = todos.find((d) => !d.nome.includes("::") && mesmoNome(d.nome, g.partes[0])), modelo = materia ?? { did: await db.scalar(`select ${CASA} from cards c where c.id=?`, g.mover[0]).then(String) };
                    const casa = await backend.getDeck({ did: BigInt(modelo.did) }, quieto), novo = await backend.newDeck({}, quieto);
                    novo.name = [materia?.nome ?? g.partes[0], ...g.partes.slice(1)].join("::");
                    if (casa.kind.case === "normal") novo.kind.value.configId = casa.kind.value.configId; // as mesmas opções da matéria
                    did = String((await backend.addDeck(novo, quieto)).id);
                    await passo();
                }
                await passo(backend.setDeck({ cardIds: g.mover.map(BigInt), deckId: BigInt(did) }, quieto));
            }
            // o deck solto que ficou vazio porque os cartões dele foram para os novos sai da lista (volta junto, no Desfazer)
            const vazios = [], todos = await nomes(), comCartao = new Set((await db.all(`select distinct ${CASA} from cards c`)).map(([d]) => String(d)));
            for (const did of saiu) {
                const d = todos.find((x) => x.did === did);
                if (d && did !== "1" && !comCartao.has(did) && !todos.some((x) => x.nome.startsWith(`${d.nome}::`))) vazios.push(BigInt(did));
            }
            if (vazios.length) {
                // se o deck aberto sumir, o Anki escolhe outro por conta própria, e essa troca ocuparia o lugar do Desfazer
                const aberto = (await backend.getCurrentDeck({}, quieto)).id, vai = grupos.find((g) => g.mover.length);
                if (vazios.includes(aberto)) await passo(backend.setCurrentDeck({ did: BigInt(await db.scalar(`select ${CASA} from cards c where c.id=?`, vai.mover[0])) }, quieto));
                await passo(backend.removeDecks({ dids: vazios }, quieto));
            }
            // a marca já cumpriu o papel: sem ela, quem mudar um cartão de deck depois não é chamado a organizar de novo
            await backend.removeNoteTags({ noteIds: nids.map(BigInt), tags: etiquetas.join(" ") }, quieto);
            await juntar();
        } catch (erro) {
            await juntar().then(() => backend.undo({}, quieto)).catch(() => {});
            throw erro;
        }
    }
    /** Diz qual leva de cartões a pessoa deixou para depois, para o aviso não voltar todo dia com a mesma. */
    const assinatura = (x) => `${n(x.cartoes)}-${x.nids.length}-${x.nids.at(-1)}`;

    return { limiteDaMateria, devolverLimite, notasDe, lerCartao, descricao, chegaram, arrumar, assinatura };
}
