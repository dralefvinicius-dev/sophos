/*
 * Criar rápido: a folha de editar um cartão. Serve para o rascunho e para "Corrigir" no estudo.
 * Licença: GNU AGPL v3 ou posterior, a mesma do Anki.
 */
import { botao, h } from "./comum.js";
import { conferir, converter, partesEscondidas } from "./criar-sugestoes.js";

export const NOMES = { lacuna: "Lacuna", julgar: "Certo ou errado", pergunta: "Pergunta" };
export const caixa = (props, valor = "") => { const t = h("textarea", { class: "cr-tx", ...props }); t.value = valor; return t; };
export const campo = (props, valor = "") => { const t = h("input", { type: "text", class: "cr-in", autocomplete: "off", ...props }); t.value = valor; return t; };
export const chave = (texto, nota, ligada, aoMudar) => { const c = h("input", { type: "checkbox", switch: true, class: "ms-chave", onchange: () => aoMudar(c.checked) }); c.checked = ligada; return h("label", { class: "pe-rw" }, h("span", { class: "pe-g" }, texto, nota && h("small", null, nota)), c); };
export const escolha = (opcoes, atual, aoMudar, rotulo) => { const g = h("div", { class: "pe-sg", role: "group", "aria-label": rotulo }, opcoes.map(([v, t]) => h("button", { type: "button", "aria-pressed": String(v === atual), onclick: () => { if (v !== atual) aoMudar(v); } }, t))); return g; };

/**
 * Abre a folha. `salvo`: o cartão já está na coleção (o tipo da nota não muda). `aoFechar(cartao)` recebe
 * o cartão pronto, ou null para descartar.
 */
export function abrirEditor({ folha, cartao, materia, salvo = false, noAnki, aoPronto, aoDescartar }) {
    let c = { ...cartao }, livre = c.tipo === "lacuna" && !c.texto, aviso = "";
    // cada tipo lembra como estava, até o texto mudar: ir e voltar não perde as palavras marcadas
    let versoes = { [c.tipo]: c }, base = c;
    const TEXTO = ["texto", "frente", "verso", "some", "certo"];
    function mudar(x, redesenhar = true) {
        c = { ...c, ...x };
        if (TEXTO.some((k) => k in x)) { base = c; versoes = { [c.tipo]: c }; } else versoes[c.tipo] = c;
        if (redesenhar) desenhar();
    }
    function trocarTipo(tipo) {
        c = { ...(versoes[tipo] ?? converter(base, tipo)), fonte: c.fonte };
        versoes[tipo] = c;
        livre = false;
        aviso = "";
        desenhar();
    }
    const palavras = () => c.texto.match(/\S+/g) ?? [];
    const alternar = (i) => mudar({ some: c.some.includes(i) ? c.some.filter((x) => x !== i) : [...c.some, i].sort((a, b) => a - b) }, false);

    function corpo() {
        if (c.tipo === "pergunta") return [
            h("label", { class: "cr-rot" }, "Pergunta", caixa({ rows: 3, oninput: (e) => mudar({ frente: e.target.value }, false) }, c.frente)),
            h("label", { class: "cr-rot" }, "Resposta", caixa({ rows: 4, oninput: (e) => mudar({ verso: e.target.value, lista: undefined }, false) }, c.verso)),
        ];
        if (c.tipo === "julgar") return [
            h("label", { class: "cr-rot" }, "Afirmação", caixa({ rows: 4, oninput: (e) => mudar({ texto: e.target.value }, false) }, c.texto)),
            escolha([[true, "Certo"], [false, "Errado"]], c.certo, (certo) => mudar({ certo }), "Gabarito"),
            h("label", { class: "cr-rot" }, "Por quê (aparece com a resposta)", caixa({ rows: 2, oninput: (e) => mudar({ comentario: e.target.value }, false) }, c.comentario)),
        ];
        if (livre) return [h("label", { class: "cr-rot" }, "Texto", caixa({ rows: 5, oninput: (e) => { const t = e.target.value.replace(/\s+/g, " "), antes = palavras(), some = c.some; mudar({ texto: t }, false); const agora = palavras(); if (agora.length !== antes.length) mudar({ some: some.filter((i) => agora[i] === antes[i]) }, false); } }, c.texto)), botao("Escolher as palavras", () => { livre = false; mudar({ texto: c.texto.trim() }); }, "q ms-menor")];
        const varias = partesEscondidas(c.some) > 1, area = h("div", { class: "pe-cd cr-palavras", role: "group", "aria-label": "Palavras do cartão" }, palavras().map((p, i) => { const b = h("button", { type: "button", "aria-pressed": String(c.some.includes(i)), onclick: () => { const antes = partesEscondidas(c.some) > 1; alternar(i); b.setAttribute("aria-pressed", String(c.some.includes(i))); if (antes !== partesEscondidas(c.some) > 1) desenhar(); } }, p); return b; }));
        return [
            h("p", { class: "pe-s cr-diz" }, "Toque nas palavras que devem sumir."), area,
            h("button", { type: "button", class: "ms-link cr-link", onclick: () => { livre = true; desenhar(); } }, "Mudar o texto"),
            varias && h("div", { class: "pe-ls cr-junto" }, chave("Um cartão para cada parte", "Desligado, todas somem no mesmo cartão", !!c.cada, (cada) => mudar({ cada }, false))),
        ];
    }
    function pronto() {
        const x = conferir({ ...c, texto: c.texto?.trim(), frente: c.frente?.trim(), verso: c.verso?.trim(), nota: undefined, cuidado: undefined, igual: undefined, talvez: undefined, volta: undefined, comentario: c.comentario?.trim() || undefined, cada: c.cada && partesEscondidas(c.some ?? []) > 1 ? true : undefined });
        if (x.aviso === "vazio") {
            aviso = c.tipo === "lacuna" ? (x.texto ? "Toque em pelo menos uma palavra para esconder." : "Escreva o texto do cartão.") : c.tipo === "julgar" ? "Escreva a afirmação." : "Escreva a pergunta e a resposta.";
            return desenhar();
        }
        aoPronto({ ...x, sim: true });
    }
    function desenhar() {
        const tipos = salvo ? (cartao.tipo === "lacuna" ? [] : ["julgar", "pergunta"]) : ["lacuna", "julgar", "pergunta"], rolagem = document.querySelector("dialog.cr-folha")?.scrollTop ?? 0;
        folha.abrir(salvo ? "Corrigir" : "Editar cartão",
            c.nota && h("p", { class: "pe-aviso cr-antes" }, h("b", null, "Confira antes de guardar. "), `A lei traz esta nota: "${c.nota}". Ela pode mudar a resposta.`),
            aviso && h("p", { class: "pe-aviso cr-antes", role: "alert" }, aviso),
            tipos.length > 0 && escolha(tipos.map((t) => [t, NOMES[t]]), c.tipo, trocarTipo, "Tipo do cartão"),
            corpo(),
            h("div", { class: "pe-ls cr-junto" },
                c.tipo === "lacuna" && !c.cada && h("label", { class: "pe-rw" }, h("span", null, "Dica"), campo({ placeholder: "opcional", oninput: (e) => mudar({ dica: e.target.value.trim() || undefined }, false) }, c.dica)),
                h("label", { class: "pe-rw" }, h("span", null, "Fonte"), campo({ placeholder: "opcional", oninput: (e) => mudar({ fonte: e.target.value.trim() }, false) }, c.fonte)),
                materia && h("div", { class: "pe-rw" }, h("span", { class: "pe-g" }, "Matéria"), h("span", { class: "pe-v" }, materia))),
            h("div", { class: "pe-pilha" }, botao(salvo ? "Salvar correção" : "Pronto", pronto), salvo ? noAnki && botao("Abrir no editor do Anki", noAnki, "q") : botao("Descartar este cartão", aoDescartar, "q")));
        aviso = "";
        const nova = document.querySelector("dialog.cr-folha");
        if (nova) nova.scrollTop = rolagem;
    }
    desenhar();
}
