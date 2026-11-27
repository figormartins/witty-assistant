# Plano de desenvolvimento — Witty Assistant

## Objetivo

Entregar um assistente local que indique a melhor jogada em cada posição legal de Witty Challenge para jogador 1 ou jogador 2. A consulta deve distinguir vitória forçada, empate e derrota contra um adversário que joga perfeitamente.

Uma posição perdida pode oferecer oportunidades se o adversário errar; ela não permite prometer vitória. O sistema deverá apresentar essa diferença claramente.

## 1. Consolidar as regras e o estado

- [x] Formalizar as regras dos guias fornecidos pelo usuário e registrar fontes em `REGRAS.md`.
- [x] Representar as nove casas, o dono e o tamanho das peças visíveis, os estoques restantes e a vez; derivar a primeira jogada do estado inicial.
- [x] Aplicar as reservas iniciais de duas grandes, três médias e três pequenas por jogador.
- [x] Permitir colocação em casa vazia e cobertura apenas de peça adversária estritamente menor.
- [x] Aplicar a restrição da grande no centro na primeira jogada global, conforme guia comunitário atual.
- [x] Encerrar imediatamente ao formar uma linha, coluna ou diagonal.
- [x] Implementar vitória por quantidade de peças visíveis após uso das 16 peças.
- [x] Implementar bloqueio e igualdade de contagem conforme guia comunitário, com hipótese histórica de passes disponível separadamente.
- [ ] Confirmar no cliente os detalhes sem evidência primária completa: duração da restrição inicial, bloqueio com reservas e igualdade de contagem.
- [x] Validar formato, limites e coerência estrutural de entradas.
- [ ] Provar alcançabilidade completa de posições arbitrárias com a futura base de estados.

Critério de conclusão: regras de encerramento confirmadas e transições legais reproduzindo partidas reais.

## 2. Enumerar todas as posições alcançáveis

- [ ] Gerar todas as jogadas legais a partir do estado inicial.
- [ ] Parar a expansão de posições já encerradas.
- [ ] Usar uma representação única para posições equivalentes por rotação ou espelhamento.
- [ ] Preservar a transformação necessária para devolver a jogada na orientação original do tabuleiro.
- [ ] Normalizar a perspectiva para o jogador da vez, mantendo informação suficiente para reconstruir as partidas de jogador 1 e jogador 2.
- [ ] Registrar quantidade de estados, transições, memória e tempo de geração.

Critério de conclusão: conjunto completo de estados alcançáveis segundo as regras consolidadas, sem omitir alternativas por poda de busca.

## 3. Resolver cada posição e cada jogada

- [x] Reaproveitar o protótipo C++ como ponto de partida para o motor exato.
- [x] Calcular resultados sob demanda por minimax com cache, conforme o perfil selecionado.
- [ ] Avaliar todas as alternativas legais de cada posição, inclusive as que não são recomendadas.
- [ ] Guardar todas as jogadas que preservam o melhor resultado.
- [ ] Calcular o menor prazo para garantir vitória, considerando que o adversário tenta evitá-la ou adiá-la.
- [ ] Definir um desempate entre alternativas de mesmo resultado; em derrotas inevitáveis, considerar o maior prazo de resistência.
- [ ] Medir e escolher um formato compacto para distribuir a base calculada.
- [ ] Versionar a base junto das regras que a geraram.

Critério de conclusão: cada estado e ação legal possuem resultado exato; a consulta consegue devolver a recomendação sem recalcular a árvore inteira.

## 4. Construir a interface manual

- [x] Exibir um tabuleiro com casas numeradas de 1 a 9.
- [x] Permitir escolher cor diretamente na tela, preservando a partida ao trocar; fixar a abertura pelas pretas.
- [x] Registrar movimentos selecionando tamanho e casa.
- [x] Atualizar estoques automaticamente, inclusive em capturas.
- [x] Oferecer desfazer, refazer, reiniciar e corrigir posição ou estoques.
- [x] Destacar uma recomendação curta, como `Grande na casa 5`.
- [x] Exibir o resultado esperado e permitir consultar outras alternativas e respostas adversárias.
- [x] Oferecer treino contra o assistente como jogador 1 ou 2, com respostas automáticas.
- [x] Salvar configuração, posição e histórico no navegador e restaurar após atualizar.
- [x] Disponibilizar consultas pelo motor C++ local, com cache de 256 posições no servidor.
- [x] Disponibilizar a mesma interface no GitHub Pages, com motor WebAssembly em worker e cache de 256 resultados no navegador, preservando o modo local.
- [ ] Carregar a base localmente para consultas durante a partida.
- [x] Medir o tempo entre aplicar uma colocação e exibir a recomendação seguinte, incluindo renderização, em consultas aquecidas.
- [ ] Medir carregamento e todas as classes de consulta em diferentes aparelhos.

A interface local foi entregue antes da base persistente por decisão do plano específico da interface. Uso e arquitetura estão em `INTERFACE.md`; os testes e tempos medidos da API estão em `VALIDACAO.md`.

Critério de conclusão: uma partida inteira pode ser acompanhada pela interface. Meta de consulta: menos de 100 ms após registrar o estado, com a base carregada, no aparelho utilizado.

## 5. Validar resultados e desempenho

- [ ] Verificar transições, estoques, turnos e precedência das condições de vitória.
- [x] Adicionar regressões para as falhas de centro e contagem, capturas, oito alinhamentos, estoques, entradas inválidas e perfil alternativo de bloqueio.
- [x] Comparar resultados e todas as ações de uma amostra de posições finais com um motor de referência separado.
- [ ] Conferir a coerência dos resultados de toda a base com suas transições legais.
- [ ] Verificar que cada jogada marcada como vitória forçada vence contra todas as respostas legais adversárias.
- [ ] Comparar os resultados com um motor de referência independente em um conjunto abrangente de posições.
- [ ] Verificar a transformação de jogadas em todas as rotações e espelhamentos.
- [x] Reproduzir a posição dos prints como exemplo editável e verificar suas capturas e sugestões.
- [x] Verificar os fluxos principais no navegador, incluindo treino completo, histórico, persistência, respostas antigas e tela estreita.
- [ ] Registrar métricas reais de geração, tamanho da base, carregamento e consulta.

Critério de conclusão: nenhuma divergência pendente entre os motores ou entre a interface e as regras confirmadas; meta de latência demonstrada por medição.

## 6. Reconhecer prints

- [ ] Identificar tabuleiro, peças, tamanhos, reservas e jogador da vez.
- [ ] Tratar animações e elementos que cobrem parte do tabuleiro.
- [ ] Mostrar o estado reconhecido e permitir correção.
- [ ] Evitar apresentar uma recomendação como definitiva se a imagem não permitir determinar a posição.
- [ ] Medir separadamente o tempo de reconhecimento e o de consulta.

Critério de conclusão: prints de partidas reais alimentam o mesmo motor usado pela interface manual, com correção disponível para leituras incertas.

## Ordem de entrega

1. Regras e motor consolidado.
2. Base completa de posições e alternativas.
3. Interface manual com consulta local.
4. Verificação completa dos resultados e desempenho.
5. Reconhecimento de prints.

## Material existente

- Protótipo de busca: `src/witty_solver.cpp`.
- Compilação e demonstração: `Makefile`.
- Instruções e limites atuais: `README.md`.
- Regras, fontes, níveis de evidência e ambiguidades: `docs/REGRAS.md`.
- Prints originais do guia: `docs/evidence/`.
- Regressões e motor de referência para a amostra: `tests/regression.py`.
- Interface e integração local: `web/` e `server.mjs`.
- Testes da API, JSON, perspectiva e histórico: `tests/web.test.mjs` e `tests/game.test.mjs`.
- Guia da interface e resultados de validação: `docs/INTERFACE.md` e `docs/VALIDACAO.md`.
