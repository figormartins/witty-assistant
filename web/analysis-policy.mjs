import { STARTER } from './game.mjs';

const maximum = [3, 3, 2];
export class InputError extends Error {}

export function normalize(position) {
  if (!position || !Array.isArray(position.board) || position.board.length !== 9 ||
      position.board.some(value => !Number.isInteger(value) || value < 0 || value > 6)) {
    throw new InputError('O tabuleiro precisa ter nove casas com peças válidas.');
  }
  for (const color of ['white', 'purple']) {
    const reserve = position.reserves?.[color];
    if (!Array.isArray(reserve) || reserve.length !== 3 || reserve.some((n, i) =>
      !Number.isInteger(n) || n < 0 || n > maximum[i])) {
      throw new InputError('Confira as reservas: até 3 pequenas, 3 médias e 2 grandes por cor.');
    }
  }
  if (!['white', 'purple'].includes(position.turn)) throw new InputError('Escolha quem joga agora.');
  if (!['count', 'pass'].includes(position.blocked)) throw new InputError('Escolha uma regra de bloqueio válida.');
  const blackUsed = 8 - position.reserves.purple.reduce((sum, n) => sum + n, 0);
  const whiteUsed = 8 - position.reserves.white.reduce((sum, n) => sum + n, 0);
  const wrongOpening = blackUsed === 0 && (whiteUsed > 0 || position.turn !== STARTER);
  const wrongOrder = position.blocked === 'count' && !(
    (blackUsed === whiteUsed && position.turn === STARTER) ||
    (blackUsed === whiteUsed + 1 && position.turn === 'white'));
  if (wrongOpening || wrongOrder) {
    throw new InputError('As pretas sempre começam. Confira as reservas e quem joga agora; corrija a posição ou inicie uma nova partida.');
  }
  const other = position.turn === 'white' ? 'purple' : 'white';
  const board = position.board.map(n => position.turn === 'white' || n === 0 ? n : n <= 3 ? n + 3 : n - 3);
  return [board.join(''), position.reserves[position.turn].join(''),
    position.reserves[other].join(''), position.blocked];
}

export function translate(message = '') {
  if (message.includes('whose turn')) return 'Os estoques não combinam com a vez. Confira quem joga agora e quantas peças cada lado já usou.';
  if (message.includes('visible pieces exceed')) return 'Há mais peças no tabuleiro do que saíram da reserva. Ajuste os estoques de cada tamanho.';
  if (message.includes('large piece cannot disappear')) return 'Uma grande usada precisa continuar visível. Confira as grandes no tabuleiro e na reserva.';
  if (message.includes('hidden medium')) return 'As médias cobertas não combinam com as grandes adversárias usadas. Confira os estoques.';
  if (message.includes('hidden small')) return 'As pequenas cobertas não combinam com as peças maiores usadas. Confira os estoques.';
  if (message.includes('account for all used')) return 'O tabuleiro e as reservas não combinam. Conte também as peças que já foram cobertas.';
  if (message.includes('open in the center')) return 'A primeira jogada da partida não pode ser uma grande no centro.';
  if (message.includes('both players')) return 'As duas cores têm alinhamentos vencedores. Revise a posição: a partida acaba no primeiro alinhamento.';
  return 'Não foi possível analisar esta posição. Confira as peças, as reservas e quem joga agora.';
}

export function orderAnalysis(result) {
  if (result.error) {
    if (result.error.code === 'INVALID_POSITION') throw new InputError(translate(result.error.message));
    throw new Error('A análise não terminou. Tente novamente.');
  }
  result.moves.sort((a, b) => b.actorValue - a.actorValue || a.size - b.size || a.cell - b.cell);
  return result;
}
