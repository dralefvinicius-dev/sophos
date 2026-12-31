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
        id: "aviso-de-teste",
        name: "Aviso de teste",
        description: "Mostra um aviso ao abrir o app. Serve só para provar que as extensões abrem sem internet.",
        load: () => import("./aviso-de-teste.js"),
    },
];
