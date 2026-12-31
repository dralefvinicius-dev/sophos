/**
 * "Baralho" vira "deck" em todo texto que o app escreve. As traduções do Anki não são editadas: a troca é feita
 * quando elas chegam à tela (veja traduzir.mjs). Nunca use em nome de deck, cartão ou no que a pessoa digitou.
 */
export const comDeck = (texto) =>
    texto.replace(/\b(sub-?)?baralho(s?)\b/gi, (tudo, sub, s) => {
        const deck = `${sub ? "sub" : ""}deck${s.toLowerCase()}`;
        return tudo === tudo.toUpperCase() ? deck.toUpperCase() : /^[A-Z]/.test(tudo) ? deck[0].toUpperCase() + deck.slice(1) : deck;
    });
