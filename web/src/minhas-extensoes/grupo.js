/*
 * Baralhos em grupo: extensão do Sophos. Licença: GNU AGPL v3 ou posterior, a mesma do Anki.
 *
 * Quem cria publica um baralho num link, com número de versão. Quem recebe assina, vê o que mudou
 * antes de atualizar e nunca perde as próprias datas. O servidor (pt-br/servidor) só guarda
 * arquivos: não há contas, e ninguém fica sabendo o que o outro estuda.
 *
 * Os cartões assinados passam pela limpeza de grupo-limpar.js toda vez que aparecem. Desligar a
 * extensão mantém os cartões; o que é perigoso já saiu deles na chegada.
 */
import { CSS_COMUM, ponte } from "./comum.js";
import { CSS_CRIAR } from "./criar-estilo.js";
import { lerLink } from "./grupo-contas.js";
import { criarDados } from "./grupo-dados.js";
import { CSS_GRUPO } from "./grupo-estilo.js";
import { limparCartao } from "./grupo-limpar.js";
import { criarTelasDeGrupo } from "./grupo-telas.js";
import { comLetra } from "./modo-simples-estilo.js";
import { vigiarToqueDuplo } from "./toque-duplo.js";

export default {
    name: "Decks em grupo",
    setup(api) {
        for (const css of [CSS_COMUM, CSS_CRIAR, CSS_GRUPO]) api.addStyle(comLetra(css));
        const vigia = vigiarToqueDuplo((e) => !!e.target.closest?.(".gr-tela, .gr-folha")), { telaMudou } = vigia;
        const ler = () => api.getConfig({}), guardar = (mudancas) => api.setConfig({ ...ler(), ...mudancas });
        const dados = criarDados({ api });
        /** As notas que vieram de outras pessoas. Null enquanto não se sabe: aí todo cartão é limpo. */
        let deOutros = null, assinados = [], leitura = 0;
        async function conhecer() {
            const minha = ++leitura, mapa = await dados.protegidas(), { assina } = await dados.estado();
            if (minha === leitura) { deOutros = mapa; assinados = assina; }
        }
        const conhecerDeNovo = () => conhecer().catch((erro) => console.error("Decks em grupo:", erro));
        const telas = criarTelasDeGrupo({ api, dados, ler, guardar, telaMudou, mudou: () => { void conhecerDeNovo().then(() => ponte.aoMudarGrupo?.()); } });
        telas.aoGravarFazer(async () => { await conhecerDeNovo(); api.main.reset(); });

        // antes das outras extensões, que acrescentam os próprios botões e gestos ao cartão
        api.hooks.cardWillShow.prepend((html, cartao) => (deOutros && !deOutros.has(String(cartao?.noteId)) ? html : limparCartao(html)));

        const doGrupo = (nid) => (nid && deOutros?.get(String(nid))) || null;
        const sugerir = (nid) => void telas.sugerir(nid, doGrupo(nid)).catch((erro) => api.dialogs.showWarning(api.dialogs.errorMessage(erro)));
        const comNova = () => assinados.filter((x) => !x.parado && telas.temNova(x));
        ponte.grupo = {
            abrir: () => void telas.abrir(), temNova: () => comNova().length > 0, doGrupo, sugerir,
            /** O aviso da tela Hoje. "Depois" cala até a próxima versão. */
            aviso() {
                const { adiadas = {} } = ler(), x = comNova().find((a) => adiadas[a.id] !== telas.novas()[a.id].versao);
                return x ? { nome: x.nome, autor: x.autor, ver: () => void telas.verNovidades(x), adiar: () => guardar({ adiadas: { ...adiadas, [x.id]: telas.novas()[x.id].versao } }) } : null;
            },
        };
        ponte.aoMudarGrupo?.();

        /** Um link de convite aberto no navegador: /?grupo=nome-id. */
        async function abrirDoLink() {
            const id = lerLink(location.search);
            if (!id) return;
            const u = new URL(location.href);
            u.searchParams.delete("grupo");
            history.replaceState(history.state, "", u);
            await telas.convite(id, { doLink: true });
        }
        const voltouAoApp = () => { if (document.visibilityState === "visible") void telas.conferirNovas().catch(() => {}); };
        async function aoAbrir() {
            telas.fechar();
            deOutros = null;
            try {
                const nome = await dados.retomar();
                await conhecer();
                if (nome) { api.main.reset(); api.dialogs.tooltip?.(`"${nome}" foi atualizado`); }
            } catch (erro) {
                console.error("Decks em grupo:", erro);
                await conhecerDeNovo();
            }
            ponte.aoMudarGrupo?.();
            await abrirDoLink();
            await telas.conferirNovas().catch(() => {});
        }
        api.hooks.profileDidOpen.append(aoAbrir);
        api.hooks.profileWillClose.append(() => { deOutros = null; });
        // desfazer, apagar e sincronizar mudam quais notas são do grupo
        api.hooks.stateDidUndo.append(() => conhecerDeNovo().then(() => { ponte.aoMudarGrupo?.(); void telas.recarregar(); }));
        api.hooks.operationDidExecute.append((m) => { if (m.note && !telas.aberta()) return conhecerDeNovo(); });
        document.addEventListener("visibilitychange", voltouAoApp);

        // sem o Modo simples (ou no computador), entra pelos menus do Anki
        api.hooks.mainMenuWillShow.append((secoes) => { secoes[3]?.items.splice(3, 0, { label: "Decks em grupo...", action: () => void telas.abrir() }); });
        api.hooks.reviewerWillShowContextMenu.append((menu) => { const nid = api.reviewer.card?.noteId; if (doGrupo(nid)) menu.push(null, { label: "Sugerir correção...", action: () => sugerir(nid) }); });
        api.setConfigAction(() => void telas.abrir());
        if (document.querySelector(".app .main")) void conhecerDeNovo();
        api.onUnload(() => {
            ponte.grupo = null;
            document.removeEventListener("visibilitychange", voltouAoApp);
            telas.fechar();
            vigia.parar();
            ponte.aoMudarGrupo?.();
        });
    },
};
