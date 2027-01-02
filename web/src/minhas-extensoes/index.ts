// License: GNU AGPL, version 3 or later; http://www.gnu.org/licenses/agpl.html
/**
 * As minhas extensões. Entram na montagem do app, então ficam guardadas no
 * aparelho com ele e funcionam sem internet. Para criar outra: um arquivo nesta
 * pasta com `export default { name, setup(api) }` e uma entrada aqui.
 */
import type { CatalogEntry } from "$web/plugins/catalog";

export interface MinhaExtensao extends CatalogEntry {
    /** Já vem ligada na primeira vez. Dá para desligar em Mais > Extensões. */
    jaLigada?: boolean;
}

export const minhasExtensoes: MinhaExtensao[] = [
    {
        id: "cores-da-memoria",
        name: "Cores da Memória",
        description: "A fase de cada cartão em cores, a chance de lembrar durante o estudo e o botão \"Véspera da prova\".",
        jaLigada: true,
        load: () => import("./cores-da-memoria.js"),
    },
    {
        id: "plano-de-estudo",
        name: "Plano de estudo",
        description: "Recupera os cartões atrasados em 3, 7 ou 14 dias e divide os cartões novos até a data da prova.",
        jaLigada: true,
        load: () => import("./plano-de-estudo.js"),
    },
    {
        id: "modo-simples",
        name: "Modo simples",
        description: "Tela Hoje com um botão só, estudo em tela cheia com 2 ou 4 botões e Ajustes com cinco opções. Desligar devolve as telas originais.",
        jaLigada: true,
        load: () => import("./modo-simples.js"),
    },
    {
        id: "treino",
        name: "Treino",
        description: "Jogos com os seus cartões (Combinar, Certo ou errado e Simulado), sequência com folgas, níveis e o Progresso em português. Não altera as datas das revisões.",
        jaLigada: true,
        load: () => import("./treino.js"),
    },
    {
        id: "criar-rapido",
        name: "Criar rápido",
        description: "Transforma lei, texto, PDF, resposta da IA e imagem em cartões, com revisão antes de salvar, e mostra o artigo depois da resposta. Desligar mantém os cartões criados.",
        jaLigada: true,
        load: () => import("./criar.js"),
    },
    {
        id: "baralhos-em-grupo",
        name: "Decks em grupo",
        description: "Publica um deck num link e assina os de outras pessoas, com as correções e sem mexer nas suas datas. Também tira programas dos cartões assinados. Desligar mantém os cartões.",
        jaLigada: true,
        load: () => import("./grupo.js"),
    },
    {
        id: "materias-e-decks",
        name: "Matérias e decks",
        description: "Aba Decks com matéria, decks e cartões, tela Hoje com o deck da vez e o limite de novos valendo para a matéria inteira. Desligar devolve a tela de antes e mantém os decks.",
        jaLigada: true,
        load: () => import("./materias.js"),
    },
    {
        id: "toque-duplo",
        name: "Toque duplo",
        description: "Ignora o segundo toque apressado no estudo, para não responder um cartão sem ver a resposta.",
        jaLigada: true,
        load: () => import("./toque-duplo.js"),
    },
    {
        id: "aviso-de-teste",
        name: "Aviso de teste",
        description: "Mostra um aviso ao abrir o app. Serve só para provar que as extensões abrem sem internet.",
        load: () => import("./aviso-de-teste.js"),
    },
];
