# Changelog

Todas as mudanças notáveis neste projeto serão documentadas neste arquivo.

O formato é baseado em [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/),
e este projeto adere ao [Semantic Versioning 2.0.0](https://semver.org/lang/pt-BR/).

## [Não lançado]

## [1.14.0] - 2026-12-25

### Adicionado
- **Alerta de "É sua vez!" + presença online + aviso de reconexão:** sininho suave (`playTurnAlert`), vibração sutil e destaque `[Sua vez!] WIZARD 16-Bit` no título da aba quando chega sua vez no modo online; indicador verde/cinza de presença via Supabase Realtime Presence nos cards do lobby e da mesa; e banner discreto de reconexão/erro durante a partida.
- **Compartilhar placar no WhatsApp:** novo botão *Compartilhar placar* no modal de Fim de Jogo formatando pódio com medalhas, pontos, apostas exatas e tags de modo (limpando `?sala=` do link).
- **Configuração de regras no Lobby Online:** controles inline de nº de jogadores (3–6), duração (Clássica/Rápida), nível dos bots e Regra de Torneio direto na tela de *Criar nova sala*.

## [1.13.0] - 2026-12-25

### Adicionado
- **Gráfico de evolução da pontuação rodada a rodada:** novo componente `ScoreHistoryChart` em SVG 16-bit mostrando subidas e descidas acumuladas desde `R0`, linha de referência `0 pt`, legenda interativa para destacar um jogador, exibido diretamente no modal de **Fim de Jogo** e na nova aba **Evolução** dentro do **Placar**.

## [1.12.0] - 2026-12-24

### Adicionado
- **Gorro de Papai Noel nos avatares (Natal):** novo sprite pixel-art 16-bit (`santaHat`) exibido automaticamente sobre todos os avatares (adversários, jogador local e resumo da rodada) quando a mesa de **Natal** está ativa.
- **Fogos de artifício 16-bit (Ano Novo 2027):** explosões radiais periódicas em pixel-art (GPU-only, 12 faíscas + núcleo, respeitando `prefers-reduced-motion`) espalhadas pelas bordas da mesa **Ano Novo 2027**.

## [1.11.0] - 2026-12-24

### Adicionado
- **Mesa temática de Natal:** feltro pinheiro com brilho carmesim/dourado, pisca-pisca pixelado, neve suave caindo ao fundo (GPU-only e respeitando `prefers-reduced-motion`) e trilha procedural exclusiva **Noite de Natal** (celesta e harpa em 76 BPM).
- **Mesa temática de Ano Novo 2027:** feltro azul meia-noite com brilho champanhe, marca-d'água `★ 2027 ★`, estrelas pixeladas cintilando ao redor da mesa e trilha procedural exclusiva **Virada 2027** (98 BPM).
- **Seletor de temas 3×2:** grade responsiva para acomodar os 6 temas com folga no celular.

## [1.10.0] - 2026-12-24

### Adicionado
- **Apostas simultâneas ocultas no multiplayer online:** o painel de aposta aparece ao mesmo tempo para todos os jogadores, mantendo cada escolha oculta (*Pronto*) até que todos confirmem — momento em que todas as apostas são reveladas juntas e a rodada começa.
- **Modo Torneio em 2 etapas no online:** todos os não-carteadores apostam simultaneamente de forma oculta; assim que todos confirmam, as apostas são reveladas e apenas o **Carteador (D)** fecha a rodada vendo a soma e o número proibido.
- **Retry seguro contra concorrência:** a Edge Function `wizard-room` agora faz até 5 tentativas com *optimistic locking* para `SUBMIT_BID` simultâneo e dispara apostas de bots automaticamente (inclusive ao assumir cadeira desconectada).

## [1.9.0] - 2026-12-24

### Adicionado
- **Nome e avatar ao entrar por link / QR Code:** o lobby online agora exibe o seletor de nome e avatar antes de ocupar uma cadeira, priorizando o formulário *Convite da Sala* quando aberto via `?sala=XXXX`.
- **Revanche na mesma sala:** nova operação `rematch` na Edge Function `wizard-room` e botão *Revanche* para o anfitrião no modal de Fim de Jogo, reiniciando a partida com os mesmos jogadores e zerando estado/estatísticas locais da rodada.
- **Reações rápidas (Emotes 16-bit):** botão de chat no canto inferior direito da mesa online com 6 falas rápidas (*Boa!*, *Eita!*, *Cravei!*, *Mago?!*, *Haha!*, *Calma...*) transmitidas em tempo real via Supabase Realtime Broadcast, com balão estilizado e cooldown anti-spam.

## [1.8.0] - 2026-12-24

### Adicionado
- **QR Code da sala online:** geração local em SVG nítido (16-bit) no lobby da sala para amigos apontarem a câmera do celular e entrarem direto pelo link `?sala=XXXX`.

## [1.7.1] - 2026-12-24

### Alterado
- Movido o botão do código da sala (`Sala XXXX`) da barra superior para a barra inferior, ao lado direito do nome do jogador, liberando espaço no topo em telas de celular.

## [1.7.0] - 2026-12-24

### Adicionado
- **Multiplayer online por sala/link (Supabase):** crie uma sala com código curto (ex.: `M4GO`), envie o link direto (`?sala=XXXX`) para amigos jogarem em tempo real de qualquer celular ou PC, com **mãos privadas** validadas pela Edge Function `wizard-room`, sincronização via Supabase Realtime Broadcast, reconexão automática por token, opção de completar vagas com bots, botão para passar jogador desconectado para bot e avanço automático de vaza (~2,5s).
- Migration SQL com RLS estrito em `supabase/migrations/20261224000000_multiplayer_rooms.sql` e `.env.example` documentando `VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY`.

## [1.6.1] - 2026-12-24

### Corrigido
- Reforçadas as durações dos pulsos de vibração tátil (35–120 ms) para melhor percepção em celulares Android, adicionada vibração síncrona ao apostar/jogar carta e incluído botão *Testar* com diagnóstico em *Som e Música*.

## [1.6.0] - 2026-12-24

### Adicionado
- **Retomar partida interrompida:** salvamento automático no `localStorage` e botão *Continuar partida* na tela inicial (sem duplicar estatísticas de rodadas já concluídas).
- **Trilha automática por tema da mesa:** opção *Automática (tema da mesa)* em *Som e Música* sincronizando Taverna, Arcana, Bosque e Forja com suas trilhas correspondentes.
- **Vibração tátil no celular:** pulsos curtos ao jogar Mago, vencer vaza ou cravar aposta (com chave liga/desliga em *Som e Música*).
- **Atalhos de teclado no desktop:** `0`–`9` para apostar/escolher carta/escolher trunfo, `Espaço`/`Enter` para avançar vaza/rodada/confirmar carta, `O` para Oráculo e `P` para Placar.
- **Personalidades dos bots:** perfis **Arrojado**, **Cauteloso** e **Blefador** com ajustes sutis nas apostas, indicador nos cards da mesa e falas próprias nos balões de reação.
- **Banner de atualização do PWA:** aviso discreto *Nova versão disponível — Atualizar* controlado via `SKIP_WAITING` no Service Worker.

### Alterado
- Adicionado `.gitignore` e removido `node_modules/` (e `.DS_Store`) do índice do Git, mantendo a pasta local intacta.

## [1.5.3] - 2026-12-23

### Corrigido
- Corrigida sobreposição da área central do tabuleiro sobre os adversários e o botão Oráculo em rodadas avançadas no mobile (`overflow: hidden` na arena, `z-index` no dock e remoção da zona tracejada vazia durante apostas).
- Ajustado espaçamento do HUD superior em telas estreitas para evitar colisão entre o indicador de Trunfo e o botão `1x`.

### Alterado
- Seletor de apostas convertido para faixa horizontal deslizável de 1 linha com `scroll-snap`, mantendo botões confortáveis (44×44px) e foco automático na sugestão do Oráculo.

## [1.5.2] - 2026-12-23

### Corrigido
- Aumentado o contraste dos arcos de onda do ícone de volume (`soundOn`) usando dourado claro (`#ffe57f`) sobre o fundo escuro do botão.

## [1.5.1] - 2026-12-23

### Alterado
- Movidos os botões de Conquistas e Música da tela inicial para dentro do painel central, logo abaixo de *Jogar contra o Computador*.

## [1.5.0] - 2026-12-23

### Adicionado
- 3 novas trilhas musicais procedurais de fundo (**Torre Arcana**, **Bosque dos Elfos** e **Duelo na Forja**) além da **Taverna Lo-Fi** original, selecionáveis na janela *Som e Música* com salvamento automático.

## [1.4.0] - 2026-12-23

### Adicionado
- Chuva de confetes pixelados em estilo 16-bit sobre toda a tela ao vencer uma partida (com suporte a `prefers-reduced-motion`).

## [1.3.0] - 2026-12-23

### Adicionado
- Linha fixa de **Total** no rodapé do Placar da Partida exibindo a pontuação acumulada de cada jogador, destaque dourado para o líder e quantidade de apostas exatas.

## [1.2.0] - 2026-12-23

### Adicionado
- Sorteio aleatório dos nomes e avatares dos bots a cada partida, com lista ampliada de nomes variados (incluindo Kai, André, Deborah e Maíra).
- Proteção automática contra nomes duplicados: se o jogador escolher o nome de um bot (ignorando maiúsculas e acentos), o computador nunca repete esse nome.

## [1.1.0] - 2026-12-23

### Adicionado
- Tooltips acessíveis em estilo 16-bit ao passar o mouse ou focar os botões do HUD (menu, velocidade 1x/2x, som, placar, regras, última vaza, Oráculo), tela inicial e diálogos.

## [1.0.2] - 2026-12-23

### Alterado
- Ampliado o tamanho dos boxes dos jogadores adversários na mesa (aprox. 3x maiores em área), com avatares, nomes, pontuação e indicador de aposta maiores e responsivos.

## [1.0.1] - 2026-12-23

### Corrigido
- Corrigido o nome da bot de `Débora` para `Deborah`.

## [1.0.0] - 2026-12-23

### Adicionado
- Engine completa do jogo Wizard com baralho oficial de 60 cartas (4 naipes temáticos de 1 a 13, 4 Magos e 4 Bobos), suporte de 3 a 6 jogadores, modo rápido (até 5 rodadas) e regra de torneio.
- Inteligência artificial com 3 níveis de dificuldade (`Aprendiz`, `Mago` e `Arquimago`), Oráculo de estratégia e balões de reação RPG para os bots.
- Arte pixelada 16-bit gerada em SVG a partir de grades de caracteres, 4 temas de mesa (`Taverna`, `Arcana`, `Forja` e `Bosque`), escolha de nome e avatar.
- Áudio procedural via Web Audio API com trilha Lo-Fi sintetizada e efeitos sonoros retrô.
- Sistema de estatísticas persistidas em `localStorage`, histórico das últimas 12 partidas e 8 conquistas desbloqueáveis.
- Modo de aprendizado interativo com guia de regras e cenários práticos em formato de quiz.
- Suporte PWA com `manifest.webmanifest` e Service Worker para cache offline.
- Versionamento SemVer 2.0.0 centralizado em `package.json`, exibido na tela inicial, sincronizado com o cache do Service Worker e automatizado via scripts `version:patch`, `version:minor` e `version:major`.
