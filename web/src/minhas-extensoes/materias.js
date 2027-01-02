/*
 * Matérias e decks: extensão do Sophos. Licença: GNU AGPL v3 ou posterior, a mesma do Anki.
 *
 * Organiza a coleção em matéria, decks e cartões: uma aba Decks, a tela Hoje com o deck da vez e o
 * lugar de receber cartões já divididos. Usa os decks dentro de decks do próprio Anki. Desligar
 * devolve a tela Hoje de antes e a opção de limite como era; os decks criados ficam.
 */
import { CSS_COMUM, ponte } from "./comum.js";
import { criarDadosDasMaterias } from "./materias-dados.js";
import { CSS_MATERIAS } from "./materias-estilo.js";
import { criarTelasDasMaterias } from "./materias-telas.js";
import { comLetra } from "./modo-simples-estilo.js";
import { vigiarToqueDuplo } from "./toque-duplo.js";

export default {
    name: "Matérias e decks",
    setup(api) {
        api.addStyle(comLetra(CSS_COMUM));
        api.addStyle(comLetra(CSS_MATERIAS));
        const guarda = vigiarToqueDuplo((e) => !!e.target.closest?.(".mt-folha")), { telaMudou } = guarda;
        const ler = () => api.getConfig({}), guardar = (mudancas) => api.setConfig({ ...ler(), ...mudancas });
        const dados = criarDadosDasMaterias({ api, ler, guardar });
        const telas = criarTelasDasMaterias({ api, dados, ler, guardar, telaMudou, mudou: () => ponte.aoLigarMaterias?.() });

        ponte.materias = { ...telas, chegaram: dados.chegaram, limiteDaMateria: dados.limiteDaMateria };
        ponte.aoLigarMaterias?.();
        api.hooks.profileDidOpen.append(() => { telas.raiz(); telas.fechar(); });
        api.setConfigAction(() => telas.editarNome());
        api.onUnload(() => {
            ponte.materias = null;
            telas.fechar();
            guarda.parar();
            dados.devolverLimite().catch((erro) => console.error("Matérias e decks:", erro)).then(() => ponte.aoLigarMaterias?.());
        });
    },
};
