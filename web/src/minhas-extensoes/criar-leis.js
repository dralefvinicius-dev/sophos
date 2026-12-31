/*
 * Criar rápido: o que o app sabe das leis mais estudadas. Licença: GNU AGPL v3 ou posterior, a mesma do Anki.
 *
 * Serve para sugerir a matéria, avisar da lei anterior à Constituição de 1988 e perguntar item a
 * item nos grupos que a prova mistura. Lei que não está aqui funciona igual, só sem essas ajudas.
 */
const semAcento = (t) => String(t ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
/** [como a lei é chamada, a matéria dela, se a linha junta várias leis]. O CPC vem antes do Código Civil, e o CPP, antes do Penal. */
const LEIS = [
    [/\bctn\b|tributario nacional|\b5\.?172\b/, /tribut/],
    [/\bn?cpc\b|processo civil|\b13\.?105\b/, /process\w* civil/],
    [/\bcpp\b|processo penal|\b3\.?689\b/, /process\w* penal/],
    [/\bclt\b|leis do trabalho|\b5\.?452\b/, /trabalh/],
    [/\bcf\b|\bcrfb\b|constituicao/, /constitucional/],
    [/\b(?:8\.?112|9\.?784|8\.?429|8\.?666|14\.?133|8\.?987|11\.?079|12\.?527|10\.?520|3\.?365)\b|improbidade|licitac/, /administrativ/, true],
    [/\bcdc\b|defesa do consumidor|\b8\.?078\b/, /consumidor/],
    [/\b(?:8\.?212|8\.?213)\b|previdencia/, /previdenci/, true],
    [/\b4\.?320\b|responsabilidade fiscal/, /financeir|orcament/, true],
    [/\bcp\b|codigo penal|\b2\.?848\b/, /penal/],
    [/\bcc\b|codigo civil|\b10\.?406\b/, /^(?!.*process).*\bcivil/],
];
/** O padrão que reconhece a lei num texto já sem acentos, ou null. */
export function padraoDaLei(nome) {
    const n = semAcento(nome), conhecida = LEIS.find(([lei, , varias]) => !varias && lei.test(n))?.[0], num = /\b(\d{1,3}\.?\d{3}|\d{2,3})\b/.exec(n.replace(/[/ ](?:de )?(?:19|20)\d\d\b/g, " "))?.[1];
    return conhecida ?? (num ? new RegExp(`(?<![\\d.])${num.replace(".", "").replace(/(\d{3})$/, "\\.?$1")}(?![\\d]|\\.\\d)`) : null);
}
/** A matéria que combina com a lei: antes, o deck com o nome dela. `lista` é [{ did, nome: "Tributário › CTN" }]. */
export function materiaPelaLei(nome, lista) {
    const n = semAcento(nome).trim();
    if (!n) return null;
    const lei = LEIS.find(([re]) => re.test(n)), partes = lista.map((m) => ({ m, p: m.nome.split(" › ").map(semAcento) }));
    return (partes.find(({ p }) => p.at(-1) === n) ?? (lei && (partes.find(({ p }) => p.length > 1 && lei[0].test(p.at(-1))) ?? partes.find(({ p }) => lei[1].test(p[0])) ?? partes.find(({ p }) => lei[1].test(p.at(-1))))))?.m.did ?? null;
}

const ANOS = [[/\bctn\b|tributario nacional|\b5\.?172\b/, 1966], [/\bcppm\b|\bcpm\b|penal militar/, 1969], [/\bcpp\b|processo penal/, 1941], [/\bcp\b|codigo penal/, 1940], [/\bclt\b|leis do trabalho/, 1943], [/\blindb\b|introducao as normas/, 1942], [/codigo eleitoral/, 1965], [/codigo comercial/, 1850]];
const numero = (t) => Number(t.replace(/\./g, ""));
/** A lei é anterior à Constituição de 1988? Devolve null ou { ano }, com o ano quando dá para saber. */
export function antesDe88(nome, cabeca = "") {
    const n = semAcento(nome), topo = semAcento(cabeca);
    if (!n.trim() || /constituicao|\bcf\b|\bcrfb\b/.test(n)) return null;
    const curto = /\d\/(\d{2})(?!\d)/.exec(n)?.[1], escrito = Number(/(?:\bde |\/|, )(1[89]\d\d|20\d\d)\b/.exec(n)?.[1] ?? (curto && (Number(curto) > 30 ? `19${curto}` : `20${curto}`)) ?? ANOS.find(([re]) => re.test(n))?.[1] ?? /\b(?:lei|decreto)\b[^\n]{0,40}?\bde (1[89]\d\d|20\d\d)\b/.exec(topo)?.[1] ?? 0);
    if (escrito) return escrito < 1988 ? { ano: escrito } : null;
    // sem o ano, a numeração diz: a última lei antes da Constituição foi a 7.675
    if (/decreto-?\s?lei/.test(n)) return { ano: null };
    const complementar = /(?:\blc\b|lei complementar)\D{0,6}([\d.]+)/.exec(n), decreto = /\bdecreto\b\D{0,6}([\d.]+)/.exec(n), lei = /\blei\b\D{0,6}([\d.]+)/.exec(n);
    if (complementar) return numero(complementar[1]) <= 58 ? { ano: null } : null;
    if (decreto) return numero(decreto[1]) >= 18000 && numero(decreto[1]) < 96900 ? { ano: null } : null;
    return lei && numero(lei[1]) >= 100 && numero(lei[1]) <= 7675 ? { ano: null } : null;
}
/** Trechos que continuam no texto da lei, mas não valem mais: o cartão vem desmarcado, com o motivo. */
const SEM_VALOR = [[/\bctn\b|tributario nacional|\b5\.?172\b/, { "15/III": "A Constituição de 1988 não repetiu este caso (art. 148). Para a doutrina, ele não foi recepcionado." }]];
export const cuidadosDaLei = (nome) => SEM_VALOR.find(([re]) => re.test(semAcento(nome)))?.[1] ?? {};

/** Grupos que a prova mistura: em vez de decorar a lista, a pergunta é de que grupo é cada item. */
const GRUPOS = [
    { pergunta: "suspensão da exigibilidade, extinção ou exclusão do crédito tributário?", de: [[/^suspendem a exigibilidade do credito tributario:$/, "Suspensão da exigibilidade"], [/^extinguem o credito tributario:$/, "Extinção"], [/^excluem o credito tributario:$/, "Exclusão"]] },
];
export function grupoDaLista(cabeca) {
    const c = semAcento(cabeca).trim();
    for (const g of GRUPOS) { const achou = g.de.find(([re]) => re.test(c)); if (achou) return { pergunta: g.pergunta, resposta: achou[1] }; }
    return null;
}
