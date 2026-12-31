/*
 * Criar rápido: tira do texto a marca-d'água com os dados de quem comprou o PDF.
 * Licença: GNU AGPL v3 ou posterior, a mesma do Anki.
 *
 * O PDF de curso traz o CPF e o nome do aluno em cada página. O texto do cartão e o do campo
 * "Artigo" vão junto quando o deck é compartilhado, então a marca sai antes de virar cartão.
 */
const NUMERO = "(?<![\\d.\\-/])\\d{3}\\.?\\d{3}\\.?\\d{3}-?\\d{2}(?![\\d/]|[.\\-]\\d)";
const NOME = "\\p{Lu}[\\p{L}'’.]+(?:\\s+(?:(?:d[aeo]s?|e)\\s+)?\\p{Lu}[\\p{L}'’.]*){1,7}";
const LIGA = "\\s*[-–—|:,•]\\s*", EMAIL = "[\\w.+-]+@[\\w-]+(?:\\.[\\w-]+)+";
/** Com pontos e traço, é CPF. Só com números, precisa bater com os dois dígitos do fim: processo e telefone ficam. */
function ehCpf(t) {
    if (/^\d{3}\.\d{3}\.\d{3}-\d{2}$/.test(t)) return true;
    const d = t.replace(/\D/g, "");
    return d.length === 11 && !/^(\d)\1+$/.test(d) && [9, 10].every((k) => ([...d.slice(0, k)].reduce((s, x, i) => s + Number(x) * (k + 1 - i), 0) * 10) % 11 % 10 === Number(d[k]));
}
export const temCpf = (texto) => [...String(texto ?? "").matchAll(new RegExp(NUMERO, "g"))].some((m) => ehCpf(m[0]));

const escapar = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+");
/** O texto sem o CPF, o nome e o e-mail da marca. As outras linhas saem como entraram. */
export function semMarca(texto) {
    const t = String(texto ?? ""), nomes = new Set();
    if (!temCpf(t) && !t.includes("@")) return t;
    // primeiro, as linhas que são só a marca: nelas o nome está inteiro
    const so = [new RegExp(`^\\W*(?:CPF\\W*)?(${NUMERO})(?:${LIGA}|\\s+)(${NOME})\\W*$`, "u"), new RegExp(`^\\W*(${NOME})(?:${LIGA}|\\s+)(?:CPF\\W*)?(${NUMERO})\\W*$`, "u")];
    const linhas = t.split("\n");
    for (const l of linhas) for (const [i, re] of so.entries()) { const m = re.exec(l); if (m && ehCpf(m[i ? 2 : 1])) nomes.add(m[i ? 1 : 2].replace(/\s+/g, " ").trim()); }
    const conhecidos = [...nomes].sort((a, b) => b.length - a.length).map(escapar).join("|"), sobra = /^[\s\W]*(?:(?:cpf|nome|alun[oa]|e-?mail|licenciad[oa]|exclusiv[oa]|uso|para|por|de|do|da|este|material|pertence|a|impresso|comprad[oa]|c[óo]pia)[\s\W]*)*$/i;
    return linhas.flatMap((l) => {
        let x = l;
        if (conhecidos) x = x.replace(new RegExp(`(?:${conhecidos})`, "giu"), " ");
        x = x.replace(new RegExp(`(?:CPF\\W{0,3})?(${NUMERO})(?:\\s*[-–—|]\\s*(?=\\s|$))?`, "g"), (tudo, n) => (ehCpf(n) ? " " : tudo));
        if (new RegExp(`^\\W*(?:(?:${NOME})\\W+)?${EMAIL}\\W*$`, "u").test(x)) return [];
        if (x === l) return [l];
        return sobra.test(x) ? [] : [x.replace(/^\s*[-–—|:]\s+|\s+[-–—|:]\s*$/g, "").replace(/ {2,}/g, " ").trim()];
    }).join("\n");
}
