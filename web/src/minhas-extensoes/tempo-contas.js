/*
 * Quanto tempo o estudo pede: a mesma conta na tela Hoje, nas perguntas do começo e nas provas.
 * Licença: GNU AGPL v3 ou posterior, a mesma do Anki.
 */
/** Sem histórico: 9 segundos por resposta. O cartão novo pede uma resposta e conta uma e meia: a primeira leitura é mais lenta, e o que foi errado volta em 10 minutos. */
const RESPOSTA = 9, NO_PRIMEIRO_DIA = 1.5, POUCOS = 20;
export const PADRAO = { novo: RESPOSTA * NO_PRIMEIRO_DIA, revisao: RESPOSTA };
const entre = (v, a, b) => Math.min(b, Math.max(a, v));

/** `novos` = respostas em cartões novos, e não cartões: o histórico de quando eles se repetiam não infla a conta. */
/** Segundos que a pessoa gasta para aprender um cartão novo e para rever um já visto. Com pouco histórico, vale o padrão. */
export const ritmoDe = ({ msNovos = 0, novos = 0, msRevisoes = 0, revisoes = 0 }) => ({
    novo: novos >= POUCOS ? entre((msNovos / 1000 / novos) * NO_PRIMEIRO_DIA, 4, 120) : PADRAO.novo,
    revisao: revisoes >= POUCOS ? entre(msRevisoes / 1000 / revisoes, 2, 60) : PADRAO.revisao,
});

/** Os minutos de um dia: o cartão novo volta no mesmo dia, então conta mais que uma resposta. */
export const minutosDoDia = ({ novos = 0, aprendendo = 0, revisar = 0 }, s) => {
    const total = novos * s.novo + (aprendendo + revisar) * s.revisao;
    return total ? Math.max(1, Math.round(total / 60)) : 0;
};

/**
 * Revisões por dia que cada cartão novo por dia acaba pedindo, depois de tantos dias nesse ritmo. São os números do
 * simulador do próprio Anki (FSRS padrão, lembrar 90%); o manual fala em 10, que é aonde se chega sem data para parar.
 */
const CURVA = [[0, 0], [3, 0.9], [7, 1.9], [14, 2.8], [30, 4], [63, 5.8], [90, 7.1], [120, 7.8], [180, 9], [230, 10]];
export function revisoesPorNovo(dias = Infinity) {
    const k = CURVA.findIndex(([d]) => d >= dias);
    if (k < 0) return CURVA.at(-1)[1];
    if (!k) return 0;
    const [[d1, r1], [d2, r2]] = [CURVA[k - 1], CURVA[k]];
    return r1 + ((r2 - r1) * (dias - d1)) / (d2 - d1);
}
/** Minutos por dia no fim de `dias` com tantos novos por dia; sem `dias`, sem data para parar. */
export const minutosDoRitmo = (novosPorDia, s, dias) => (novosPorDia * (s.novo + revisoesPorNovo(dias) * s.revisao)) / 60;
/** Quantos novos por dia cabem nesse tempo. */
export const novosNoTempo = (minutosPorDia, s, dias) => Math.max(1, Math.floor((minutosPorDia * 60) / (s.novo + revisoesPorNovo(dias) * s.revisao)));
