import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "bun:test";
import { comDeck } from "../pt-br/deck.mjs";

test("baralho vira deck, com a mesma maiúscula e o mesmo plural", () => {
    assert.equal(comDeck("Baralho, baralhos, BARALHO e sub-baralhos: Sub-Baralho, subbaralho."), "Deck, decks, DECK e subdecks: Subdeck, subdeck.");
    assert.equal(comDeck("Renomear Baralho"), "Renomear Deck");
    assert.equal(comDeck("embaralhar os cartões"), "embaralhar os cartões");
});

test("nenhuma frase em português do Anki fica com baralho, e os campos { $x } não mudam", () => {
    let trocadas = 0;
    for (const pasta of ["../ftl/core-repo/core/pt-BR/", "../ftl/qt-repo/desktop/pt-BR/"]) {
        for (const nome of readdirSync(pasta)) {
            const antes = readFileSync(pasta + nome, "utf8"), depois = comDeck(antes);
            if (antes !== depois) trocadas++;
            assert.ok(!/(?<!em)baralho/i.test(depois), nome);
            const chaves = (t) => [t.match(/^[\w-]+(?= *=)/gm), t.match(/\{[^}]*\$[\w-]+|\{ *[\w-]+ *\}/g)];
            assert.deepEqual(chaves(depois), chaves(antes), nome);
        }
    }
    assert.ok(trocadas > 10);
});
