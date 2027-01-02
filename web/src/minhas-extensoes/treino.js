/*
 * Treino: extensão do Sophos. Licença: GNU AGPL v3 ou posterior, a mesma do Anki.
 *
 * Jogos com os próprios cartões (Combinar, Certo ou errado e Simulado), sequência com folgas,
 * níveis e um Progresso em português. Os jogos só leem a coleção: não gravam resposta, não
 * mudam data nem intervalo. Desligar tira tudo e devolve as abas como eram.
 */
import { CSS_COMUM, criarFolha, h, ponte } from "./comum.js";
import { comLetra } from "./modo-simples-estilo.js";
import { criarDados } from "./treino-dados.js";
import { CSS_TREINO } from "./treino-estilo.js";
import { criarJogos } from "./treino-jogos.js";
import { criarTelasDoTreino } from "./treino-telas.js";
import { vigiarToqueDuplo } from "./toque-duplo.js";

const quieto = { alertOnError: false };

export default {
    name: "Treino",
    setup(api) {
        api.addStyle(comLetra(CSS_COMUM));
        api.addStyle(comLetra(CSS_TREINO));
        const guarda = vigiarToqueDuplo((e) => !!e.target.closest?.(".tr-tela, .tr-folha")), { telaMudou } = guarda;
        const ler = () => api.getConfig({}), guardar = (mudancas) => api.setConfig({ ...ler(), ...mudancas });
        const dados = criarDados({ api });

        /** Baralho filtrado do próprio Anki, só com os cartões escolhidos. Com o Modo simples, abre no estudo dele. */
        async function estudarCartoes(cids) {
            if (ponte.estudarCartoes) return ponte.estudarCartoes(cids, "O que errei");
            try {
                const f = await api.backend.getOrCreateFilteredDeck({ did: 0n }, quieto), molde = f.config.searchTerms[0];
                f.name = "O que errei no simulado";
                f.config.reschedule = true;
                f.config.searchTerms = [Object.assign(molde.clone(), { search: `cid:${cids.join(",")}`, limit: cids.length, order: 1 })];
                const { id } = await api.backend.addOrUpdateFilteredDeck(f, quieto);
                await api.backend.setCurrentDeck({ did: id }, quieto);
                api.main.moveToState("overview");
            } catch (erro) {
                await api.dialogs.showWarning(`Não deu para montar o deck: ${api.dialogs.errorMessage(erro)}`);
            }
        }
        const mudou = () => ponte.aoTreinar?.();
        const jogos = criarJogos({ api, dados, ler, guardar, telaMudou, aoFechar: mudou, estudarCartoes });
        const telas = criarTelasDoTreino({ api, dados, jogos, ler, guardar, telaMudou, mudou });

        ponte.treino = {
            telaTreino: telas.telaTreino, telaProgresso: telas.telaProgresso, abrirSequencia: () => void telas.sequencia(), chave: telas.chave, lugar: telas.lugar, raiz: telas.raiz,
            treinarErros: (cids) => jogos.cartoes(cids),
            /** Null quando a pessoa desligou a sequência. */
            ritmo: () => (ler().semSequencia ? null : dados.ritmo(ler(), telas.guardarDias)),
            /** Quem termina os cartões do dia cumpre a meta, mesmo que fossem menos de 10. */
            async fecharDia(r) {
                const { fechados = [] } = ler();
                if (!r.hoje || r.hojeConta || fechados.includes(r.isoDeHoje)) return false;
                guardar({ fechados: [...fechados, r.isoDeHoje].slice(-800) });
                return true;
            },
        };
        ponte.aoLigarTreino?.();

        // sem o Modo simples (ou no computador), o Treino abre pelo menu
        const lugar = criarFolha(telaMudou, "tr-folha");
        const pelaFolha = async (nome, montar) => { const partes = (await montar({ abrirAjustes: () => {} })).filter(Boolean).slice(1); lugar.abrir(nome, partes.map((p) => (p instanceof Node ? p : h("span", null, p)))); };
        api.hooks.mainMenuWillShow.append((secoes) => {
            secoes[3]?.items.splice(2, 0, { label: "Treino...", action: () => void pelaFolha("Treino", telas.telaTreino) }, { label: "Progresso...", action: () => void pelaFolha("Progresso", telas.telaProgresso) });
        });
        api.hooks.profileDidOpen.append(() => { jogos.fechar(); telas.fechar(); telas.raiz(); });
        api.setConfigAction(() => telas.sequencia());
        api.onUnload(() => {
            ponte.treino = null;
            jogos.fechar();
            telas.fechar();
            lugar.fechar();
            guarda.parar();
            ponte.aoLigarTreino?.();
        });
    },
};
