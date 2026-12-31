/*
 * Criar rápido: extensão do Sophos. Licença: GNU AGPL v3 ou posterior, a mesma do Anki.
 *
 * Transforma lei, texto, PDF, resposta de IA e imagem em cartões. Nada entra sem a pessoa
 * aprovar. Durante o estudo, mostra o trecho da lei depois da resposta. Desligar tira as telas;
 * os cartões criados continuam, com o artigo dentro deles.
 */
import { CSS_COMUM, criarFolha, h, ponte } from "./comum.js";
import { CSS_CRIAR } from "./criar-estilo.js";
import { criarFonte } from "./criar-fonte.js";
import { criarGuarda } from "./criar-guarda.js";
import { criarTelasDeCriar } from "./criar-telas.js";
import { comLetra } from "./modo-simples-estilo.js";
import { vigiarToqueDuplo } from "./toque-duplo.js";

export default {
    name: "Criar rápido",
    setup(api) {
        api.addStyle(comLetra(CSS_COMUM));
        api.addStyle(comLetra(CSS_CRIAR));
        const vigia = vigiarToqueDuplo((e) => !!e.target.closest?.(".cr-tela, .cr-folha") && !e.target.closest(".cr-palavras, .cr-quadro, .ms-chave")), { telaMudou } = vigia;
        const ler = () => api.getConfig({}), guardar = (mudancas) => api.setConfig({ ...ler(), ...mudancas });
        const guarda = criarGuarda({ api }), telas = criarTelasDeCriar({ api, guarda, ler, guardar, telaMudou, mudou: () => ponte.aoLigarCriar?.(), estudar: () => ponte.estudarCartoes }), fonte = criarFonte({ api, guarda, telaMudou });

        ponte.criar = { telaCriar: telas.telaCriar };
        ponte.aoLigarCriar?.();

        // sem o Modo simples (ou no computador), entra pelo menu
        const lugar = criarFolha(telaMudou, "cr-folha");
        const abrirPeloMenu = async () => lugar.abrir("Criar", (await telas.telaCriar()).slice(1).map((p) => (p instanceof Node ? p : h("span", null, p))));
        const fecharLugar = (e) => { if (e.target.closest?.("dialog.cr-folha button.pe-rw") && !telas.aberta()) lugar.fechar(); };
        api.hooks.mainMenuWillShow.append((secoes) => { secoes[3]?.items.splice(2, 0, { label: "Criar rápido...", action: () => void abrirPeloMenu() }); });
        document.addEventListener("click", fecharLugar);
        api.hooks.profileDidOpen.append(() => { telas.fechar(); fonte.fechar(); });
        api.setConfigAction(() => void abrirPeloMenu());
        api.onUnload(() => {
            ponte.criar = null;
            document.removeEventListener("click", fecharLugar);
            telas.fechar();
            fonte.fechar();
            lugar.fechar();
            vigia.parar();
            ponte.aoLigarCriar?.();
        });
    },
};
