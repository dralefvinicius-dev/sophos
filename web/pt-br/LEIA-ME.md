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

## Extensão "Plano de estudo"

Fica em `../src/minhas-extensoes/`: `plano-contas.js` (as contas, sem tela), `plano-motor.js` (lê a coleção e grava os
limites) e `plano-de-estudo.js` (as telas). Testes das contas: `bun test tests/plano-contas.test.ts`, dentro de `web`.

- **Onde guarda o plano:** na configuração da coleção, chave `sophosPlano`, com os limites de antes. Vai junto na cópia de
  segurança e na sincronização.
- **O que muda:** os limites "Este baralho" (`reviewLimit` e `newLimit`), nunca os do preset. A única mudança no preset é a
  ordem das revisões, que só existe lá; ela também é guardada e devolvida. Outros baralhos com o mesmo preset seguem essa
  ordem enquanto durar a recuperação.
- **Ordem na recuperação:** a que o manual do Anki recomenda para fila grande, com o que você está mais perto de esquecer
  primeiro (com FSRS, chance de lembrar crescente; sem FSRS, atraso relativo).
- **Quando recalcula:** ao abrir o app e ao voltar à lista de baralhos, uma vez por dia. Tudo de uma vez entra como um só
  "Desfazer".
- **Mudança feita à mão** num limite durante o plano é respeitada: o plano solta aquele limite e não mexe mais nele.
- **Desligar a extensão** devolve os limites e guarda o plano; ligar de novo retoma.
- **Nenhum cartão é remarcado nem apagado.** A reta final e as provas por etiqueta usam baralhos filtrados, que são
  desfeitos sozinhos e devolvem os cartões.

## Extensão "Modo simples"

Fica em `../src/minhas-extensoes/`: `modo-simples.js` (tela Hoje e liga/desliga), `modo-simples-estudo.js` (estudo, arrastar,
5 minutos e tela do fim), `modo-simples-ajustes.js`, `modo-simples-contas.js` (as contas, sem tela) e
`modo-simples-estilo.js`. As telas Mais e Baralhos ficam em `modo-simples-telas.js`; o visual de Criar, Cartões, Progresso,
avisos e menus fica em `modo-simples-janelas.js` e `modo-simples-janelas-estilo.js`. Testes das contas: `bun test tests`,
dentro de `web`.

- **Telas originais:** só ficam escondidas por CSS, com classes no `<html>` (`ms-on`, `ms-lista`, `ms-estudo`,
  `ms-trocando`). Desligar a extensão tira as classes e o que foi acrescentado, e devolve as 6 abas originais.
- **Cinco abas (só no celular):** Hoje, Criar, Cartões, Progresso e Mais. O menu original inteiro continua em Mais,
  "Ferramentas do Anki", e a lista original em Baralhos, "Ver a lista original do Anki". Sincronizar virou "Cópia na nuvem".
- **Progresso:** abre em todos os cartões e esconde os gráficos ainda sem dados. **Cartões:** abre com todos, não com o
  baralho atual. O baralho atual deixa de ser o "Padrão" quando ele está vazio.
- **Estudar agora:** passa por um baralho de cada vez, sem mover cartões. Mostra os 4 botões do Anki; nos Ajustes
  dá para usar 2, em que "Errei" grava De novo e "Acertei" grava Bom.
- **Só tenho 5 minutos:** usa um baralho filtrado temporário, apagado no fim, ao sair ou na próxima abertura do app. O que
  foi respondido nele é somado ao dia do baralho de origem (`updateStats`), senão o limite do dia não diminuiria.
- **Arrastar:** um script dentro do cartão avisa o app por `pycmd("sophos:arrastar:N")`. Só vale com a resposta à vista.
- **Ajustes:** gravam no preset do baralho atual, com os valores de antes guardados para "Voltar aos valores de antes". O
  FSRS fica sempre ligado e otimizado (`cuidarDoMotor`), a não ser que a chave "Motor do Anki" seja desligada.
- **Otimização do FSRS:** é a do próprio motor (`updateDeckConfigs`, modo 2), feita ao abrir a tela Hoje, com pelo menos 300
  revisões e uma vez por mês, como o manual do Anki recomenda. Ele só troca os parâmetros se os novos preverem melhor o
  histórico. Nenhum cartão é remarcado (`fsrsReschedule: false`).
- **Letra maior e centralizada:** só nos cartões com o estilo de fábrica do Anki. Cartão personalizado não muda.
- **Primeiro uso** (`modo-simples-inicio.js`): uma pergunta por tela. Abre sozinho uma vez, com a coleção vazia ou logo
  depois de importar; depois, pelo cartão "Monte o seu plano" ou pelos Ajustes. Grava no último botão: novos por dia,
  revisões e, para quem ainda não tem histórico, retenção de 90% e FSRS ligado. Quem já estuda há mais de 30 dias ou tem
  mais de 1.000 respostas (`veterano`) não é interrompido. Usa o preset "Padrão" (nº 1)
  em vez de criar outro, porque é ele que todo baralho novo recebe. Fica no lugar das boas-vindas originais, e o aviso de
  armazenamento aparece depois das perguntas.
- **Tempo por dia:** 9 s por cartão (ou a média da pessoa) e 11 respostas por cartão novo. O limite do Anki é por baralho:
  se a soma passar do tempo escolhido, a tela Hoje oferece dividir.
- **Data da prova:** fica guardada (`dataDaProva`) até a pessoa escolher os baralhos no Plano de estudo.

## Extensão "Treino"

Aba Treino, sequência com folgas, níveis e um Progresso em português. Vem ligada; desligar devolve as abas de antes.

- **Só leitura.** Combinar, Certo ou errado e Simulado não gravam resposta, data nem intervalo. Recordes e um simulado pela metade ficam na configuração da extensão. A exceção é "Estudar os N que errei", no fim do simulado: monta um baralho filtrado do Anki e conta como estudo normal (a tela avisa).
- **Perguntas** (`treino-perguntas.js`): saem dos próprios cartões, sem inteligência artificial nem internet. A resposta errada é a de outro cartão da mesma matéria, a outra metade de um "X ou Y?" ou um prazo ou termo trocado. Cartões que já são "Certo ou errado" entram primeiro. Fórmulas, só áudio e oclusão de imagem ficam de fora.
- **Progresso**: a mesma função do motor usada no gráfico "Recuperabilidade" (`extract_fsrs_retrievability`). Com menos de 20 cartões vistos, mostra "poucos dados".
- **Sequência**: conta o dia com 10 cartões, ou com todos os do dia se forem menos. A cada 6 dias, 1 folga (no máximo 2), usada sozinha. Os dias ganhos ficam guardados, para uma mudança de fuso não os apagar.
- **Níveis**: cartões revisados, nunca o botão apertado.

## Extensão "Criar rápido"

Transforma lei, PDF, resposta de IA ou imagem em cartões, sempre com revisão antes de salvar. Vem ligada; desligada, a aba Criar volta a abrir o editor, e os cartões já criados continuam funcionando.

- **Leitura da lei** (`criar-lei.js`): separa artigo, parágrafo, inciso, alínea e pena. O que vem riscado do Planalto fica de fora e é contado; se o risco se perdeu na cópia e o mesmo trecho aparece duas vezes, a pessoa escolhe qual vale. O ADCT e os textos aprovados por decreto recomeçam a numeração e não se misturam com a parte principal.
- **Sugestões** (`criar-sugestoes.js`): lacuna, certo ou errado e pergunta, por regras, sem inteligência artificial nem internet.
- **PDF** (`criar-pdf.js`): usa o PDF.js da Mozilla (`static/pdf`, licença Apache 2.0) no próprio aparelho. PDF escaneado avisa que não há texto.
- **Ajuda da IA** (`criar-ia.js`): monta um pedido para copiar e lê a resposta colada. O app não envia nada.
- **Imagem** (`criar-imagem.js`): usa o tipo "oclusão de imagem" do próprio Anki.
- **Onde fica** (`criar-guarda.js`): dois tipos de nota, "Sophos: Lacuna" e "Sophos: Pergunta", com campos próprios para a fonte e o texto do artigo. Salvar é uma ação só no Desfazer, e os novos entram no fim da fila. Listas ainda não salvas ficam só no aparelho e não sincronizam.
- **No estudo** (`criar-fonte.js`): a fonte aparece só depois da resposta, com "Abrir o artigo" e "Corrigir".

Testes: `tests/criar.test.ts`.

## Extensão "Toque duplo"

`../src/minhas-extensoes/toque-duplo.js`: no estudo, ignora o segundo toque dado no mesmo ponto menos de 0,4 segundo depois de a tela mudar.
Sem ela, dois toques em "Mostrar Resposta" gravam uma resposta sem você ver o cartão. O teclado não é afetado.
