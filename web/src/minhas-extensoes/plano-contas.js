/*
 * Plano de estudo: as contas, sem tela e sem motor, para poderem ser testadas sozinhas.
 * Licença: GNU AGPL v3 ou posterior, a mesma do Anki.
 */

export const RITMOS = [3, 7, 14];
/** Abaixo disto não vale um plano: dá para pôr em dia numa sessão. */
export const MINIMO_ATRASADOS = 20;
/** Dias, depois do primeiro estudo, em que um cartão novo costuma voltar. */
const VOLTAS = [1, 4, 11, 28];

const paraCima = (n) => Math.max(0, Math.ceil(n - 1e-9));
const soma = (lista) => lista.reduce((t, n) => t + n, 0);

/** A data de hoje para o Anki, que só vira o dia de madrugada. `viraEm`: segundos. */
export function dataDeHoje(viraEm) {
    const d = new Date((viraEm - 86400) * 1000), dois = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())}`;
}
export function diasEntre(de, ate) {
    return Math.round((Date.parse(`${ate}T00:00:00Z`) - Date.parse(`${de}T00:00:00Z`)) / 86400000);
}

/** Vale oferecer a recuperação? Mais que o dobro da média diária de revisões do baralho. */
export function precisaRecuperar(atrasados, mediaDiaria) {
    return atrasados >= MINIMO_ATRASADOS && atrasados > 2 * mediaDiaria;
}

/** As opções de 3, 7 e 14 dias. `vencem[k]` = cartões que vencem daqui a k dias (0 = hoje). */
export function opcoesDeRecuperacao(atrasados, vencem, segundos) {
    return RITMOS.map((dias) => {
        const cota = paraCima(atrasados / dias);
        const doDia = Math.round(soma(vencem.slice(0, dias)) / dias);
        return { dias, cota, doDia, total: cota + doDia, minutos: Math.max(1, Math.round((cota + doDia) * segundos / 60)) };
    });
}

/** Em que ponto está uma recuperação. A cota não aumenta sozinha: se faltar, o fim anda. */
export function andamento(rec, atrasados, hoje) {
    const dia = hoje - rec.inicio + 1;
    const restam = paraCima(atrasados / rec.cota);
    return { dia, restam, fim: Math.max(rec.dias, dia - 1 + restam), passou: dia - 1 + restam > rec.dias, feito: rec.ini ? Math.max(0, 1 - atrasados / rec.ini) : 1 };
}

/** A fila no começo de cada dia: o que já aconteceu e o que falta, até zerar. */
export function graficoDaFila(rec, atrasados, hoje) {
    const { fim } = andamento(rec, atrasados, hoje), barras = [];
    for (let i = 0; i <= fim; i++) {
        const dia = rec.inicio + i;
        if (dia < hoje) barras.push({ dia: i + 1, valor: rec.fila[dia] ?? barras.at(-1)?.valor ?? rec.ini, previsto: false });
        else if (dia === hoje) barras.push({ dia: i + 1, valor: atrasados, previsto: false, hoje: true });
        else barras.push({ dia: i + 1, valor: Math.max(0, atrasados - rec.cota * (dia - hoje)), previsto: true });
    }
    return barras;
}

export function faseDaProva(prova, hojeISO) {
    const faltam = diasEntre(hojeISO, prova.data);
    const aprender = Math.max(0, faltam - prova.reta);
    return { faltam, aprender, fase: faltam < 0 ? "passou" : aprender > 0 ? "aprender" : "reta" };
}

/** Novos por dia, o que cabe no ritmo da pessoa e quantos ficariam de fora. */
export function contaDaProva(novos, dias, ritmo) {
    if (!novos) return { porDia: 0, cabe: true, fora: 0 };
    if (dias <= 0) return { porDia: 0, cabe: false, fora: novos };
    const porDia = paraCima(novos / dias);
    return { porDia, cabe: porDia <= ritmo, fora: Math.max(0, novos - Math.floor(ritmo) * dias) };
}

/**
 * Divide os novos entre as provas sem contar um cartão duas vezes: ele fica com a
 * prova que precisa dele primeiro. Provas na reta final não aprendem mais nada.
 * `escopos`: Map id da prova -> Set de cartões novos.
 */
export function repartirNovos(provas, escopos, hojeISO) {
    const usados = new Set(), partes = new Map();
    const fila = provas.map((p) => ({ p, f: faseDaProva(p, hojeISO) })).sort((a, b) => a.f.aprender - b.f.aprender || (a.p.id < b.p.id ? -1 : 1));
    for (const { p, f } of fila) {
        const todos = escopos.get(p.id) ?? new Set();
        const proprios = new Set();
        if (f.fase === "aprender") {
            for (const id of todos) {
                if (usados.has(id)) continue;
                usados.add(id);
                proprios.add(id);
            }
        }
        partes.set(p.id, { todos, proprios });
    }
    return partes;
}

/** Arredonda sem inflar a soma: 3,9 + 6,3 + 2,3 + 1,5 dá 4 + 6 + 2 + 2 = 14, e não 16. `partes`: Map chave -> número. */
export function inteiros(partes) {
    const res = new Map([...partes].map(([k, v]) => [k, Math.floor(v + 1e-9)]));
    const sobra = paraCima(soma([...partes.values()])) - soma([...res.values()]);
    const fila = [...partes].sort((a, b) => (b[1] - res.get(b[0])) - (a[1] - res.get(a[0])) || b[1] - a[1]);
    for (const [k] of fila.slice(0, Math.max(0, sobra))) res.set(k, res.get(k) + 1);
    return res;
}

/** Com mais atrasados que isto, os novos param sozinhos. Só contam os vencidos em dias anteriores. */
export const MUITOS_ATRASADOS = 50;
/** Os novos voltam em partes, uma por dia: um terço, dois terços, todos. */
export const PARTES_DA_VOLTA = 3;
/**
 * O freio dos novos. null = livre; { nivel: 0 } = parados; 1 e 2 = voltando. `liberado`: a pessoa quis continuar com os
 * novos mesmo assim, e o app só volta a olhar quando a fila baixar.
 */
export function passoDoFreio(freio, atrasados, hoje) {
    if (freio?.liberado) return atrasados > MUITOS_ATRASADOS ? freio : null;
    if (atrasados > MUITOS_ATRASADOS) return freio?.nivel === 0 ? freio : { nivel: 0, dia: hoje };
    if (!freio) return null;
    if (freio.nivel > 0 && freio.dia === hoje) return freio;
    return freio.nivel + 1 >= PARTES_DA_VOLTA ? null : { nivel: freio.nivel + 1, dia: hoje };
}
export const comFreio = (limite, nivel) => paraCima((limite * nivel) / PARTES_DA_VOLTA);

/**
 * Divide o total de novos do dia entre as matérias: [{ did, restam, peso, plano }]. Primeiro o que a prova pede, depois o
 * resto pelo peso. Ninguém leva mais do que tem, e a parte de quem acabou vai para as outras.
 */
export function repartirTotal(total, decks) {
    const partes = new Map(decks.map((d) => [d.did, 0])), pedidos = decks.map((d) => Math.min(d.plano ?? 0, d.restam)), pede = soma(pedidos);
    decks.forEach((d, i) => partes.set(d.did, pede > total ? (pedidos[i] * total) / pede : pedidos[i]));
    for (let sobra = total - soma([...partes.values()]); sobra > 1e-6;) {
        const abertos = decks.filter((d) => d.peso > 0 && d.restam - partes.get(d.did) > 1e-6), pesos = soma(abertos.map((d) => d.peso));
        if (!pesos) break;
        let deu = 0;
        for (const d of abertos) {
            const v = Math.min((sobra * d.peso) / pesos, d.restam - partes.get(d.did));
            partes.set(d.did, partes.get(d.did) + v);
            deu += v;
        }
        sobra -= deu;
    }
    return inteiros(partes);
}

/**
 * O limite que cada baralho deve ter hoje. Devolve Map baralho -> { review?, new?, newMin? };
 * o que não aparece aqui volta ao que era antes do plano.
 * `arvore`: { abaixo(d) -> [d, ...descendentes], acima(d) -> [ancestrais] }
 * `juntos`: o limite da matéria vale também para quem abre um deck de dentro ("Limites começam do topo", do Anki). Aí o
 * de dentro pode ter o mesmo número dela: quem segura a conta do dia é a matéria, e o deck aberto recebe a parte inteira.
 */
export function limitesDoPlano({ recs, provas, partes, arvore, atrasados, vencemHoje, baralhoDoNovo, hojeISO, total = null, raizes = [], restam = new Map(), juntos = false }) {
    const alvo = new Map();
    const pôr = (d, campos) => alvo.set(d, { ...alvo.get(d), ...campos });
    const somar = (mapa, d) => soma(arvore.abaixo(d).map((x) => mapa.get(x) ?? 0));

    const ritmo = new Map(), parados = new Set(), noPlano = new Set();
    for (const p of provas) {
        if (p.tipo !== "baralhos") continue;
        const { fase } = faseDaProva(p, hojeISO);
        const dela = new Set(p.dids.flatMap((d) => arvore.abaixo(d)));
        for (const d of dela) {
            noPlano.add(d);
            if (fase === "reta") parados.add(d);
        }
        const proprios = partes.get(p.id)?.proprios ?? new Set();
        if (fase !== "aprender" || !proprios.size) continue;
        for (const id of proprios) {
            const d = baralhoDoNovo.get(id);
            ritmo.set(d, (ritmo.get(d) ?? 0) + p.porDia / proprios.size);
        }
    }
    for (const d of parados) ritmo.set(d, 0);
    // os de cima somam o que a prova pede; os de dentro podem arredondar para cima, porque o de cima segura
    const topos = inteiros(new Map([...noPlano].filter((d) => !arvore.acima(d).some((c) => noPlano.has(c))).map((d) => [d, somar(ritmo, d)])));
    const daMateria = (d) => (juntos && !parados.has(d) ? topos.get(arvore.acima(d).find((c) => topos.has(c))) : undefined);
    for (const d of noPlano) {
        pôr(d, { new: topos.get(d) ?? daMateria(d) ?? paraCima(somar(ritmo, d)) });
        // o baralho de cima também limita: só sobe se estiver segurando a prova
        for (const cima of arvore.acima(d)) {
            if (!noPlano.has(cima)) pôr(cima, { newMin: Math.max(paraCima(somar(ritmo, cima)), somar(topos, cima)) });
        }
    }
    if (total) {
        // em recuperação ou na reta final não entra novo: a parte fica com as outras
        const fora = new Set(recs.flatMap((r) => arvore.abaixo(r.did)));
        const decks = raizes.map((d) => ({ did: d, restam: somar(restam, d), plano: alvo.get(d)?.new ?? alvo.get(d)?.newMin ?? 0, peso: fora.has(d) || parados.has(d) ? 0 : d === total.mais ? 2 : 1 }));
        for (const d of decks) if (!d.peso) d.plano = 0;
        const cabe = repartirTotal(total.q, decks);
        for (const raiz of raizes) {
            for (const d of arvore.abaixo(raiz)) {
                if (parados.has(d)) continue;
                const { newMin, ...resto } = alvo.get(d) ?? {};
                // dentro da matéria, quem manda é o limite dela: o de dentro só sobe se for menor, e zero continua zero
                alvo.set(d, d === raiz ? { ...resto, new: cabe.get(raiz) } : resto.new === undefined ? { ...resto, newMin: cabe.get(raiz), zeroFica: true } : { ...resto, new: Math.min(cabe.get(raiz), resto.new) });
            }
        }
    }
    for (const r of recs) {
        const fila = somar(atrasados, r.did), cota = Math.min(r.cota, fila);
        for (const d of arvore.abaixo(r.did)) {
            const parte = fila ? cota * somar(atrasados, d) / fila : 0;
            alvo.set(d, { review: paraCima(parte) + somar(vencemHoje, d), new: 0 });
        }
    }
    return alvo;
}

/** Decide o novo valor de um campo sem perder o que a pessoa tinha nem o que ela mudar à mão. */
export function decidirCampo(atual, guardado, quer, solto) {
    if (guardado && atual !== guardado.posto) return { valor: atual, guardado: undefined, solto: quer !== undefined };
    if (quer === undefined) return { valor: guardado ? guardado.era : atual, guardado: undefined, solto: false };
    if (solto) return { valor: atual, guardado: undefined, solto: true };
    return { valor: quer, guardado: { era: guardado ? guardado.era : atual, posto: quer }, solto: false };
}

/** Cartões por dia nas próximas semanas: o que já vence, os novos e as voltas deles. */
export function cargaPorDia(vencem, novos, porDia, diasAprender) {
    const entram = vencem.map((_, k) => (k < diasAprender ? Math.min(porDia, Math.max(0, novos - porDia * k)) : 0));
    return vencem.map((v, k) => ({ novos: entram[k], revisoes: v + soma(VOLTAS.map((d) => entram[k - d] ?? 0)) }));
}

/** Só avisa de novo depois de "manter" se a conta piorar de verdade. */
export function devePerguntar(necessario, prova) {
    return necessario > prova.porDia && necessario >= (prova.mantido ? Math.ceil(prova.mantido * 1.15) : 0);
}

/**
 * Criar, mudar ou excluir uma prova muda a conta das que dividem cartões com ela.
 * Só mexe em quem teve a conta alterada por isso; quem está atrasado continua sendo
 * perguntado. `antes` e `depois`: Map id -> novos por dia necessários.
 */
export function ajustarVizinhas(provasAntes, provas, antes, depois) {
    return provas.map((p) => {
        const era = provasAntes.find((o) => o.id === p.id);
        const de = antes.get(p.id), para = depois.get(p.id);
        if (!era || JSON.stringify(era) !== JSON.stringify(p) || !para || de === para) return p;
        const { mantido, ...resto } = p;
        const porDia = mantido ? Math.min(p.porDia, para) : para;
        return { ...resto, porDia, ...(mantido && porDia < para ? { mantido: para } : {}) };
    });
}
