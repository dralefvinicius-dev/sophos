/*
 * Baralhos em grupo: as telas. Licença: GNU AGPL v3 ou posterior, a mesma do Anki.
 *
 * Tudo o que veio de outra pessoa aparece aqui só como texto. Nada é gravado antes de
 * "Assinar baralho" ou "Atualizar", e nada sai do aparelho antes de "Criar o link".
 */
import { botao, cartoes, criarFolha, criarPaginas, h, n, plural } from "./comum.js";
import { caixa, campo } from "./criar-editor.js";
import { diferencas, lerLink, montarLink, partesDaNota, SEP } from "./grupo-contas.js";
import { baixarLista, baixarPacote, conferirCodigo, ErroDeGrupo, idDe, lerInfo, novoSegredo, parar, publicar } from "./grupo-rede.js";
import { icone } from "./modo-simples-estilo.js";

const AMOSTRA = 3, PEDACO = 40, DIA = 86400000;
const dataCurta = (ms) => new Date(ms).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
const cortar = (t, q) => (t.length > q ? `${t.slice(0, q).replace(/\s+\S*$/, "")}...` : t);
const noSafariDoIphone = () => (/iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)) && !(navigator.standalone || matchMedia("(display-mode: standalone)").matches);

export function criarTelasDeGrupo({ api, dados, ler, guardar, telaMudou, mudou }) {
    const folha = criarFolha(telaMudou, "cr-folha gr-folha");
    const paginas = criarPaginas({ telaMudou, icone, classe: "cr-tela gr-tela", aoFechar: (estava) => { folha.fechar(); if (estava) mudou(); } }), { ir, refazer, voltar } = paginas;
    const falar = (titulo, texto, ...botoes) => folha.abrir(titulo, h("p", { class: "pe-s cr-diz", role: "alert" }, texto), h("div", { class: "pe-pilha" }, botoes.length ? botoes : botao("Entendi", folha.fechar)));
    const deu = (titulo, erro) => {
        if (!(erro instanceof ErroDeGrupo)) console.error("Decks em grupo:", erro);
        falar(titulo, erro instanceof ErroDeGrupo ? erro.message : api.dialogs.errorMessage(erro));
    };
    const linha = (desenho, texto, nota, onclick, extra, classe = "") => h(onclick ? "button" : "div", { ...(onclick && { type: "button", onclick }), class: `pe-rw ${classe}` }, h("span", { class: "ms-ic" }, icone(desenho)), h("span", { class: "pe-g" }, texto, nota && h("small", null, nota)), extra, onclick && h("span", { class: "pe-seta", "aria-hidden": "true" }, "›"));
    const comIcone = (desenho, texto, onclick, classe = "") => h("button", { type: "button", class: `pe-bt gr-ic ${classe}`, onclick }, icone(desenho), texto);

    /** Uma folha que não dá para fechar enquanto grava. */
    function esperar(titulo, texto) {
        const barra = h("i", { style: "width:4%" }), fala = h("p", { class: "pe-s", role: "status" }, texto);
        folha.abrir(titulo, h("div", { class: "gr-passo" }, fala, h("div", { class: "pe-pb" }, barra)));
        const d = document.querySelector("dialog.gr-folha"), segurar = (e) => e.preventDefault(), semToque = (e) => { if (e.target === d) e.stopPropagation(); };
        d?.addEventListener("cancel", segurar);
        d?.addEventListener("click", semToque, true);
        d?.querySelector(".pe-x")?.remove();
        return {
            andar: (parte, t) => { barra.style.width = `${Math.max(4, Math.round(parte * 100))}%`; if (t) fala.textContent = t; },
            soltar: () => { d?.removeEventListener("cancel", segurar); d?.removeEventListener("click", semToque, true); },
        };
    }
    /** Faz um trabalho demorado com a folha de espera. Devolve undefined se der errado, já com o aviso na tela. */
    async function trabalhar(titulo, texto, seFalhar, fn) {
        const e = esperar(titulo, texto);
        try {
            const r = await fn(e.andar);
            e.soltar();
            folha.fechar();
            return r;
        } catch (erro) {
            e.soltar();
            deu(seFalhar, erro);
            return undefined;
        }
    }
    async function copiar(texto, pronto) {
        try {
            await navigator.clipboard.writeText(texto);
            falar(pronto, "Agora é só colar onde quiser.");
        } catch {
            const area = caixa({ rows: 3, readonly: true, "aria-label": "Texto para copiar", onfocus: () => area.select() }, texto);
            folha.abrir("Copie o texto", h("p", { class: "pe-s cr-diz" }, "O iPhone não deixou copiar sozinho. Selecione tudo e copie."), area, h("div", { class: "pe-pilha" }, botao("Pronto", folha.fechar)));
        }
    }

    // --- 1. Baralhos em grupo
    const novas = () => ler().novas ?? {};
    const temNova = (x) => (novas()[x.id]?.versao ?? 0) > x.versao;
    async function inicio() {
        const pagina = { titulo: "Decks em grupo", g: await dados.estado(), sumiram: new Set(), montar };
        const contar = async () => { for (const x of pagina.g.assina) if (!(await dados.quantasFicaram(x.id))) pagina.sumiram.add(x.id); };
        await contar();
        const recarregar = async () => { pagina.g = await dados.estado(); pagina.sumiram.clear(); await contar(); refazer(pagina); };
        pagina.recarregar = recarregar;
        function montar() {
            const { assina, publica } = pagina.g;
            const nota = (x) => (x.parado ? `${x.autor} parou de compartilhar` : pagina.sumiram.has(x.id) ? "Você apagou os cartões" : temNova(x) ? `De ${x.autor}. Saiu a versão ${n(novas()[x.id].versao)}` : `De ${x.autor}. Em dia`);
            return { corpo: [
                assina.length > 0 && [h("div", { class: "pe-hd" }, "Você assina"), h("div", { class: "pe-ls" }, assina.map((x) => linha("grupo", x.nome, nota(x), () => (temNova(x) && !x.parado && !pagina.sumiram.has(x.id) ? void verNovidades(x) : void assinado(x)), temNova(x) && !x.parado && h("span", { class: "pe-pd gr-nova" }, "Nova"))))],
                publica.length > 0 && [h("div", { class: "pe-hd" }, "Você publica"), h("div", { class: "pe-ls" }, publica.map((x) => linha("elo", x.nome, x.versao ? `Versão ${n(x.versao)}, enviada em ${dataCurta(x.quando)}` : "O envio não terminou", () => void publicado(x))))],
                !assina.length && !publica.length && h("div", { class: "pe-ls gr-topo" }, linha("grupo", "Estude com outras pessoas", "Quem publica manda um link. Quem assina recebe os cartões e as correções."), linha("cadeado", "Seu estudo é só seu", "Ninguém vê suas datas, seus acertos ou seus erros.")),
                h("div", { class: "pe-pilha" }, botao("Publicar um deck", () => void telaPublicar()), botao("Assinar com um link", () => void pedirLink(), "q")),
                h("p", { class: "pe-ft gr-meio" }, "O conteúdo é do grupo. O progresso é só seu."),
            ] };
        }
        ir(pagina);
        void conferirNovas(true).then((mudou) => { if (mudou) void recarregar(); }, () => {});
        return pagina;
    }
    /** Volta à primeira tela, já com o que mudou. */
    async function aoInicio() {
        while (paginas.atual() && paginas.atual().titulo !== "Decks em grupo") paginas.tirar();
        const p = paginas.atual();
        if (!p) return void (await inicio());
        ir(p, { trocar: true });
        await p.recarregar();
    }

    /** Pergunta ao servidor se há versão nova: ao abrir a tela ou uma vez por dia. True se algo mudou. */
    async function conferirNovas(agora = false) {
        const cfg = ler(), { assina } = await dados.estado(), vivos = assina.filter((x) => !x.parado);
        if (!vivos.length || navigator.onLine === false || (!agora && Date.now() - (cfg.conferido ?? 0) < DIA)) return false;
        const antes = JSON.stringify(cfg.novas ?? {}), achadas = Object.fromEntries(Object.entries(cfg.novas ?? {}).filter(([id]) => assina.some((x) => x.id === id)));
        let falhou = false, parou = false;
        for (const x of vivos) {
            try {
                const info = await lerInfo(x.id);
                if (info.versao > x.versao) achadas[x.id] = { versao: info.versao, nome: info.nome };
                else delete achadas[x.id];
            } catch (erro) {
                if (erro.motivo === "parado") { await dados.mudar("assina", x.id, { parado: Date.now() }, false); delete achadas[x.id]; parou = true; }
                else falhou = true;
            }
        }
        guardar({ novas: achadas, ...(!falhou && { conferido: Date.now() }) });
        if (JSON.stringify(achadas) === antes && !parou) return false;
        mudou();
        return true;
    }

    // --- 2. Publicar
    async function telaPublicar() {
        const lista = await dados.paraPublicar(), { publica } = await dados.estado(), ja = new Set(publica.map((x) => x.did)), livres = lista.filter((x) => !ja.has(x.did));
        if (!livres.length) return falar(lista.length ? "Todos já estão publicados" : "Falta um deck", lista.length ? "Toque no deck em \"Você publica\" para enviar uma versão nova." : "Crie ou importe cartões antes de publicar.");
        const e = { did: livres.find((x) => x.did !== "1")?.did ?? livres[0].did, nome: ler().nome ?? "", codigo: ler().codigo ?? "", falta: "", m: null };
        const contar = async () => { const did = e.did; e.m = null; refazer(pagina); const m = await dados.montarLista(did); if (e.did === did) { e.m = m; refazer(pagina); } };
        const pagina = { titulo: "Publicar deck", montar() {
            const s = h("select", { "aria-label": "Deck", onchange: () => { e.did = s.value; void contar(); } }, livres.map((x) => h("option", { value: x.did }, x.rotulo)));
            s.value = e.did;
            const quem = campo({ placeholder: "Como quer aparecer", "aria-label": "Seu nome no grupo", maxlength: 40, autocapitalize: "words", oninput: () => { e.nome = quem.value; tirarFalta(quem); } }, e.nome);
            const cod = campo({ placeholder: "Obrigatório", "aria-label": "Código para publicar", autocapitalize: "none", autocorrect: "off", spellcheck: "false", oninput: () => { e.codigo = cod.value.trim(); tirarFalta(cod); } }, e.codigo);
            const tirarFalta = (c) => { if (e.falta) { e.falta = ""; c.closest(".pe-rw").classList.remove("cr-falta"); paginas.tela()?.querySelector(".cr-erro")?.replaceChildren(); } };
            return { corpo: [
                h("div", { class: "pe-ls" },
                    h("label", { class: "pe-rw" }, h("span", null, "Deck"), h("span", { class: "pe-g" }), s, icone("baixo")),
                    h("label", { class: `pe-rw ${e.falta === "nome" ? "cr-falta" : ""}` }, h("span", null, "Seu nome no grupo"), quem),
                    h("label", { class: `pe-rw ${e.falta === "codigo" ? "cr-falta" : ""}` }, h("span", null, "Código para publicar"), cod)),
                h("p", { class: "pe-ft cr-erro", role: "alert" }, e.falta === "nome" ? "Escreva como quer aparecer para o grupo." : e.falta === "codigo" ? "Falta o código para publicar." : ""),
                h("p", { class: "pe-ft" }, "Só publica quem tem um código. Peça a quem cuida do Sophos."),
                h("div", { class: "pe-hd" }, "Vai para o grupo"),
                h("div", { class: "pe-ls" }, linha("hoje", "Perguntas e respostas", null, null, h("span", { class: "pe-v" }, e.m ? n(e.m.cartoes) : "...")), linha("texto", "Artigos e etiquetas"), e.m?.midia > 0 && linha("imagem", "Imagens e áudios", `Em ${plural(e.m.midia, "cartão", "cartões")}`)),
                h("div", { class: "pe-hd" }, "Fica só com você"),
                h("div", { class: "pe-ls" }, linha("cadeado", "Suas respostas, datas e erros"), linha("cadeado", "Sua prova, sua sequência e seus ajustes")),
                h("div", { class: "pe-aviso cr-aviso gr-lados" }, icone("alerta"), h("span", null, "Quem tiver o link consegue ver os cartões. Não publique material pago de curso nem dados de outras pessoas.")),
            ], pe: [botao("Criar o link", () => void criar())] };
        } };
        async function criar() {
            e.falta = !e.nome.trim() ? "nome" : !e.codigo ? "codigo" : "";
            if (e.falta) { refazer(pagina); return paginas.tela()?.querySelector(".cr-falta input")?.focus(); }
            const b = livres.find((x) => x.did === e.did), segredo = novoSegredo(), id = await idDe(segredo), item = { id, segredo, did: b.did, nome: b.curto, autor: e.nome.trim().replace(/\s+/g, " "), versao: 0, quando: 0, cartoes: 0 };
            guardar({ nome: item.autor });
            const pronto = await enviar(item, e.codigo);
            if (pronto) telaLink(pronto, { trocar: true });
        }
        ir(pagina);
        await contar();
    }
    /** Exporta e envia a próxima versão de um baralho meu. Devolve o item atualizado. */
    async function enviar(item, codigo) {
        return trabalhar("Publicando", "Conferindo o código...", "Não deu para publicar", async (andar) => {
            await conferirCodigo(codigo);
            guardar({ codigo });
            andar(0.1, "Preparando os cartões...");
            const m = await dados.montarLista(item.did, item.nome);
            if (!m) throw new Error("Este deck não existe mais no app.");
            if (m.comCpf) throw new ErroDeGrupo("cpf", { message: `${m.comCpf === 1 ? "Um cartão deste deck tem" : `${n(m.comCpf)} cartões deste deck têm`} um número de CPF, e quem abrir o link veria. Nada foi enviado. Procure o número no Painel, tire do cartão e publique de novo.` });
            const pacote = await dados.exportar(item.did, item.nome);
            andar(0.25, "Enviando...");
            let r;
            // o segredo fica guardado antes do envio: sem ele não daria para tirar do ar
            if (!item.versao) await dados.anotarPublicacao({ ...item, incompleto: true });
            try {
                r = await publicar({ segredo: item.segredo, codigo, versao: item.versao + 1, nome: item.nome, autor: item.autor, cartoes: m.cartoes, lista: m.lista, pacote }, (p) => andar(0.25 + p * 0.7));
            } catch (erro) {
                if (erro.motivo === "versao" && Number.isInteger(erro.versao)) { item.versao = erro.versao; await dados.mudar("publica", item.id, { versao: erro.versao }, false); }
                // pode ter chegado sem a resposta voltar: tira do ar; se nem isso der, o segredo fica guardado
                else if (!item.versao) await parar(item.segredo).then(() => true, (e) => e.motivo === "nao-existe").then((saiu) => saiu && dados.esquecerPublicacao(item.id));
                throw erro;
            }
            const novo = { ...item, versao: r.versao, quando: r.quando, cartoes: m.cartoes, incompleto: undefined };
            await dados.anotarPublicacao(novo, m.lista);
            return novo;
        });
    }

    // --- 3. O link e o baralho que eu publico
    const linkDe = (x) => montarLink(location.origin, x.nome, x.id);
    async function mandar(x) {
        const url = linkDe(x), text = `Deck "${x.nome}" no Sophos, com ${cartoes(x.cartoes)}. Abra o link e toque em "Assinar deck".`;
        if (navigator.share) {
            try { await navigator.share({ text, url }); return; } catch (erro) { if (erro.name === "AbortError") return; }
        }
        await copiar(`${text}\n${url}`, "Mensagem copiada");
    }
    const partesDoLink = (x) => {
        const url = linkDe(x);
        return [h("div", { class: "gr-link", title: url }, icone("elo"), h("span", null, url.replace(/^https?:\/\//, ""))), h("div", { class: "pe-pilha" }, comIcone("enviar", "Enviar para o grupo", () => void mandar(x)), botao("Copiar link", () => void copiar(url, "Link copiado"), "q"))];
    };
    function depois(x, mudancas) {
        const nota = mudancas === undefined ? "Conferindo o que mudou..." : mudancas === null ? "O deck não está mais no app" : mudancas ? `Você mudou ${cartoes(mudancas)} desde a última` : "Nada mudou desde a última";
        return h("div", { class: "pe-ls" }, linha("subir", x.versao ? "Publicar versão nova" : "Enviar de novo", x.versao ? nota : null, () => void novaVersao(x, mudancas)), linha("x", "Parar de compartilhar", "Quem já assinou fica com o que baixou", () => perguntarParar(x)));
    }
    function telaLink(x, opcoes) {
        ir({ titulo: "Link pronto", semTitulo: true, montar: () => ({ corpo: [
            h("div", { class: "cr-fim" }, h("div", { class: "cr-ok" }, icone("ok")), h("h1", { tabindex: "-1", style: "font-size:2rem;font-weight:750;letter-spacing:-.4px;line-height:1.12;margin:0 0 6px;outline:none" }, "Link pronto"), h("p", null, `${x.nome}, ${cartoes(x.cartoes)}`)),
            partesDoLink(x), h("div", { class: "pe-hd" }, "Depois"), depois(x, 0),
        ] }), aoSair: () => void atualizarInicio() }, opcoes);
    }
    const atualizarInicio = () => { const p = paginas.atual(); if (p?.recarregar) return p.recarregar(); };
    async function publicado(x) {
        const pagina = { titulo: x.nome, mudancas: undefined, x, montar: () => ({ corpo: [
            h("p", { class: "pe-s cr-sub" }, pagina.x.versao ? `Versão ${n(pagina.x.versao)}, enviada em ${dataCurta(pagina.x.quando)}, ${cartoes(pagina.x.cartoes)}` : "O envio não terminou. O link ainda não funciona."), pagina.x.versao > 0 && [partesDoLink(pagina.x), h("div", { class: "pe-hd" }, "Depois")], depois(pagina.x, pagina.mudancas),
        ] }) };
        ir(pagina);
        const contar = async () => { const m = await dados.mudou(pagina.x); pagina.mudancas = m && m.mudancas; refazer(pagina); };
        pagina.contar = contar;
        await contar();
    }
    async function novaVersao(x, mudancas) {
        if (mudancas === null) return falar("O deck não está mais aqui", "Você apagou este deck do app. Dá para parar de compartilhar, ou publicar outro.");
        if (mudancas === undefined) return;
        if (!mudancas) return falar("Nada para enviar", "Você não mudou nenhum cartão deste deck desde a última versão.");
        const cod = campo({ placeholder: "Obrigatório", "aria-label": "Código para publicar", autocapitalize: "none", autocorrect: "off", spellcheck: "false" }, ler().codigo ?? "");
        folha.abrir(`Enviar a versão ${n(x.versao + 1)}?`, x.versao > 0 && h("p", { class: "pe-s cr-diz" }, `${mudancas === 1 ? "1 cartão mudou" : `${n(mudancas)} cartões mudaram`}. Quem assina vê o que mudou antes de atualizar.`),
            h("div", { class: "pe-ls" }, h("label", { class: "pe-rw" }, h("span", null, "Código"), cod)),
            h("div", { class: "pe-pilha" }, botao("Enviar", async () => {
                const codigo = cod.value.trim();
                if (!codigo) return cod.focus();
                const novo = await enviar(x, codigo), p = paginas.atual();
                if (!novo) return;
                if (p?.contar) { p.x = novo; p.mudancas = 0; refazer(p); }
                else { paginas.tirar(); await publicado(novo); }
                falar(`Versão ${n(novo.versao)} no ar`, "Quem assina recebe o aviso na próxima vez que abrir o app.");
                paginas.atual().aoSair = () => void atualizarInicio();
            }), botao("Agora não", folha.fechar, "q")));
    }
    function perguntarParar(x) {
        falar("Parar de compartilhar?", `O link de "${x.nome}" para de funcionar para todo mundo. Quem já assinou fica com os cartões, mas não recebe mais correções. Seus cartões continuam aqui.`,
            botao("Parar de compartilhar", async () => {
                const ok = await trabalhar("Desligando o link", "Tirando do ar...", "Não deu para parar", async () => {
                    try { await parar(x.segredo); } catch (erro) { if (erro.motivo !== "nao-existe") throw erro; }
                    await dados.esquecerPublicacao(x.id);
                    return true;
                });
                if (ok) await aoInicio();
            }, "no"), botao("Cancelar", folha.fechar, "q"));
    }

    // --- 4. Assinar
    async function pedirLink(erro = "", antes = "") {
        const area = caixa({ rows: 3, "aria-label": "Link do deck", placeholder: "Cole aqui o link ou a mensagem que você recebeu", autocapitalize: "none", autocorrect: "off", spellcheck: "false" }, antes);
        const usar = () => { const id = lerLink(area.value); if (id) void convite(id); else void pedirLink("Não achei um link de deck aí. Copie a mensagem inteira e cole de novo.", area.value); };
        folha.abrir("Assinar com um link", erro && h("p", { class: "pe-aviso cr-antes", role: "alert" }, erro), area,
            h("div", { class: "pe-pilha" }, botao("Continuar", usar), navigator.clipboard?.readText && botao("Colar", async () => {
                const t = await navigator.clipboard.readText().catch(() => "");
                if (!t) return area.focus();
                area.value = t;
                usar();
            }, "q")));
    }
    /** O que aparece para quem recebe o link. `doLink`: tocou nele, em vez de colar aqui dentro. */
    async function convite(id, { doLink = false } = {}) {
        const g = await dados.estado(), ja = g.assina.find((x) => x.id === id), meu = g.publica.find((x) => x.id === id);
        if (meu) { folha.fechar(); await publicado(meu); return falar("Este deck é seu", "Você já tem estes cartões. Mande o link para quem vai estudar com você."); }
        if (ja && (await dados.quantasFicaram(id))) { folha.fechar(); if (temNova(ja)) return verNovidades(ja); await assinado(ja); return falar("Você já assina", "Quando sair uma versão nova, o app avisa."); }
        const r = await trabalhar("Abrindo o link", "Buscando o deck...", "Não deu para abrir", async (andar) => {
            const info = await lerInfo(id);
            andar(0.4);
            const lista = await baixarLista(info);
            andar(0.8);
            return { info, lista, m: await dados.verMudancas(id, lista) };
        });
        if (!r) return;
        const { info, lista, m } = r, escolhas = {}, repetidos = m.iguais + m.etiquetas + m.minhas.length, safari = doLink && noSafariDoIphone();
        const amostra = lista.notas.map((x) => partesDaNota(x[2], lista.tipos[x[1]].campos)), q = Math.min(AMOSTRA, amostra.length), mostra = Array.from({ length: q }, (_, i) => amostra[Math.floor((i * amostra.length) / q)]);
        const pagina = { titulo: info.nome, montar: () => ({ corpo: [
            h("p", { class: "pe-s cr-sub" }, `De ${info.autor}, versão ${n(info.versao)}, ${cartoes(info.cartoes)}`),
            safari && h("div", { class: "pe-aviso gr-topo" }, h("b", null, "Você usa o Sophos pelo ícone?"), h("p", null, "O iPhone guarda os cartões do ícone separados dos do Safari. Copie o link, abra o Sophos pelo ícone e toque em Mais, Decks em grupo, Assinar com um link."), h("div", { class: "pe-pilha", style: "margin-top:12px" }, botao("Copiar link", () => void copiar(montarLink(location.origin, info.nome, id), "Link copiado")))),
            h("div", { class: "pe-hd" }, "Veja antes de aceitar"),
            mostra.map((p) => h("div", { class: "pe-cd gr-amostra" }, h("b", null, cortar(p.principal, 240)), p.resposta && h("p", { class: "pe-s", style: "font-size:.95rem" }, cortar(p.resposta, 240)), p.fonte && h("p", { class: "pe-s" }, p.fonte))),
            repetidos > 0 && h("p", { class: "pe-ft" }, repetidos === lista.notas.length ? "Você já tem estes cartões. Eles continuam onde estão, com as suas datas." : `Você já tem ${plural(repetidos, "destes cartões", "destes cartões")}. Eles não vêm repetidos.`),
            m.conflitos.length > 0 && h("div", { class: "pe-ls cr-junto" }, linhaDeConflito(m.conflitos, escolhas, lista, pagina, "que você já tem, com outro texto")),
            h("div", { class: "pe-ls cr-junto" }, linha("rel", "Você começa do zero", `As datas de ${info.autor} não vêm junto`), linha("cadeado", "Ninguém vê o seu estudo", "Nem acertos, nem erros")),
        ], pe: [botao(safari ? "Assinar aqui no Safari" : "Assinar deck", () => void assinar(), safari ? "q" : "")] }) };
        async function assinar() {
            const pronto = await trazerVersao({ info, lista, escolhas, titulo: "Assinando", falha: "Não deu para assinar" });
            if (!pronto) return;
            telaFim({ titulo: "Deck assinado", texto: pronto.novos ? `${plural(pronto.novos, "cartão entrou", "cartões entraram")} em "${pronto.baralho}". Quando ${info.autor} corrigir algum, o app avisa.` : `Você já tinha os cartões. Quando ${info.autor} corrigir algum, o app avisa.` });
        }
        ir(pagina);
    }
    async function trazerVersao({ info, lista, escolhas, titulo, falha }) {
        const r = await trabalhar(titulo, "Baixando os cartões...", falha, async (andar) => {
            const pacote = await baixarPacote(info);
            andar(0.55, "Guardando no app...");
            const x = await dados.trazer({ info, lista, pacote, escolhas });
            andar(1);
            const nome = (await dados.familia(x.did))?.raiz ?? info.nome;
            return { ...x, baralho: nome.split("::").at(-1) };
        });
        if (!r) return null;
        const { [info.id]: _, ...outras } = novas();
        guardar({ novas: outras });
        await aoGravar();
        return r;
    }
    let aoGravar = async () => {};
    function telaFim({ titulo, texto, extra }) {
        while (paginas.atual() && !paginas.atual().recarregar) paginas.tirar();
        ir({ titulo, semTitulo: true, montar: () => ({ corpo: [h("div", { class: "cr-fim", style: "margin:auto 0" }, h("div", { class: "cr-ok" }, icone("ok")), h("h1", { tabindex: "-1", style: "font-size:1.7rem;font-weight:750;letter-spacing:-.4px;line-height:1.15;margin:0 0 8px;outline:none" }, titulo), h("p", null, texto), extra)], pe: [botao("Pronto", paginas.fechar)] }), aoSair: () => void atualizarInicio() });
    }

    // --- 5. O que mudou
    async function verNovidades(x) {
        const r = await trabalhar("Buscando a versão nova", "Comparando com os seus cartões...", "Não deu para ver o que mudou", async (andar) => {
            const info = await lerInfo(x.id).catch(async (erro) => { if (erro.motivo === "parado") await dados.mudar("assina", x.id, { parado: Date.now() }, false); throw erro; });
            andar(0.4);
            const lista = await baixarLista(info);
            andar(0.8);
            return { info, lista, m: await dados.verMudancas(x.id, lista) };
        });
        if (!r) return void atualizarInicio();
        const { info, lista, m } = r;
        if (info.versao <= x.versao) { const { [x.id]: _, ...outras } = novas(); guardar({ novas: outras }); await atualizarInicio(); return falar("Em dia", `Você já está na versão ${n(x.versao)} de "${x.nome}".`); }
        const escolhas = {}, campos = (nota) => lista.tipos[nota[1]].campos, cartoesDaTela = [
            ...m.corrigidas.map((c) => ({ k: "corrigido", ...c })), ...m.novas.map((c) => ({ k: "novo", ...c })), ...m.sairam.map((c) => ({ k: "saiu", ...c })), ...m.voltaram.map((c) => ({ k: "voltou", ...c })),
        ];
        let ate = PEDACO;
        const pagina = { titulo: "O que mudou", montar: () => ({ corpo: [
            h("p", { class: "pe-s cr-sub" }, `${info.nome}, da versão ${n(x.versao)} para a ${n(info.versao)}`),
            cartoesDaTela.length > 3 && h("p", { class: "pe-s cr-sub" }, [[m.corrigidas.length, "corrigido", "corrigidos"], [m.novas.length, "novo", "novos"], [m.sairam.length, "saiu", "saíram"], [m.voltaram.length, "voltou", "voltaram"]].filter(([q]) => q).map((p) => plural(...p)).join(", ")),
            m.conflitos.length > 0 && cartoesDaTela.length > 6 && h("div", { class: "pe-ls" }, linhaDeConflito(m.conflitos, escolhas, lista, pagina)),
            cartoesDaTela.slice(0, ate).map((c) => cartaoDaMudanca(c, c.nota ? campos(c.nota) : [])),
            cartoesDaTela.length > ate && h("div", { class: "pe-pilha" }, botao(`Mostrar mais ${n(Math.min(PEDACO, cartoesDaTela.length - ate))}`, () => { ate += PEDACO; refazer(pagina); }, "q")),
            m.conflitos.length > 0 && cartoesDaTela.length <= 6 && h("div", { class: "pe-ls cr-junto" }, linhaDeConflito(m.conflitos, escolhas, lista, pagina)),
            m.etiquetas > 0 && h("p", { class: "pe-ft" }, `${plural(m.etiquetas, "cartão ganhou etiquetas", "cartões ganharam etiquetas")} do grupo. As suas ficam.`),
            !cartoesDaTela.length && !m.conflitos.length && !m.etiquetas && h("div", { class: "pe-cd" }, h("p", null, "Nenhum cartão seu muda com esta versão.")),
            h("p", { class: "pe-ft gr-meio" }, "Suas datas e seus acertos não mudam."),
        ], pe: [botao("Atualizar", () => void atualizar())] }) };
        async function atualizar() {
            const pronto = await trazerVersao({ info, lista, escolhas, titulo: "Atualizando", falha: "Não deu para atualizar" });
            if (!pronto) return;
            const partes = [`"${info.nome}" está na versão ${n(info.versao)}. Suas datas e seus acertos continuam iguais.`];
            if (pronto.sairam) partes.push(`${plural(pronto.sairam, "cartão que saiu do grupo ficou pausado", "cartões que saíram do grupo ficaram pausados")}.`);
            if (pronto.presas) partes.push(`${plural(pronto.presas, "cartão não pôde ser trocado e ficou", "cartões não puderam ser trocados e ficaram")} como estava${pronto.presas === 1 ? "" : "m"}, porque o tipo dele${pronto.presas === 1 ? "" : "s"} mudou.`);
            telaFim({ titulo: "Atualizado", texto: partes.join(" ") });
        }
        ir(pagina);
    }
    const marcado = (antes, depois) => diferencas(antes, depois).flatMap(({ t, k }, i) => [i ? " " : "", k < 0 ? h("del", null, t) : k > 0 ? h("ins", null, t) : t]);
    function cartaoDaMudanca({ k, nota, local }, campos) {
        const p = partesDaNota(nota ? nota[2] : local.flds, campos), selo = { corrigido: ["Corrigido", ""], novo: ["Novo", "ok"], saiu: ["Saiu do grupo", "mal"], voltou: ["Voltou ao grupo", "ok"] }[k];
        let meio;
        if (k === "corrigido") {
            const a = partesDaNota(local.flds, campos), mudaram = ["principal", "resposta", "fonte", "outros"].filter((c) => a[c] !== p[c]);
            meio = [h("p", null, mudaram.includes("principal") ? marcado(a.principal, p.principal) : cortar(p.principal, 200)),
                (mudaram.includes("resposta") || p.resposta) && h("p", { class: "pe-s" }, mudaram.includes("resposta") ? marcado(a.resposta, p.resposta) : cortar(p.resposta, 160)),
                mudaram.includes("outros") && h("p", { class: "pe-s" }, marcado(a.outros, p.outros)),
                (p.fonte || a.fonte) && h("small", null, mudaram.includes("fonte") ? marcado(a.fonte, p.fonte) : p.fonte),
                !mudaram.length && h("small", null, a.artigo !== p.artigo ? "Mudou o texto do artigo que acompanha o cartão." : /\{\{c\d+::/.test(local.flds + nota[2]) && !p.imagem ? "Mudou a parte escondida do cartão." : "Mudou a formatação ou a imagem.")];
        } else meio = [h("p", null, cortar(p.principal, 240)), k !== "saiu" && p.resposta && h("p", { class: "pe-s" }, cortar(p.resposta, 200)), h("small", null, k === "saiu" ? "Fica no seu app, pausado. Você decide se apaga." : p.fonte)];
        return h("div", { class: "pe-cd gr-muda" }, h("span", { class: `cr-selo ${selo[1]}` }, selo[0]), meio);
    }

    // --- 6. Qual versão fica?
    function linhaDeConflito(conflitos, escolhas, lista, pagina, oque = "que você também mudou") {
        const q = conflitos.length, falta = conflitos.filter((c) => !escolhas[c.guid]).length;
        return linha("lap", `${cartoes(q)} ${oque}`, falta === q ? "Escolha qual versão fica" : falta ? `Falta escolher ${n(falta)}` : q === 1 ? { minha: "Fica a sua", grupo: "Fica a do grupo", duas: "Ficam as duas" }[escolhas[conflitos[0].guid]] : "Tudo escolhido", () => escolher(conflitos, escolhas, lista, pagina), falta > 0 && h("span", { class: "pe-pd am" }, n(falta)));
    }
    function escolher(conflitos, escolhas, lista, pagina, i = Math.max(0, conflitos.findIndex((c) => !escolhas[c.guid]))) {
        const c = conflitos[i], campos = lista.tipos[c.nota[1]].campos, meu = partesDaNota(c.local.flds, campos), deles = partesDaNota(c.nota[2], campos), tudo = (p) => [p.principal, p.resposta, p.outros].filter(Boolean).join(" "), restam = conflitos.length - i - 1;
        let qual = escolhas[c.guid] ?? "minha";
        const texto = (a, b) => { const d = diferencas(a, b).filter((x) => x.k >= 0); return d.flatMap(({ t, k }, j) => [j ? " " : "", k > 0 ? h("mark", null, t) : t]); };
        const igual = tudo(meu) === tudo(deles) ? (meu.fonte !== deles.fonte ? [`Fonte: ${meu.fonte || "nenhuma"}`, `Fonte: ${deles.fonte || "nenhuma"}`] : meu.artigo !== deles.artigo ? ["Com o texto do artigo que você tem", "Com o texto novo do artigo"] : ["Com a sua formatação ou imagem", "Com a formatação ou imagem do grupo"]) : null;
        const opcoes = [["minha", "A sua", igual ? igual[0] : texto(tudo(deles), tudo(meu))], ["grupo", "A do grupo", igual ? igual[1] : texto(tudo(meu), tudo(deles))], ["duas", "As duas", "Fica com um cartão de cada. O seu entra como novo."]];
        const lista_ = h("div", { class: "pe-ls", role: "radiogroup", "aria-label": "Qual versão fica?" }, opcoes.map(([id, nome, t]) => h("button", { type: "button", role: "radio", class: "gr-qual", "aria-checked": String(id === qual), "data-qual": id, onclick: () => { qual = id; for (const b of lista_.children) b.setAttribute("aria-checked", String(b.dataset.qual === qual)); } }, h("span", { class: "pe-ck", "aria-hidden": "true" }), h("span", { class: "pe-g" }, h("b", null, nome), h("span", null, t)))));
        const seguir = (todos) => {
            for (const x of todos ? conflitos.slice(i) : [c]) escolhas[x.guid] = qual;
            if (!todos && restam) return escolher(conflitos, escolhas, lista, pagina, i + 1);
            folha.fechar();
            refazer(pagina);
        };
        folha.abrir("Qual versão fica?", h("p", { class: "pe-s cr-diz" }, conflitos.length > 1 ? `Cartão ${n(i + 1)} de ${n(conflitos.length)}. O seu texto e o do grupo são diferentes.` : "O seu texto e o do grupo são diferentes."), lista_,
            h("p", { class: "pe-ft" }, "Em qualquer escolha, suas datas continuam iguais."), h("div", { class: "pe-pilha" }, botao(restam ? "Próximo" : "Pronto", () => seguir(false)), restam > 0 && botao(`Usar para ${restam === 1 ? "o que falta" : `os ${n(restam)} que faltam`}`, () => seguir(true), "q")));
    }

    // --- um baralho que eu assino
    async function assinado(x) {
        const [fora, ficaram] = await Promise.all([dados.foraDoGrupo(x.id), dados.quantasFicaram(x.id)]);
        const pagina = { titulo: x.nome, montar: () => ({ corpo: [
            h("p", { class: "pe-s cr-sub" }, `De ${x.autor}, versão ${n(x.versao)}, ${cartoes(x.cartoes)}`),
            x.parado && h("div", { class: "pe-aviso gr-topo" }, `${x.autor} parou de compartilhar. Os cartões continuam seus, mas não chegam mais correções.`),
            !ficaram && h("div", { class: "pe-aviso gr-topo" }, "Você apagou os cartões deste deck."),
            h("div", { class: "pe-ls cr-junto" },
                !x.parado && (ficaram ? linha("trazer", "Procurar versão nova", "O app também procura sozinho, uma vez por dia", () => void verNovidades(x)) : linha("trazer", "Baixar de novo", "Os cartões voltam como novos", () => void baixarDeNovo(x))),
                fora.length > 0 && linha("caixa", `${cartoes(fora.length)} ${fora.length === 1 ? "saiu" : "saíram"} do grupo`, fora.length === 1 ? "Pausado no seu app" : "Pausados no seu app", () => oQueSaiu(x, fora)),
                !x.parado && linha("enviar", "Convidar alguém", "Manda o link deste deck", () => void mandar(x)),
                linha("x", "Deixar de assinar", ficaram ? "Os cartões e as datas ficam com você" : "Sai da lista", () => perguntarDeixar(x))),
        ] }) };
        ir(pagina);
    }
    async function baixarDeNovo(x) {
        await dados.deixar(x.id);
        await atualizarTudo();
        await convite(x.id);
    }
    const atualizarTudo = async () => { await aoGravar(); mudou(); };
    function oQueSaiu(x, fora) {
        const agir = async (fn, falha) => { try { await fn(x.id); await atualizarTudo(); folha.fechar(); paginas.tirar(); await atualizarInicio(); await assinado(x); } catch (erro) { deu(falha, erro); } };
        folha.abrir(fora.length === 1 ? "Saiu do grupo" : "Saíram do grupo", h("p", { class: "pe-s cr-diz" }, fora.length === 1 ? "O grupo tirou este cartão. Ele está pausado e não aparece no estudo." : "O grupo tirou estes cartões. Eles estão pausados e não aparecem no estudo."),
            h("div", { class: "pe-ls pe-esc" }, fora.slice(0, 60).map((f) => h("div", { class: "pe-rw" }, h("span", { class: "pe-g cr-duas" }, partesDaNota(f.flds).principal)))), fora.length > 60 && h("p", { class: "pe-ft" }, `E mais ${cartoes(fora.length - 60)}.`),
            h("div", { class: "pe-pilha" }, botao("Continuar estudando", () => void agir(dados.manterForaDoGrupo, "Não deu para voltar")), botao(fora.length === 1 ? "Apagar o cartão" : `Apagar os ${n(fora.length)}`, () => void agir(dados.apagarForaDoGrupo, "Não deu para apagar"), "no")));
    }
    function perguntarDeixar(x) {
        falar("Deixar de assinar?", `Os cartões de "${x.nome}" continuam no app, com as suas datas. Você só não recebe mais as correções.`, botao("Deixar de assinar", async () => {
            try { await dados.deixar(x.id); await atualizarTudo(); folha.fechar(); await aoInicio(); } catch (erro) { deu("Não deu para sair", erro); }
        }, "no"), botao("Cancelar", folha.fechar, "q"));
    }

    // --- 7. Sugerir correção, durante o estudo
    async function sugerir(nid, id) {
        const { assina } = await dados.estado(), x = assina.find((a) => a.id === id), nota = await api.backend.getNote({ nid: BigInt(nid) }, { alertOnError: false }), tipo = await api.backend.getNotetype({ ntid: nota.notetypeId }, { alertOnError: false });
        const p = partesDaNota(nota.fields.join(SEP), tipo.fields.map((c) => c.name)), como = [p.principal, p.resposta].filter(Boolean).join(" ");
        const area = caixa({ rows: 4, "aria-label": "Sua sugestão", placeholder: "O que está errado e como deveria ficar?", oninput: () => { erro.textContent = ""; } }), fonte = campo({ placeholder: "opcional", "aria-label": "Fonte", maxlength: 200 }, p.fonte), erro = h("p", { class: "pe-ft cr-erro", role: "alert" });
        const mensagem = () => { const t = area.value.trim(); if (!t) { erro.textContent = "Escreva a sua sugestão."; area.focus(); return null; } return [`Sugestão para o deck "${x.nome}" (versão ${n(x.versao)})`, `Como está: ${cortar(como, 700)}`, `Sugestão: ${t}`, fonte.value.trim() && `Fonte: ${fonte.value.trim()}`].filter(Boolean).join("\n\n"); };
        folha.abrir("Sugerir correção", h("p", { class: "pe-s cr-diz" }, `Para ${x.autor}, que publica este deck.`),
            h("div", { class: "pe-cd gr-como" }, h("small", null, "Como está"), h("p", null, cortar(p.principal, 300)), p.resposta && h("p", { class: "pe-s", style: "font-size:.95rem" }, cortar(p.resposta, 300))),
            h("div", { class: "cr-junto" }, area), erro, h("div", { class: "pe-ls cr-junto" }, h("label", { class: "pe-rw" }, h("span", null, "Fonte"), fonte)),
            h("div", { class: "pe-pilha" }, comIcone("enviar", "Enviar pelo WhatsApp", () => { const t = mensagem(); if (t) { window.open(`https://wa.me/?text=${encodeURIComponent(t)}`, "_blank", "noopener"); folha.fechar(); } }), botao("Copiar a mensagem", () => { const t = mensagem(); if (t) void copiar(t, "Mensagem copiada"); }, "q")),
            h("p", { class: "pe-ft gr-meio" }, "O app monta a mensagem. Você escolhe para quem mandar."));
    }

    return { abrir: inicio, convite, conferirNovas, verNovidades, sugerir, fechar: paginas.fechar, aberta: () => !!paginas.tela(), novas, temNova, aoGravarFazer: (fn) => { aoGravar = fn; }, recarregar: atualizarInicio };
}
