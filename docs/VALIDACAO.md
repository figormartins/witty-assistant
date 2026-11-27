# Validação da interface — atualização de 27/11/2026

## Testes executados

- Resultado atual: 10 regressões Python e 30 testes Node.js aprovados em `make test`, mais 4 testes de WebAssembly em `make test-wasm` (**44 testes**). A versão original possuía 32 testes.
- As regressões do motor incluem 192 posições finais verificadas contra uma implementação independente, todas as ações dessas posições e 6 encerramentos empatados.
- A compilação usa C++17, `-O3 -Wall -Wextra`, sem avisos.

## Conferência no navegador

Foram exercitados os seguintes fluxos pela interface:

- Restrição da grande no centro na abertura e liberação posterior.
- Colocação, captura, consumo de reservas e restauração da peça coberta por desfazer/refazer.
- Substituição de uma continuação futura após voltar no histórico.
- Montagem da posição dos prints, captura no centro e restauração após atualizar a página.
- Retomada de uma resposta adversária pendente após atualizar a página, sem executar a jogada duas vezes.
- Treino como jogador 2: abertura automática, resposta à captura e desfazer/refazer agrupando decisão e resposta.
- Edição de um encerramento por contagem, resultado correto para o usuário do lado escuro e bloqueio de novas colocações.
- Rejeição de posição inconsistente sem perder a edição e correção de reservas e vez.
- Resposta antiga descartada ao desfazer durante uma análise deliberadamente atrasada.
- Passagem manual no perfil experimental, sem consumo de peças.
- Navegação pelas setas do teclado.
- Partida completa de treino seguindo as sugestões como jogador 1: vitória em cinco decisões do usuário, com três casas vencedoras destacadas.

Telas conferidas: 1440×900 no computador, 390×844 e 340×780 em formato estreito. Não houve rolagem horizontal nas telas estreitas. O teste de entrada inválida produziu o HTTP 422 esperado; não foi observada exceção JavaScript não tratada nos fluxos conferidos.

Capturas: [computador](evidence/interface-desktop.png) e [tela estreita](evidence/interface-mobile.png).

### Seletor de cor e abertura fixa

A atualização foi conferida em contextos isolados do navegador, preservando a partida aberta do usuário. As 22 verificações dessa revisão passaram, incluindo:

- Abertura preta nos dois modos, ausência da escolha de quem começa e sincronização dos controles de cor.
- Mudança de perspectiva preservando tabuleiro, reservas, vez, histórico, cursor e continuações futuras.
- Persistência da cor e abertura automática do adversário quando o usuário escolhe brancas.
- Cancelamento de resposta automática e troca durante uma requisição de análise pendente.
- Migração de sessão antiga vazia e preservação integral de sessão antiga com jogadas incompatíveis com a nova regra, acompanhada de orientação.
- Seletor por teclado, área de toque de pelo menos 44 px e ausência de rolagem horizontal em 390 e 340 px.

Não houve exceção JavaScript nos fluxos novos. O servidor local já existente foi reiniciado para carregar a validação nova da API.

### Arraste nos três modos

O arraste foi conferido em contextos isolados, sem alterar a partida aberta do usuário. Os 32 testes existentes continuaram aprovados, e passaram mais 26 verificações de interação no navegador, incluindo:

- Colocação e captura pelo tamanho arrastado, sem consumo antecipado ou jogadas duplicadas; desfazer e refazer restauram peças e estoques.
- Rejeição da grande no centro na abertura, cobertura própria, cobertura com tamanho igual ou menor, reserva esgotada, vez adversária e partida encerrada.
- Cancelamento ao soltar fora, pressionar Escape, trocar cor ou modo, abrir diálogo, perder a captura ou o foco da janela.
- Gesto abaixo de 8 px preservado como clique; seleção, colocação, setas e ativação por teclado continuam disponíveis.
- Editor aceita ambas as cores e qualquer tamanho sobre qualquer casa, inclusive com reserva zero; arrastar não altera reservas nem histórico salvo. Apagar e cancelar a edição continuam funcionando.
- Treino produz uma única resposta adversária; uma análise pendente bloqueia novos arrastes.
- Eventos de toque pelo protocolo de entrada do Chromium: colocação única, cancelamento e edição. O gesto não rolou a página. Uma variação na altura do texto de orientação foi corrigida para evitar deslocamento durante o arraste.
- Eventos de caneta no treino: uma colocação seguida de uma única resposta adversária.
- Formatos de 390 e 340 px sem rolagem horizontal.

Não houve exceção JavaScript não tratada. Telas do gesto: [computador](evidence/drag-desktop.png) e [toque em tela estreita](evidence/drag-mobile.png). As entradas de toque e caneta foram simuladas pelo navegador; não foi usado um aparelho físico.

### Versão estática e compatibilidade local — 27/11/2026

Os 4 testes WebAssembly compararam o mesmo núcleo compilado para navegador e executável nativo: abertura, capturas, contagem final, empate, ambos os perfis de bloqueio, erros e 53 posições alcançáveis, incluindo todas as ações legais dessas posições. Os 8 testes novos do cliente verificam cancelamento real do worker, respostas antigas, reutilização após concluir uma análise, falha no carregamento e limites de inicialização e cálculo.

Passaram 11 verificações no navegador, servindo somente arquivos estáticos sob `/witty-assistant/`:

- HTML, imagens, módulos, worker e WebAssembly carregados pelo subcaminho, com as 26 ações da abertura.
- Arraste, captura, desfazer, refazer, cache e restauração integral da sessão após recarregar.
- Editor com reservas manuais e recuperação de posição inválida sem perder a edição.
- Treino completo como pretas até a vitória e abertura automática única ao escolher brancas.
- Nenhuma chamada à API nos fluxos estáticos.
- Falha induzida no download do WebAssembly e recuperação por **Tentar novamente**.
- Mudança de posição enquanto o motor carrega, descartando a inicialização antiga.
- Arraste por eventos de toque do Chromium e formatos de 390 e 340 px sem rolagem horizontal.
- Modo local preservado: interface usa a API nativa e não carrega WebAssembly.

Não houve exceção JavaScript não tratada. O artefato do motor tem aproximadamente 184 KB de WebAssembly e 20 KB de carregador JavaScript, antes de compressão HTTP. O teste móvel usa emulação de entrada, não um aparelho físico. A captura principal foi atualizada com a versão de análise no navegador.

## Tempo de resposta

Medição histórica da API HTTP local em 25/11/2026, com uma instância nova do servidor, uma consulta sem cache e dez consultas repetidas por cenário:

| Cenário | Primeira consulta | Mediana com cache | Máximo com cache |
| --- | ---: | ---: | ---: |
| Abertura | 112,0 ms | 3,2 ms | 3,4 ms |
| Posição dos prints | 14,9 ms | 2,4 ms | 2,8 ms |

Os tempos incluem ida e volta pela API e leitura da resposta, sem renderização da página. São medições deste computador e destes cenários, não uma garantia para todas as posições ou aparelhos.

No navegador, foram feitas cinco medições adicionais desde o clique em **Aplicar sugestão** até o próximo quadro após a nova sugestão ser inserida: **21,7; 13,0; 14,1; 12,4; 18,1 ms**. Essas consultas estavam em cache e incluíram atualização do tabuleiro e do painel.

## Cobertura pendente

A base completa de estados ainda não foi enumerada. A validação estrutural não prova a alcançabilidade de qualquer posição editada. Os detalhes do jogo real com confirmação apenas secundária continuam documentados em [REGRAS.md](REGRAS.md).
