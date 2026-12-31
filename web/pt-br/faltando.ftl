# Textos do Anki que ainda não têm tradução oficial para o português do Brasil.
browsing-empty-clear-search = Limpar busca
browsing-empty-collection-title =
    { $notes-mode ->
        [yes] Ainda não há notas
       *[other] Ainda não há cartões
    }
browsing-empty-no-match-title =
    { $notes-mode ->
        [yes] Nenhuma nota encontrada
       *[other] Nenhum cartão encontrado
    }
browsing-search-facet-starters = Filtrar por
browsing-search-quick = Filtros rápidos
browsing-search-quick-flagged = Com bandeira
browsing-search-quick-leeches = Sanguessugas
browsing-search-recent = Recentes
browsing-search-results-unchanged = Os resultados só mudam quando a busca for válida
browsing-search-suggestions = Sugestões
browsing-search-syntax-mode = Modo de sintaxe
browsing-search-text-match = Buscar "{ $query }"
browsing-due-now = Agora
browsing-leech = Sanguessuga
browsing-more-tags =
    { $count ->
        [one] mais 1 etiqueta
       *[other] mais { $count } etiquetas
    }
browsing-leech-lapses =
    { $count ->
        [one] Sanguessuga, { $count } erro
       *[other] Sanguessuga, { $count } erros
    }
custom-study-days =
    { $count ->
        [one] dia
       *[other] dias
    }
deck-config-shared-preset = Predefinição
deck-config-new-gather-priority-tooltip-3 =
    `Baralho`: pega os cartões de cada sub-baralho em ordem, de cima para baixo. Os cartões de cada
    sub-baralho vêm em posição crescente. Se o limite diário do baralho escolhido for atingido, a busca
    pode parar antes de passar por todos os sub-baralhos. É a ordem mais rápida em coleções grandes e
    permite dar prioridade aos sub-baralhos do topo.
    
    `Baralho e depois notas aleatórias`: como `Notas aleatórias`, mas passa pelos sub-baralhos em ordem,
    como `Baralho`, escolhendo notas ao acaso em cada um e pegando todos os cartões delas.
    
    `Posição crescente`: pega os cartões em posição crescente (nº de vencimento), em geral os adicionados
    há mais tempo primeiro.
    
    `Posição decrescente`: pega os cartões em posição decrescente (nº de vencimento), em geral os
    adicionados por último primeiro.
    
    `Notas aleatórias`: escolhe notas ao acaso e pega todos os cartões delas.
    
    `Cartões aleatórios`: pega os cartões em ordem aleatória.
deck-config-description-new-handling2 = Interpretar como Markdown
deck-config-placeholder-parameters =
    Parâmetros padrão
    (toque em "{ deck-config-optimize-button }" de tempos em tempos para o FSRS se ajustar melhor à sua memória)
deck-config-manual-parameter-edit-warning = Altere os parâmetros só com o botão de otimizar. Editar à mão não é recomendado.
deck-config-fsrs-confirm-save-and-optimize = Isto salva também as outras mudanças que você fez. Continuar?
deck-config-fsrs-simulator-radio-efficiency = Eficiência
deck-config-fsrs-simulator-ratio-tooltip2 = { $time } cartões memorizados por hora
decks-choose-deck = Escolher baralho
decks-target-deck-ctrlandd = Baralho de destino (Ctrl+D)
editing-tag-count =
    { $count ->
        [one] { $count } etiqueta
       *[other] { $count } etiquetas
    }
notetypes-choose-note-type = Escolher tipo de nota
notetypes-change-note-type-ctrlandn = Mudar tipo de nota (Ctrl+N)
preferences-updates = Atualizações
preferences-check-for-addon-updates = Procurar atualizações das extensões
preferences-experimental-features-tab = Experimentos
qt-misc-downloading-update = Baixando atualização: { $count } MB de { $total } MB
# Daqui para baixo: textos que já tinham tradução oficial, mas confusa ou com erro.
browsing-sort-field = Pergunta
decks-get-shared = Baixar baralhos prontos
decks-new-deck-name = Nome do baralho
help-ok = OK
statistics-average-over-period = Média contando todos os dias
statistics-daily-load = Carga por dia
statistics-due-tomorrow = Para amanhã
statistics-no-data = Ainda sem dados
statistics-range-1-year-history = Último ano
statistics-range-all-history = Desde o começo
statistics-range-collection = Todos os cartões
statistics-range-deck = Só este baralho
statistics-today-no-cards = Você ainda não estudou hoje.
statistics-today-no-mature-cards = Nenhum cartão maduro hoje (os que já voltam depois de 21 dias).
statistics-today-again-count = Erros:
statistics-today-type-counts = Novos: { $learnCount }, revisões: { $reviewCount }, reaprendidos: { $relearnCount }, extras: { $filteredCount }
statistics-today-correct-mature = Acertos nos cartões maduros: { $correct } de { $total } ({ $percent }%)
statistics-true-retention-title = Quanto você lembra
statistics-true-retention-subtitle = Acertos nas revisões, sem contar os cartões do mesmo dia.
statistics-counts-title = Seus cartões
statistics-counts-separate-suspended-buried-cards = Mostrar suspensos e ocultos
statistics-studied-today =
    Você estudou { statistics-cards } { $unit ->
        [seconds] { statistics-in-time-span-seconds }
        [minutes] { statistics-in-time-span-minutes }
        [hours] { statistics-in-time-span-hours }
        [days] { statistics-in-time-span-days }
        [months] { statistics-in-time-span-months }
       *[years] { statistics-in-time-span-years }
    } hoje ({ $secs-per-card }s por cartão)
sync-account-required =
    <h1>Cópia na nuvem</h1>
    <p>Entre na sua conta do AnkiWeb, o serviço gratuito do Anki. Ela guarda uma cópia dos seus cartões e leva tudo para outros aparelhos.</p>
    <p><a href="{ $link }">Criar uma conta grátis</a></p>
sync-ankiweb-id-label = E-mail da conta
sync-password-label = Senha
sync-confirm-empty-download = Este aparelho ainda não tem cartões. Baixar os que estão na sua conta do AnkiWeb?
sync-confirm-empty-upload =
    Sua conta do AnkiWeb está vazia. Enviar para lá os cartões deste aparelho?
    
    Nada é apagado daqui.
sync-conflict-explanation2 =
    Os cartões deste aparelho e os da sua conta do AnkiWeb estão diferentes. Escolha qual versão fica.
    
    { sync-upload-to-ankiweb }: fica a versão deste aparelho, e a da conta é substituída.
    
    { sync-download-from-ankiweb }: fica a versão da conta, e o que você estudou aqui desde a última cópia se perde.
