/*
 * Contas do Treino: sequência com folgas, níveis e matérias. Nada aqui lê ou muda a coleção.
 * Licença: GNU AGPL v3 ou posterior, a mesma do Anki.
 */
import { semNumero } from "./comum.js";

export const META_MINIMA = 10, FOLGAS_MAX = 2, DIAS_POR_FOLGA = 6;

/**
 * Dias seguidos com a meta mínima. `cumpridos` traz o número de cada dia em que ela foi alcançada.
 * A cada 6 dias cumpridos entra uma folga (no máximo 2), gasta sozinha quando a pessoa falta. O dia de hoje,
 * ainda em aberto, não quebra nada nem gasta folga.
 */
export function sequenciaComFolgas(cumpridos, hoje) {
    const feitos = new Set(cumpridos), primeiro = [...feitos].reduce((m, d) => Math.min(m, d), hoje);
    let dias = 0, folgas = 0, contados = 0, usadas = [];
    for (let d = primeiro; d <= hoje; d++) {
        if (feitos.has(d)) {
            dias++;
            if (++contados % DIAS_POR_FOLGA === 0) folgas = Math.min(FOLGAS_MAX, folgas + 1);
        } else if (d === hoje) {
            break;
        } else if (dias && folgas) {
            folgas--;
            usadas.push(d);
        } else {
            dias = folgas = contados = 0;
            usadas = [];
        }
    }
    return { dias, folgas, usadas, hojeConta: feitos.has(hoje), paraFolga: folgas < FOLGAS_MAX ? DIAS_POR_FOLGA - (contados % DIAS_POR_FOLGA) : 0 };
}

/** Cartões revisados para chegar a um nível: 100, 300, 600, 1.000... Conta cartão revisado, nunca acerto. */
const paraNivel = (nivel) => 50 * nivel * (nivel - 1);
export function nivelDe(revisados) {
    let nivel = 1;
    while (revisados >= paraNivel(nivel + 1)) nivel++;
    const de = paraNivel(nivel), ate = paraNivel(nivel + 1);
    return { nivel, falta: ate - revisados, parte: (revisados - de) / (ate - de) };
}

/** A data de hoje para o Anki, em que a madrugada ainda é do dia anterior. `viraEm`: a próxima virada, em segundos. */
const comecoDeHoje = (viraEm) => new Date((viraEm - 86400) * 1000);
/** "2026-12-31" de um dia do Anki, contado a partir de hoje. */
export function dataDoDia(viraEm, haQuantos) {
    const d = comecoDeHoje(viraEm);
    d.setDate(d.getDate() - haQuantos);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
/** Há quantos dias foi a data, pelo calendário. */
export const haQuantos = (viraEm, iso) => {
    const [a, m, d] = iso.split("-").map(Number), hoje = comecoDeHoje(viraEm);
    return Math.round((Date.UTC(hoje.getFullYear(), hoje.getMonth(), hoje.getDate()) - Date.UTC(a, m - 1, d)) / 86400000);
};
/**
 * Os dias cumpridos: os contados agora pelo histórico mais os já guardados. Mudar de fuso muda o dia em que uma
 * resposta antiga cai; um dia que já foi ganho continua ganho. Hoje vale só pela conta de agora.
 */
export function juntarDias({ porDia, guardados, fechados, viraEm }) {
    const dias = new Set([...porDia].filter(([, q]) => q >= META_MINIMA).map(([d]) => d));
    for (const iso of fechados) {
        const d = haQuantos(viraEm, iso);
        if (d >= 0 && porDia.get(d)) dias.add(d);
    }
    for (const iso of guardados) {
        const d = haQuantos(viraEm, iso);
        if (d > 0) dias.add(d);
    }
    return dias;
}

/** As matérias: os baralhos de cima; com um só, os de dentro dele. */
export function materias(raiz) {
    const ids = (no) => [String(no.deckId), ...no.children.flatMap(ids)];
    const util = (no) => !no.filtered && no.totalIncludingChildren > 0;
    let nos = raiz.children.filter(util);
    if (nos.length === 1 && nos[0].children.filter(util).length > 1) nos = nos[0].children.filter(util);
    const caminho = (no) => (raiz.children.includes(no) ? no.name : `${raiz.children.find((r) => r.children.includes(no)).name}::${no.name}`);
    return nos.map((no) => ({ id: String(no.deckId), nome: semNumero(no.name), caminho: caminho(no), dids: ids(no), subs: no.children.filter(util).map((f) => ({ id: String(f.deckId), nome: semNumero(f.name), caminho: `${caminho(no)}::${f.name}`, dids: ids(f) })) }));
}
/** Junta { vistos, novos, soma, medidos } de vários grupos. `lembra` é a média da chance de lembrar, de 0 a 1. */
export function juntarMemoria(partes) {
    const t = partes.reduce((a, b) => ({ vistos: a.vistos + b.vistos, novos: a.novos + b.novos, soma: a.soma + b.soma, medidos: a.medidos + b.medidos }), { vistos: 0, novos: 0, soma: 0, medidos: 0 });
    return { ...t, lembra: t.medidos ? t.soma / t.medidos : null };
}

export const relogio = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
