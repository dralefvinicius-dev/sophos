# Versão em português

O que esta versão muda no [Anki Anywhere](https://github.com/ytkimirti/ankianywhere) (commit `15f1bf2`, de 12/12/2026):

- textos em português, trocados na montagem (`textos.mjs`, `faltando.ftl`);
- nome e ícone próprios (`nome.mjs`, `nomear.mjs`, `../static/icons/icone-*.png`);
- extensões próprias, que funcionam sem internet (`../src/minhas-extensoes/`), ligadas ao catálogo em `../src/lib/plugins/`.

O motor do Anki e o cálculo das revisões não mudam.

## Montar

Siga primeiro a preparação do projeto original (`yarn install`, `web/scripts/gen-ts.sh`, `web/scripts/vendor.sh` e o motor em `web/static/engine`). Depois, em `web/`:

    pt-br/montar.sh
    pt-br/empacotar.sh ../pacote

A pasta `pacote` é o que vai para a Vercel.

## Licença

GNU AGPL, versão 3 ou posterior, como o original. Créditos: Ankitects e colaboradores do Anki; ytkimirti, autor do Anki Anywhere.
