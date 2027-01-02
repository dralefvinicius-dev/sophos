/*
 * Matérias e decks: a aba Decks (matéria, decks, cartões) e a tela Hoje com o deck da vez.
 * Licença: GNU AGPL v3 ou posterior, a mesma do Anki.
 *
 * Aqui só se desenha. Estudar, Ajustes e Novos por dia são os do Modo simples, que chegam em `acoes`.
 */
import { SearchNode } from "@generated/anki/search_pb";

import { botao, cartoes, criarFolha, dias, h, n, plural, ponte } from "./comum.js";
import { caminhoAte, contarDecks, deckDaVez, novosProprios, paraTrocar, vencidos } from "./materias-contas.js";
import { icone } from "./modo-simples-estilo.js";
import { diasEntre } from "./plano-contas.js";
import { minutosDoDia } from "./tempo-contas.js";

/** Um deck com centenas de cartões abre na hora: a lista começa curta e cresce com um toque. */
const DE_CARA = 120;

export function criarTelasDasMaterias({ api, dados, ler, guardar, telaMudou, mudou }) {
    const folha = criarFolha(telaMudou, "mt-folha");
    /** Onde a pessoa está na aba Decks: os ids da matéria até o deck. Vazio é a lista de matérias. */
    let lugar = [], todos = false, organizou = false;

    const seta = () => h("span", { class: "pe-seta", "aria-hidden": "true" }, "›");
    const barra = (feito, total) => h("span", { class: "ms-pb" }, h("i", { style: `width:${total ? Math.round((feito / total) * 100) : 0}%` }));
    const jaVistos = (v, t) => `${n(v)} de ${n(t)} já ${v === 1 ? "visto" : "vistos"}`;
    const venceram = (q) => q > 0 && h("span", { class: "mt-venc" }, plural(q, "vencido", "vencidos"));
    const linha = (texto, valor, onclick, nota) => h("button", { type: "button", class: "pe-rw", onclick }, h("span", { class: "pe-g" }, texto, nota && h("small", null, nota)), valor && h("span", { class: "pe-v" }, valor), seta());

    // --- o nome e a área, guardados só no app da pessoa
    function editarNome() {
        const { nome = "", area = "" } = ler();
        const campo = (rotulo, valor, exemplo) => h("input", { type: "text", class: "largo", "aria-label": rotulo, placeholder: exemplo, value: valor, maxlength: 24, autocomplete: "off", enterkeyhint: "done" });
        const c1 = campo("Seu nome", nome, "Como quer ser chamado"), c2 = campo("O que você estuda", area, "Ex.: Tribunais");
        const salvar = () => {
            const limpo = (c) => c.value.replace(/\s+/g, " ").trim() || undefined;
            guardar({ nome: limpo(c1), area: limpo(c2), semNome: true });
            folha.fechar();
            mudou();
        };
        for (const c of [c1, c2]) c.onkeydown = (e) => { if (e.key === "Enter") salvar(); };
        folha.abrir("Seu nome", h("p", { class: "pe-s", style: "margin:-6px 4px 14px;font-size:.95rem" }, "Aparece na tela Hoje. Fica guardado só no seu app."),
            h("label", { class: "mt-campo" }, h("small", null, "Seu nome"), c1), h("label", { class: "mt-campo" }, h("small", null, "O que você estuda"), c2),
            h("div", { class: "pe-pilha" }, botao("Salvar", salvar)));
    }
    /** A linha dos Ajustes. */
    const linhaDoNome = () => { const { nome, area } = ler(); return linha("Nome na tela Hoje", [nome, area].filter(Boolean).join(", ") || "escrever", editarNome); };

    // --- a tela Hoje
    function cabecalho(foto, acoes) {
        const { nome, area, semNome } = ler(), { soma, segundos } = foto, q = vencidos(soma);
        const nota = q ? `${cartoes(q)} para revisar, cerca de ${minutosDoDia({ ...soma, novos: 0 }, segundos)} min` : soma.novos ? `Nada vencido. ${soma.novos === 1 ? "1 novo" : `${n(soma.novos)} novos`} para hoje, cerca de ${minutosDoDia(soma, segundos)} min` : null;
        return [
            h("div", { class: "mt-marca" }, h("img", { src: "/icons/icone-180.png", alt: "", width: 40, height: 40 }), h("b", null, "Sophos Flashcards"),
                area ? h("button", { type: "button", class: "mt-area", "aria-label": `${area}. Mudar o nome e a área`, onclick: editarNome }, h("span", null, area)) : !nome && !semNome && h("button", { type: "button", class: "mt-area", onclick: editarNome }, h("span", null, "Seu nome"))),
            h("header", { class: "ms-cab mt-ola" }, h("div", null, h("h1", null, nome ? `Olá, ${nome}!` : "Olá!"), nota && h("small", null, nota)), h("button", { type: "button", class: "ms-rd", "aria-label": "Ajustes", onclick: acoes.ajustes }, icone("cog"))),
        ];
    }
    function verVencidos(foto, acoes) {
        const lista = foto.baralhos.filter((b) => vencidos(b) > 0);
        folha.abrir(plural(vencidos(foto.soma), "vencido", "vencidos"), h("p", { class: "pe-s", style: "margin:-6px 4px 14px;font-size:.95rem" }, "São os cartões que já chegaram no dia de voltar. O Revisar agora começa pelos que você está mais perto de esquecer."),
            lista.length > 0 && h("div", { class: "pe-ls" }, lista.map((b) => linha(b.nome, n(vencidos(b)), () => { folha.fechar(); b.filtrado ? acoes.estudar(b) : ir([b.did], acoes); }))));
    }
    function tresNumeros(foto, acoes) {
        const r = foto.ritmo, seguidos = r ? r.dias : ponte.treino ? null : foto.sequencia.dias, q = vencidos(foto.soma);
        const um = (valor, classe, texto, onclick) => h("button", { type: "button", onclick }, h("b", { class: classe }, n(valor)), h("small", null, texto));
        return h("div", { class: `pe-cd mt-tres ${seguidos === null ? "dois" : ""}` }, um(q, "mt-v", q === 1 ? "vencido" : "vencidos", () => verVencidos(foto, acoes)), um(foto.soma.novos, "mt-n", foto.soma.novos === 1 ? "novo hoje" : "novos hoje", acoes.novosPorDia),
            seguidos !== null && um(seguidos, "mt-s", seguidos === 1 ? "dia seguido" : "dias seguidos", r ? () => ponte.treino?.abrirSequencia() : undefined));
    }
    function trocar(foto, acoes) {
        const atual = deckDaVez(foto.baralhos, ler().vez)?.b.did;
        folha.abrir("Escolha o deck da vez", paraTrocar(foto.baralhos).flatMap(({ materia, decks }) => {
            const solto = decks.length === 1 && decks[0].b === materia, linhas = decks.map(({ b, restam }) => linha(b === materia && !solto ? "Fora dos decks" : b.nome, b.did === atual ? "na vez" : plural(restam, "novo", "novos"), () => {
                guardar({ vez: b.did });
                folha.fechar();
                // a matéria já teve os novos de hoje: a escolha vale amanhã, e quem quiser pode liberar mais agora
                if (!novosProprios(b)) void acoes.maisNovos(b);
                mudou();
            }));
            return [h("div", { class: "pe-hd" }, materia.nome, h("small", null, materia.novos ? `${n(materia.novos)} para hoje` : "novos de hoje já vistos")), h("div", { class: "pe-ls" }, linhas)];
        }));
    }
    function cartaoDaVez(foto, acoes) {
        const x = deckDaVez(foto.baralhos, ler().vez), principal = !vencidos(foto.soma);
        if (x) {
            const { b, materia, novos } = x, { total, vistos } = b.proprios;
            return h("div", { class: "pe-cd mt-vez" }, h("header", null, h("span", null, "Deck da vez"), h("button", { type: "button", onclick: () => trocar(foto, acoes) }, "Trocar")), h("h2", null, b.nome),
                h("small", null, [materia?.nome, vistos ? "continue de onde parou" : "deck ainda não começado"].filter(Boolean).join(", ").replace(/^./, (c) => c.toUpperCase())), barra(vistos, total), h("small", null, jaVistos(vistos, total)),
                botao(novos === 1 ? "Estudar 1 cartão novo" : `Estudar ${n(novos)} cartões novos`, () => void acoes.novosDoDeck(b, novos), principal ? "" : "mt-suave"));
        }
        // com os novos em pausa, o aviso do Plano já explica; sem nada novo na coleção, não há o que mostrar
        if ((ponte.novosDoPlano?.freio() ?? null) !== null) return null;
        const restam = paraTrocar(foto.baralhos).flatMap((m) => m.decks.map((d) => ({ ...d, materia: m.materia }))), y = restam.find((d) => d.b.did === ler().vez) ?? restam.find((d) => d.b.proprios.vistos > 0) ?? restam[0];
        return y ? h("div", { class: "pe-cd mt-vez" }, h("header", null, h("span", null, "Deck da vez"), h("button", { type: "button", onclick: () => trocar(foto, acoes) }, "Trocar")), h("h2", null, y.b.nome), h("small", null, "Você já viu os novos de hoje."), barra(y.b.proprios.vistos, y.b.proprios.total), h("small", null, jaVistos(y.b.proprios.vistos, y.b.proprios.total)),
            botao("Ver mais novos", () => void acoes.maisNovos(y.b), "q")) : null;
    }
    /** O que entra na tela Hoje, em cima e embaixo dos avisos do Plano de estudo. */
    function telaHoje(foto, acoes) {
        const q = vencidos(foto.soma), minutos = minutosDoDia(foto.soma, foto.segundos), marcada = acoes.dataDaProva, falta = marcada ? diasEntre(foto.hojeISO, marcada) : -1;
        const prova = ponte.provas[0] ?? (falta >= 0 ? { falta: falta ? dias(falta) : "É hoje", nome: "Escolha os decks" } : null);
        return {
            topo: [...cabecalho(foto, acoes), tresNumeros(foto, acoes), !foto.soma.falta && acoes.pronto(),
                foto.soma.falta > 0 && h("div", { class: "mt-botoes" }, q > 0 && botao(`Revisar agora (${n(q)})`, () => void acoes.revisarAgora()), minutos > 5 && botao("Só tenho 5 minutos", () => void acoes.cincoMinutos(), "q ms-menor")),
                foto.soma.falta > 0 && foto.volta && h("p", { class: "pe-s mt-volta" }, `${foto.volta.q > 1 ? "Voltam" : "Volta"} ${foto.volta.texto}.`)],
            lista: [cartaoDaVez(foto, acoes), botao("Explorar decks", () => acoes.explorar(), "q"),
                h("div", { class: "pe-ls" }, ponte.novaProva && linha("Prova", prova ? prova.falta : "Cadastrar", () => (prova?.id ? ponte.verProva(prova.id) : ponte.novaProva(prova && marcada)), prova?.nome), foto.ritmoDosNovos && linha("Novos por dia", foto.ritmoDosNovos, acoes.novosPorDia))],
        };
    }

    // --- o aviso de quem chegou com o deck marcado
    function avisoDeOrganizar(x) {
        // outra leva pode chegar logo depois da primeira: aí vale o convite, e não o recado de antes
        if (organizou && !x) return h("p", { class: "pe-aviso ms-desfaz" }, h("span", null, "Cartões organizados."), h("button", { type: "button", onclick: () => { organizou = false; void api.main.undoAction().then(mudou); } }, "Desfazer"));
        if (!x || ler().semOrganizar === dados.assinatura(x)) return null;
        const sim = botao("Organizar", async () => {
            sim.disabled = true;
            try {
                await dados.arrumar(x);
                organizou = true;
            } catch (erro) {
                console.error("Matérias e decks:", erro);
                await api.dialogs.showWarning(`Não deu para organizar, e nada mudou: ${api.dialogs.errorMessage(erro)}`);
            }
            api.main.reset();
            mudou();
        });
        return h("div", { class: "pe-cd ms-copia" }, h("h3", null, `Organizar ${cartoes(x.cartoes)} em ${plural(x.decks, "deck", "decks")}?`), h("p", { class: "pe-s" }, "Eles chegaram com o nome do deck. As datas e o histórico não mudam, e o deck que ficar vazio sai da lista."),
            h("div", { class: "pe-dupla" }, botao("Agora não", () => { guardar({ semOrganizar: dados.assinatura(x) }); mudou(); }, "q"), sim));
    }

    // --- a aba Decks
    function ir(para, acoes) {
        lugar = para;
        todos = false;
        organizou = false;
        acoes.explorar(true);
    }
    const voltar = (nome, acoes) => h("button", { type: "button", class: "mt-volta-a", onclick: () => ir(lugar.slice(0, -1), acoes) }, icone("volta"), h("span", null, nome));
    const cabeca = (titulo, nota, direita) => h("header", { class: "ms-cab mt-cab" }, h("div", null, h("h1", { tabindex: "-1" }, titulo), nota && h("small", null, nota)), direita);
    const opcoes = (b, caminho, acoes) => h("button", { type: "button", class: "ms-rd", "aria-label": `Opções de ${b.nome}`, onclick: () => acoes.opcoes(b, caminho.map((x) => x.nomeDoAnki).join("::")) }, icone("mais"));

    function telaDasMaterias(foto, acoes) {
        const q = contarDecks(foto.baralhos), uteis = foto.baralhos.filter((b) => !b.filtrado), soltas = foto.baralhos.filter((b) => b.filtrado);
        const titulo = q.decks ? `${plural(q.materias, "matéria", "matérias")}, ${plural(q.decks, "deck", "decks")}, ${cartoes(q.cartoes)}` : `${plural(q.materias, "deck", "decks")}, ${cartoes(q.cartoes)}`;
        return [
            cabeca("Decks", titulo, h("button", { type: "button", class: "mt-ger", onclick: acoes.gerenciar }, "Gerenciar")),
            h("div", { class: "pe-ls" }, uteis.length ? uteis.map((b) => {
                const dentro = contarDecks([b]).decks, v = vencidos(b);
                return h("button", { type: "button", class: "pe-rw mt-materia", onclick: () => ir([b.did], acoes) }, h("span", { class: "pe-g" }, h("b", null, b.nome), h("small", null, b.total ? `${dentro ? `${plural(dentro, "deck", "decks")}, ` : ""}${cartoes(b.total)}` : "Sem cartões"), b.total > 0 && barra(b.vistos, b.total), b.total > 0 && h("small", null, `${n(b.vistos)} já ${b.vistos === 1 ? "visto" : "vistos"}`)), venceram(v), seta());
            }) : h("p", { class: "pe-s", style: "padding:18px 16px" }, "Nenhum deck ainda.")),
            soltas.length > 0 && [h("div", { class: "pe-hd" }, "Temporários"), h("div", { class: "pe-ls" }, soltas.map((b) => linha(b.nome, b.falta ? `${n(b.falta)} hoje` : "✓", () => (b.falta ? acoes.estudar(b) : acoes.opcoes(b, b.nomeDoAnki)), "Os cartões voltam para os decks deles no fim")))],
            !uteis.length && h("div", { class: "pe-pilha" }, botao("Importar arquivo", acoes.importar, "q")),
        ].flat();
    }
    /** O botão de estudar de uma matéria ou de um deck, conforme o que ele ainda tem para hoje. */
    function estudar(b, texto, acoes) {
        const v = vencidos(b), hoje = [v && plural(v, "vencido", "vencidos"), b.novos && plural(b.novos, "novo", "novos")].filter(Boolean).join(" e ");
        if (b.falta) return [botao(texto, () => acoes.estudar(b), "mt-estudar"), h("p", { class: "pe-ft mt-hoje" }, `Hoje: ${hoje}.`)];
        return b.total > b.vistos ? [h("p", { class: "pe-ft mt-hoje" }, "Pronto por hoje."), botao("Ver mais novos", () => void acoes.maisNovos(b), "q")] : [h("p", { class: "pe-ft mt-hoje" }, b.total ? "Nada para hoje. Os cartões voltam no dia deles." : "Sem cartões.")];
    }
    function telaDaMateria(caminho, acoes) {
        const b = caminho.at(-1), q = contarDecks([b]).decks;
        return [
            voltar(caminho.at(-2)?.nome ?? "Decks", acoes), cabeca(b.nome, `${plural(q, "deck", "decks")}, ${cartoes(b.total)}`, opcoes(b, caminho, acoes)), ...estudar(b, caminho.length > 1 ? "Estudar tudo" : "Estudar a matéria inteira", acoes),
            h("div", { class: "pe-hd" }, "Decks"),
            h("div", { class: "pe-ls" }, b.filhos.map((f) => h("button", { type: "button", class: "pe-rw", onclick: () => ir([...lugar, f.did], acoes) }, h("span", { class: "pe-g" }, f.nome, h("small", null, f.vistos ? jaVistos(f.vistos, f.total) : f.total ? cartoes(f.total) : "Sem cartões"), f.vistos > 0 && barra(f.vistos, f.total)), venceram(vencidos(f)), seta())),
                b.proprios.total > 0 && h("button", { type: "button", class: "pe-rw", onclick: () => ir([...lugar, "fora"], acoes) }, h("span", { class: "pe-g" }, "Fora dos decks", h("small", null, `${cartoes(b.proprios.total)} direto na matéria`)), seta())),
        ];
    }
    async function telaDoDeck(caminho, fora, acoes) {
        const b = caminho.at(-1), { total, vistos } = fora ? b.proprios : b, [notas, texto] = await Promise.all([dados.notasDe(b.did), fora ? "" : dados.descricao(b.did)]), cabe = todos ? notas : notas.slice(0, DE_CARA);
        return [
            voltar(fora ? b.nome : caminho.at(-2)?.nome ?? "Decks", acoes), cabeca(fora ? "Fora dos decks" : b.nome, texto || null, !fora && opcoes(b, caminho, acoes)),
            ...(fora ? [] : estudar(b, "Estudar este deck", acoes)),
            total > 0 && h("div", { class: "pe-hd" }, "Cartões", h("small", null, vistos ? jaVistos(vistos, total) : n(total))),
            total > 0 && h("div", { class: "pe-ls mt-cartoes" }, cabe.map((x) => h("button", { type: "button", class: "pe-rw", onclick: () => void lerNota(x) }, h("span", { class: "pe-g" }, x.texto), seta()))),
            cabe.length < notas.length && h("button", { type: "button", class: "ms-link", onclick: () => { todos = true; acoes.redesenhar(); } }, `Mostrar os outros ${n(notas.length - cabe.length)}`),
            notas.length > 0 && notas.length < total && h("p", { class: "pe-ft" }, `São ${plural(notas.length, "pergunta", "perguntas")}. Algumas viram mais de um cartão.`),
        ];
    }
    async function lerNota(x) {
        const c = await dados.lerCartao(x.cid).catch(() => null), abrir = () => { folha.fechar(); void api.actions.openBrowser({ search: new SearchNode({ filter: { case: "parsableText", value: `nid:${x.nid}` } }) }); };
        const quadro = (titulo, texto, classe) => h("div", { class: "pe-cd mt-lado" }, h("small", null, titulo), h("p", { class: classe }, texto));
        folha.abrir("Cartão", c ? [quadro("Pergunta", c.pergunta), quadro("Resposta", c.resposta, "mt-r")] : h("p", { class: "pe-aviso", style: "margin-top:0" }, "Este cartão tem imagem, áudio ou fórmula. Abra para ver inteiro."),
            h("p", { class: "pe-ft" }, `Só leitura: não conta como revisão.${x.cartoes > 1 ? ` Esta pergunta vira ${n(x.cartoes)} cartões.` : ""}`), h("div", { class: "pe-pilha" }, botao("Abrir para editar", abrir, "q")));
    }
    async function telaDecks(foto, acoes) {
        const fora = lugar.at(-1) === "fora", ids = fora ? lugar.slice(0, -1) : lugar, caminho = ids.length ? caminhoAte(foto.baralhos, ids.at(-1)) : [];
        if (!caminho) lugar = []; // o deck foi apagado
        const aviso = lugar.length ? null : avisoDeOrganizar(foto.chegaram), partes = !lugar.length ? telaDasMaterias(foto, acoes) : fora || !caminho.at(-1).filhos.length ? await telaDoDeck(caminho, fora, acoes) : telaDaMateria(caminho, acoes);
        return [partes[0], aviso, ...partes.slice(1)];
    }

    return {
        telaHoje, telaDecks, avisoDeOrganizar, linhaDoNome, editarNome,
        chave: () => lugar.map((x) => `/${x}`).join(""),
        raiz() { lugar = []; todos = false; },
        /** Abre a aba direto num deck, com a matéria dele atrás do botão de voltar. */
        abrirEm(foto, did, acoes) { const c = caminhoAte(foto.baralhos, did); ir(c ? c.map((b) => b.did) : [], acoes); },
        fechar: () => folha.fechar(),
    };
}
