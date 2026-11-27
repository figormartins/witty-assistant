export const analysisLabel = 'Análise local · sem conexão com o jogo';

export async function analyze(position, { signal } = {}) {
  let response;
  try {
    response = await fetch(new URL('./api/analyze', import.meta.url), {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(position), signal,
    });
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    throw new Error('A conexão local foi interrompida. Confira se a interface está aberta com make web e tente novamente.');
  }
  const body = await response.json();
  if (!response.ok) throw new Error(body.error || 'Não foi possível analisar a posição.');
  return body;
}
