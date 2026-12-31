/*
 * Modo simples: as janelas do Anki (Criar, Cartões, Progresso, opções, importação) e os avisos
 * no visual do iPhone. Licença: GNU AGPL v3 ou posterior, a mesma do Anki.
 *
 * Nenhuma tela é reescrita: o conteúdo é o do Anki, com outro estilo por cima e com pontos de
 * partida melhores (todos os cartões em vez do baralho "Padrão" vazio, por exemplo).
 */
import { windows } from "$web/app/windows";

import { h, ponte } from "./comum.js";
import { CSS_JANELAS, CSS_PAGINA } from "./modo-simples-janelas-estilo.js";
import { comLetra, icone } from "./modo-simples-estilo.js";

const quieto = { alertOnError: false };
const TITULOS = { addCards: "Criar cartão", stats: "Progresso" };

export function criarJanelas({ api }) {
    const { backend } = api, raiz = document.documentElement;
    const tratadas = new Map();
    let buscaNova = false, parado = false;
    const folha = api.addStyle(comLetra(CSS_JANELAS));
    const noTelefone = () => raiz.dataset.layout === "phone";

    /** Com a aba Treino, Cartões e as estatísticas do Anki abrem a partir de outra tela: precisam de um caminho de volta. */
    function porVoltar(w) {
        const tentar = () => {
            if (parado || w.handle.closed) return;
            const topo = [...document.querySelectorAll(w.key === "stats" ? ".app-window .window-header" : ".browser .touch-header")].at(-1);
            if (!topo) return void requestAnimationFrame(tentar);
            topo.prepend(h("span", { class: "pe ms-voltar" }, h("button", { type: "button", class: "ms-rd", "aria-label": "Voltar", onclick: () => void w.handle.requestClose() }, icone("volta"))));
        };
        tentar();
    }

    /** O estilo entra assim que a página da janela existe, antes de ela aparecer. */
    function vestir(w) {
        // a lista de cartões não é uma página à parte, mas o editor que ela abre é
        const quadro = () => (w.key === "browser" ? document.querySelector(".browser .editor iframe")?.contentWindow : w.handle.frame);
        const pagina = () => { try { const d = quadro()?.document; return d?.head && d.URL !== "about:blank" ? d : null; } catch { return null; } };
        const tentar = () => {
            if (parado || w.handle.closed) return;
            const d = pagina();
            if (!d) return void requestAnimationFrame(tentar);
            if (d.getElementById("sophos-pagina")) return;
            const estilo = d.createElement("style");
            estilo.id = "sophos-pagina";
            if (/^\/editor/.test(d.location.pathname)) arrumarCampos(d);
            estilo.textContent = CSS_PAGINA;
            d.head.append(estilo);
            d.documentElement.classList.add("sophos", `sophos-${w.key ?? "janela"}`);
            // a página só aparece já com as cores certas; senão pisca clara no modo escuro
            if (document.documentElement.classList.contains("night-mode")) d.documentElement.classList.add("night-mode");
            if (d.defaultView.frameElement) d.defaultView.frameElement.dataset.sophos = "";
            if (w.key === "stats") arrumarProgresso(d);
            if (w.key === "addCards") arrumarCriar(d);
        };
        tentar();
    }

    /**
     * Os gráficos do Anki abrem no baralho atual; aqui, em todos os cartões. Gráfico sem nada
     * para mostrar fica escondido, com um aviso no fim dizendo que ele aparece depois.
     */
    function arrumarProgresso(d) {
        const W = d.defaultView, mexeu = new WeakSet();
        let area = null, aviso = null, todos = false, marcado = false, hora = 0;
        const pronto = () => d.documentElement.classList.add("sophos-pronto");
        W.setTimeout(pronto, 2500); // se algo mudar no Anki, a tela aparece como é
        const conferir = () => {
            marcado = false;
            if (!todos) {
                const opcao = d.querySelectorAll(".range-box input[type=radio]")[1];
                if (!opcao) return;
                todos = true;
                opcao.click();
            }
            area = d.querySelector(".graphs-container");
            if (!area?.children.length) return;
            let vazios = 0;
            for (const g of area.children) {
                if (g === aviso) continue;
                const partes = [...g.querySelectorAll(".no-data")], taxas = [...g.querySelectorAll("td.retention, td.total")];
                const vazio = !mexeu.has(g) && (partes.length > 0 ? partes.every((x) => x.getAttribute("pointer-events") !== "none") : taxas.length > 0 && taxas.every((x) => !/\d/.test(x.textContent)));
                g.classList.toggle("sophos-vazio", vazio);
                if (vazio) vazios++;
            }
            aviso ??= Object.assign(d.createElement("p"), { className: "sophos-aviso" });
            const dito = !vazios ? "" : vazios === 1 ? "Mais 1 gráfico aparece aqui conforme você estuda." : `Mais ${vazios} gráficos aparecem aqui conforme você estuda.`;
            if (aviso.textContent !== dito) aviso.textContent = dito;
            if (aviso.parentNode !== area || area.lastElementChild !== aviso) area.append(aviso);
            W.clearTimeout(hora);
            hora = W.setTimeout(pronto, 80);
        };
        const pedir = () => { if (!marcado) { marcado = true; W.requestAnimationFrame(conferir); } };
        d.addEventListener("click", (e) => { const g = e.isTrusted && e.target.closest?.(".graphs-container > *"); if (g) mexeu.add(g); }, true);
        new W.MutationObserver(pedir).observe(d.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ["pointer-events"] });
        pedir();
    }

    /** A caixa de texto do Anki só aceita toque na primeira linha; aqui ela inteira abre o teclado. */
    function arrumarCampos(d) {
        const texto = (caixa) => caixa?.querySelector(".rich-text-editable")?.shadowRoot;
        const crescer = () => {
            for (const c of d.querySelectorAll(".rich-text-editable:not([data-sophos])")) {
                if (!c.shadowRoot) continue;
                c.dataset.sophos = "";
                c.shadowRoot.append(Object.assign(d.createElement("style"), { textContent: "anki-editable { min-height:72px; }" }));
            }
        };
        new d.defaultView.MutationObserver(crescer).observe(d.documentElement, { childList: true, subtree: true });
        d.addEventListener("click", (e) => {
            const caixa = e.target.closest?.(".editor-field"), dentro = texto(caixa)?.querySelector("anki-editable");
            if (!dentro || e.target.closest("button, .label-container, .plain-text-input") || e.composedPath().includes(dentro)) return;
            dentro.focus();
        });
        crescer();
    }

    /** Embaixo, um botão só: Adicionar. O histórico aparece quando houver o que mostrar; a aba já fecha a tela. */
    function arrumarCriar(d) {
        const marcar = () => {
            const [, , historico, adicionar] = d.querySelectorAll(".action-buttons .action-button button");
            if (!adicionar) return;
            historico.classList.add("sophos-historico");
            adicionar.classList.add("sophos-principal");
            vigia.disconnect();
        };
        const vigia = new d.defaultView.MutationObserver(marcar);
        vigia.observe(d.documentElement, { childList: true, subtree: true });
        marcar();
    }

    const sair = windows.subscribe((lista) => {
        for (const w of lista) {
            if (tratadas.has(w.id)) continue;
            tratadas.set(w.id, w.title);
            if (w.key === "browser") buscaNova = true;
            if (TITULOS[w.key] && noTelefone()) queueMicrotask(() => w.handle.setTitle(w.key === "stats" && ponte.treino ? "Estatísticas" : TITULOS[w.key]));
            if (ponte.treino && noTelefone() && (w.key === "stats" || w.key === "browser")) porVoltar(w);
            if (w.url || w.key === "browser") vestir(w);
        }
    });

    /** A lista de cartões do Anki abre no baralho atual. A primeira busca passa a ser a de todos. */
    api.hooks.browserWillSearch.append((busca) => {
        if (!buscaNova) return;
        buscaNova = false;
        if (/^"?deck:current"?$/.test(String(busca.search ?? "").trim())) busca.search = "";
    });

    /** "Classificar campo" é o texto pelo qual a lista é ordenada: na prática, a pergunta. */
    api.hooks.browserDidFetchColumns.append((colunas) => {
        const i = colunas.findIndex((c) => c.key === "noteFld");
        if (i < 0) return;
        colunas[i] = colunas[i].clone();
        colunas[i].cardsModeLabel = colunas[i].notesModeLabel = "Pergunta";
    });

    /**
     * Depois de importar, o baralho "atual" do Anki continua sendo o "Padrão", vazio. Quem tem
     * outro com cartões passa para ele, para criar e estudar já no lugar certo.
     */
    async function sairDoPadrao(foto) {
        const comCartoes = foto.baralhos.filter((b) => b.total && !b.filtrado);
        if (!comCartoes.length || comCartoes.some((b) => b.did === "1")) return;
        const atual = await backend.getCurrentDeck({}, quieto);
        if (String(atual.id) === "1") await backend.setCurrentDeck({ did: BigInt(comCartoes[0].did) }, quieto);
    }

    return {
        sairDoPadrao,
        parar() {
            parado = true;
            sair();
            for (const w of document.querySelectorAll("iframe")) {
                try {
                    delete w.dataset.sophos;
                    w.contentDocument?.getElementById("sophos-pagina")?.remove();
                    w.contentDocument?.documentElement.classList.remove("sophos");
                } catch { /* página de fora do app */ }
            }
            folha?.remove?.();
        },
    };
}
