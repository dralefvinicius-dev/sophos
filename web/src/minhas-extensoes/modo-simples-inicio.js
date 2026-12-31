/*
 * Modo simples: primeiro uso. Licença: GNU AGPL v3 ou posterior, a mesma do Anki.
 *
 * Uma pergunta por tela: objetivo, tempo por dia e data da prova (opcional). Nada é gravado
 * antes do último botão. Abre sozinho com a coleção vazia ou depois da primeira importação;
 * depois, por Mais ou pelos Ajustes.
 */
import { botao, dias, h, n, plural, ponte, semAtalhos } from "./comum.js";
import { novosEmCada, novosPara, OBJETIVOS, revisoesPara } from "./modo-simples-contas.js";
import { icone } from "./modo-simples-estilo.js";
import { diasEntre } from "./plano-contas.js";

const TEMPOS = [15, 30, 60];

export function criarInicio({ api, ler, guardar, telaMudou, ajustes, aoFechar }) {
    let tela = null, qual = 0, r = {}, foto = null, preset = null;
    /** `novo`: sem histórico de estudo. `refazendo`: já respondeu antes, então dá para fechar sem mudar nada. */
    let novo = false, refazendo = false;

    /** A data só é perguntada a quem pode ter uma, e se o Plano de estudo puder usá-la. */
    const passos = () => ["objetivo", "tempo", ...(r.objetivo !== "sem" && ponte.novaProva && !ponte.provas.length ? ["data"] : []), "resumo"];
    const faltam = () => (r.data ? diasEntre(foto.hojeISO, r.data) : NaN);
    const dataEscrita = () => new Date(`${r.data}T12:00:00`).toLocaleDateString("pt-BR", { day: "numeric", month: "long", ...(faltam() > 330 && { year: "numeric" }) });
    const contaNova = () => {
        const novos = novosEmCada(r.minutos, foto.segundos, preset.baralhos);
        return { novos, revisoes: revisoesPara(novos, preset.revisoes) };
    };

    const linha = (texto, valor, nota) => h("div", { class: "pe-rw" }, h("span", { class: "pe-g" }, texto, nota && h("small", null, nota)), h("span", { class: "pe-v" }, valor));
    const escolha = (marcada, onclick, desenho, ...texto) => h("button", { type: "button", class: "pe-rw", "aria-pressed": String(marcada), onclick },
        desenho && h("span", { class: "ms-ic" }, icone(desenho)), h("span", { class: "pe-g" }, ...texto), h("span", { class: "pe-seta", "aria-hidden": "true" }, "›"));
    const link = (texto, onclick) => h("button", { type: "button", class: "ms-link", onclick }, texto);

    const TELAS = {
        objetivo: () => ({
            titulo: "Para que você estuda?", nota: !refazendo ? "Dá para mudar depois, nos Ajustes." : "Seus cartões e o seu histórico não mudam.",
            corpo: [h("div", { class: "pe-ls" }, OBJETIVOS.map((o) => escolha(r.objetivo === o.id, () => { r.objetivo = o.id; ir(1); }, o.icone, o.nome)))],
            pe: refazendo ? [] : foto.total ? [link("Agora não", fechar)] : [link("Já tenho cartões para trazer", () => { guardar({ inicio: { pulou: true } }); fechar(); })],
        }),
        tempo: () => ({
            titulo: "Quanto tempo por dia?", nota: "Vale mais um pouco todo dia do que muito de vez em quando.",
            corpo: [h("div", { class: "pe-ls" }, TEMPOS.map((t) => escolha(r.minutos === t, () => { r.minutos = t; ir(1); }, null,
                h("b", null, `${t} minutos`), h("small", null, `cerca de ${plural(novosPara(t, foto.segundos), "cartão novo", "cartões novos")} por dia`))))],
        }),
        data: () => {
            const seguir = botao("Continuar", () => ir(1)), aviso = h("p", { class: "pe-ft", "aria-live": "polite" });
            const campo = h("input", { type: "date", "aria-label": "Data da prova", min: foto.hojeISO, value: r.data || undefined }), caixa = h("span", { class: "ms-data" }, campo, h("span", { "aria-hidden": "true" }, "Escolher"));
            const conferir = () => {
                r.data = campo.value;
                const f = faltam();
                caixa.classList.toggle("vazia", !r.data);
                seguir.disabled = !(f >= 0);
                aviso.textContent = !r.data ? " " : f < 0 ? "Essa data já passou." : f === 0 ? "É hoje." : `${f === 1 ? "Falta" : "Faltam"} ${dias(f)}.`;
            };
            campo.oninput = campo.onchange = conferir;
            conferir();
            return {
                titulo: "Quando é a prova?", nota: "Com a data, o app divide os cartões novos até lá.",
                corpo: [h("div", { class: "pe-ls" }, h("label", { class: "pe-rw" }, h("span", { class: "pe-g" }, "Data da prova"), caixa)), aviso],
                pe: [seguir, link("Ainda não tenho data", () => { r.data = ""; ir(1); })],
            };
        },
        resumo: () => {
            const { novos, revisoes } = contaNova(), com = passos().includes("data") && r.data;
            return {
                titulo: "Tudo pronto", nota: `${r.minutos} minutos por dia${com ? `, até ${dataEscrita()}` : ""}.`,
                corpo: [h("div", { class: "pe-ls ms-resumo" }, linha("Cartões novos por dia", n(novos * Math.max(1, preset.baralhos)), preset.baralhos > 1 && `${n(novos)} em cada um dos ${n(preset.baralhos)} baralhos`), linha("Revisões por dia", `até ${n(revisoes)}`), linha("Lembrar de", novo ? "90%" : preset.fsrs ? `${Math.round(preset.lembrar * 100)}%` : "FSRS desligado"), linha("Botões", ler().botoes === 4 ? "Os 4 do Anki" : "Errei e Acertei")),
                    h("p", { class: "pe-ft" }, "Nos primeiros dias sobra tempo. Ele vai sendo preenchido pelas revisões dos cartões que você já viu.")],
                pe: [botao(!refazendo ? "Começar a estudar" : "Salvar", (e) => void concluir(e.currentTarget)), link("Opções avançadas do Anki", (e) => void concluir(e.currentTarget, true))],
            };
        },
    };

    function desenhar(lado = 0) {
        const lista = passos(), t = TELAS[lista[qual]]();
        const voltar = qual ? h("button", { type: "button", class: "ms-rd", "aria-label": "Voltar", onclick: () => ir(-1) }, icone("volta"))
            : !refazendo ? h("span", { class: "ms-vago" }) : h("button", { type: "button", class: "ms-rd", "aria-label": "Fechar", onclick: fechar }, icone("x"));
        const titulo = h("h1", { tabindex: "-1" }, t.titulo);
        tela.replaceChildren(
            h("div", { class: "ms-in-topo" }, voltar, h("div", { class: "ms-in-passos", role: "img", "aria-label": `Passo ${qual + 1} de ${lista.length}` }, lista.map((_, i) => h("i", { class: i <= qual ? "feito" : "" }))), h("span", { class: "ms-vago" })),
            h("div", { class: "ms-in-meio", "data-lado": lado ? String(lado) : undefined }, titulo, h("p", { class: "ms-in-nota" }, t.nota), ...t.corpo),
            h("div", { class: "ms-in-pe" }, t.pe ?? []));
        tela.scrollTop = 0;
        titulo.focus({ preventScroll: true });
    }
    function ir(d) {
        telaMudou();
        qual = Math.max(0, Math.min(passos().length - 1, qual + d));
        desenhar(d);
    }

    /** Esc e o gesto de voltar do Android recuam uma pergunta; na primeira, a janela fecha. */
    function voltarUma(e) {
        if (!qual) return;
        e.preventDefault();
        ir(-1);
    }

    /** O único lugar que grava. Se der erro, avisa e deixa as perguntas para outra hora. */
    async function concluir(b, avancadas = false) {
        const { novos, revisoes } = contaNova(), data = passos().includes("data") ? r.data : "";
        b.disabled = true;
        try {
            await ajustes.aplicar({ id: preset.id, novo, lembrarAntes: foto.total > 0, mudancas: { newPerDay: novos, reviewsPerDay: revisoes, ...(novo && { desiredRetention: 0.9 }) } });
        } catch (erro) {
            console.error("Modo simples:", erro);
            fechar();
            return void api.dialogs.showWarning(`Não deu para salvar: ${api.dialogs.errorMessage(erro)}`);
        }
        guardar({ inicio: { objetivo: r.objetivo, minutos: r.minutos }, ...(data && { dataDaProva: data }) });
        fechar();
        if (avancadas) return void ajustes.avancadas();
        await ajustes.atualizar();
    }

    /** `umPreset`: qual configuração mudar. Sem ele, a que vale para os baralhos novos. */
    async function abrir(umaFoto, umPreset) {
        if (tela) return;
        const valores = await ajustes.valores(umPreset ?? await ajustes.principal(umaFoto.baralhos), umaFoto.baralhos);
        if (tela) return;
        foto = umaFoto;
        preset = valores;
        novo = !foto.total || (!umPreset && !foto.veterano);
        refazendo = !!umPreset;
        const { inicio, dataDaProva } = ler();
        r = { objetivo: inicio?.objetivo, minutos: inicio?.minutos, data: dataDaProva >= foto.hojeISO ? dataDaProva : "" };
        qual = 0;
        tela = h("dialog", { class: "pe ms-pagina ms-inicio", "aria-label": "Começo", onclose: () => { tela?.remove(); tela = null; aoFechar(); }, onkeydown: (e) => {
            semAtalhos(e);
            if (e.key === "Escape") voltarUma(e);
        }, oncancel: voltarUma });
        document.body.append(tela);
        desenhar();
        telaMudou();
        tela.showModal();
        tela.querySelector("h1").focus({ preventScroll: true });
    }
    function fechar() {
        if (!tela) return;
        telaMudou();
        document.activeElement?.blur?.();
        tela.close();
    }
    return { abrir, fechar };
}
