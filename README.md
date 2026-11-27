# Witty Assistant

Assistente para o **Witty Challenge**, de Ragnarok Origin Classic, para analisar posições, receber sugestões de jogadas e treinar contra o computador. O mesmo motor C++ funciona como WebAssembly no navegador ou como executável no modo local.

## Acessar pelo navegador

**[Abrir o Witty Assistant](https://figormartins.github.io/witty-assistant/)**

A página pública calcula as sugestões no seu navegador. Basta abrir o link: não precisa instalar o projeto, iniciar um servidor ou criar uma conta. Para encerrar, feche a aba.

A partida fica salva no armazenamento desse navegador e endereço. O histórico do modo local não é transferido automaticamente para o GitHub Pages. As instruções abaixo são opcionais, para quem deseja executar ou desenvolver o projeto no computador.

![Tela inicial do Witty Assistant, com tabuleiro, reservas de peças e sugestões de jogadas](docs/evidence/interface-desktop.png)

## Requisitos para o modo local

| Ferramenta | Uso |
| --- | --- |
| Node.js | Executar o servidor local. Versão verificada: **24.18.0**. |
| GNU Make | Compilar o motor e iniciar a aplicação pelos comandos abaixo. |
| Compilador C++17 | Compilar o motor. O padrão é `g++`; verificado com a versão 13.3.0. |
| Navegador atualizado | Usar a interface com mouse, toque ou teclado. |
| Python 3 | Necessário apenas para executar a suíte completa de testes. |

Não é necessário executar `npm install`. O projeto usa as bibliotecas nativas do Node.js, e os recursos da interface são locais.

## Como iniciar localmente

Para baixar o projeto do GitHub e iniciar, abra um terminal e execute:

```bash
git clone https://github.com/figormartins/witty-assistant.git
cd witty-assistant
make web
```

Se já tem o projeto no computador, entre na pasta `witty-assistant` e execute apenas `make web`. O comando `git clone` é necessário somente para baixar uma cópia nova; ele exige Git instalado.

O comando compila o motor em `build/witty_solver`, se necessário, e inicia o servidor. Quando aparecer a mensagem:

```text
Witty Assistant: http://127.0.0.1:3000
```

Abra **[http://127.0.0.1:3000](http://127.0.0.1:3000)** no navegador. **Mantenha esse terminal aberto durante o uso.** O servidor atende apenas neste computador.

Para executar novamente em outro dia, entre na pasta do projeto com `cd` e use `make web`. Abrir `web/index.html` diretamente não inicia o servidor nem o motor de sugestões.

### Usar outra porta

Se a porta 3000 estiver ocupada, execute na pasta do projeto:

```bash
PORT=3001 make web
```

Acesse **[http://127.0.0.1:3001](http://127.0.0.1:3001)**. A variável `PORT` vale para essa execução; o padrão continua sendo 3000. Use um número de porta entre 1 e 65535 que esteja disponível.

### Alternativa com npm

Também é possível compilar e iniciar separadamente:

```bash
make
npm start
```

`npm start` executa apenas o servidor; ele não compila o motor. Para o uso habitual, prefira `make web`, que reúne as duas etapas.

## Como parar o modo local

1. Volte ao terminal em que executou `make web` ou `npm start`.
2. Pressione **Ctrl+C** uma vez.
3. Aguarde o terminal voltar a aceitar comandos. O servidor estará encerrado.

**Fechar apenas a aba do navegador não para o servidor.** Depois de encerrá-lo, novas sugestões deixam de estar disponíveis até a próxima inicialização.

A partida e o histórico ficam salvos no armazenamento do navegador. Para retomá-los, inicie novamente e abra o mesmo endereço no mesmo navegador, sem apagar os dados do site. A porta também faz parte do endereço: ao usar outra porta, o navegador mantém um armazenamento separado.

### Parar por outro terminal

Se o terminal original não estiver disponível, no Linux consulte o processo que está usando a porta:

```bash
ss -ltnp 'sport = :3000'
```

Na linha da porta usada pela aplicação, localize o número exibido como `pid=...`. Encerre esse processo com `kill -TERM`, usando o PID encontrado. Por exemplo, **se o PID exibido for 12345**:

```bash
kill -TERM 12345
```

Substitua `12345` pelo PID real. Se iniciou em outra porta, ajuste também o filtro do comando `ss`. O servidor trata esse sinal e encerra o atendimento. Não é necessário apagar arquivos ou executar `make clean` para parar.

## Como reiniciar o modo local

Pare com **Ctrl+C** e execute novamente, na mesma pasta:

```bash
make web
```

Depois, atualize a página do navegador. Se estiver usando outra porta, repita o comando com `PORT`, como `PORT=3001 make web`.

## Como usar

- **Analisar:** registre os movimentos dos dois lados e explore as alternativas.
- **Sua cor:** os botões **Brancas** e **Pretas**, acima do tabuleiro, trocam sua perspectiva sem reiniciar ou alterar tabuleiro, reservas, vez e histórico.
- **Treinar:** escolha sua cor; **as pretas sempre começam**. O assistente controla o adversário e faz a abertura quando você escolhe brancas.
- **Arrastar ovos:** leve uma peça da reserva até uma casa com mouse, dedo ou caneta. Funciona em Analisar, Treinar e Montar posição; clique e teclado continuam disponíveis.
- **Montar posição:** arraste peças de qualquer cor ou pinte por clique e informe as reservas reais e a vez. As reservas são ajustadas manualmente, inclusive ao arrastar. O botão **Usar exemplo** reproduz uma posição dos prints.
- **Desfazer/refazer:** restaure também peças cobertas. No treino, desfazer volta para antes da sua última decisão e da resposta adversária.
- A partida e o histórico ficam salvos no navegador. O perfil de bloqueio está nas regras avançadas de **Nova partida**.

As peças no tabuleiro permanecem fixas; novas colocações saem da reserva. Durante a partida, a interface permite apenas jogadas legais. No editor, você monta livremente o cenário e ajusta as reservas antes de analisar.

O projeto simula as posições informadas manualmente e não se conecta ao cliente do jogo. Uma sugestão garante vitória somente quando a posição admite uma vitória forçada, considerando as melhores respostas do adversário e o perfil de regras escolhido.

## Problemas comuns

| Situação | Como resolver |
| --- | --- |
| `make`, `g++` ou `node`: comando não encontrado | Instale a ferramenta indicada em **Requisitos** e execute novamente em um terminal onde ela esteja disponível. |
| `No rule to make target 'web'` | Entre na pasta do projeto com o comando `cd` indicado em **Como iniciar**. |
| A porta 3000 está ocupada | Use `PORT=3001 make web` ou encerre a instância anterior deste projeto. |
| O navegador não abre a aplicação | Confira se o terminal mostra o endereço do servidor e se a porta do navegador é a mesma. |
| A interface informa que o motor não foi compilado | Pare o servidor e execute `make web`, que compila o motor antes de iniciar. |
| A conexão local foi interrompida | Inicie novamente o servidor e atualize a página, ou use **Tentar novamente**. |

## Estrutura

```text
witty-assistant/
  README.md
  Makefile
  package.json
  server.mjs
  .gitignore
  .github/workflows/pages.yml
  scripts/build-static.mjs
  docs/
    PLANO.md
    REGRAS.md
    INTERFACE.md
    VALIDACAO.md
    evidence/
      guide-1.png
      guide-2.png
      guide-3.png
  src/
    solver.hpp
    witty_solver.cpp
    wasm_bridge.cpp
  tests/
    regression.py
    game.test.mjs
    web.test.mjs
    analyzer.test.mjs
    wasm.check.mjs
  web/
    index.html
    app.js
    game.mjs
    analysis-policy.mjs
    analyzer-client.mjs
    analyzer.worker.mjs
    native-client.mjs
    styles.css
    assets/
      white.svg
      purple.svg
```

## Gerar e publicar a versão estática

Essa etapa é necessária somente para desenvolvimento. Instale e ative o **Emscripten 7.0.1** seguindo as [instruções oficiais do SDK](https://emscripten.org/docs/getting_started/downloads.html). Com `em++` disponível no terminal, execute:

```bash
make static
make test-wasm
```

`make static` gera `dist/`, com HTML, estilos, imagens, módulos JavaScript, worker e o motor WebAssembly. `make test-wasm` compila o motor nativo, se necessário, e compara seus resultados com o motor do navegador. Os arquivos gerados em `dist/` não são versionados.

Para conferir a versão estática no computador:

```bash
python3 -m http.server 8000 --bind 127.0.0.1 --directory dist
```

Abra [http://127.0.0.1:8000](http://127.0.0.1:8000). Nesse modo, Python serve somente arquivos: as análises acontecem no navegador. Pare esse servidor de conferência com **Ctrl+C**.

O [workflow do GitHub Pages](.github/workflows/pages.yml) executa os testes, instala o SDK com versão fixada, gera os arquivos e publica o site a cada push na `main`. Também é possível acioná-lo manualmente pela aba **Actions** do repositório. A publicação só acontece depois que os testes nativos e de WebAssembly passam; nenhuma chave precisa ser configurada no navegador.

## Motor pelo terminal

Os comandos abaixo são opcionais e devem ser executados na pasta do projeto.

| Comando | Função |
| --- | --- |
| `make` | Compilar ou atualizar o motor C++. |
| `make web` | Compilar, se necessário, e iniciar a interface local. |
| `make demo` | Consultar uma posição de exemplo no terminal e encerrar. |
| `make test` | Executar os testes Python e Node.js. |
| `make static` | Gerar o site estático; exige Emscripten 7.0.1. |
| `make test-wasm` | Comparar a versão estática já compilada com o motor nativo. |
| `make clean` | Remover o executável compilado; a próxima compilação o recria. Esse comando não para um servidor em execução. |

Depois de compilar com `make`, consulte uma posição específica:

```bash
./build/witty_solver position 000250004 322 222
```

Para saída estruturada, acrescente `--json`. A saída textual permanece compatível com os comandos anteriores.

Na CLI, os códigos se referem a **quem joga agora e ao adversário**, independentemente da cor escolhida na interface. Os nove caracteres do tabuleiro seguem a ordem:

```text
1 | 2 | 3
4 | 5 | 6
7 | 8 | 9
```

| Código | Conteúdo da casa |
| --- | --- |
| 0 | Vazia |
| 1 | Sua peça pequena |
| 2 | Sua peça média |
| 3 | Sua peça grande |
| 4 | Peça pequena adversária |
| 5 | Peça média adversária |
| 6 | Peça grande adversária |

Os dois últimos argumentos representam as reservas de quem joga agora e do adversário, respectivamente. Cada argumento informa as quantidades de pequenas, médias e grandes, nessa ordem. `322` significa três pequenas, duas médias e duas grandes.

No exemplo, você tem uma média na casa 4; o adversário tem uma média na 5 e uma pequena na 9. É a sua vez.

A saída lista casa, tamanho e avaliação de cada alternativa. Os tamanhos são `1 = pequena`, `2 = média`, `3 = grande`. Os resultados são `1 = vitória forçada`, `0 = empate` e `-1 = derrota contra jogo perfeito`, segundo o perfil de regras escolhido. Posições encerradas imprimem `terminal yes` e não listam novas jogadas. Entradas malformadas ou estruturalmente inconsistentes retornam código 2 e uma explicação.

Outros comandos disponíveis:

```bash
./build/witty_solver
./build/witty_solver openings
./build/witty_solver opening_check
./build/witty_solver large_only_check
./build/witty_solver count
```

Sem argumentos, ou com `openings`, o motor avalia representantes das aberturas. `opening_check` verifica a abertura de média no canto e sua segunda jogada contra todas as respostas legais; retorna falha se alguma resposta deixar de preservar uma vitória forçada. `large_only_check` é um experimento que restringe as peças restantes após essa abertura. `count` permanece como alias da avaliação de aberturas; a contagem já faz parte das regras padrão.

## Perfis para ausência de movimentos

O perfil padrão é `--blocked=count`, baseado no guia comunitário atual: quando o jogador da vez não tem jogada legal, o resultado vem da quantidade de peças visíveis, com empate para quantidades iguais. Isso vale também quando todas as peças já foram usadas.

Existe uma interpretação histórica diferente do bloqueio. Para analisá-la explicitamente:

```bash
./build/witty_solver position 635532254 300 201 --blocked=pass
```

Nesse perfil, o jogador bloqueado passa a vez se o outro ainda pode jogar; a contagem ocorre quando ambos ficam sem movimentos. A saída indica `forced_pass yes` quando é necessário passar. Esse perfil é uma hipótese compatível com uma descrição antiga, não uma regra oficial confirmada para o evento atual. As fontes, os níveis de evidência e a interpretação da restrição inicial do centro estão em [REGRAS.md](docs/REGRAS.md).

## Validação e cobertura

Para executar todos os testes automatizados:

```bash
make test
```

O comando compila o motor, se necessário, e executa **10 testes Python e 30 testes Node.js** da integração, API, estado da interface e controle do worker. Depois de gerar o site estático, `make test-wasm` acrescenta **4 testes**, totalizando **44 testes**. Eles comparam resultados e todas as ações de aberturas, capturas, encerramentos, empate, perfis de bloqueio e 53 posições alcançáveis geradas de forma determinística.

As regressões Python comparam ainda 192 posições finais e todas as suas ações com uma implementação separada. A interface foi conferida em computador e telas de 390 e 340 px, incluindo a versão estática sob `/witty-assistant/`, arraste, treino completo, recuperação de falha no download do motor e preservação do modo local. Essa amostra não comprova a cobertura de toda a árvore do jogo.

A validação de entrada é estrutural: verifica formato, limites, coerência básica de reservas e peças visíveis e, no perfil sem passes, a alternância de turnos. A prova completa de alcançabilidade de uma posição arbitrária depende da futura enumeração dos estados. Uma recomendação ótima garante vitória apenas quando a posição admite vitória forçada no perfil selecionado.

O motor calcula resultados sob demanda com busca minimax, cache e reaproveitamento de rotações e espelhamentos. A base persistente de todas as posições e o reconhecimento de prints continuam como etapas futuras.

## Documentação complementar

- [Guia completo da interface e da API](docs/INTERFACE.md)
- [Regras implementadas, fontes e limitações de evidência](docs/REGRAS.md)
- [Resultados de validação e medições](docs/VALIDACAO.md)
- [Plano e etapas do projeto](docs/PLANO.md)
