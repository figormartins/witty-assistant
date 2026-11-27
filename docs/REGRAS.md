# Regras e evidências — Witty Challenge

Pesquisa e revisão: 25/11/2026. Escopo: tabuleiro, movimentos e condições de encerramento do evento mostrado pelo usuário.

Regra adicional informada pelo usuário nesta revisão: **as pretas sempre começam**. As pretas são o lado escuro com chifres, anteriormente chamado de roxas na interface. A abertura agora é fixa; os identificadores técnicos existentes permanecem `white` e `purple`.

## Fontes

1. **Guia dentro do jogo, fornecido pelo usuário:** [página 1](evidence/guide-1.png), [página 2](evidence/guide-2.png), [página 3](evidence/guide-3.png). É a fonte primária para a versão em uso.
2. **Anúncio oficial de Classic Asia:** [2026/11/20 Patch Notes](https://roocasia.com/news/171316?tab=news), publicado em 18/11/2026. A página foi lida no navegador porque depende de JavaScript. Confirma estoque inicial, captura por tamanho e alinhamento vencedor. O anúncio não publica um regulamento completo dos encerramentos.
3. **Guia comunitário do evento atual:** [ROOC Companion — Witty Challenge](https://rooccompanion.com/event/witty-challenge/). Complementa os prints com a restrição do centro limitada à primeira jogada global, encerramento por bloqueio, empate por igualdade de peças e limite de tempo com ação automática. É uma fonte secundária, sem confirmação oficial independente encontrada para esses detalhes.
4. **Descrição oficial histórica:** [ROO, 04/28 Patch Notes, seção Eggy Chess](https://lna.roglobal.com/news/118?tab=69), de 27/04/2024. Descreve a mecânica equivalente de tamanhos e a restrição inicial do centro. Por tratar de outra versão e época, serve de contexto, não substitui o guia do evento atual.
5. **Estudo de 2025 sobre Eggy Chess:** [Muhammad Zahran Ramadhan Ardiana, Institut Teknologi Bandung, seção II.D](https://informatika.stei.itb.ac.id/~rinaldi.munir/Stmik/2024-2025/Makalah2025/Makalah-IF2211-Strategi-Algoritma-2025%20%2892%29.pdf), página 3. A descrição encerra a partida quando nenhum jogador dispõe de movimento válido e usa contagem de peças. Essa formulação difere da fonte 3. O estudo não é documentação oficial do evento atual.

## Regras comuns implementadas

| Regra | Comportamento do motor | Evidência |
| --- | --- | --- |
| Tabuleiro | Nove casas, em uma grade 3×3. | Prints 1 e 2; anúncio oficial. |
| Primeiro jogador | As pretas fazem a primeira colocação, independentemente da cor escolhida pelo usuário. | Regra explicitamente informada pelo usuário. |
| Estoque inicial | Cada jogador começa com 3 pequenas, 3 médias e 2 grandes. | Print 1; anúncio oficial. |
| Turno | Uma peça da reserva é colocada por vez, alternando os jogadores. | Descrição do guia atual; estudo histórico; sequência dos prints de partida. |
| Casa vazia | Aceita qualquer tamanho disponível, respeitando a restrição inicial do centro. | Print 1 e guia atual. |
| Captura | Apenas peça adversária estritamente menor pode ser coberta. | Print 1; anúncio oficial. |
| Peça própria | Não pode ser coberta por outra peça do mesmo dono. | Print 1 restringe cobertura ao adversário; estudo histórico explicita a proibição. |
| Tamanhos iguais | Não se cobrem. | Consequência direta de exigir tamanho estritamente maior. |
| Reserva | Uma colocação consome uma unidade do tamanho escolhido. Capturar não devolve peças à reserva. | Modelo compatível com o guia e com os estoques dos prints de partida. |
| Peças já colocadas | O motor oferece apenas colocação da reserva; não oferece deslocamento de peças do tabuleiro. | Movimentos descritos nos guias consultados. |
| Grande | Não pode ser coberta, pois não existe tamanho superior. | Consequência da regra de tamanhos. |
| Vitória por linha | Três peças visíveis do mesmo dono em linha, coluna ou diagonal encerram imediatamente a partida. Os tamanhos podem ser diferentes. | Print 2 e anúncio oficial. |
| Prioridade | Um alinhamento formado na última colocação prevalece sobre a contagem final. | Consequência de a primeira formação de linha encerrar a partida. |
| Fim das reservas | Sem alinhamento e após todas as 16 peças serem usadas, vence quem tem mais peças visíveis. | Print 2. |

A peça coberta deixa de contar como visível. Como o motor não movimenta peças já colocadas, não é necessário guardar camadas para decidir as próximas colocações; reservas e peças do topo continuam necessárias.

## Restrição inicial do centro

O print 1 proíbe a grande no centro no começo da partida, mas não detalha quantos turnos a proibição dura. O guia atual especifica apenas a primeira jogada da partida, interpretação adotada pelo motor: **26 colocações iniciais** e liberação da grande no centro a partir da segunda jogada global, inclusive para capturar uma menor.

Esse detalhe tem confirmação secundária. Não foi encontrado um regulamento oficial textual que esclareça a duração da restrição além da formulação do print. O motor deriva o início pelo tabuleiro vazio e pelas duas reservas completas.

## Bloqueio e empate: perfis explícitos

### Perfil padrão: `--blocked=count`

Quando é a vez de um jogador que não dispõe de nenhuma colocação legal, a partida é avaliada pela quantidade de peças visíveis. Igualdade de quantidades vale empate. A mera ocupação das nove casas não encerra a partida se ainda existe uma cobertura legal.

Esse é o comportamento publicado no guia comunitário atual. Os prints e o anúncio oficial não explicam o caso de bloqueio com peças ainda na reserva nem o desempate entre quantidades iguais. Portanto, o perfil possui evidência secundária, não confirmação primária completa.

### Perfil alternativo: `--blocked=pass`

Se apenas o jogador da vez está bloqueado, ele passa. Se os dois estão bloqueados, ocorre a contagem. O alinhamento continua encerrando a partida imediatamente; reservas completamente consumidas também levam à contagem.

**A passagem de vez é uma hipótese de implementação** que permite analisar a formulação do estudo histórico, segundo a qual o jogo acaba quando nenhum jogador pode atuar. A fonte não confirma explicitamente o procedimento de passar, e essa opção não é apresentada como regra confirmada de Classic 2026.

Os perfis são distinguidos no cache do motor. Uma avaliação é sempre condicionada ao perfil escolhido.

## Regras do evento que não alteram a busca

O guia comunitário informa turnos de 30 segundos e uma colocação automática ao esgotar o tempo. O algoritmo de escolha automática não é publicado nas fontes consultadas; o assistente recomenda uma colocação legal para ser executada antes do limite, sem tentar prever a ação automática.

O anúncio oficial permite desafios entre amigos ou membros da guilda e pareamento aleatório. Desafios entre conhecidos não alteram pontos de ranking; o ranking do evento não oferece recompensa de classificação. O print 3 informa progressão por pontos e recompensas por subir de rank. Pontos, missões, cosméticos e matchmaking ficam fora do motor de tabuleiro.

## Correções e comprovação

- Grande no centro excluída uniformemente da posição inicial.
- Contagem de peças ativada no encerramento padrão, incluindo o esgotamento das 16 peças.
- Alinhamentos já formados são tratados como fim de partida, sem novas ações.
- Igualdade de contagem produz empate.
- Ausência de movimentos deixa de ser automaticamente tratada como empate.
- Entradas recebem validação de formato, limites e consistência estrutural.
- Regressão usa uma partida legal de 16 movimentos, sem alinhamento, terminando em 4 contra 5 peças visíveis. A avaliação corrigida é derrota para o jogador com 4 peças, em vez do empate incorreto.
- `make test` verifica também os oito alinhamentos e compara posições finais e suas ações legais com uma implementação de referência independente.

A pesquisa não encontrou um regulamento oficial público que elimine todas as ambiguidades acima. O comportamento efetivo do cliente para bloqueio e empate ainda merece confirmação em uma partida observada. Isso é uma limitação de evidência sobre o jogo real; os perfis implementados são explícitos e testáveis.
