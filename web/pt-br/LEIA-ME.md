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
- **O que muda:** os limites "Este deck" (`reviewLimit` e `newLimit`), nunca os do preset. A única mudança no preset é a
  ordem das revisões, que só existe lá; ela também é guardada e devolvida. Outros decks com o mesmo preset seguem essa
  ordem enquanto durar a recuperação.
- **Ordem na recuperação:** a que o manual do Anki recomenda para fila grande, com o que você está mais perto de esquecer
  primeiro (com FSRS, chance de lembrar crescente; sem FSRS, atraso relativo).
- **Quando recalcula:** ao abrir o app e ao voltar à lista de decks, uma vez por dia. Tudo de uma vez entra como um só
  "Desfazer".
- **Mudança feita à mão** num limite durante o plano é respeitada: o plano solta aquele limite e não mexe mais nele.
- **Desligar a extensão** devolve os limites e guarda o plano; ligar de novo retoma.
- **Nenhum cartão é remarcado nem apagado.** A reta final e as provas por etiqueta usam decks filtrados, que são
  desfeitos sozinhos e devolvem os cartões.

## Extensão "Modo simples"

Fica em `../src/minhas-extensoes/`: `modo-simples.js` (tela Hoje e liga/desliga), `modo-simples-estudo.js` (estudo, arrastar,
5 minutos e tela do fim), `modo-simples-ajustes.js`, `modo-simples-contas.js` (as contas, sem tela) e
`modo-simples-estilo.js`. As telas Mais e Decks ficam em `modo-simples-telas.js`; o visual de Criar, Cartões, Progresso,
avisos e menus fica em `modo-simples-janelas.js` e `modo-simples-janelas-estilo.js`. Testes das contas: `bun test tests`,
dentro de `web`.

- **Telas originais:** só ficam escondidas por CSS, com classes no `<html>` (`ms-on`, `ms-lista`, `ms-estudo`,
  `ms-trocando`). Desligar a extensão tira as classes e o que foi acrescentado, e devolve as 6 abas originais.
- **Seis abas (só no celular):** Hoje, Decks, Treino, Criar, Progresso e Mais. Decks e Treino vêm das extensões delas. O menu original inteiro continua em Mais,
  "Ferramentas do Anki", e a lista original em Decks, "Ver a lista original do Anki". Sincronizar virou "Cópia na nuvem".
- **Progresso:** abre em todos os cartões e esconde os gráficos ainda sem dados. **Cartões:** abre com todos, não com o
  deck atual. O deck atual deixa de ser o "Padrão" quando ele está vazio.
- **Estudar agora:** passa por um deck de cada vez, sem mover cartões. Mostra os 4 botões do Anki; nos Ajustes
  dá para usar 2, em que "Errei" grava De novo e "Acertei" grava Bom.
- **Só tenho 5 minutos:** usa um deck filtrado temporário, apagado no fim, ao sair ou na próxima abertura do app. O que
  foi respondido nele é somado ao dia do deck de origem (`updateStats`), senão o limite do dia não diminuiria.
- **Arrastar:** um script dentro do cartão avisa o app por `pycmd("sophos:arrastar:N")`. Só vale com a resposta à vista.
- **Ajustes:** gravam no preset do deck atual, com os valores de antes guardados para "Voltar aos valores de antes". O
  FSRS fica sempre ligado e otimizado (`cuidarDoMotor`), a não ser que a chave "Motor do Anki" seja desligada.
- **Otimização do FSRS:** é a do próprio motor (`updateDeckConfigs`, modo 2), feita ao abrir a tela Hoje, com pelo menos 100
  revisões: toda semana até 1.000 e depois uma vez por mês, como o manual do Anki recomenda. Ele só troca os parâmetros se os novos preverem melhor o
  histórico. Nenhum cartão é remarcado (`fsrsReschedule: false`).
- **Letra maior e centralizada:** só nos cartões com o estilo de fábrica do Anki. Cartão personalizado não muda.
- **Primeiro uso** (`modo-simples-inicio.js`): uma pergunta por tela. Abre sozinho uma vez, com a coleção vazia ou logo
  depois de importar; depois, pelo cartão "Monte o seu plano" ou pelos Ajustes. Grava no último botão: novos por dia,
  revisões e, para quem ainda não tem histórico, retenção de 90% e FSRS ligado. Quem já estuda há mais de 30 dias ou tem
  mais de 1.000 respostas (`veterano`) não é interrompido. Usa o preset "Padrão" (nº 1)
  em vez de criar outro, porque é ele que todo deck novo recebe. Fica no lugar das boas-vindas originais, e o aviso de
  armazenamento aparece depois das perguntas.
- **Tempo por dia** (`tempo-contas.js`, a mesma conta em Hoje, no começo e nas provas): sem histórico, 9 s por resposta e duas
  respostas no primeiro dia de um cartão novo; com 20 cartões ou mais, a média da pessoa em 90 dias. Quantas revisões cada
  novo pede depois de N dias vem do simulador do próprio Anki (FSRS padrão, 90%), até 10. O limite do Anki é por deck: se a
  soma passar do tempo escolhido, a tela Hoje oferece dividir.
- **Data da prova:** as perguntas do começo usam a conta de "Nova prova" (`ponte.contaDoComeco`) e, no último botão, já criam a
  prova com todos os decks. Se não couber no tempo, a pessoa escolhe entre ver todos e ficar no que cabe. Sem cartões, ou a
  dez dias ou menos da prova, a data só fica guardada (`dataDaProva`) até ela acertar o plano em Prova, na tela Hoje.
- **Visual dos cartões:** o estilo do Anki e os que são só letra comum em preto no branco (`estiloSimples`) seguem o desenho
  do app, no meio da tela. É só na exibição: o tipo de nota não muda, e cartão com qualquer regra a mais fica como está.
- **"Deck", e não "baralho":** `pt-br/deck.mjs` troca a palavra nas traduções e mensagens do Anki quando elas chegam à tela.

### Quando o cartão volta e quantos novos por dia

- **Passos vazios com FSRS.** Os passos de fábrica (`learnSteps` 1 e 10 min, `relearnSteps` 10 min) são trocados por listas vazias, uma opção do próprio Anki: quem marca a volta é o FSRS. Um cartão novo pede uma resposta (Difícil 1 dia, Bom 2 dias, Fácil 6 a 9 dias). Passos escolhidos pela pessoa não mudam. Desliga em Ajustes > "Repetir no mesmo dia".
- **De novo em 10 minutos** (`SEM_MINUTOS` em `modo-simples-contas.js`): usa o "Agendamento personalizado" do Anki (`cardStateCustomizer`), no cartão novo e no antigo. Só entra se o campo estiver vazio. O motor soma até 2 min e meio ao acaso.
- **Sem adiantar:** a preferência `learnAheadSecs` passa de 1200 para 0. Com a fila vazia, o estudo acaba e avisa a hora da volta; a tela Hoje se refaz sozinha nessa hora.
- **Ajuste à memória:** o app otimiza o FSRS sozinho ao abrir, com 100 revisões (respostas em outro dia que não o primeiro), toda semana até 1.000 revisões e depois a cada 30 dias. Nunca roda com um cartão aberto: espera a volta à tela Hoje.
- **Novos por dia** (`modo-simples-novos.js`): grava o limite do próprio deck, que vale acima da configuração e do plano da prova. "Voltar ao número de antes" devolve ao plano.
- **Mais novos só hoje:** `extendLimits`, do motor.
- **Desfazer na troca de deck:** `mergeUndoEntries` junta a troca à última resposta.

## Extensão "Matérias e decks"

Aba Decks (matéria, decks, cartões) e a tela Hoje com vencidos, novos, Revisar agora e Deck da vez. Arquivos `materias*.js`. Vem ligada; desligar devolve a tela Hoje de antes, com Estudar agora, e a opção do limite.

- **Matéria** é o deck de cima e **deck** é o de dentro ("Matéria::Deck"). Um deck solto é uma matéria sem decks e abre direto nos cartões dele.
- **Ordem:** o Anki segue a ordem do nome. Por isso o deck pode vir com número, como em "01 - Noções gerais"; o app não mostra o número (`semNumero`).
- **Novos por dia valem para a matéria inteira:** `limiteDaMateria` liga uma vez a opção do Anki "Limites começam do topo" (`applyAllParentLimits`). Sem ela, cada deck aberto daria mais 20. Com ela ligada, `limitesDoPlano` (`juntos`) dá ao deck de dentro o número da matéria, e quem segura a conta do dia é a matéria.
- **Revisar agora:** só os vencidos, começando pela menor chance de lembrar, num deck temporário como o dos 5 minutos. **Deck da vez:** só os novos de um deck. Vale o que a pessoa escolheu em Trocar; depois, o que já foi começado; por último, o primeiro da ordem.
- **Receber decks divididos:** importar um arquivo nunca muda de deck um cartão que já existe. Então a nota traz a etiqueta `sophos_deck::Matéria::01_-_Nome_do_deck` (espaço vira `_`), e a tela Hoje oferece "Organizar". Os cartões mudam de deck com as datas e o histórico, os decks que faltam são criados com as opções da matéria, o deck solto que ficar vazio sai e a etiqueta é apagada. É um Desfazer só. Os nomes são comparados sem o número, sem acento e sem maiúsculas.
- **Desfazer em partes:** o motor guarda 30 ações. Quem junta muitas mudanças numa só chama `mergeUndoEntries` a cada 12 ou 15 (`POR_VEZ`), senão o ponto de partida se perde.
- **Nome e área** ("Olá, ...!" e a etiqueta do alto) são escritos pela pessoa no app e ficam só no aparelho dela.

## Extensão "Treino"

Aba Treino, sequência com folgas, níveis e um Progresso em português. Vem ligada; desligar devolve as abas de antes.

- **Só leitura.** Combinar, Certo ou errado e Simulado não gravam resposta, data nem intervalo. Recordes e um simulado pela metade ficam na configuração da extensão. A exceção é "Estudar os N que errei", no fim do simulado: monta um deck filtrado do Anki e conta como estudo normal (a tela avisa).
- **Perguntas** (`treino-perguntas.js`): saem dos próprios cartões, sem inteligência artificial nem internet. A resposta errada é a de outro cartão da mesma matéria, a outra metade de um "X ou Y?" ou um prazo ou termo trocado. Cartões que já são "Certo ou errado" entram primeiro. Fórmulas, só áudio e oclusão de imagem ficam de fora.
- **Progresso**: a mesma função do motor usada no gráfico "Recuperabilidade" (`extract_fsrs_retrievability`). Não há mínimo de cartões vistos, como no Anki: ao lado aparece quantos já foram. Tocar na matéria mostra os decks dela, do que mais esquece para o que menos esquece; tocar no deck mostra só ele. Não existe taxa de acerto, de propósito.
- **Sequência**: conta o dia com 10 cartões, ou com todos os do dia se forem menos. A cada 6 dias, 1 folga (no máximo 2), usada sozinha. Os dias ganhos ficam guardados, para uma mudança de fuso não os apagar.
- **Níveis**: cartões revisados, nunca o botão apertado.

## Extensão "Criar rápido"

Transforma lei, PDF, resposta de IA ou imagem em cartões, sempre com revisão antes de salvar. Vem ligada; desligada, a aba Criar volta a abrir o editor, e os cartões já criados continuam funcionando.

- **Leitura da lei** (`criar-lei.js`): separa artigo, parágrafo, inciso, alínea e pena. O que vem riscado do Planalto fica de fora e é contado; se o risco se perdeu na cópia e o mesmo trecho aparece duas vezes, a pessoa escolhe qual vale. O ADCT e os textos aprovados por decreto recomeçam a numeração e não se misturam com a parte principal.
- **Sugestões** (`criar-sugestoes.js`): lacuna, certo ou errado e pergunta, por regras, sem inteligência artificial nem internet. O item longo de uma lista é encurtado com "(...)", e a lista grande vira blocos de até 8. A troca de palavra do certo ou errado não acontece perto de "ninguém", "nenhum", "nem", "só" e "somente", e "poderá/deverá" aparece no máximo uma vez por artigo. A revisão mostra os artigos que ficaram sem cartão.
- **Leis conhecidas** (`criar-leis.js`): matéria de cada lei, aviso para lei anterior à Constituição de 1988 e os dispositivos que pedem conferência (hoje, o art. 15, III, do CTN).
- **Texto que não é lei**: a tela oferece primeiro a ajuda da IA. Na busca automática, julgado, ementa, exemplo e enunciado de questão ficam de fora, e não há certo ou errado.
- **Dados pessoais** (`criar-pessoal.js`): CPF, nome e e-mail da marca-d'água do PDF saem do texto antes de virar cartão, e um deck com CPF em algum cartão não é publicado em grupo.
- **Antes de salvar**: mais de 40 cartões vêm desmarcados, e a confirmação mostra o total e os dias de novos. "Você talvez já tenha" compara com os cartões que já existem. O que ficar de fora continua em "Esperando você revisar" até a pessoa descartar.
- **PDF** (`criar-pdf.js`): usa o PDF.js da Mozilla (`static/pdf`, licença Apache 2.0) no próprio aparelho. PDF escaneado avisa que não há texto.
- **Ajuda da IA** (`criar-ia.js`): monta um pedido para copiar e lê a resposta colada. O app não envia nada.
- **Imagem** (`criar-imagem.js`): usa o tipo "oclusão de imagem" do próprio Anki.
- **Onde fica** (`criar-guarda.js`): dois tipos de nota, "Sophos: Lacuna" e "Sophos: Pergunta", com campos próprios para a fonte e o texto do artigo. Salvar é uma ação só no Desfazer, e os novos entram no fim da fila. Listas ainda não salvas ficam só no aparelho e não sincronizam.
- **No estudo** (`criar-fonte.js`): a fonte aparece só depois da resposta, com "Abrir o artigo" e "Corrigir".

Testes: `tests/criar.test.ts`.

## Extensão "Decks em grupo"

Publica um deck num link com número de versão e assina os de outras pessoas. Vem ligada; desligar mantém os cartões.

- **O que vai** (`grupo-dados.js`): perguntas, respostas, artigos, etiquetas e imagens. Datas, respostas, opções e a marca pessoal (`marked`, `leech`) nunca vão. Quem assina manda ao servidor só o id do link.
- **Atualizar**: usa a importação de .apkg do próprio Anki, sem datas nem opções. Antes de gravar, mostra o que mudou (`grupo-contas.js`). Se os dois lados mudaram o mesmo cartão, a pessoa escolhe. O que saiu do grupo fica pausado. Tudo é uma ação só no Desfazer; se o app fechar no meio, termina na próxima abertura.
- **Segurança** (`grupo-limpar.js`): scripts, eventos, links perigosos e imagens de outros sites saem dos cartões na chegada e, de novo, toda vez que o cartão aparece. Usa o DOMPurify (`vendor/`, licença Apache 2.0 ou MPL 2.0).
- **Servidor** (`servidor/`): guarda arquivos num espaço privado do Vercel Blob, sem banco de dados nem contas. Só publica quem tem um código. O segredo de cada deck fica no app de quem publicou; o servidor não o guarda.

Para ligar no seu endereço, crie um espaço privado do Vercel Blob no projeto e a variável `GRUPO_CODIGOS`, com os códigos separados por vírgula (12 letras ou mais em cada um). Sem isso, o resto do app funciona e a tela avisa que os decks em grupo não foram ligados.

Testes: `tests/grupo.test.ts`.

## Extensão "Toque duplo"

`../src/minhas-extensoes/toque-duplo.js`: no estudo, ignora o segundo toque dado no mesmo ponto menos de 0,4 segundo depois de a tela mudar.
Sem ela, dois toques em "Mostrar Resposta" gravam uma resposta sem você ver o cartão. O teclado não é afetado.

## Reabrir logo depois de fechar

O Safari segura o arquivo da coleção por um instante depois que a página fecha. O app já esperava até 5 segundos nesse caso, mas só reconhecia o erro com o nome que o Chrome dá; no Safari (`InvalidStateError`) desistia na hora e mostrava "Recarregar". Agora espera nos dois (`STILL_HELD`, em `../src/lib/engine/pool.ts`).

## Um perfil só, mesmo com acento

O Safari devolve o nome da pasta "Usuário 1" com o acento separado, e o app tomava isso por outro perfil. `storedProfiles` (`worker.ts`) passa a comparar os nomes sem essa diferença. Se os dois já existirem, `addStoredProfiles` (`profiles.ts`) abre o que tem cartões. Nada é apagado.

## Passos do Anki no mesmo dia e 20 novos por dia (vale sobre o que está acima)

- O app segue os passos de fábrica do Anki: 1 e 10 minutos, e só então dias. `devolverPassos` põe de volta, uma vez, os que uma versão anterior do app tirou. Sem passos, só com "Repetir no mesmo dia" desligado; aí vale o De novo em 10 minutos.
- `COM_PASSOS` (`cardStateCustomizer`): Difícil seguido no cartão novo volta em 6 min, depois em 30 min, e no terceiro sai para 1 dia. Em cartão de dias, dois Difíceis seguidos não passam do prazo anterior; a memória gravada é a do FSRS. A conta fica no `customData` do cartão (`dif` nos minutos, `dd` nos dias) e qualquer outro botão a apaga.
- `ORDEM`, no fim dos dois textos: sempre De novo <= Difícil <= Bom < Fácil (Difícil e Bom só empatam em 1 dia; no prazo máximo do deck todos empatam, como no Anki). Depois de um Difícil nos minutos, o Bom sai do dia com o prazo do FSRS. Depois de dois Difíceis seguidos em dias, Bom vai até 2,5 vezes e Fácil até 4 vezes o prazo real. O teste "os quatro botões ficam sempre em ordem" confere isso nos dois modos.
- `learnAheadSecs` continua 0: com a fila vazia, o estudo acaba e avisa a hora.
- `porVinte` (`modo-simples-novos.js`): uma vez só, quem tinha menos de 20 novos por dia passa a 20, pela configuração do deck.

## Freio de novos e total do dia

Os dois moram no motor do Plano de estudo (`plano-motor.js`), que já era o único dono dos limites. Por isso não brigam com a Recuperação nem com as Provas.

- **Freio** (`passoDoFreio`, `estado.freio`): com mais de 50 atrasados no total (vencidos de dias anteriores; um deck em Recuperação não conta), os novos vão a zero. Com 50 ou menos, voltam em três partes, uma por dia. "Liberar os novos" solta na hora e só volta a olhar quando a fila baixar. Em Ajustes, "Pausar novos quando atrasar" desliga (`estado.semFreio`). O limite de antes fica em `estado.freados`, por cima do plano, e volta igual.
- **Total do dia** (`repartirTotal`, `estado.total = { q, mais }`): um número só, dividido entre os decks de topo. Uma matéria pode receber o dobro. A prova vem primeiro; quem está em recuperação ou na reta final não recebe; a parte de quem acabou vai para as outras. É uma opção: sem escolher, continuam 20 em cada deck.

## Por que 100 revisões

Foram 36 estudantes simulados no próprio motor (memória fraca, média e forte), 120 dias cada. Erro ao prever a memória, nos dias 30 a 120:

| Memória | De fábrica | 300 e todo mês | 100 e toda semana |
|---|---|---|---|
| fraca | 5,4 | 2,6 | 2,4 |
| média | 2,4 | 2,3 | 2,1 |
| forte | 3,3 | 2,2 | 2,4 |

Em pontos percentuais. Nas primeiras seis semanas, a memória média fica um pouco pior que a de fábrica (3,1 contra 2,3) com qualquer ajuste. 100 e 200 deram quase o mesmo.
