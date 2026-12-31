/*
 * Contas do Modo simples. Só números: nada aqui lê ou muda a coleção.
 * Licença: GNU AGPL v3 ou posterior, a mesma do Anki.
 */
import { minutosDoRitmo, novosNoTempo, revisoesPorNovo } from "./tempo-contas.js";

export const DIAS_DA_SEMANA = ["Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado", "Domingo"];

/** Quantas revisões cabem em 5 minutos. */
export const cabemEm5Min = (segundos) => Math.max(5, Math.floor(300 / segundos.revisao));

/** As respostas da primeira pergunta. "sem": ainda não há data para perguntar. */
export const OBJETIVOS = [
    { id: "data", nome: "Concurso com data", icone: "alvo" },
    { id: "sem", nome: "Concurso sem edital", icone: "busca" },
    { id: "faculdade", nome: "Faculdade", icone: "livro" },
    { id: "idiomas", nome: "Idiomas", icone: "fala" },
];
/** O limite do Anki vale para cada baralho: aqui, o tempo é dividido entre eles. */
export const novosEmCada = (minutosPorDia, segundos, baralhos) => Math.max(1, Math.floor(novosNoTempo(minutosPorDia, segundos) / Math.max(1, baralhos)));
/** Cada novo por dia acaba pedindo umas 10 revisões por dia, e o limite precisa caber todas; senão o Anki segura os cartões novos. */
export const revisoesPara = (novos, atual = 200) => Math.max(atual, novos * 10);

/** Já estuda no Anki há tempo? Então os limites são escolha da pessoa, e o app não pergunta sozinho. */
export const veterano = (respostas, primeira, agora) => respostas > 1000 || (respostas > 0 && agora - primeira > 30 * 86400000);

/** Com menos que isto, o FSRS ainda tem pouco com o que aprender ("a few hundred", no manual do Anki). */
export const REVISOES_PARA_OTIMIZAR = 300;
/**
 * O manual do Anki recomenda otimizar uma vez por mês. `dias` é a conta do próprio motor, que vale também para
 * quem otimiza em outro aparelho; ele devolve 0 quando nunca foi feita, e aí vale a data guardada aqui.
 */
export const horaDeOtimizar = ({ revisoes, dias, ultima, agora }) => revisoes >= REVISOES_PARA_OTIMIZAR && (dias ? dias >= 30 : !ultima || agora - ultima >= 30 * 86400000);

/** Dias seguidos de estudo. `dias` = há quantos dias foi cada estudo (0 = hoje). Hoje ainda em aberto não quebra. */
export function sequencia(dias) {
    const feitos = new Set(dias);
    let d = feitos.has(0) ? 0 : 1, total = 0;
    while (feitos.has(d + total)) total++;
    return { dias: total, estudouHoje: feitos.has(0) };
}

/** Os baralhos de cima, com o que falta hoje. O "Padrão" vazio não aparece se houver outro. */
export function baralhos(raiz, cartoes) {
    const montar = (no) => {
        const filhos = no.children.map(montar), proprio = cartoes.get(String(no.deckId)) ?? { total: 0, vistos: 0 };
        return {
            did: String(no.deckId), nome: no.name, filtrado: no.filtered, novos: no.newCount, aprendendo: no.learnCount, revisar: no.reviewCount,
            falta: no.newCount + no.learnCount + no.reviewCount, filhos,
            total: filhos.reduce((t, f) => t + f.total, proprio.total), vistos: filhos.reduce((t, f) => t + f.vistos, proprio.vistos),
        };
    };
    const todos = raiz.children.map(montar), uteis = todos.filter((b) => !(b.did === "1" && !b.total && !b.filhos.length));
    return uteis;
}
/** Os baralhos de cima que ainda têm cartão novo. */
export const comNovos = (lista) => lista.filter((b) => !b.filtrado && b.total > b.vistos);
export const somarHoje = (lista) => lista.reduce((t, b) => ({ novos: t.novos + b.novos, aprendendo: t.aprendendo + b.aprendendo, revisar: t.revisar + b.revisar, falta: t.falta + b.falta }), { novos: 0, aprendendo: 0, revisar: 0, falta: 0 });

/** O que vem amanhã num baralho: as revisões que vencem mais o que sobrou, e os novos, dentro dos limites. */
export const amanha = ({ vencem, sobra, novos, limiteRevisoes, limiteNovos }) => ({ novos: Math.min(novos, limiteNovos), revisar: Math.min(vencem + sobra, limiteRevisoes) });

/** Dias leves do Anki: 1 = normal, 0,5 = reduzido, 0 = mínimo. Segunda é o primeiro. */
export const lerDiasLeves = (v) => DIAS_DA_SEMANA.map((_, i) => (v?.length === 7 ? v[i] < 1 : false));
export const gravarDiasLeves = (marcados, antes) => (marcados.some(Boolean) ? marcados.map((m, i) => (m ? (antes?.length === 7 && antes[i] < 1 ? antes[i] : 0.5) : 1)) : []);

/** Só o cartão com o estilo de fábrica do Anki ganha letra maior; o que a pessoa personalizou fica igual. */
export const estiloDeFabrica = (css) => /\.card\s*\{[^}]*font-family:\s*arial;?[^}]*font-size:\s*20px/i.test(css ?? "");

const FONTES_COMUNS = /^(?:-apple-system|system-ui|blinkmacsystemfont|"?segoe ui"?|roboto|ubuntu|arial|helvetica|"?helvetica neue"?|sans-serif|ui-sans-serif)$/i;
/** Preto, branco e os cinzas quase iguais a eles. */
const corComum = (v) => {
    if (/^(?:black|white|inherit|transparent|none)$/.test(v)) return true;
    const x = /^#([\da-f]{3}|[\da-f]{6})$/.exec(v)?.[1], [r, g, b] = x ? (x.length === 3 ? [...x].map((c) => c + c) : x.match(/../g)).map((c) => parseInt(c, 16)) : [];
    return !!x && Math.max(r, g, b) - Math.min(r, g, b) <= 6 && (r <= 60 || r >= 215);
};
const BASICAS = {
    "font-family": (v) => v.split(",").every((x) => FONTES_COMUNS.test(x.trim())),
    "font-size": (v) => /^(?:1[4-9]|2[0-4])(?:\.\d+)?px$/.test(v), "line-height": (v) => /^(?:1(?:\.\d+)?|normal)$/.test(v), "text-align": (v) => /^(?:left|center|start)$/.test(v),
    color: (v) => corComum(v), background: (v) => corComum(v), "background-color": (v) => corComum(v),
};
/**
 * O visual mais básico possível, como o que outros apps escrevem ao exportar: letra comum, preto no branco e nada
 * além disso. Ele segue o desenho do app; qualquer regra a mais (cor, fonte própria, moldura, classe) é escolha de
 * quem fez o cartão, e ele fica igual.
 */
export function estiloSimples(css) {
    if (estiloDeFabrica(css)) return true;
    const limpo = (css ?? "").replace(/\/\*[\s\S]*?\*\//g, " "), regras = [...limpo.matchAll(/([^{}]+)\{([^{}]*)\}/g)];
    if (!regras.length || limpo.replace(/[^{}]+\{[^{}]*\}/g, "").trim()) return false;
    const pares = (x) => x.split(";").map((d) => d.split(/:(.*)/s).slice(0, 2).map((y) => y?.trim().toLowerCase())).filter(([p]) => p);
    let cartao = false;
    for (const [, seletores, corpo] of regras) for (const s of seletores.split(",").map((x) => x.trim())) {
        if (/^(?:\.card|(?:\.card)?\.night_?mode(?:\s*\.card)?)$/i.test(s)) {
            cartao ||= /^\.card$/i.test(s);
            if (!pares(corpo).every(([p, v]) => BASICAS[p]?.(v))) return false;
        } else if (!/^(?:ul|ol|li|p|hr|img)$/i.test(s) || !pares(corpo).every(([p]) => /^(?:margin|padding|max-width|max-height|height|width)(?:-|$)/.test(p))) return false;
    }
    return cartao;
}

/** O prazo do botão, como se fala: "<10min(s)" vira "<10 min"; "6,2mês(es)", "6,2 meses". */
export function prazo(texto) {
    const t = (texto ?? "").replace(/[\u2066-\u2069]/g, "").trim(), [, menos, numero, unidade] = /^(<?)\s*([\d.,]+)\s*(.+)$/.exec(t) ?? [];
    if (!numero) return t;
    const um = Number(numero.replace(",", ".")) === 1, limpa = unidade.replace(/\((s|es)\)$/, "");
    const nomes = { s: "s", seg: "s", min: "min", h: um ? "hora" : "horas", hora: um ? "hora" : "horas", d: um ? "dia" : "dias", dia: um ? "dia" : "dias", "mês": um ? "mês" : "meses", mo: um ? "mês" : "meses", ano: um ? "ano" : "anos", a: um ? "ano" : "anos" };
    // "5,1 horas" é precisão que não ajuda ninguém
    const redondo = /^h/.test(limpa) && Number(numero.replace(",", ".")) >= 1.5 ? String(Math.round(Number(numero.replace(",", ".")))) : numero;
    return `${menos}${redondo} ${nomes[limpa] ?? limpa}`;
}
/** Os passos que o Anki traz de fábrica: 1 e 10 minutos no cartão novo, 10 minutos no que foi esquecido. */
export const comPassosDeFabrica = ({ learnSteps, relearnSteps }) => String(learnSteps) === "1,10" && String(relearnSteps) === "10";
/**
 * O que um número de novos por dia pede: em quantos dias acabam, e quantas revisões e minutos no dia mais cheio.
 * `restam`: cartões novos de cada deck. `cada`: um número só, ou um por deck.
 */
export function contaDosNovos(restam, cada, segundos) {
    const partes = restam.map((r, i) => ({ r, q: Math.min(r, Array.isArray(cada) ? cada[i] : cada) })).filter((x) => x.q > 0).map(({ r, q }) => ({ q, d: diasParaVerTudo(r, q) }));
    const soma = (f) => partes.reduce((t, x) => t + f(x), 0);
    return {
        novos: soma((x) => x.q), faltam: restam.reduce((t, r) => t + r, 0), dias: Math.max(0, ...partes.map((x) => x.d)),
        revisoes: Math.round(soma((x) => x.q * revisoesPorNovo(x.d))), minutos: soma((x) => minutosDoRitmo(x.q, segundos, x.d)),
    };
}
/** "volta às 21:40", "2 voltam a partir das 21:40": quando há mais de um, a hora é a do primeiro. */
export const aPartirDe = (q, hora) => (q > 1 && hora.startsWith("às ") ? `a partir das ${hora.slice(3)}` : hora);
/** Em quantos dias os cartões novos de um deck acabam, vendo `porDia`. */
export const diasParaVerTudo = (faltam, porDia) => Math.ceil(faltam / Math.max(1, porDia));
/**
 * De novo em 10 minutos; Difícil, Bom e Fácil em dias. É o "Agendamento personalizado" do próprio Anki, para decks
 * sem passos: os dias continuam sendo os do FSRS, só o prazo do erro muda (sem isto, 5 horas no novo e 1 dia no antigo).
 */
export const MARCA_DE_NOVO = "Sophos: De novo volta em 10 minutos";
export const DE_NOVO = `// ${MARCA_DE_NOVO}
const estado = (s) => s.normal ?? s.filtered?.rescheduling?.originalState;
const erro = estado(states.again);
if (erro?.review) {
    const review = erro.review;
    delete erro.review;
    erro.relearning = { review, learning: { remainingSteps: 0, scheduledSecs: 600, elapsedSecs: 0, ...(review.memoryState && { memoryState: review.memoryState }) } };
} else if (erro?.relearning ?? erro?.learning) (erro.relearning?.learning ?? erro.learning).scheduledSecs = 600;
for (const s of [states.hard, states.good]) {
    const certo = estado(s), curto = certo?.relearning?.learning ?? certo?.learning;
    if (!curto) continue;
    const memoria = curto.memoryState && { memoryState: curto.memoryState };
    certo.review = { easeFactor: 2.5, lapses: 0, leeched: false, ...certo.relearning?.review, ...memoria, elapsedDays: 0, scheduledDays: 1 };
    delete certo.relearning;
    delete certo.learning;
}`;
/**
 * Com os passos do Anki (1 e 10 minutos), "Difícil" repete o mesmo passo para sempre. Aqui a primeira vez é a do Anki;
 * se a resposta é Difícil outra vez, o cartão sai para o dia seguinte. O motor não diz qual foi o último botão, então o
 * primeiro Difícil deixa uma marca no próprio cartão (customData, do Anki), que some na resposta seguinte.
 */
export const MARCA_DIFICIL = "Sophos: Difícil repetido sai do dia";
export const DIFICIL_SAI = `// ${MARCA_DIFICIL}
const estado = (s) => s?.normal ?? s?.filtered?.rescheduling?.originalState;
const antes = estado(states.current), passo = antes?.relearning?.learning ?? antes?.learning;
const certo = estado(states.hard), curto = certo?.relearning?.learning ?? certo?.learning;
const repetido = !!passo && (customData.hard.dif === 1 || passo.scheduledSecs >= 300);
for (const b of ["again", "hard", "good", "easy"]) delete customData[b].dif;
if (curto && !repetido) customData.hard.dif = 1;
if (curto && repetido) {
    const memoria = curto.memoryState && { memoryState: curto.memoryState };
    certo.review = { easeFactor: 2.5, lapses: 0, leeched: false, ...certo.relearning?.review, ...memoria, elapsedDays: 0, scheduledDays: 1 };
    delete certo.relearning;
    delete certo.learning;
}`;
/** A hora em que volta quem ainda aparece hoje: "às 21:40" ou, depois da meia-noite, "amanhã". */
export function horaDaVolta(ms, agora) {
    const d = new Date(ms), mesmoDia = d.toDateString() === new Date(agora).toDateString();
    return mesmoDia ? `às ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}` : "amanhã";
}

/** O texto de um lado do cartão, para a voz do aparelho ler. */
export function textoFalado(html, lado) {
    let t = html.replace(/<(style|script)[^>]*>[\s\S]*?<\/\1>/gi, " ");
    const corte = lado === "resposta" ? t.search(/<hr[^>]*id=["']?answer/i) : -1;
    if (corte >= 0) t = t.slice(corte);
    t = t.replace(/<(?:div class="sophos-fonte"|details class="sophos-artigo")[\s\S]*$/i, " "); // a fonte dos cartões do Criar rápido se lê, não se ouve
    return t.replace(/<(br|\/p|\/div|\/li|hr)[^>]*>/gi, ". ").replace(/<[^>]+>/g, "").replace(/\[anki:[^\]]*\]|\[sound:[^\]]*\]/g, " ").replace(/\[\.\.\.\]/g, " lacuna ")
        .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, " ").replace(/(\s*\.\s*){2,}/g, ". ").replace(/^[\s.]+/, "").trim();
}

/** "hoje, 14h05", "ontem, 23h10" ou "12 de março". */
export function quando(ms, agora) {
    const a = new Date(ms), b = new Date(agora), zero = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    const passou = Math.round((zero(b) - zero(a)) / 86400000), hora = `${a.getHours()}h${String(a.getMinutes()).padStart(2, "0")}`;
    if (passou <= 0) return `hoje, ${hora}`;
    if (passou === 1) return `ontem, ${hora}`;
    return a.toLocaleDateString("pt-BR", { day: "numeric", month: "long", ...(a.getFullYear() !== b.getFullYear() && { year: "numeric" }) });
}
