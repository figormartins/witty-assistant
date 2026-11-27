export const COLORS = ['white', 'purple'];
export const STARTER = 'purple';
export const DEFAULTS = { userColor: 'white', first: STARTER, blocked: 'count' };
export const other = color => color === 'white' ? 'purple' : 'white';
export const colorOf = value => value === 0 ? null : value <= 3 ? 'white' : 'purple';
export const sizeOf = value => value === 0 ? 0 : (value - 1) % 3 + 1;
export const clone = value => structuredClone(value);

export function newSession(settings = DEFAULTS, mode = 'analyze') {
  const fixedSettings = { ...DEFAULTS, ...settings, first: STARTER };
  return { version: 1, settings: fixedSettings, mode, cursor: 0,
    history: [{ position: { board: Array(9).fill(0), reserves: { white: [3, 3, 2], purple: [3, 3, 2] },
      turn: STARTER, blocked: fixedSettings.blocked }, action: null }] };
}

export function changeUserColor(session, color) {
  if (!COLORS.includes(color)) throw new Error('Escolha uma cor válida.');
  return { ...session, settings: { ...session.settings, userColor: color } };
}

export function restoreSession(saved) {
  if (!validSession(saved)) return null;
  const restored = clone(saved);
  restored.settings.first = STARTER;
  const root = restored.history[0].position;
  if (restored.history.length === 1 && root.board.every(value => value === 0) &&
      COLORS.every(color => root.reserves[color].join('') === '332')) root.turn = STARTER;
  return restored;
}

export const current = session => session.history[session.cursor].position;

export function applyMove(position, move, legalMoves) {
  if (!legalMoves.some(candidate => candidate.cell === move.cell && candidate.size === move.size)) {
    throw new Error('Esta colocação não é legal.');
  }
  const next = clone(position);
  next.board[move.cell - 1] = (position.turn === 'white' ? 0 : 3) + move.size;
  next.reserves[position.turn][move.size - 1]--;
  next.turn = other(position.turn);
  return next;
}

export function append(session, position, action) {
  return { ...session, cursor: session.cursor + 1,
    history: [...session.history.slice(0, session.cursor + 1), { position: clone(position), action }] };
}

export function undoIndex(session) {
  if (session.mode === 'analyze') return Math.max(0, session.cursor - 1);
  for (let i = session.cursor; i > 0; i--) {
    const action = session.history[i].action;
    if (action?.kind === 'move' && action.actor === session.settings.userColor) return i - 1;
  }
  return session.cursor;
}

export function redoIndex(session) {
  let index = Math.min(session.history.length - 1, session.cursor + 1);
  if (session.mode === 'train') {
    while (index < session.history.length - 1 && session.history[index].position.turn !== session.settings.userColor) index++;
  }
  return index;
}

export function userValue(value, position, userColor) {
  return value === 0 ? 0 : position.turn === userColor ? value : -value;
}

export function winningCells(board) {
  const lines = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
  return lines.find(line => colorOf(board[line[0]]) && line.every(i => colorOf(board[i]) === colorOf(board[line[0]]))) ?? [];
}

export function validSession(session) {
  const settings = session?.settings;
  if (session?.version !== 1 || !COLORS.includes(settings?.userColor) || !COLORS.includes(settings?.first) ||
      !['count', 'pass'].includes(settings?.blocked) || !['analyze', 'train'].includes(session.mode) ||
      !Array.isArray(session.history) || !session.history.length || session.history.length > 64 ||
      !Number.isInteger(session.cursor) || session.cursor < 0 || session.cursor >= session.history.length) return false;
  return session.history.every((entry, index) => {
    const p = entry?.position;
    if (!p || !Array.isArray(p.board) || p.board.length !== 9 ||
        p.board.some(v => !Number.isInteger(v) || v < 0 || v > 6) || !COLORS.includes(p.turn) || p.blocked !== settings.blocked) return false;
    const action = entry.action;
    if (index > 0 && !action) return false;
    if (action !== null && (!action || !COLORS.includes(action.actor) || !['move', 'pass'].includes(action.kind) ||
      (action.kind === 'move' && (!Number.isInteger(action.cell) || action.cell < 1 || action.cell > 9 || ![1,2,3].includes(action.size))))) return false;
    return COLORS.every(color => Array.isArray(p.reserves?.[color]) && p.reserves[color].length === 3 &&
      p.reserves[color].every((n, i) => Number.isInteger(n) && n >= 0 && n <= [3, 3, 2][i]));
  });
}
