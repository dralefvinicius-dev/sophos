/*
 * Matérias e decks: só contas, sem tela e sem coleção. Licença: GNU AGPL v3 ou posterior, a mesma do Anki.
 *
 * Matéria é o deck de cima; deck é o de dentro dela, um assunto. Quem ainda tem tudo solto continua
 * funcionando: cada deck solto é uma matéria sem decks, e abre direto nos cartões dele.
 */
import { semNumero } from "./comum.js";

/** Na nota, diz em que deck o cartão mora: "sophos_deck::Direito_Constitucional::01_-_Noções_gerais". */
export const ETIQUETA = "sophos_deck";

/** O caminho do deck que a etiqueta pede, ou null se ela não é nossa ou veio sem o deck. */
export function deckDaEtiqueta(tag) {
    const [nossa, ...partes] = String(tag).split("::"), limpas = partes.map((p) => p.replaceAll("_", " ").replace(/["\u001f]/g, "").replace(/\s+/g, " ").trim()).filter(Boolean);
    return nossa.toLowerCase() === ETIQUETA && limpas.length > 1 ? limpas : null;
}
/** Dois nomes são o mesmo deck mesmo que um venha com o número da ordem, sem acento ou com maiúsculas diferentes. */
const chaveDoNome = (t) => semNumero(t).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR").trim();
export const mesmoNome = (a, b) => chaveDoNome(a) === chaveDoNome(b);

/** Quantos já venceram num deck, com os de dentro: revisões e quem está no meio dos minutos. */
export const vencidos = (b) => b.revisar + b.aprendendo;
/** Novos que são do próprio deck, e não dos de dentro, e que ainda cabem hoje. */
export const novosProprios = (b) => (b.filhos.length ? Math.min(b.novos, Math.max(0, b.proprios.total - b.proprios.vistos)) : b.novos);

/** Todos os decks que têm cartões próprios, com a matéria de cada um, na ordem da tela. */
export function comCartoes(lista, materia = null) {
    return lista.filter((b) => !b.filtrado).flatMap((b) => [...(b.proprios.total ? [{ b, materia }] : []), ...comCartoes(b.filhos, materia ?? b)]);
}
/** Quantas matérias e quantos decks há dentro delas. */
export function contarDecks(lista) {
    const dentro = (b) => b.filhos.reduce((t, f) => t + 1 + dentro(f), 0), uteis = lista.filter((b) => !b.filtrado);
    return { materias: uteis.length, decks: uteis.reduce((t, b) => t + dentro(b), 0), cartoes: uteis.reduce((t, b) => t + b.total, 0) };
}

/**
 * O deck da vez: de onde a pessoa vai ver cartões novos. Vale o que ela escolheu, enquanto ele tiver novos para hoje;
 * depois, o que já foi começado; por último, o primeiro da ordem. Null se não há novos para hoje.
 */
export function deckDaVez(lista, escolhido) {
    const podem = comCartoes(lista).filter(({ b }) => novosProprios(b) > 0), x = podem.find(({ b }) => b.did === escolhido) ?? podem.find(({ b }) => b.proprios.vistos > 0) ?? podem[0];
    return x ? { ...x, novos: novosProprios(x.b) } : null;
}
/** Os decks que ainda têm cartão nunca visto, por matéria, para a folha "Trocar". */
export function paraTrocar(lista) {
    return lista.filter((b) => !b.filtrado).map((m) => ({ materia: m, decks: comCartoes([m]).map(({ b }) => ({ b, restam: b.proprios.total - b.proprios.vistos })).filter((x) => x.restam > 0) })).filter((x) => x.decks.length);
}
/** Acha um deck na árvore e devolve o caminho até ele: [matéria, ..., deck], ou null. */
export function caminhoAte(lista, did) {
    for (const b of lista) {
        if (b.did === did) return [b];
        const resto = caminhoAte(b.filhos, did);
        if (resto) return [b, ...resto];
    }
    return null;
}

const LACUNA = /\{\{c(\d+)::([\s\S]*?)(?:::[\s\S]*?)?\}\}/g;
/** O texto de uma linha da lista: a frente do cartão, com as lacunas tapadas. */
export const taparLacunas = (t) => String(t).replace(LACUNA, "_____");

/**
 * O que fazer com os cartões que trouxeram a etiqueta do deck. `notas`: [{ nid, tags, cartoes: [{ cid, did }] }];
 * `decks`: [{ did, nome }], com o nome inteiro ("Matéria::Deck"). Devolve os grupos por deck de destino, com o `did` dele se já existe.
 */
export function planoDeArrumar(notas, decks) {
    const grupos = new Map(), achar = (partes) => {
        let dentro = decks.map((d) => ({ ...d, partes: d.nome.split("::") }));
        partes.forEach((p, i) => { dentro = dentro.filter((d) => d.partes[i] !== undefined && mesmoNome(d.partes[i], p)); });
        return dentro.find((d) => d.partes.length === partes.length);
    };
    for (const nota of notas) {
        const tag = nota.tags.find(deckDaEtiqueta);
        if (!tag) continue;
        const partes = deckDaEtiqueta(tag), chave = partes.map(chaveDoNome).join("\u001f");
        if (!grupos.has(chave)) grupos.set(chave, { partes, did: achar(partes)?.did, mover: [], notas: 0 });
        const g = grupos.get(chave);
        g.notas++;
        g.mover.push(...nota.cartoes.filter((c) => c.did !== g.did).map((c) => c.cid));
    }
    return [...grupos.values()];
}
