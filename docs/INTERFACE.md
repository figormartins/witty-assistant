# Interface do Witty Assistant

## Começar

Abra [o aplicativo no GitHub Pages](https://figormartins.github.io/witty-assistant/). A página calcula as sugestões no próprio navegador e não precisa de servidor local. O motor C++ foi compilado para WebAssembly e executa em um worker para manter a interface responsiva. Para encerrar, feche a aba.

O modo local continua disponível: execute `make web` na pasta do projeto e abra o endereço mostrado no terminal. O padrão é `http://127.0.0.1:3000`; `PORT=3001 make web` troca a porta. O terminal deve continuar aberto durante o uso; **Ctrl+C** encerra o servidor. Esse modo usa bibliotecas nativas do Node.js e o executável C++, sem exigir Emscripten.

Os dois modos usam o mesmo núcleo de regras e busca. As ilustrações, os estilos, os scripts e o WebAssembly são servidos pelo próprio site. A interface não se conecta ao cliente do Ragnarok e não executa movimentos no jogo real.

## Analisar posições

1. Escolha **Brancas** ou **Pretas** no seletor **Sua cor**, acima do tabuleiro. **As pretas sempre começam**; a opção de escolher quem começa foi removida. Em **Nova partida**, você também pode escolher sua cor e o perfil de bloqueio nas regras avançadas.
2. Arraste uma pequena, média ou grande da reserva de quem joga agora até uma casa iluminada. Também é possível selecionar o tamanho e tocar na casa.
3. Solte o ovo para registrar a colocação. Capturas atualizam a casa e consomem apenas a reserva de quem colocou a peça.
4. Consulte a recomendação ou qualquer alternativa da lista. Cada alternativa pode ser aplicada para explorar a continuação.
5. Use desfazer e refazer, ou selecione uma etapa do histórico. Uma nova colocação após voltar no histórico substitui a continuação futura.

As casas mantêm a numeração de 1 a 9 e as cores permanecem fixas. Pequena, média e grande usam também os indicadores P, M e G. As setas do teclado movem o foco entre casas disponíveis; Enter ou Espaço ativa o botão focado.

O arraste funciona com mouse, toque e caneta e começa após um movimento de 8 pixels. O ovo acompanha o ponteiro, as casas permitidas ficam destacadas e o destino inválido recebe uma marcação. Soltar fora do tabuleiro, numa casa proibida ou pressionar Escape cancela o gesto sem consumir peças ou alterar o histórico. Trocar cor, modo ou posição, abrir um diálogo ou perder a captura/foco também cancela o arraste. Enquanto a análise ou a resposta adversária está pendente e depois do encerramento, o arraste da partida fica bloqueado. Peças já colocadas no tabuleiro não são arrastáveis.

O veredito se refere sempre à sua cor escolhida. Quando a vez é do adversário, a recomendação representa a melhor resposta dele, e não uma escolha que favoreça artificialmente o usuário. Vitória forçada pressupõe seguir as jogadas corretas e o perfil de regras selecionado. O motor não calcula probabilidades ou prazo até a vitória.

Você pode trocar sua cor durante uma partida. A troca mantém tabuleiro, reservas, vez, histórico e cursor, incluindo as continuações futuras. Os rótulos e resultados passam a se referir à cor selecionada. No treino, respostas automáticas pendentes são canceladas e o assistente assume o lado oposto à nova escolha.

## Montar uma posição em andamento

**Montar posição** pausa o treino e abre um editor. Arraste peças de qualquer cor e tamanho até qualquer casa, inclusive para substituir uma peça existente. A paleta permanece disponível mesmo com o estoque informado em zero. Também é possível selecionar uma peça e tocar nas casas, ou usar **Apagar peça**. Informe os estoques de pequenas, médias e grandes de cada lado e quem joga agora.

As reservas não são deduzidas apenas das peças visíveis: peças cobertas continuam consumidas. No editor, arrastar e pintar preservam os estoques informados até uma alteração explícita nos campos de reserva. **Usar exemplo** carrega o tabuleiro dos prints com seus estoques correspondentes.

**Analisar posição** valida o cenário e o torna o início de um novo histórico. Se houver inconsistência, o cenário permanece no editor com orientação para corrigir. **Cancelar edição** restaura a partida anterior.

## Treinar

O assistente joga automaticamente pelo adversário. Se você escolhe brancas, ele abre pelas pretas; se escolhe pretas, a primeira colocação é sua. As sugestões continuam disponíveis na sua vez. Em resultados iguais, escolhe-se primeiro o menor tamanho e depois a menor casa; não existe critério de distância até o fim da partida.

Desfazer retorna ao estado anterior à última colocação da sua cor atual, removendo também a reação adversária e eventuais passes. Refazer restaura a sequência correspondente. A passagem automática só ocorre no perfil experimental de passagem; no modo de análise ela é acionada pelo botão **Passar a vez**.

Uma partida encerrada não recebe novas colocações. O painel informa alinhamento ou contagem, e as casas de uma linha vencedora ficam destacadas.

## Persistência e respostas assíncronas

A chave `witty-assistant-session-v1` do armazenamento local guarda configuração, modo, posição e histórico. Ao reabrir a página, a posição é analisada novamente; uma resposta adversária pendente é retomada no treino.

O armazenamento é separado por endereço. A partida de `localhost` não é copiada automaticamente para o GitHub Pages, nem entre navegadores ou dispositivos.

Sessões antigas vazias passam a abrir pelas pretas. Partidas que já tinham jogadas mantêm seus estados e histórico integralmente. Se uma posição antiga não segue a ordem de abertura agora obrigatória, a interface explica a incompatibilidade e oferece corrigir a posição ou iniciar outra partida, sem apagar automaticamente o histórico. O campo legado `settings.first` passa a ter o valor fixo `purple`.

Uma mudança de posição cancela a análise anterior. Na versão estática, um cálculo pendente é interrompido encerrando seu worker; o próximo cálculo cria outro worker. Respostas antigas são descartadas. A sugestão anterior não permanece ativa enquanto a nova consulta está pendente.

O motor é carregado na primeira consulta. Há limite de 30 segundos para inicialização e 15 segundos para cada cálculo; falhas mostram orientação e permitem tentar novamente sem apagar a partida. Um worker pronto é reutilizado, com cache de até 256 resultados. A memória da busca é limpa entre posições, e os perfis de bloqueio mantêm chaves de cache distintas.

## Integração dos motores

A interface chama `analyze(position, { signal })`, que devolve uma promessa com o mesmo resultado descrito abaixo. Os arquivos estáticos incluem o adaptador do navegador. No modo local, o servidor fornece o adaptador nativo no mesmo endereço de módulo, preservando a API existente.

Validação, normalização de cores, tradução dos erros e ordenação das sugestões são compartilhadas. No navegador, `analyzer.worker.mjs` chama a função exportada `analyze_position` do motor WebAssembly. No modo local, `server.mjs` chama a CLI. A versão estática não consulta `/api/analyze`.

`make static` gera `dist/` com caminhos relativos, compatíveis tanto com a raiz de um servidor estático quanto com `/witty-assistant/`. O workflow de publicação compila o WebAssembly com Emscripten 7.0.1, compara os motores e envia somente os arquivos estáticos ao Pages.

## API local

`POST /api/analyze` recebe JSON:

```json
{
  "board": [0, 0, 0, 2, 5, 0, 0, 0, 4],
  "reserves": { "white": [3, 2, 2], "purple": [2, 2, 2] },
  "turn": "white",
  "blocked": "count"
}
```

Na API, `0` indica casa vazia; `1/2/3` são branca pequena/média/grande, e `4/5/6` são preta pequena/média/grande. O identificador técnico `purple` foi preservado para compatibilidade e corresponde às pretas na interface. Essa representação é fixa, independentemente da vez. Os estoques seguem a ordem pequena, média, grande. O perfil é `count` ou `pass`.

No perfil `count`, quantidades iguais de peças consumidas indicam vez das pretas. Se as pretas consumiram uma peça a mais, é a vez das brancas. Outras combinações são rejeitadas com HTTP 422. No perfil `pass`, a abertura preta continua obrigatória, mas os turnos posteriores não são inferidos somente pelos estoques devido às possíveis passagens.

O servidor converte a posição para a perspectiva do jogador da vez antes de chamar a CLI. As casas não são giradas nem renumeradas.

A resposta contém:

- `actorValue`: resultado para o jogador da vez (`1`, `0` ou `-1`).
- `moves`: todas as ações legais, com `cell` de 1 a 9, `size` de 1 a 3 e `actorValue` para quem realiza a ação.
- `terminal`, `forcedPass`: indicação do encerramento ou da necessidade de passar.
- `reason`: `line`, `count` ou `null`.
- `elapsedMs`, `cached`: duração da consulta original e uso de cache.

A lista vem ordenada por melhor resultado, menor tamanho e menor casa. Entradas inválidas retornam HTTP 422 com `{ "error": "explicação em português" }`; falhas de execução retornam 500. A CLI usa `--json` sem alterar sua saída textual padrão. O servidor chama o executável diretamente, sem shell, e mantém até 256 resultados no cache por posição normalizada e perfil.

## Limites desta versão

O editor recebe posições manualmente. Reconhecimento de prints e catálogo persistente de todas as posições continuam pendentes. Os perfis e suas limitações de evidência estão em [REGRAS.md](REGRAS.md).
