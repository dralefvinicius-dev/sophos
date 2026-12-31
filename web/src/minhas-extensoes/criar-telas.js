/*
 * Criar rápido: a aba Criar, a colagem, o PDF, o pedido para a IA e a lista de revisão.
 * Licença: GNU AGPL v3 ou posterior, a mesma do Anki.
 *
 * Nada é gravado na coleção antes de "Salvar": o que o app sugere fica num rascunho, só neste
 * aparelho, até a pessoa marcar o que quer guardar.
 */
import { pickFiles } from "$web/app/files";

import { botao, cartoes, criarFolha, criarPaginas, dias, h, n, novosPorDia, plural } from "./comum.js";
import { abrirEditor, caixa, campo, chave, NOMES } from "./criar-editor.js";
import { apelido, dataFalada } from "./criar-guarda.js";
import { lerResposta, montarPedido } from "./criar-ia.js";
import { criarTelaDeImagem } from "./criar-imagem.js";
import { antesDe88, materiaPelaLei } from "./criar-leis.js";
import { escolherVersoes, limparHtml, limparTexto, nomeDaLei, separar } from "./criar-lei.js";
import { abrirPdf, ErroDePdf } from "./criar-pdf.js";
import { semMarca } from "./criar-pessoal.js";
import { assunto, conferir, dividir, escondido, pedacos, quantos, semCartao, sugerirDaLei, sugerirDoTexto } from "./criar-sugestoes.js";
import { icone } from "./modo-simples-estilo.js";
import { normal, palavras } from "./treino-perguntas.js";

const quieto = { alertOnError: false };
const PEDACO = 60, PAGINAS_DE_UMA_VEZ = 40, MAXIMO_DE_PAGINAS = 120, BLOCO = 3000, LISTA_GRANDE = 40;
const hojeISO = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const semFormato = (nome) => semMarca(nome.replace(/\.pdf$/i, ""));

export function criarTelasDeCriar({ api, guarda, ler, guardar, telaMudou, mudou, estudar }) {
    const folha = criarFolha(telaMudou, "cr-folha");
    const paginas = criarPaginas({ telaMudou, icone, classe: "cr-tela", aoFechar: (estava) => { folha.fechar(); if (estava) mudou(); } }), { ir, voltar, fechar, refazer } = paginas;
    const avisar = (titulo, texto, ...botoes) => folha.abrir(titulo, h("p", { class: "pe-s cr-diz" }, texto), h("div", { class: "pe-pilha" }, botoes.length ? botoes : botao("Entendi", folha.fechar)));

    async function materias() {
        const t = await api.backend.deckTree({ now: BigInt(Math.floor(Date.now() / 1000)) }, quieto), saida = [];
        (function andar(no, antes) { for (const f of no.children) if (!f.filtered) { const nome = antes ? `${antes} › ${f.name}` : f.name; saida.push({ did: String(f.deckId), nome }); andar(f, nome); } })(t, "");
        return saida;
    }
    const paraEscolher = (lista) => { const ultima = ler().materia; return lista.find((m) => m.did === ultima)?.did ?? lista.find((m) => m.did !== "1")?.did ?? lista[0]?.did ?? "1"; };
    /** A matéria que combina com a lei: onde ela já tem cartões, a que o nome dela indica ou a última usada. */
    async function materiaCerta(lista, nome) {
        const usada = nome.trim() ? await guarda.materiaUsada(nome).catch(() => null) : null;
        return lista.find((m) => m.did === usada)?.did ?? materiaPelaLei(nome, lista) ?? paraEscolher(lista);
    }
    /** Acompanha o nome da lei enquanto a pessoa não escolher a matéria com o dedo. */
    async function acertarMateria(lista, e) {
        if (e.escolheu) return;
        const nome = e.nome, did = await materiaCerta(lista, nome);
        if (e.escolheu || e.nome !== nome) return;
        e.did = did;
        const s = paginas.tela()?.querySelector('select[aria-label="Matéria"]');
        if (s) s.value = did;
    }
    const linhaDaMateria = (lista, atual, aoMudar) => {
        const s = h("select", { "aria-label": "Matéria", onchange: () => { guardar({ materia: s.value }); aoMudar(s.value); } }, lista.map((m) => h("option", { value: m.did }, m.nome)));
        s.value = atual;
        return h("label", { class: "pe-rw" }, h("span", { class: "pe-g" }, "Matéria"), s, icone("baixo"));
    };

    // --- a aba Criar
    async function telaCriar() {
        const seta = () => h("span", { class: "pe-seta", "aria-hidden": "true" }, "›"), linha = (desenho, texto, nota, onclick) => h("button", { type: "button", class: "pe-rw", onclick }, h("span", { class: "ms-ic" }, icone(desenho)), h("span", { class: "pe-g" }, texto, nota && h("small", null, nota)), seta());
        const espera = await guarda.rascunhos();
        return [
            h("header", { class: "ms-cab" }, h("h1", { tabindex: "-1" }, "Criar")),
            h("div", { class: "pe-ls" },
                linha("texto", "Colar lei ou texto", "Separa os artigos e sugere os cartões", () => void colar()),
                linha("doc", "Escolher PDF", "Lê o texto aqui mesmo, no aparelho", () => void escolherPdf((x) => colar(x))),
                linha("brilho", "Com ajuda da IA", "Você copia o pedido e cola no Claude", () => void comIA()),
                linha("imagem", "Imagem com parte escondida", "Mapa, tabela ou esquema", () => void imagem()),
                linha("soma", "Um cartão só", "O editor que você já usa", () => api.actions.onAddCard())),
            espera.length > 0 && h("div", { class: "pe-hd" }, "Esperando você revisar"),
            espera.length > 0 && h("div", { class: "pe-ls" }, espera.map((r) => linha("lap", r.titulo, `${plural(r.cartoes.length, "sugestão, ainda não salva", "sugestões, nenhuma salva ainda")}`, () => void revisar(r)))),
            h("p", { class: "pe-ft" }, `Nenhum cartão entra sem a sua aprovação.${espera.length ? " A lista fica só neste aparelho até você salvar." : ""}`),
        ].filter(Boolean);
    }

    // --- colar
    async function colar({ texto = "", nome = "", avisos = [], arquivo = null } = {}) {
        const lista = await materias(), e = { texto, nome, avisos, did: await materiaCerta(lista, nome), escolheu: false, revogados: 0, quer: { prazos: true, excecoes: true, julgar: true, definicoes: true, ...ler().quer }, falta: "", procurando: false, dica: "" };
        const usadas = await guarda.leisUsadas().catch(() => []);
        const pagina = { titulo: arquivo ? "Texto do PDF" : "Colar lei ou texto", montar };
        /** Recebe o que foi colado. Com a formatação do site, o que está riscado fica de fora. */
        function receber({ html, simples }, area) {
            const comFormato = html && /<(?:p|div|br|li|span|s|strike|del)\b/i.test(html), r = comFormato ? limparHtml(html) : limparTexto(simples ?? "");
            const novo = r.texto || simples || "", { selectionStart: a = e.texto.length, selectionEnd: b = a } = area ?? {};
            e.texto = `${e.texto.slice(0, a)}${a && !/\n$/.test(e.texto.slice(0, a)) ? "\n" : ""}${novo}${e.texto.slice(b)}`;
            e.revogados += r.revogados;
            e.nome ||= nomeDaLei(comFormato ? novo : simples ?? "");
            void acertarMateria(lista, e);
            e.dica = !r.comRisco && !r.revogados && /\((?:Reda[çc][ãa]o dada|Inclu[íi]d|Acrescid)/i.test(simples ?? "") && !comFormato ? "O texto veio sem a formatação do site. Se houver trecho riscado no Planalto, confira: ele pode ter vindo junto." : "";
            refazer(pagina);
        }
        async function doIphone() {
            try {
                const [item] = await navigator.clipboard.read(), pega = async (tipo) => (item.types.includes(tipo) ? (await item.getType(tipo)).text() : "");
                const html = await pega("text/html"), simples = await pega("text/plain");
                if (html || simples) return receber({ html, simples });
                avisar("Nada para colar", "Copie o texto da lei no Safari e volte aqui.");
            } catch {
                paginas.tela()?.querySelector("textarea")?.focus();
                e.dica = "Toque e segure na caixa de texto e escolha Colar.";
                refazer(pagina);
            }
        }
        function montar() {
            const area = caixa({ rows: arquivo ? 11 : 9, "aria-label": "Texto da lei", placeholder: "Cole aqui os artigos, a lei inteira ou o seu resumo.", oninput: () => { const tinha = !!e.texto.trim(); e.texto = area.value; if (tinha !== !!e.texto.trim()) { achar.disabled = !e.texto.trim(); acao.replaceChildren(...acoes()); } }, onpaste: (ev) => {
                const html = ev.clipboardData?.getData("text/html"), simples = ev.clipboardData?.getData("text/plain");
                if (!html && !simples) return;
                ev.preventDefault();
                e.texto = area.value;
                receber({ html, simples }, area);
            } }, e.texto);
            const acoes = () => [e.texto.trim() ? h("button", { type: "button", class: "ms-link", onclick: () => { Object.assign(e, { texto: "", revogados: 0, dica: "", avisos: [], falta: "" }); refazer(pagina); } }, "Limpar") : !arquivo && navigator.clipboard?.read && botao("Colar", () => void doIphone(), "q ms-menor")].filter(Boolean);
            const acao = h("div", { class: "cr-acao" }, acoes()), achar = botao(e.procurando ? "Procurando..." : "Achar os cartões", () => void procurar());
            achar.disabled = e.procurando || !e.texto.trim();
            const lei = campo({ placeholder: "Ex.: Lei 8.112", "aria-label": "Lei ou fonte", list: "cr-leis", oninput: () => { e.nome = lei.value; void acertarMateria(lista, e); if (e.falta && e.nome.trim()) { e.falta = ""; paginas.tela()?.querySelector(".cr-falta")?.classList.remove("cr-falta"); paginas.tela()?.querySelector(".cr-erro")?.remove(); } } }, e.nome), aviso = (...x) => h("div", { class: "pe-aviso cr-aviso" }, icone("alerta"), h("span", null, x));
            const quer = (id, t, nota) => chave(t, nota, e.quer[id], (v) => { e.quer[id] = v; guardar({ quer: e.quer }); });
            return { corpo: [
                area, acao,
                e.revogados > 0 && aviso(h("b", null, `${plural(e.revogados, "trecho revogado ficou", "trechos revogados ficaram")} de fora.`), " No site do Planalto eles vêm riscados, junto com o texto que vale."),
                e.dica && aviso(e.dica), e.avisos.map((x) => aviso(x)),
                h("div", { class: `pe-ls cr-junto ${e.falta ? "cr-falta" : ""}` }, h("label", { class: "pe-rw" }, h("span", null, "Lei ou fonte"), lei, h("datalist", { id: "cr-leis" }, usadas.map((x) => h("option", { value: x })))), linhaDaMateria(lista, e.did, (v) => { e.did = v; e.escolheu = true; })),
                e.falta && h("p", { class: "pe-ft cr-erro", role: "alert" }, e.falta),
                h("div", { class: "pe-hd" }, "O que procurar"),
                h("div", { class: "pe-ls" }, quer("prazos", "Prazos e números"), quer("excecoes", "Exceções", "salvo, exceto, vedado, poderá"), quer("definicoes", "Conceitos e listas", "o que é, são requisitos"), quer("julgar", "Certo ou errado")),
            ], pe: achar };
        }
        async function procurar(escolhas, mesmoAssim = false) {
            if (e.procurando) return;
            const limpo = limparTexto(e.texto), lei = separar(limpo.texto), nomeLei = e.nome.trim();
            if (lei.ehLei && !nomeLei) {
                e.falta = "Escreva o nome da lei. Ele aparece na fonte de cada cartão.";
                refazer(pagina);
                paginas.tela()?.querySelector(".cr-falta .cr-in")?.focus();
                return;
            }
            e.falta = "";
            if (!lei.ehLei && !mesmoAssim) return avisar("Isto não parece lei", "A busca automática foi feita para lei. Em aula e resumo ela erra mais, porque não separa a regra do exemplo. A IA lê o texto todo e faz cartões melhores.", botao("Usar a ajuda da IA", () => { folha.fechar(); void comIA({ texto: limpo.texto, nome: nomeLei }); }), botao("Procurar assim mesmo", () => { folha.fechar(); void procurar(undefined, true); }, "q"));
            if (lei.repetidos.length && !escolhas) return qualVale(lei, (x) => void procurar(x));
            e.procurando = true;
            refazer(pagina);
            try {
                if (escolhas) escolherVersoes(lei, escolhas);
                await acertarMateria(lista, e);
                await new Promise((r) => setTimeout(r)); // a tela mostra "Procurando..." antes da conta
                const r = montarRascunho({ lei, nome: nomeLei || `Texto de ${dataFalada(hojeISO())}`, did: e.did, quer: e.quer, arquivo, cabeca: limpo.texto.slice(0, 3000) });
                e.procurando = false;
                if (!r.cartoes.length) {
                    refazer(pagina);
                    return avisar("Não achei o que sugerir", "Este texto não traz prazo, número, exceção nem conceito que o app reconheça. A IA costuma ir melhor nestes casos.", botao("Usar a ajuda da IA", () => { folha.fechar(); void comIA({ texto: e.texto, nome: nomeLei }); }), botao("Voltar", folha.fechar, "q"));
                }
                await marcarRepetidos(r);
                await guarda.guardarRascunho(r);
                paginas.tirar();
                await revisar(r);
            } catch (erro) {
                e.procurando = false;
                refazer(pagina);
                console.error("Criar rápido:", erro);
                avisar("Não deu para ler", api.dialogs.errorMessage(erro));
            }
        }
        ir(pagina);
    }

    /** O risco se perdeu na cópia e o mesmo artigo aparece duas vezes: quem escolhe é a pessoa. */
    function qualVale(lei, seguir) {
        const escolhas = {}, pagina = { titulo: "Qual vale?", montar }, ops = (d) => [...new Map(d.versoes.map((v, i) => [v.replace(/\s+/g, " ").trim(), i])).entries()];
        function montar() {
            const faltam = lei.repetidos.filter((d) => escolhas[d.chave] === undefined).length, b = botao(faltam ? `${faltam === 1 ? "Falta" : "Faltam"} ${n(faltam)}` : "Continuar", () => { paginas.tirar(); seguir(escolhas); });
            b.disabled = faltam > 0;
            return { corpo: [
                h("p", { class: "pe-s cr-sub" }, lei.repetidos.length === 1 ? "Este trecho aparece mais de uma vez. O Planalto risca o texto antigo, e o risco se perdeu na cópia." : `Estes ${n(lei.repetidos.length)} trechos aparecem mais de uma vez. O Planalto risca o texto antigo, e o risco se perdeu na cópia.`),
                lei.repetidos.length > 1 && botao("Usar a última versão em todos", () => { for (const d of lei.repetidos) escolhas[d.chave] = ops(d).at(-1)[1]; refazer(pagina); }, "q ms-menor"),
                lei.repetidos.map((d) => [h("div", { class: "pe-hd" }, d.rotulo[0].toUpperCase() + d.rotulo.slice(1)), h("div", { class: "pe-ls", role: "radiogroup", "aria-label": d.rotulo }, ops(d).map(([v, i]) => h("button", { type: "button", role: "radio", class: "pe-rw cr-op", "aria-checked": String(escolhas[d.chave] === i), onclick: () => { escolhas[d.chave] = i; refazer(pagina); } }, h("span", { class: "pe-ck", "aria-hidden": "true" }, "✓"), h("span", { class: "pe-g" }, v))))]),
                h("p", { class: "pe-ft" }, "Costuma valer a que vem por último no site. Na dúvida, abra a lei e veja qual está riscada."),
            ], pe: b };
        }
        ir(pagina);
    }

    // --- do texto ao rascunho
    const peca = (d) => ({ disp: d.disp, inicio: d.inicio, texto: d.texto });
    /** Os artigos (ou as páginas) que os cartões vão levar junto. */
    function artigosDaLei(lei, nome) {
        const consulta = hojeISO();
        return Object.fromEntries(lei.artigos.map((a) => [`${apelido(nome)}/art-${a.num}`, { chave: `${apelido(nome)}/art-${a.num}`, titulo: `${nome}, ${a.rotulo}`, consulta, pecas: a.disps.map((d) => peca({ ...d, disp: d.rotulo.slice(a.rotulo.length).replace(/^, /, "") })) }]));
    }
    function artigosDoTexto(soltas, nome) {
        const artigos = {}, de = [];
        let parte = 1, tamanho = 0;
        soltas.forEach((s, i) => {
            if (!s.pagina && tamanho && tamanho + s.texto.length > BLOCO) { parte++; tamanho = 0; }
            tamanho += s.texto.length;
            const k = `${apelido(nome)}/${s.pagina ? `pagina-${s.pagina}` : `parte-${parte}`}`;
            (artigos[k] ??= { chave: k, titulo: s.pagina ? `${nome}, página ${s.pagina}` : nome, consulta: hojeISO(), pecas: [] }).pecas.push({ disp: `p${i}`, inicio: "", texto: s.texto });
            de[i] = k;
        });
        return { artigos, de };
    }
    function montarRascunho({ lei, nome, did, quer, arquivo, cabeca }) {
        const comum = { id: `${Date.now()}`, criado: Date.now(), did, nome, consulta: hojeISO() };
        if (lei.ehLei) {
            const nums = lei.artigos.map((a) => a.rotulo.replace(/^art\. /, "")), artigos = artigosDaLei(lei, nome), sugeridos = sugerirDaLei(lei, nome, quer);
            return { ...comum, antiga: antesDe88(nome, cabeca.split(/\n\s*art(?:igo|\.)?\s*1\b/i)[0]), sem: semCartao(lei, sugeridos, nome), titulo: `${nome}, ${nums.length === 1 ? `art. ${nums[0]}` : `arts. ${nums[0]} a ${nums.at(-1)}`}`, artigos, cartoes: sugeridos.map((c) => ({ ...c, chave: `${apelido(nome)}/art-${c.art}` })) };
        }
        const { artigos, de } = artigosDoTexto(lei.soltas, nome);
        return { ...comum, titulo: nome, artigos, cartoes: sugerirDoTexto(lei.soltas, (p) => (p ? `${nome}, página ${p}` : nome), quer).map((c) => ({ ...c, chave: de[Number(c.disp.slice(1))] })), arquivo };
    }
    /** Desmarca o que já está na coleção e tira o que se repete na própria lista. */
    async function marcarRepetidos(r) {
        const igual = await guarda.indice(), vistos = new Set();
        r.cartoes = r.cartoes.filter((c) => { const k = `${c.tipo}|${normal(assunto(c))}|${c.tipo === "lacuna" ? normal(escondido(c)) : ""}`, novo = !vistos.has(k); vistos.add(k); return novo; }).map((c, i) => {
            const nota = c.aviso === "vazio" ? null : igual(c), parecida = nota || c.aviso === "vazio" ? null : igual.talvez(c, r.semLei ? c.fonte ?? "" : r.nome);
            return { ...c, k: c.k ?? `${r.id}-${i}`, ...(nota ? { igual: nota.nid, sim: false } : parecida ? { talvez: parecida.nid, sim: false } : {}) };
        });
        // lista grande começa vazia: salvar mil cartões não pode ser um toque só
        if (r.cartoes.reduce((t, c) => t + (c.sim ? quantos(c) : 0), 0) > LISTA_GRANDE) for (const c of r.cartoes) c.sim = false;
    }

    // --- revisar
    const comRealce = (c) => (c.tipo === "lacuna" ? pedacos(c.texto, c.some).map((p) => (p.some ? h("mark", null, p.t) : p.t)) : c.tipo === "julgar" ? [`${c.texto} `, h("mark", { class: c.certo ? "ok" : "no" }, c.certo ? "Certo" : "Errado")] : [c.frente, h("span", { class: "cr-resp" }, c.verso)]);
    async function revisar(r) {
        // o nome da lei já está na lista toda: em cada linha, só o endereço
        const ondeFica = (c) => { const f = c.fonte ?? "", resto = f.startsWith(`${r.nome}, `) ? f.slice(r.nome.length + 2) : f; return resto && resto[0].toUpperCase() + resto.slice(1); };
        const lista = await materias();
        if (!lista.some((m) => m.did === r.did)) r.did = paraEscolher(lista);
        const nomeDaMateria = () => lista.find((m) => m.did === r.did)?.nome ?? "", pagina = { titulo: "", montar };
        let mostrados = PEDACO, salvando = false, espera = 0;
        const gravar = () => { clearTimeout(espera); espera = setTimeout(() => void guarda.guardarRascunho(r).catch(console.error), 250); };
        pagina.aoSair = () => { clearTimeout(espera); if (r.cartoes.length && !r.fim) void guarda.guardarRascunho(r).then(mudou, console.error); };
        const trocar = (c, ...novos) => { const i = r.cartoes.indexOf(c); r.cartoes.splice(i, 1, ...novos.map((x, k) => ({ ...x, chave: c.chave, k: k ? `${c.k}-${Date.now()}-${k}` : c.k }))); gravar(); refazer(pagina); };
        const soma = () => r.cartoes.filter((c) => c.sim).reduce((t, c) => t + quantos(c), 0);
        const editar = (c) => abrirEditor({ folha, cartao: c, materia: nomeDaMateria(), aoPronto: (x) => { folha.fechar(); trocar(c, x); }, aoDescartar: () => { folha.fechar(); trocar(c); if (!r.cartoes.length) void acabar(); } });

        function linha(c) {
            const [selo, acao, fazer] = c.igual ? ["Você já tem", "Ver", () => void verIgual(c)] : c.talvez ? ["Você talvez já tenha", "Ver", () => void verIgual(c)] : c.aviso === "longo" ? ["Longo demais", "Dividir", () => verDivisao(c)] : c.aviso === "nota" ? ["Confira", "Conferir", () => editar(c)] : c.aviso === "vazio" ? ["Falta completar", "Completar", () => editar(c)] : [NOMES[c.tipo], "Editar", () => editar(c)];
            const marcar = h("button", { type: "button", role: "checkbox", class: "cr-ck", "aria-checked": String(!!c.sim), onclick: () => {
                if (c.aviso === "vazio") return editar(c);
                c.sim = !c.sim;
                marcar.setAttribute("aria-checked", String(c.sim));
                gravar();
                contar();
            } }, h("span", { class: "pe-ck", "aria-hidden": "true" }, "✓"), h("span", { class: "pe-g" }, h("span", { class: `cr-selo ${c.aviso === "longo" || c.aviso === "vazio" ? "mal" : c.aviso === "nota" || (c.talvez && !c.aviso) ? "am" : ""}` }, quantos(c) > 1 && !c.igual && !c.talvez ? `${selo}, ${cartoes(quantos(c))}` : selo), quantos(c) > 1 && (c.igual || c.talvez) && h("span", { class: "cr-selo" }, `São ${cartoes(quantos(c))}`), h("span", { class: "cr-txt" }, comRealce(c)), h("small", null, [ondeFica(c), c.tipo === "julgar" && c.comentario, c.nota && `A lei traz a nota "${c.nota}"`, c.cuidado].filter(Boolean).join(". "))));
            return h("div", { class: "cr-rv" }, marcar, h("button", { type: "button", class: "cr-ed", "aria-label": `${acao}: ${assunto(c).slice(0, 60)}`, onclick: fazer }, acao));
        }
        let salvar = null, todos = null;
        const livre = (c) => !c.aviso && !c.igual && !c.talvez;
        const aviso = (...x) => h("div", { class: "pe-aviso cr-aviso" }, icone("alerta"), h("span", null, x)), verMais = (texto, onclick) => h("button", { type: "button", class: "ms-link cr-inline", onclick }, texto);
        /** Os artigos que não viraram cartão: a pessoa vê quais são e pode levar o texto deles para a IA. */
        function verFaltas() {
            // o número do artigo já está no título da linha
            const mostra = r.sem.slice(0, PEDACO).map((x) => ({ ...x, texto: x.texto.replace(/^(?:Art\. ?\S+|§ ?\S+|Parágrafo único\.?|[IVXLC]+(?:-[A-Z])? ?[–-]|[a-z]\))\s+(?:[–-]\s+)?/i, "") }));
            folha.abrir("Sem cartão", h("p", { class: "pe-s cr-diz" }, "O app não achou aqui prazo, exceção, conceito nem lista curta. Pode haver regra importante: leia ou peça ajuda à IA."), h("div", { class: "pe-ls" }, mostra.map((x) => h("div", { class: "pe-rw" }, h("span", { class: "pe-g" }, `${x.rotulo[0].toUpperCase()}${x.rotulo.slice(1)}${x.partes.length ? `, ${x.partes.slice(0, 6).join("; ")}${x.partes.length > 6 ? "..." : ""}` : ""}`, h("small", null, x.texto.length > 90 ? `${x.texto.slice(0, 90).replace(/\s+\S*$/, "")}...` : x.texto))))),
                r.sem.length > mostra.length && h("p", { class: "pe-ft" }, `E mais ${n(r.sem.length - mostra.length)}.`),
                h("div", { class: "pe-pilha" }, botao("Entendi", folha.fechar), botao("Usar a ajuda da IA", () => { folha.fechar(); void comIA({ texto: r.sem.map((x) => x.texto).join("\n\n"), nome: r.nome }); }, "q")));
        }
        function contar() {
            const q = soma();
            salvar.textContent = salvando ? "Salvando..." : q ? `Salvar ${cartoes(q)}` : "Marque pelo menos um";
            salvar.disabled = salvando || !q;
            if (todos) {
                todos.textContent = r.cartoes.some((c) => !c.sim && livre(c)) ? "Marcar todos" : "Desmarcar todos";
                todos.hidden = !r.cartoes.some((c) => c.sim || livre(c)); // só repetidos: não há o que marcar de uma vez
            }
        }
        function montar() {
            const total = r.cartoes.reduce((t, c) => t + quantos(c), 0);
            pagina.titulo = `Achei ${cartoes(total)}`;
            salvar = botao("", () => void guardarMarcados());
            todos = r.cartoes.length > 5 && h("button", { type: "button", class: "ms-link cr-todos", onclick: () => { const marca = r.cartoes.some((c) => !c.sim && livre(c)); for (const c of r.cartoes) if (livre(c)) c.sim = marca; else if (!marca) c.sim = false; gravar(); refazer(pagina); } });
            contar();
            const perdidas = r.perdidas?.length ? h("div", { class: "pe-aviso cr-aviso" }, icone("alerta"), h("span", null, h("b", null, `${plural(r.perdidas.length, "linha não virou", "linhas não viraram")} cartão.`), " ", h("button", { type: "button", class: "ms-link cr-inline", onclick: () => folha.abrir("Não viraram cartão", h("p", { class: "pe-s cr-diz" }, "Estas linhas da resposta não estavam no formato pedido."), h("div", { class: "pe-ls" }, r.perdidas.map((x) => h("div", { class: "pe-rw" }, h("span", { class: "pe-g" }, x)))), h("div", { class: "pe-pilha" }, botao("Entendi", folha.fechar))) }, "Ver"))) : null;
            return { corpo: [
                h("div", { class: "cr-sub cr-linha" }, h("p", { class: "pe-s" }, "Marque os que você quer guardar."), todos),
                r.antiga && aviso(h("b", null, r.antiga.ano ? `Esta lei é de ${r.antiga.ano}.` : "Esta lei é anterior a 1988."), " Confira se a Constituição de 1988 recepcionou cada regra antes de guardar."),
                r.sem?.length > 0 && aviso(h("b", null, `${plural(r.sem.length, "artigo ficou", "artigos ficaram")} sem cartão, no todo ou em parte.`), " ", verMais("Ver quais", verFaltas)),
                r.aviso && h("div", { class: "pe-aviso cr-aviso" }, icone("alerta"), h("span", null, h("b", null, "Aviso da IA: "), r.aviso)), perdidas,
                h("div", { class: `pe-ls cr-lista ${total > LISTA_GRANDE ? "cr-grande" : ""}` }, r.cartoes.slice(0, mostrados).map(linha)),
                r.cartoes.length > mostrados && h("div", { class: "pe-pilha" }, botao(`Mostrar mais ${n(Math.min(PEDACO, r.cartoes.length - mostrados))}`, () => { mostrados += PEDACO; refazer(pagina); }, "q")),
                h("div", { class: "pe-ls cr-junto" }, linhaDaMateria(lista, r.did, (v) => { r.did = v; gravar(); })),
                Object.keys(r.artigos ?? {}).length > 0 && h("p", { class: "pe-ft" }, r.cartoes.some((c) => /art-/.test(c.chave ?? "")) ? "O artigo fica guardado junto com cada cartão." : "O trecho fica guardado junto com cada cartão."),
                h("button", { type: "button", class: "ms-link cr-apagar", onclick: jogarFora }, "Descartar esta lista"),
            ], pe: salvar };
        }
        async function verIgual(c) {
            const x = await guarda.verNota(c.igual ?? c.talvez).catch(() => null);
            folha.abrir(c.igual ? "Você já tem este" : "Você talvez já tenha", h("p", { class: "pe-s cr-diz" }, c.igual ? (x ? `Ele está em ${x.baralho}. Por isso veio desmarcado.` : "Por isso veio desmarcado.") : `Este cartão${x ? `, que está em ${x.baralho},` : ""} parece perguntar a mesma coisa com outras palavras. Compare antes de guardar.`), x && h("div", { class: "pe-cd" }, h("p", { class: "cr-forte" }, x.frente), x.verso && h("p", { class: "pe-s" }, x.verso)),
                h("div", { class: "pe-pilha" }, botao("Entendi", folha.fechar), botao("Guardar mesmo assim", () => { folha.fechar(); trocar(c, conferir({ ...c, igual: undefined, talvez: undefined })); }, "q")));
        }
        function verDivisao(c) {
            const partes = dividir(c);
            if (!partes.length) return folha.abrir("Longo demais", h("p", { class: "pe-s cr-diz" }, "Cartão curto é mais fácil de lembrar, mas não achei um bom lugar para cortar este. Dá para encurtar o texto."), h("div", { class: "pe-pilha" }, botao("Editar", () => editar(c)), botao("Guardar assim", () => { folha.fechar(); trocar(c, { ...c, aviso: null, sim: true }); }, "q")));
            folha.abrir(`Dividir em ${partes.length}`, h("p", { class: "pe-s cr-diz" }, "Cartão curto é mais fácil de lembrar."), h("div", { class: "pe-ls" }, partes.map((p) => h("div", { class: "pe-rw" }, h("span", { class: "pe-g cr-txt" }, comRealce(p))))),
                h("div", { class: "pe-pilha" }, botao(partes.length === 2 ? "Usar os dois" : `Usar os ${partes.length}`, () => { folha.fechar(); trocar(c, ...partes); }), botao("Editar o original", () => editar(c), "q")));
        }
        const jogarFora = () => folha.abrir("Descartar a lista?", h("p", { class: "pe-s cr-diz" }, `${r.cartoes.length === 1 ? "A sugestão" : `As ${n(r.cartoes.length)} sugestões`} de "${r.titulo}" ${r.cartoes.length === 1 ? "some" : "somem"}. Os cartões que você já salvou continuam.`), h("div", { class: "pe-pilha" }, botao("Descartar", () => void acabar(), "no"), botao("Cancelar", folha.fechar, "q")));
        async function acabar() {
            r.fim = true;
            clearTimeout(espera);
            await guarda.apagarRascunho(r.id);
            fechar();
        }
        /** Muitos de uma vez: antes de salvar, mostra o tamanho disso em dias de estudo. */
        async function confirmarMuitos(q) {
            const ritmo = await guarda.novosPorDia(r.did).catch(() => 0);
            folha.abrir(`Guardar ${cartoes(q)}?`, h("p", { class: "pe-s cr-diz" }, ritmo ? `Em ${novosPorDia(ritmo)}, são ${dias(Math.ceil(q / ritmo))} só para ver estes pela primeira vez, sem contar os novos que já estão na fila.` : "Eles entram no fim da fila dos novos."),
                h("div", { class: "pe-pilha" }, botao(`Guardar ${cartoes(q)}`, () => { folha.fechar(); void guardarMarcados(true); }), botao("Escolher menos", folha.fechar, "q")));
        }
        async function guardarMarcados(confirmado = false) {
            const vao = r.cartoes.filter((c) => c.sim && c.aviso !== "vazio"), q = vao.reduce((t, c) => t + quantos(c), 0);
            if (salvando || !vao.length) return;
            if (q > LISTA_GRANDE && !confirmado) return confirmarMuitos(q);
            salvando = true;
            contar();
            try {
                clearTimeout(espera);
                const { cids } = await guarda.salvar({ cartoes: vao, artigos: r.artigos, did: r.did, materia: nomeDaMateria().split(" › ")[0], lei: r.semLei ? "" : r.nome });
                r.cartoes = r.cartoes.filter((c) => !vao.includes(c));
                if (r.cartoes.length) await guarda.guardarRascunho(r);
                else await guarda.apagarRascunho(r.id);
                salvando = false;
                pronto(cids);
            } catch (erro) {
                salvando = false;
                contar();
                avisar("Não deu para salvar", `Nenhum cartão entrou. ${api.dialogs.errorMessage(erro)}`);
            }
        }
        function pronto(cids) {
            const fora = r.cartoes.filter((c) => !c.igual).length;
            pagina.aoSair = null;
            terminar({ cids, onde: nomeDaMateria(), comArtigo: Object.keys(r.artigos ?? {}).length > 0, fora, rever: () => { paginas.tirar(); void revisar(r); }, aoSair: () => { if (r.fim) return; if (fora) return mudou(); r.fim = true; void guarda.apagarRascunho(r.id).then(mudou); } });
        }
        ir(pagina);
    }
    /** Depois de salvar: o que entrou, onde está e o que dá para fazer agora. */
    function terminar({ cids, onde, comArtigo = false, fora = 0, rever, aoSair }) {
        ir({
            titulo: `${cartoes(cids.length)} ${cids.length === 1 ? "guardado" : "guardados"}`, aoSair,
            montar: () => ({
                corpo: [h("div", { class: "cr-fim" }, h("div", { class: "cr-ok" }, icone("ok")), h("p", null, `${cids.length === 1 ? "Está" : "Estão"} em ${onde}${comArtigo ? ", com o texto da fonte junto" : ""}. ${cids.length === 1 ? "Ele entra" : "Eles entram"} no fim da fila dos novos.`)),
                    fora > 0 && h("div", { class: "pe-ls" }, h("button", { type: "button", class: "pe-rw", onclick: rever }, h("span", { class: "pe-g" }, fora === 1 ? "Rever o que ficou de fora" : `Rever os ${n(fora)} que ficaram de fora`, h("small", null, `${fora === 1 ? "Ele fica" : "Eles ficam"} em Criar, até você salvar ou descartar.`)), h("span", { class: "pe-seta", "aria-hidden": "true" }, "›")))],
                pe: [botao("Concluir", fechar), estudar() && botao(cids.length === 1 ? "Estudar este agora" : "Estudar estes agora", () => { const abrir = estudar(); fechar(); void abrir(cids, "Cartões novos"); }, "q")].filter(Boolean),
            }),
        }, { trocar: true });
    }

    // --- PDF
    async function escolherPdf(seguir) {
        const [arquivo] = await pickFiles({ accept: ".pdf,application/pdf" });
        if (!arquivo) return;
        let doc = null, parou = false;
        const nota = h("p", { class: "pe-s cr-diz", role: "status" }, "Abrindo o arquivo..."), barra = h("i", { style: "width:3%" }), espera = () => folha.abrir("Lendo o PDF", nota, h("div", { class: "pe-pb" }, barra), h("div", { class: "pe-pilha" }, botao("Cancelar", () => { parou = true; folha.fechar(); }, "q")));
        espera();
        try {
            doc = await abrirPdf(arquivo);
            if (parou) return;
            let de = 1, ate = doc.paginas;
            if (doc.paginas > PAGINAS_DE_UMA_VEZ) {
                const faixa = await escolherPaginas(doc.paginas);
                if (!faixa) return;
                [de, ate] = faixa;
                espera();
            }
            const r = await doc.ler(de, ate, (i) => { nota.textContent = `Página ${n(i)} de ${n(ate)}`; barra.style.width = `${Math.round(((i - de + 1) / (ate - de + 1)) * 100)}%`; }, () => parou);
            if (!r || parou) return;
            folha.fechar();
            if (r.vazias === r.lidas) return avisar("Este PDF é só imagem", "As páginas foram escaneadas, então não há texto para ler. No iPhone, abra o arquivo, segure o dedo sobre o texto, copie e cole aqui. Ou anexe o PDF no Claude.", botao("Usar a ajuda da IA", () => { folha.fechar(); void comIA({ nome: semFormato(arquivo.name) }); }), botao("Entendi", folha.fechar, "q"));
            await seguir({ texto: r.texto, nome: nomeDaLei(r.texto) || semFormato(arquivo.name), arquivo: arquivo.name, avisos: r.vazias ? [`${plural(r.vazias, "página é só imagem e ficou", "páginas são só imagem e ficaram")} de fora.`] : [] });
        } catch (erro) {
            if (parou) return;
            console.error("Criar rápido:", erro);
            avisar("Não deu para ler", erro instanceof ErroDePdf ? erro.message : "O leitor de PDF não abriu. Confira se o app terminou de baixar e tente de novo.");
        } finally {
            doc?.fechar();
        }
    }
    function escolherPaginas(total) {
        return new Promise((resolver) => {
            const de = h("input", { type: "number", min: 1, max: total, value: 1, inputmode: "numeric", "aria-label": "Da página" }), ate = h("input", { type: "number", min: 1, max: total, value: Math.min(total, PAGINAS_DE_UMA_VEZ), inputmode: "numeric", "aria-label": "Até a página" }), erro = h("p", { class: "pe-ft cr-erro", role: "alert" });
            let feito = false;
            const fim = (x) => { if (!feito) { feito = true; resolver(x); } };
            folha.abrir(`São ${n(total)} páginas`, h("p", { class: "pe-s cr-diz" }, `Escolha o trecho que você quer estudar agora, até ${MAXIMO_DE_PAGINAS} páginas por vez.`), h("div", { class: "pe-ls" }, h("label", { class: "pe-rw" }, h("span", { class: "pe-g" }, "Da página"), de), h("label", { class: "pe-rw" }, h("span", { class: "pe-g" }, "Até a página"), ate)), erro,
                h("div", { class: "pe-pilha" }, botao("Ler estas páginas", () => { const a = Math.floor(Number(de.value)), b = Math.floor(Number(ate.value)); if (!(a >= 1 && b >= a && b <= total)) erro.textContent = `Use números de 1 a ${n(total)}, do menor para o maior.`; else if (b - a >= MAXIMO_DE_PAGINAS) erro.textContent = `São ${n(b - a + 1)} páginas. Escolha até ${MAXIMO_DE_PAGINAS}.`; else fim([a, b]); }), botao("Cancelar", () => { fim(null); folha.fechar(); }, "q")));
            document.querySelector("dialog.cr-folha")?.addEventListener("close", () => fim(null), { once: true });
        });
    }

    // --- com ajuda da IA
    async function comIA({ texto = "", nome = "" } = {}) {
        const lista = await materias(), e = { texto, nome, did: await materiaCerta(lista, nome), escolheu: false, copiado: false }, pagina = { titulo: "Com ajuda da IA", montar };
        const materia = () => lista.find((m) => m.did === e.did)?.nome.split(" › ")[0] ?? "";
        async function copiar(b) {
            const pedido = montarPedido({ texto: e.texto, fonte: e.nome.trim(), materia: materia() });
            try {
                await navigator.clipboard.writeText(pedido);
                e.copiado = true;
                b.textContent = "Pedido copiado";
                setTimeout(() => { if (b.isConnected) b.textContent = "Copiar de novo"; }, 2500);
            } catch {
                const area = caixa({ rows: 8, readonly: true, "aria-label": "Pedido" }, pedido);
                folha.abrir("Copie o pedido", h("p", { class: "pe-s cr-diz" }, "O iPhone não deixou copiar sozinho. Selecione tudo e copie."), area, h("div", { class: "pe-pilha" }, botao("Pronto", folha.fechar)));
                area.select();
            }
        }
        async function trazer() {
            const lido = await navigator.clipboard?.readText?.().catch(() => "");
            if (lido && lerResposta(lido).cartoes.length && !/^Transforme o material abaixo em cartões/.test(lido)) return usar(lido);
            colarResposta(lido && !/^Transforme o material abaixo em cartões/.test(lido) ? lido : "", lido ? "O que está copiado não parece ser a resposta. Volte ao Claude, copie a resposta inteira e cole aqui." : "");
        }
        function colarResposta(valor, erro) {
            const area = caixa({ rows: 9, "aria-label": "Resposta da IA", placeholder: "Cole aqui a resposta inteira." }, valor);
            folha.abrir("Trazer a resposta", erro && h("p", { class: "pe-aviso cr-antes", role: "alert" }, erro), area, h("div", { class: "pe-pilha" }, botao("Ler a resposta", () => void usar(area.value))));
        }
        async function usar(resposta) {
            const lida = lerResposta(resposta);
            if (!lida.cartoes.length) return colarResposta(resposta, resposta.trim() ? "Não achei cartões neste texto. Peça ao Claude para responder só com os cartões, no formato do pedido, e copie a resposta inteira." : "Cole a resposta do Claude na caixa.");
            folha.fechar();
            const nomeDaFonte = e.nome.trim(), limpo = e.texto.trim() ? separar(limparTexto(e.texto).texto) : null, r = { id: `${Date.now()}`, criado: Date.now(), did: e.did, nome: nomeDaFonte || "Com ajuda da IA", semLei: !nomeDaFonte, consulta: hojeISO(), titulo: nomeDaFonte || `Cartões da IA, ${dataFalada(hojeISO())}`, artigos: {}, cartoes: lida.cartoes, perdidas: lida.perdidas, aviso: lida.aviso };
            ligarFonte(r, limpo, nomeDaFonte);
            await marcarRepetidos(r);
            await guarda.guardarRascunho(r);
            paginas.tirar();
            await revisar(r);
        }
        function montar() {
            const area = caixa({ rows: 4, "aria-label": "Seu texto", placeholder: "Cole o texto aqui. Ou deixe em branco e anexe o arquivo no Claude.", oninput: () => { e.texto = area.value; }, onpaste: (ev) => { const html = ev.clipboardData?.getData("text/html"); if (!html || !/<(?:s|strike|del)\b|line-through/i.test(html)) return; ev.preventDefault(); area.setRangeText(limparHtml(html).texto, area.selectionStart, area.selectionEnd, "end"); e.texto = area.value; } }, e.texto), nomeDaFonte = campo({ placeholder: "Ex.: aula de licitações", "aria-label": "Lei ou fonte", oninput: () => { e.nome = nomeDaFonte.value; void acertarMateria(lista, e); } }, e.nome);
            const passo = (num, titulo, texto, ...resto) => h("div", { class: "pe-cd cr-passo" }, h("span", { class: "cr-num", "aria-hidden": "true" }, num), h("div", { class: "pe-g" }, h("b", null, titulo), h("p", { class: "pe-s" }, texto), resto));
            const copia = botao(e.copiado ? "Copiar de novo" : "Copiar pedido", () => void copiar(copia), "q ms-menor");
            return { corpo: [
                h("p", { class: "pe-s cr-sub" }, "Para doutrina, resumo ou questão comentada, em que a regra da lei seca não serve."),
                h("div", { class: "pe-ls" }, h("label", { class: "pe-rw" }, h("span", null, "Fonte"), nomeDaFonte), linhaDaMateria(lista, e.did, (v) => { e.did = v; e.escolheu = true; })),
                passo(1, "Copie o pedido", "O app junta o seu texto e as regras para virar cartão.", area, copia),
                passo(2, "Cole no Claude", "Use a conta que você já tem. Copie a resposta inteira.", h("a", { class: "pe-bt q ms-menor cr-elo", href: "https://claude.ai/new", target: "_blank", rel: "noopener noreferrer" }, "Abrir o Claude")),
                passo(3, "Traga a resposta", "Ela vira uma lista para você revisar, igual à da lei.", botao("Colar resposta", () => void trazer(), "ms-menor")),
                h("p", { class: "pe-ft" }, "Sem custo extra e sem senha guardada. O texto só sai do app quando você copia."),
            ] };
        }
        ir(pagina);
    }
    /** Junta ao cartão da IA o artigo ou o trecho do texto colado de onde ele saiu. */
    function ligarFonte(r, lei, nome) {
        if (!lei) { for (const c of r.cartoes) c.fonte = [nome, c.fonte].filter((x, i, l) => x && !(i === 0 && l[1]?.toLowerCase().includes(x.toLowerCase()))).join(", "); return; }
        if (lei.ehLei) r.artigos = artigosDaLei(lei, nome || "Lei");
        const texto = lei.ehLei ? null : artigosDoTexto(lei.soltas, r.nome);
        if (texto) r.artigos = texto.artigos;
        const sacos = lei.ehLei ? [] : lei.soltas.map((s) => new Set(palavras(s.texto)));
        for (const c of r.cartoes) {
            const art = /\bart(?:igo|\.)?\s*(\d[\d.]*(?:-[A-Z])?)/i.exec(c.fonte ?? "")?.[1], k = art && `${apelido(nome || "Lei")}/art-${art}`;
            if (k && r.artigos[k]) c.chave = k;
            else if (texto) {
                const alvo = palavras(`${assunto(c)} ${c.verso ?? ""}`), notas = sacos.map((s) => alvo.filter((p) => s.has(p)).length / Math.max(1, alvo.length)), i = notas.indexOf(Math.max(...notas));
                if (notas[i] >= 0.5) Object.assign(c, { chave: texto.de[i], disp: `p${i}` });
            }
            if (nome && !(c.fonte ?? "").toLowerCase().includes(nome.toLowerCase())) c.fonte = [nome, c.fonte].filter(Boolean).join(", ");
        }
        // só vai junto o que algum cartão usa
        const usados = new Set(r.cartoes.map((c) => c.chave));
        r.artigos = Object.fromEntries(Object.entries(r.artigos).filter(([x]) => usados.has(x)));
    }

    const imagem = criarTelaDeImagem({ api, guarda, ir, refazer, avisar, materias, paraEscolher, linhaDaMateria, terminar });
    return { telaCriar, colar, comIA, imagem, escolherPdf: () => escolherPdf((x) => colar(x)), fechar, folha, aberta: () => !!paginas.tela() };
}
