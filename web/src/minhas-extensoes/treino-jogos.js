/*
 * Treino: Combinar, Certo ou errado e Simulado. Licença: GNU AGPL v3 ou posterior, a mesma do Anki.
 *
 * Nenhum jogo responde cartão: o histórico, os intervalos e as datas ficam como estão. O que o
 * treino guarda (recordes e um simulado pela metade) fica na configuração desta extensão.
 */
import { playableMediaUrl } from "$web/app/media";

import { botao, criarFolha, h, n, plural, semAtalhos } from "./comum.js";
import { icone } from "./modo-simples-estilo.js";
import { relogio } from "./treino-contas.js";
import { embaralhar, montarPares, montarQuestoes, normal } from "./treino-perguntas.js";

const PARES = 6, MINIMO = 4;
const AVISO = "O treino não altera as datas das suas revisões.";

export function criarJogos({ api, dados, ler, guardar, telaMudou, aoFechar, estudarCartoes }) {
    const recentes = new Set(), folha = criarFolha(telaMudou, "tr-folha");
    let tela = null, parar = null, aoSair = null;

    // --- a tela dos jogos
    function abrirTela(nome) {
        if (!tela) {
            tela = h("dialog", { class: "pe tr-tela", onkeydown: semAtalhos, oncancel: (e) => { e.preventDefault(); sair(); }, onclose: () => { parar?.(); parar = null; tela?.remove(); tela = null; aoFechar(); } });
            document.body.append(tela);
            tela.showModal();
        }
        tela.setAttribute("aria-label", nome);
    }
    function por(...partes) {
        if (!tela) return;
        tela.replaceChildren(...partes.flat().filter(Boolean));
        tela.scrollTop = 0;
        telaMudou();
        (tela.querySelector("[tabindex='-1']") ?? tela).focus({ preventScroll: true });
    }
    function sair() { aoSair ? aoSair() : fechar(); }
    function fechar() {
        parar?.();
        parar = aoSair = null;
        folha.fechar();
        telaMudou();
        tela?.close();
    }
    const topo = (meio, direita, desenho = "x") => h("header", { class: "tr-topo" }, h("button", { type: "button", class: "tr-rd", "aria-label": desenho === "x" ? "Fechar" : "Voltar", onclick: sair }, icone(desenho)), meio, direita ?? h("span"));
    const titulo = (texto) => h("h2", { tabindex: "-1" }, texto);
    const andamento = (feitas, total, dito = `${n(feitas + 1)} de ${n(total)}`) => h("div", null, h("div", { class: "tr-barra" }, h("i", { style: `width:${Math.max(2, (feitas / total) * 100)}%` })), h("small", { class: "tr-conta" }, dito));

    /** Texto ou imagem de um lado do cartão. O arquivo vem do próprio aparelho. */
    function imagem(nome) {
        const e = h("img", { alt: "Imagem do cartão" });
        if (/^(https?|data|blob):/i.test(nome)) e.src = nome;
        else playableMediaUrl(decodificar(nome)).then((r) => { if (r) { e.onload = e.onerror = r.release; e.src = r.url; } else e.replaceWith("(imagem que não está neste aparelho)"); }, console.error);
        return e;
    }
    const decodificar = (x) => { try { return decodeURIComponent(x); } catch { return x; } };
    const lado = (v) => [v.i && imagem(v.i), v.t].filter(Boolean);
    const tamanho = (t) => (t.length > 220 ? "g" : t.length > 90 ? "m" : "");
    const pergunta = (q) => [q.materia && h("p", { class: "tr-mat" }, q.materia), q.img && imagem(q.img), h("p", { class: `tr-perg ${tamanho(q.pergunta)}`, tabindex: "-1" }, q.pergunta)];
    const lembrar = (cids) => { for (const c of cids) { recentes.delete(c); recentes.add(c); } for (const c of recentes) { if (recentes.size <= 120) break; recentes.delete(c); } };

    async function carregar(nome, escopo) {
        abrirTela(nome);
        aoSair = null;
        const minha = {};
        carregar.vez = minha;
        por(topo(titulo(nome)), h("div", { class: "tr-espera", role: "status" }, h("div", { class: "tr-gira" }), "Preparando"));
        try {
            const r = await dados.rodada(escopo);
            return carregar.vez === minha && tela ? r : null;
        } catch (erro) {
            console.error("Treino:", erro);
            if (tela) falta(nome, "Não deu para ler os cartões", api.dialogs.errorMessage(erro));
            return null;
        }
    }
    function falta(nome, porque, detalhe) {
        por(topo(titulo(nome)), h("div", { class: "tr-meio" }, h("p", { class: "tr-perg m", tabindex: "-1" }, porque), h("p", { class: "tr-mat", style: "margin-top:12px" }, detalhe)), h("div", { class: "tr-pe" }, botao("Fechar", fechar)));
    }
    const poucos = (nome, tem, precisa) => falta(nome, tem ? `Só ${tem === 1 ? "1 cartão daqui serve" : `${n(tem)} cartões daqui servem`} para este jogo` : "Nenhum cartão daqui serve para este jogo", `São precisos pelo menos ${n(precisa)}, com pergunta e resposta diferentes entre si. Escolha outra matéria ou crie mais cartões.`);

    /** Um relógio que para quando a pessoa sai do app. Devolve os segundos passados. */
    function cronometro(aoAndar, jaFoi = 0) {
        let soma = jaFoi * 1000, desde = performance.now();
        const ver = () => { if (document.visibilityState === "hidden") { soma += desde === null ? 0 : performance.now() - desde; desde = null; } else desde ??= performance.now(); };
        const segundos = () => (soma + (desde === null ? 0 : performance.now() - desde)) / 1000;
        document.addEventListener("visibilitychange", ver);
        const id = setInterval(() => aoAndar(segundos()), 200);
        return { segundos, parar: () => { clearInterval(id); document.removeEventListener("visibilitychange", ver); } };
    }

    // --- respostas, para rever
    const resposta = (q, dada, certo) => h("div", { class: "tr-resp" }, q.img && imagem(q.img), h("b", null, q.pergunta), dada !== undefined && h("p", { class: `foi ${certo ? "bem" : ""}` }, dada), q.diz && h("p", { class: "era" }, `Mostrada: ${q.diz.t ?? "imagem"}`), h("p", { class: "era" }, ...lado(inteira(q))));
    /** A resposta completa do cartão; nos de julgar, "Errado." e o porquê. */
    const inteira = (q) => (q.opcoes || !q.porque.t || q.porque.t.startsWith(q.certa.t ?? "\0") || (q.certa.t && normal(q.porque.t).includes(normal(q.certa.t.replace(/…$/, "")))) ? { t: q.porque.t || q.certa?.t, i: q.porque.i ?? (q.opcoes ? undefined : q.certa.i) } : { t: `${q.certa.t ?? ""} ${q.porque.t}`.trim(), i: q.certa.i });

    // --- Combinar
    async function combinar(escopo) {
        const r = await carregar("Combinar", escopo);
        if (r) jogarPares(escopo, r);
    }
    function jogarPares(escopo, r) {
        const pares = montarPares(r.base, r.alvo, { quantos: PARES, recentes });
        if (pares.length < MINIMO) return poucos("Combinar", pares.length, MINIMO);
        lembrar(pares.map((p) => p.cid));
        const chave = escopo.id ?? "todas", recorde = () => ler().recordes?.[chave], conta = !escopo.tag && pares.length === PARES;
        const pecas = embaralhar(pares.flatMap((p, i) => [{ v: p.a, i, l: 0 }, { v: p.b, i, l: 1 }])), maior = Math.max(...pecas.map((x) => x.v.t?.length ?? 0));
        // três colunas só com textos curtos e palavras que cabem inteiras na peça
        const tres = maior <= 34 && pecas.every((x) => (x.v.t ?? "").split(/\s+/).every((w) => w.length <= 12));
        const relogioNa = h("span", { class: "pe-num", role: "timer" }, "0:00"), mais = h("span", { class: "tr-mais", "aria-hidden": "true" }, "+1 s"), fala = h("span", { class: "tr-mais", role: "status" });
        const errados = new Set();
        let extra = 0, resto = pares.length, escolhida = null;
        const c = cronometro((s) => { relogioNa.textContent = relogio(s + extra); });
        parar = c.parar;
        function tocar(p, b) {
            if (b.classList.contains("par")) return;
            if (!escolhida || escolhida.p.l === p.l) {
                const mesma = escolhida?.b === b;
                escolhida?.b.classList.remove("on");
                escolhida?.b.setAttribute("aria-pressed", "false");
                escolhida = mesma ? null : { p, b };
                if (!mesma) { b.classList.add("on"); b.setAttribute("aria-pressed", "true"); }
                return;
            }
            const outra = escolhida;
            escolhida = null;
            outra.b.classList.remove("on");
            outra.b.setAttribute("aria-pressed", "false");
            if (outra.p.i === p.i) {
                for (const x of [b, outra.b]) { x.classList.add("par"); x.disabled = true; setTimeout(() => x.classList.add("foi"), 350); }
                fala.textContent = "Par certo";
                if (!--resto) setTimeout(terminar, 450);
                return;
            }
            extra++;
            errados.add(p.i).add(outra.p.i);
            fala.textContent = "Não é par, mais 1 segundo";
            mais.classList.remove("on");
            void mais.offsetWidth;
            mais.classList.add("on");
            for (const x of [b, outra.b]) { x.classList.add("nao"); setTimeout(() => x.classList.remove("nao"), 450); }
        }
        const total = () => Math.floor(c.segundos()) + extra;
        function terminar() {
            const s = total(), antes = recorde(), novo = conta && (!antes || s < antes);
            c.parar();
            parar = null;
            if (!tela) return;
            if (novo) guardar({ recordes: { ...ler().recordes, [chave]: s } });
            const rever = [...errados].map((i) => pares[i]);
            por(topo(titulo("Combinar")),
                h("div", { class: "pe-cd" }, h("span", { class: "pe-num" }, relogio(s)), novo && h("span", { class: "pe-pd" }, antes ? "Novo recorde" : "Primeiro tempo"), h("p", { class: "pe-s", style: "margin-top:6px" }, novo && antes ? `O recorde era ${relogio(antes)}` : !novo && antes ? `Seu recorde é ${relogio(antes)}` : `${n(pares.length)} pares`, `. ${extra ? plural(extra, "erro", "erros") : "Nenhum erro"}.`)),
                rever.length > 0 && [h("div", { class: "pe-hd" }, "Vale rever"), h("div", { class: "pe-ls" }, rever.map((p) => h("div", { class: "tr-resp" }, p.a.i && imagem(p.a.i), h("b", null, p.a.t), h("p", { class: "era" }, ...lado(p.porque)))))],
                h("div", { class: "pe-pilha" }, botao("Jogar de novo", () => jogarPares(escopo, r)), botao("Concluir", fechar, "q")), h("p", { class: "pe-ft" }, AVISO));
        }
        por(topo(titulo("Combinar")), h("div", { class: "tr-relogio" }, h("span", null, relogioNa, mais), h("small", null, conta && recorde() ? h("span", null, `Recorde ${relogio(recorde())}`, h("br")) : "", "Cada erro soma 1 s")),
            h("div", { class: "tr-grade", style: `--col:${tres ? 3 : 2};--letra:${tres ? 0.92 : maior <= 64 ? 1 : 0.9}` }, pecas.map((p) => { const b = h("button", { type: "button", class: "tr-peca", "aria-pressed": "false" }, h("span", null, ...lado(p.v))); b.onclick = () => tocar(p, b); return b; })),
            fala);
    }

    // --- Certo ou errado, e os treinos rápidos
    async function treinar({ titulo: nome, escopo, formato = "julgar", quantas = 10, volta = false }) {
        const r = await carregar(nome, escopo);
        if (!r) return;
        const comecar = () => {
            const questoes = montarQuestoes(r.alvo, r.base, { quantas, formato, recentes });
            if (!questoes.length) return poucos(nome, 0, MINIMO);
            lembrar(questoes.map((q) => q.cid));
            responder(nome, questoes, { volta, outra: r.alvo.length > questoes.length ? comecar : null });
        };
        comecar();
    }
    function responder(nome, questoes, { volta, outra }) {
        const fila = [...questoes], erradas = [];
        let i = 0, certas = 0;
        const acabou = () => {
            const total = questoes.length;
            por(topo(titulo(nome)), h("div", { class: "pe-cd" }, h("span", { class: "pe-num" }, n(certas)), `de ${n(total)}`, h("p", { class: "pe-s", style: "margin-top:6px" }, `${Math.round((certas / total) * 100)}% de acerto${volta && erradas.length ? " na primeira tentativa" : ""}`)),
                erradas.length > 0 && [h("div", { class: "pe-hd" }, "Vale rever"), h("div", { class: "pe-ls" }, erradas.map((q) => resposta(q)))],
                h("div", { class: "pe-pilha" }, erradas.length > 0 && botao(erradas.length === 1 ? "Treinar a que errei" : `Treinar as ${n(erradas.length)} que errei`, () => responder(nome, embaralhar(erradas), { volta: true, outra })), outra && botao("Outra rodada", outra, erradas.length ? "q" : ""), botao("Concluir", fechar, erradas.length || outra ? "q" : "")), h("p", { class: "pe-ft" }, AVISO));
        };
        const passar = () => { i++; i < fila.length ? mostrar() : acabou(); };
        const anotar = (q, certo) => {
            if (certo) { if (!q.voltou) certas++; return; }
            if (!q.voltou) erradas.push(q);
            if (volta && !q.voltou) fila.push({ ...q, voltou: true });
        };
        const proxima = () => h("div", { class: "tr-pe" }, botao(i + 1 < fila.length ? "Próxima" : "Ver o resultado", passar));
        const cima = () => topo(andamento(i, fila.length, `${n(i + 1)} de ${n(fila.length)}${fila[i].voltou ? ", de novo" : ""}`));
        const mostrar = () => (fila[i].opcoes ? mostrarOpcoes(fila[i]) : mostrarJulgar(fila[i]));

        function mostrarJulgar(q) {
            const dizer = (vale) => () => {
                const certo = vale === q.vale, todo = q.resto ? q.porque : inteira(q), curto = q.certa.t ?? "", falta = todo.t && normal(todo.t) !== normal(curto);
                // resposta longa que já começa pelo texto curto: basta a inteira
                const dobrada = falta && !q.resto && curto.length > 60;
                anotar(q, certo);
                const selo = h("span", { class: `pe-pd ${certo ? "" : "mal"}`, role: "status" }, certo ? (q.vale ? "Isso, está certo" : "Isso, estava errado") : q.vale ? "Na verdade, está certo" : "Na verdade, está errado");
                por(cima(), h("div", { class: "tr-meio" }, ...pergunta(q), h("div", { class: "pe-cd tr-diz" }, selo, !q.vale && q.diz?.t && h("s", null, q.diz.t), (q.diz || !falta) && !dobrada && h("b", { class: tamanho(curto) }, ...lado(q.certa)), falta && h("p", { class: "tr-todo", style: q.diz && !dobrada ? "" : "border:0;padding-top:0" }, todo.t))), proxima());
            };
            por(cima(), h("div", { class: "tr-meio" }, ...pergunta(q), q.diz && h("div", { class: "pe-cd tr-diz" }, h("small", null, "A resposta seria"), h("b", { class: tamanho(q.diz.t ?? "") }, ...lado(q.diz)))),
                h("div", { class: "tr-pe" }, botao("Errado", dizer(false), "no"), botao("Certo", dizer(true), "ok")));
        }
        function mostrarOpcoes(q) {
            const escolher = (k) => () => {
                const certo = k === q.certa, porque = q.porque.t && normal(q.porque.t) !== normal(q.opcoes[q.certa].t ?? "") ? q.porque : null;
                anotar(q, certo);
                [...lista.children].forEach((b, j) => {
                    b.disabled = true;
                    if (j === q.certa || j === k) { b.classList.add(j === q.certa ? "certa" : "errada"); b.firstChild.textContent = j === q.certa ? "✓" : "✕"; }
                });
                lista.after(h("div", { class: "pe-cd tr-diz" }, h("span", { class: `pe-pd ${certo ? "" : "mal"}`, role: "status" }, certo ? "Isso" : "Não foi desta vez"), porque && h("p", { class: "tr-todo", style: "border:0;padding-top:0" }, ...lado(porque))));
                telaMudou();
                const pe = proxima();
                tela.append(pe);
                pe.firstChild.focus({ preventScroll: true });
                lista.nextSibling.scrollIntoView({ block: "nearest" });
            };
            const lista = h("div", { class: "pe-ls tr-ops" }, q.opcoes.map((o, k) => h("button", { type: "button", class: "pe-rw tr-op", onclick: escolher(k) }, h("span", { class: "pe-ck", "aria-hidden": "true" }, ""), h("span", { class: "pe-g" }, ...lado(o)))));
            por(cima(), h("div", { class: "tr-meio" }, ...pergunta(q), lista));
        }
        aoSair = null;
        mostrar();
    }

    // --- Simulado
    async function configurar(escopo = {}) {
        abrirTela("Simulado");
        const mats = await dados.lerMaterias(), antes = ler().ultimoSimulado ?? {};
        if (!tela) return;
        const marcadas = new Set(escopo.id ? [escopo.id] : mats.filter((m) => !antes.fora?.includes(m.id)).map((m) => m.id)), op = { quantas: 20, tempo: 30, formato: "opcoes", ...antes };
        const aviso = h("p", { class: "pe-aviso", hidden: true }), comecar = botao("Começar", () => void montar());
        let prontas = null;
        const mudou = () => { prontas = null; aviso.hidden = true; comecar.textContent = "Começar"; comecar.disabled = !marcadas.size; };
        const escolha = (nome, lista, chave) => h("div", { class: "pe-cd" }, h("b", { style: "font-weight:600" }, nome), h("div", { class: "pe-sg", role: "group", "aria-label": nome }, lista.map(([v, t]) => h("button", { type: "button", "aria-pressed": String(op[chave] === v), onclick: (e) => {
            op[chave] = v;
            for (const b of e.currentTarget.parentNode.children) b.setAttribute("aria-pressed", String(b === e.currentTarget));
            mudou();
        } }, t))));
        async function montar() {
            comecar.disabled = true;
            if (!prontas) {
                comecar.textContent = "Preparando";
                const r = await dados.rodada({ dids: mats.filter((m) => marcadas.has(m.id)).flatMap((m) => m.dids) }).catch((erro) => { console.error("Treino:", erro); return null; });
                if (!tela) return;
                prontas = r ? repartir(r, op) : [];
                comecar.textContent = "Começar";
                comecar.disabled = !prontas.length;
                if (prontas.length < op.quantas) {
                    aviso.hidden = false;
                    aviso.textContent = prontas.length ? `Com esses cartões, dá para montar ${plural(prontas.length, "questão", "questões")}.` : op.formato === "opcoes" ? "Não há cartões que bastem para montar quatro opções. Tente Certo ou errado ou marque outra matéria." : "Não há cartões que bastem. Marque outra matéria.";
                    if (prontas.length) comecar.textContent = `Começar com ${n(prontas.length)}`;
                    aviso.scrollIntoView({ block: "nearest" });
                    return;
                }
            }
            guardar({ ultimoSimulado: { ...op, fora: escopo.id ? antes.fora : mats.filter((m) => !marcadas.has(m.id)).map((m) => m.id) } });
            lembrar(prontas.map((q) => q.cid));
            simular({ questoes: prontas, respostas: prontas.map(() => null), i: 0, usados: 0, limite: op.tempo ? op.tempo * 60 : null });
        }
        aoSair = null;
        por(topo(h("span"), null, "volta"), h("h1", { tabindex: "-1" }, "Simulado"),
            mats.length > 1 && [h("div", { class: "pe-hd", style: "margin-top:0" }, "Matérias"), h("div", { class: "pe-ls", style: "margin-bottom:10px" }, mats.map((m) => h("button", { type: "button", class: "pe-rw", role: "checkbox", "aria-checked": String(marcadas.has(m.id)), onclick: (e) => { const sim = !marcadas.has(m.id); sim ? marcadas.add(m.id) : marcadas.delete(m.id); e.currentTarget.setAttribute("aria-checked", String(sim)); mudou(); } }, h("span", { class: "pe-ck", "aria-hidden": "true" }, "✓"), h("span", { class: "pe-g" }, m.nome))))],
            escolha("Questões", [[10, "10"], [20, "20"], [40, "40"]], "quantas"), escolha("Tempo", [[15, "15 min"], [30, "30 min"], [0, "Livre"]], "tempo"), escolha("Formato", [["julgar", "Certo ou errado"], ["opcoes", "4 opções"]], "formato"),
            aviso, h("div", { class: "pe-pilha" }, comecar));
        mudou();
    }
    /** Divide as questões entre as matérias, para uma com muitos cartões não ocupar a prova inteira. */
    function repartir(r, { quantas, formato }) {
        const nomes = [...new Set(r.alvo.map((c) => c.materia))], por = nomes.map((m) => montarQuestoes(r.alvo.filter((c) => c.materia === m), r.base, { quantas, formato, recentes }));
        const lista = [];
        for (let k = 0; lista.length < quantas && por.some((x) => x.length > k); k++) for (const x of embaralhar(por)) if (x[k] && lista.length < quantas) lista.push(x[k]);
        return embaralhar(lista).map((q) => (q.opcoes ? q : { ...q, julga: true }));
    }
    const acertou = (q, r) => r !== null && (q.opcoes ? r === q.certa : r === (q.vale ? 0 : 1));
    function simular(s) {
        const tempo = h("span", { class: "tr-tempo", role: "timer" }), resta = () => s.limite - s.usados;
        const andar = (usados) => {
            s.usados = usados;
            tempo.textContent = relogio(s.limite ? Math.max(0, Math.ceil(resta())) : usados);
            tempo.classList.toggle("pouco", !!s.limite && resta() <= 60);
            if (s.limite && resta() <= 0) terminar(true);
        };
        const c = cronometro(andar, s.usados), salvar = () => guardar({ simulado: { ...s, usados: c.segundos() } });
        const aoEsconder = () => { if (document.visibilityState === "hidden") salvar(); };
        document.addEventListener("visibilitychange", aoEsconder);
        parar = () => { c.parar(); document.removeEventListener("visibilitychange", aoEsconder); };
        function terminar(acabouOTempo = false) {
            s.usados = Math.min(c.segundos(), s.limite ?? Infinity);
            parar?.();
            parar = null;
            folha.fechar();
            guardar({ simulado: null });
            resultado(s, acabouOTempo);
        }
        const emBranco = () => s.respostas.filter((r) => r === null).length;
        function conferirFim() {
            const q = emBranco();
            if (!q) return terminar();
            folha.abrir(q === 1 ? "1 questão em branco" : `${n(q)} questões em branco`, h("p", { class: "pe-s", style: "margin:-4px 4px 16px" }, "Em branco conta como erro."), h("div", { class: "pe-pilha" }, botao("Voltar para elas", () => { folha.fechar(); s.i = s.respostas.indexOf(null); mostrar(); }), botao("Terminar assim", () => terminar(), "q")));
        }
        function mostrar() {
            const q = s.questoes[s.i], opcoes = q.opcoes ?? [{ t: "Certo" }, { t: "Errado" }];
            const lista = h("div", { class: "pe-ls tr-ops", role: "radiogroup", "aria-label": "Respostas" }, opcoes.map((o, k) => h("button", { type: "button", class: "pe-rw tr-op", role: "radio", "aria-checked": String(s.respostas[s.i] === k), onclick: () => {
                s.respostas[s.i] = k;
                [...lista.children].forEach((b, j) => b.setAttribute("aria-checked", String(j === k)));
                salvar();
            } }, h("span", { class: "pe-ck", "aria-hidden": "true" }, "✓"), h("span", { class: "pe-g" }, ...lado(o)))));
            const ir = (d) => () => { s.i += d; salvar(); mostrar(); }, ultima = s.i === s.questoes.length - 1, voltar = botao("Voltar", ir(-1), "q");
            voltar.disabled = !s.i;
            andar(c.segundos());
            if (!tela?.contains(tempo) && !parar) return; // o tempo acabou enquanto a tela trocava
            por(topo(andamento(s.i, s.questoes.length), tempo), h("div", { class: "tr-meio" }, ...pergunta(q), q.diz && h("div", { class: "pe-cd tr-diz" }, h("small", null, "A resposta seria"), h("b", { class: tamanho(q.diz.t ?? "") }, ...lado(q.diz))), lista), h("div", { class: "tr-pe" }, voltar, botao(ultima ? "Terminar" : "Próxima", ultima ? conferirFim : ir(1))));
        }
        aoSair = () => folha.abrir("Sair do simulado?", h("p", { class: "pe-s", style: "margin:-4px 4px 16px" }, "Guardado, ele continua de onde parou, com o relógio parado."), h("div", { class: "pe-pilha" }, botao("Guardar e sair", () => { salvar(); fechar(); }), botao("Terminar agora", () => terminar(), "q"), botao("Descartar", () => { guardar({ simulado: null }); fechar(); }, "no")));
        salvar();
        mostrar();
    }
    function resultado(s, acabouOTempo = false) {
        if (!tela) return;
        aoSair = null;
        const total = s.questoes.length, certas = s.questoes.filter((q, i) => acertou(q, s.respostas[i])).length, cids = [...new Set(s.questoes.filter((q, i) => !acertou(q, s.respostas[i])).map((q) => q.cid))];
        const mats = [...new Set(s.questoes.map((q) => q.materia))].map((m) => { const x = s.questoes.map((q, i) => [q, i]).filter(([q]) => q.materia === m); return { m, de: x.length, certas: x.filter(([q, i]) => acertou(q, s.respostas[i])).length }; }).sort((a, b) => b.certas / b.de - a.certas / a.de);
        por(topo(titulo("Resultado")), acabouOTempo && h("p", { class: "pe-aviso", style: "margin:0 auto 10px" }, "O tempo acabou."),
            h("div", { class: "pe-cd" }, h("span", { class: "pe-num" }, n(certas)), `de ${n(total)}`, h("p", { class: "pe-s", style: "margin-top:6px" }, `${Math.round((certas / total) * 100)}% de acerto em ${plural(Math.max(1, Math.round(s.usados / 60)), "minuto", "minutos")}`)),
            (mats.length > 1 || mats[0].m) && [h("div", { class: "pe-hd" }, "Por matéria"), h("div", { class: "pe-ls" }, mats.map((x) => h("button", { type: "button", class: "pe-rw", onclick: () => respostas(s, x.m) }, h("span", { class: "tr-largo" }, x.m || "Outros", h("span", { class: "tr-barra", style: "display:block" }, h("i", { style: `width:${(x.certas / x.de) * 100}%` }))), h("span", { class: "pe-v" }, `${n(x.certas)} de ${n(x.de)}`), h("span", { class: "pe-seta", "aria-hidden": "true" }, "›"))))],
            h("div", { class: "pe-pilha" }, cids.length > 0 && botao(cids.length === 1 ? "Estudar o que errei" : `Estudar os ${n(cids.length)} que errei`, () => { fechar(); void estudarCartoes(cids); }), botao("Ver as respostas", () => respostas(s), cids.length ? "q" : ""), !cids.length && botao("Concluir", fechar, "q")),
            h("p", { class: "pe-ft" }, cids.length ? "O simulado não altera as datas das suas revisões. Estudar o que errou é estudo normal e conta como revisão." : "O simulado não altera as datas das suas revisões."));
    }
    function respostas(s, materia) {
        aoSair = () => resultado(s);
        const dita = (q, r) => (r === null ? "em branco" : q.opcoes ? q.opcoes[r].t ?? "imagem" : r ? "Errado" : "Certo");
        por(topo(titulo(materia || "Respostas"), null, "volta"), h("div", { class: "pe-ls" }, s.questoes.map((q, i) => (materia === undefined || q.materia === materia) && resposta(q, dita(q, s.respostas[i]), acertou(q, s.respostas[i])))));
    }

    return {
        combinar, fechar, aberta: () => !!tela,
        julgar: (escopo) => treinar({ titulo: "Certo ou errado", escopo }),
        simulado: (escopo) => { const s = ler().simulado; if (!s?.questoes?.length) return void configurar(escopo); abrirTela("Simulado"); simular({ ...s }); },
        /** Treino rápido só com estes cartões: quatro opções, e o que errar volta uma vez. */
        cartoes: (cids, nome = "O que errei") => treinar({ titulo: nome, escopo: { cids }, formato: "misto", quantas: Math.min(20, cids.length), volta: true }),
        topico: (nome, escopo) => treinar({ titulo: nome, escopo, formato: "misto" }),
    };
}
