# Xadrez 3D

Jogo de xadrez tridimensional para navegador com partidas locais e adversário Stockfish. A cena usa Three.js, as regras usam Chess.js e o motor calcula lances em um Web Worker com WebAssembly.

## Downloads da versão 2.2.1

Na página de [Releases](https://github.com/Juliolittig/Jogo-de-Xadrez-IA/releases), escolha

- `xadrez-3d-web_2.2.1.zip` para executar no navegador.
- `xadrez-3d_2.2.1_amd64.deb` para instalar no Ubuntu.
- `xadrez-3d_2.2.1_amd64.AppImage` para executar a versão portátil.

Para abrir a versão web, extraia o ZIP, entre na pasta extraída e execute

```bash
python3 -m http.server 8000
```

Abra http://localhost:8000 no navegador. Mantenha o terminal aberto durante o jogo.

## Executar pelo código no Ubuntu

Instale Node.js 20.19 ou superior na série 20, ou 22.12 ou superior. Também são necessários npm e um navegador moderno com WebGL e WebAssembly.

Na pasta do projeto, execute

```bash
npm ci
npm run dev
```

Abra o endereço exibido no terminal, normalmente http://localhost:5173. Para encerrar, pressione Ctrl+C.

## Aplicativo desktop para Ubuntu

A versão desktop abre em uma janela própria usando Tauri 2. O jogo e o Stockfish são executados localmente. O navegador continua disponível pelo comando `npm run dev`.

### Usar os arquivos já gerados

Baixe os pacotes para Ubuntu x86-64 na página de Releases e abra o terminal na pasta dos downloads.

Para instalar o DEB, abra um terminal na pasta do projeto e execute

```bash
sudo apt install ./xadrez-3d_2.2.1_amd64.deb
```

Depois procure **Xadrez 3D** no menu de aplicativos do Ubuntu.

Para executar a versão portátil

```bash
chmod +x xadrez-3d_2.2.1_amd64.AppImage
./xadrez-3d_2.2.1_amd64.AppImage
```

Os pacotes foram gerados no Ubuntu 26.04 x86-64. Versões anteriores podem exigir uma compilação própria. A release inclui o arquivo SHA256SUMS para conferir os downloads.

### Gerar o instalador

Instale Node.js e npm conforme indicado acima. Para compilar o aplicativo, instale também as dependências do Ubuntu e o Rust.

```bash
sudo apt update
sudo apt install build-essential curl wget file pkg-config libwebkit2gtk-4.1-dev libxdo-dev libssl-dev libayatana-appindicator3-dev librsvg2-dev
```

Instale Rust pelo procedimento oficial em [rustup.rs](https://rustup.rs/). Depois de instalar, abra um novo terminal e confira `rustc --version` e `cargo --version`.

Na pasta do projeto, execute

```bash
npm ci
npm run desktop:build -- --bundles deb
```

O instalador fica em `src-tauri/target/release/bundle/deb/`. Para instalar o arquivo gerado, use o nome real exibido na pasta

```bash
sudo apt install ./src-tauri/target/release/bundle/deb/*.deb
```

Para gerar também uma versão portátil

```bash
npm run desktop:build -- --bundles appimage
chmod +x src-tauri/target/release/bundle/appimage/*.AppImage
./src-tauri/target/release/bundle/appimage/*.AppImage
```

O AppImage pode exigir suporte a FUSE no Ubuntu. Se a ferramenta de geração falhar por falta de FUSE, tente `APPIMAGE_EXTRACT_AND_RUN=1 npm run desktop:build -- --bundles appimage`. Para desenvolver com a janela desktop, execute `npm run desktop:dev`.

O pacote é compilado para a arquitetura e a versão de bibliotecas do sistema de geração. Para distribuir a versões antigas do Ubuntu, compile e teste nessas versões. Consulte os guias oficiais do [Tauri para Linux](https://v2.tauri.app/start/prerequisites/) e de [distribuição Debian](https://v2.tauri.app/distribute/debian/).

Os créditos e o código-fonte correspondente do Stockfish são incluídos nos recursos do pacote desktop.

### Verificar a janela desktop

O executável possui um teste opcional de abertura. Ele usa um perfil temporário para verificar o menu, o treinamento, o motor e o gráfico de análise.

```bash
perfil=$(mktemp -d)
XDG_DATA_HOME="$perfil/data" XDG_CONFIG_HOME="$perfil/config" XDG_CACHE_HOME="$perfil/cache" \
  XADREZ_DESKTOP_SMOKE=1 ./src-tauri/target/release/xadrez-3d
```

O terminal exibe `XADREZ_DESKTOP_SMOKE` e os recursos verificados. O código de saída é zero quando o teste passa.

## Menu principal

A abertura mostra uma prévia 3D interativa do tabuleiro. Arraste a prévia para girá-la.

- **Jogar contra a IA** abre a configuração de cor, dificuldade e relógio.
- **Dois jogadores** prepara uma partida local no mesmo computador.
- **Continuar partida** retoma a posição salva. Quando a partida terminou, a opção permite revê-la.
- **Guia rápido** apresenta os controles básicos.
- **Menu principal**, dentro da partida, retorna à abertura e pausa o relógio e os cálculos da IA.

Uma nova partida substitui a salva. A janela de preparação avisa quando há uma partida armazenada.

## Jogar contra a IA

Escolha sua cor e um dos cinco níveis na preparação da mesa. Se escolher as negras, o motor joga primeiro e a câmera muda de lado.

Os níveis ajustam a habilidade do Stockfish e o tempo de cálculo. A força real varia com a posição e o computador. Os nomes dos níveis são orientativos e não representam uma classificação Elo aferida.

O botão Desfazer volta à última decisão do jogador humano no modo contra a IA. A opção Modo de jogo permite voltar ao modo local. Alterar o modo, a cor ou o relógio inicia uma nova partida. Alterar apenas a dificuldade mantém a posição.

## Treinamento, gráficos e áudio

- No menu principal, abra **Treinamento** para resolver 36 exercícios. Selecione ou arraste as peças, use o teclado ou informe coordenadas. A dica destaca origem e destino. O progresso fica salvo neste navegador.
- Em uma partida com lances registrados, escolha **Analisar partida**. O gráfico mostra a avaliação do Stockfish ao longo dos lances, da perspectiva das brancas. Use o controle deslizante e **Ver posição no tabuleiro** para revisar uma posição.
- **Áudio e efeitos** oferece sons de movimento, captura, xeque e conclusão, três trilhas ambientes sintetizadas, volumes independentes e efeitos visuais dos lances. A música começa desligada e requer uma interação com a página. As preferências são salvas localmente.
- Os destaques animados mostram um anel na chegada e partículas discretas nas capturas. O jogo respeita a preferência de movimento reduzido do sistema.

As trilhas e os efeitos sonoros são gerados pelo aplicativo. No navegador, a reprodução usa Web Audio. No Ubuntu desktop, usa a saída PulseAudio, compatível com a instalação padrão do PipeWire. Nenhum arquivo de áudio externo é necessário.

Em **Áudio e efeitos**, use **Testar som** para conferir a saída e **Testar efeito visual** para ver o destaque. A janela mostra uma mensagem se a saída nativa não estiver disponível. Confira o volume do aplicativo e o dispositivo de saída nas configurações de som do Ubuntu. A biblioteca de reprodução pode ser instalada com

```bash
sudo apt install libpulse0
```

Com a preferência de movimento reduzido do sistema, o destaque permanece visível de forma estática e as partículas são omitidas.

## Currículo de treinamento

O treino combina cálculo, finais e avaliação prática. A inspiração vem da ênfase de Magnus Carlsen em avaliar a posição ao fim das variantes, descrita nesta [entrevista à ChessBase](https://en.chessbase.com/post/magnus-carlsen-on-his-che-career/8). Os exercícios são elaborados para este projeto e não representam um programa oficial de Carlsen.

- **Fundamentos** e **Tática** incluem capturas, ameaças duplas e garfos.
- **Cálculo** inclui mate em até dois lances, com resposta adversária automática.
- **Finais** inclui promoção segura, corrida de peões e cálculo contra a defesa.
- **Estratégia** inclui posições de abertura e meio-jogo avaliadas pelo Stockfish.
- **Revisão pendente** reúne erros e exercícios com revisão vencida. Acertos espaçam revisões progressivamente.
- O seletor permite escolher qualquer exercício. O roteiro de reflexão propõe examinar ameaças, respostas e a posição resultante.

A avaliação posicional aceita lances próximos à busca inicial do motor, com tolerância de 0,90 peão. Buscas curtas são aproximadas. A linha sugerida aparece após o acerto ou pode ser consultada pela dica.

## Dicas e análise

- Pedir dica calcula um lance para o lado da vez e destaca a origem e o destino.
- Analisar partida avalia as posições registradas e mostra a avaliação, a classificação estimada e uma alternativa sugerida.
- A avaliação é exibida da perspectiva das brancas. Valores positivos favorecem as brancas.
- Use Ver para revisar uma posição no tabuleiro. Sair da revisão restaura a partida.
- A análise pode ser fechada a qualquer momento para cancelar o cálculo.

A análise usa um orçamento curto por posição. Classificações podem mudar com buscas mais profundas e servem como apoio ao estudo.

## Controles e partidas locais

- Clique em uma peça da vez e depois na casa de destino. Você também pode arrastar a peça.
- Casas destacadas indicam movimentos legais. Um círculo contorna capturas disponíveis.
- Arraste o fundo para girar a câmera. Use a roda ou os botões para zoom.
- Use Girar mesa para mudar de lado e Vista inicial para restaurar a perspectiva.
- Para jogar pelo teclado, foque o tabuleiro com Tab, escolha a casa pelas setas e pressione Enter.
- Jogar por coordenadas aceita lances como `e2e4`. Na promoção, acrescente `q`, `r`, `b` ou `n`, ou escolha na janela.
- Configurações permite selecionar relógio, incremento e indicadores. O relógio pausa durante configurações, confirmações e análise. A escolha de promoção consome tempo.
- PGN baixa o histórico. Empate permite acordo ou reivindicação válida.

A partida e as preferências ficam no armazenamento local do navegador quando disponível. O relógio fica pausado enquanto a página está fechada. O motor é carregado sob demanda e calcula no próprio dispositivo, sem serviço externo.

## Testes e produção

```bash
npm test
npm run build
npm run preview
```

A versão de produção fica em `dist/`. O teste automatizado do motor executa o Stockfish distribuído e verifica lances legais e avaliações. Os demais testes cobrem regras, relógios, modelos e cancelamento.

A compilação pode avisar que o pacote JavaScript excede 500 kB devido ao Three.js. O aviso não impede a execução.

## Organização

- `src/audio/AudioStudio.js` gera sons e trilhas ambientes.
- `src/training/` contém o currículo, a sessão, as revisões e a avaliação posicional.
- `src/interface/EvaluationChart.js` desenha o gráfico de avaliação.
- `src/core/MoveEffects.js` cria os destaques animados.
- `src/menu/MainMenu.js` controla o menu e a preparação da mesa.
- `src/styles/menu.css` define a aparência do menu.
- `src/storage.js` centraliza o acesso aos dados locais.
- `src/Game.js` coordena a partida e os serviços.
- `src/chess/ChessController.js` controla as regras e os relógios.
- `src/chess/StockfishEngine.js` gerencia o worker e o protocolo UCI.
- `src/chess/ComputerPlayer.js` conecta os níveis ao adversário.
- `src/chess/GameAnalysis.js` avalia posições e classifica perdas estimadas.
- `src/interface/StudyInterface.js` apresenta análise e revisão.
- `src/core/` contém a cena, os modelos e a câmera.
- `tests/` reúne os testes automatizados.

## Stockfish e licença

O projeto inclui Stockfish.js 19.0.2, na variante lite single-threaded, distribuído sob GPLv3. Os arquivos do motor permanecem sem alterações.

A licença, os créditos, o código-fonte correspondente e a rede NNUE estão em `public/engine/`. O arquivo `NOTICE.txt` identifica a origem e as instruções de compilação. A versão de produção inclui esses arquivos em `dist/engine/`.

Consulte [Stockfish.js](https://github.com/nmrugg/stockfish.js) e [Stockfish](https://github.com/official-stockfish/Stockfish). Ao redistribuir o motor, preserve a licença e os meios de acesso ao código-fonte correspondente.

## Limites

O Chess.js fornece os movimentos legais e a detecção de mate, afogamento e material insuficiente. Posições mortas raras com bloqueios complexos podem exigir acordo entre os jogadores. A versão desktop usa Tauri e depende do WebKitGTK disponível no Ubuntu.
