import { COLORS, other, colorOf, sizeOf, clone, newSession, current,
  applyMove, append, undoIndex, redoIndex, userValue, winningCells, restoreSession, changeUserColor } from '/game.mjs';

const $ = selector => document.querySelector(selector);
const names = { white: 'Brancas', purple: 'Pretas' };
const singular = { white: 'branca', purple: 'preta' };
const sizes = ['', 'Pequena', 'Média', 'Grande'];
const letters = ['', 'P', 'M', 'G'];
const storageKey = 'witty-assistant-session-v1';
const escape = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
const image = (color, className = '') => `<img class="${className}" src="/assets/${color}.svg" alt="" draggable="false">`;

let session = newSession();
try {
  session = restoreSession(JSON.parse(localStorage.getItem(storageKey))) ?? session;
} catch { /* A fresh session also works when storage is unavailable. */ }
let analysis = null;
let draft = null;
let selectedSize = 2;
let paint = { color: 'white', size: 2 };
let busy = false;
let error = '';
let sequence = 0;
let controller;
let computerTimer;
let lastCell = null;
let drag = null;
let suppressDragClick = false;

const position = () => draft ?? current(session);
const isComputerTurn = () => session.mode === 'train' && position().turn !== session.settings.userColor;

function persist() {
  try { localStorage.setItem(storageKey, JSON.stringify(session)); } catch { /* Keep the current session usable. */ }
}

function cancelWork() {
  cancelDrag();
  sequence++;
  controller?.abort();
  clearTimeout(computerTimer);
  busy = false;
}

function selectUserColor(color) {
  if (color === session.settings.userColor) return;
  cancelWork();
  session = changeUserColor(session, color);
  $('#setup-form').elements.userColor.value = color;
  persist();
  if (draft || analysis || error) {
    render();
    scheduleComputer();
  } else refresh();
}

function chooseSize() {
  if (!draft && analysis?.moves.length && !analysis.moves.some(move => move.size === selectedSize)) {
    selectedSize = analysis.moves[0].size;
  }
}

async function refresh({ saveDraft = false } = {}) {
  cancelWork();
  const request = sequence;
  const requestedPosition = clone(position());
  const abort = new AbortController();
  controller = abort;
  analysis = null;
  error = '';
  busy = true;
  render();
  try {
    const response = await fetch('/api/analyze', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(requestedPosition), signal: abort.signal });
    const body = await response.json();
    if (request !== sequence) return;
    if (!response.ok) throw new Error(body.error || 'Não foi possível analisar a posição.');
    if (saveDraft) {
      session = { ...session, cursor: 0, history: [{ position: requestedPosition, action: null }] };
      draft = null;
      lastCell = null;
      persist();
    }
    analysis = body;
    busy = false;
    chooseSize();
    render();
    scheduleComputer();
  } catch (failure) {
    if (failure.name === 'AbortError' || request !== sequence) return;
    busy = false;
    error = failure instanceof TypeError ? 'A conexão local foi interrompida. Confira se a interface está aberta com make web e tente novamente.' : failure.message;
    render();
  }
}

function scheduleComputer() {
  clearTimeout(computerTimer);
  if (draft || busy || !analysis || analysis.terminal || session.mode !== 'train' || $('dialog[open]')) return;
  if (!analysis.forcedPass && !isComputerTurn()) return;
  const request = sequence;
  computerTimer = setTimeout(() => {
    if (request !== sequence || draft || session.mode !== 'train') return;
    if (analysis.forcedPass) passTurn();
    else performMove(analysis.moves[0], true);
  }, 160);
}

function performMove(move, computer = false) {
  if (draft || busy || !analysis || analysis.terminal || (!computer && isComputerTurn())) return;
  const actor = position().turn;
  const next = applyMove(position(), move, analysis.moves);
  cancelWork();
  session = append(session, next, { kind: 'move', actor, cell: move.cell, size: move.size });
  lastCell = move.cell;
  persist();
  refresh();
}

function passTurn() {
  if (busy || draft || !analysis?.forcedPass) return;
  const next = clone(position());
  const actor = next.turn;
  next.turn = other(next.turn);
  session = append(session, next, { kind: 'pass', actor });
  lastCell = null;
  persist();
  refresh();
}

function goTo(index) {
  if (draft || index === session.cursor || index < 0 || index >= session.history.length) return;
  cancelWork();
  session.cursor = index;
  lastCell = null;
  persist();
  refresh();
}

function enterEditor() {
  cancelWork();
  draft = clone(current(session));
  paint = { color: draft.turn, size: selectedSize };
  analysis = null;
  error = '';
  lastCell = null;
  render();
}

function cancelEditor() {
  cancelWork();
  draft = null;
  error = '';
  refresh();
}

const board = $('#board');
for (let cell = 1; cell <= 9; cell++) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'cell';
  button.dataset.cell = cell;
  button.id = `cell-${cell}`;
  board.append(button);
}

function renderBoard(placingSize = selectedSize) {
  const p = position();
  const best = analysis?.moves[0];
  const winning = analysis?.terminal && analysis.reason === 'line' ? winningCells(p.board) : [];
  const canPlay = !draft && !busy && !!analysis && !analysis.terminal && !isComputerTurn();
  for (const button of board.children) {
    const cell = Number(button.dataset.cell);
    const value = p.board[cell - 1];
    const color = colorOf(value);
    const size = sizeOf(value);
    const legal = canPlay && analysis.moves.some(move => move.cell === cell && move.size === placingSize);
    button.disabled = draft ? busy : !legal;
    button.classList.toggle('legal', legal);
    button.classList.toggle('recommended', !draft && best?.cell === cell && best.size === placingSize);
    button.classList.toggle('winning', winning.includes(cell - 1));
    button.dataset.value = value;
    button.setAttribute('aria-label', `Casa ${cell}, ${value ? `${sizes[size].toLowerCase()} ${singular[color]}` : 'vazia'}${legal ? `; colocar ${sizes[placingSize].toLowerCase()} ${singular[p.turn]}` : ''}`);
    const content = `<span class="cell-number">${cell}</span>${value ? `<span class="piece size-${size}${lastCell === cell ? ' entering' : ''}" data-color="${color}">${image(color)}<span class="piece-size">${letters[size]}</span></span>` : ''}`;
    if (button.innerHTML !== content) button.innerHTML = content;
  }
}

function boardHint(message) {
  $('#board-hint').textContent = message ?? (draft ? paint ? 'Arraste uma peça de qualquer cor, ou toque numa casa para pintar.' : 'Arraste uma peça para pintar, ou toque numa casa para apagar.' : analysis?.terminal ? 'Um fim também pode ser o começo de outro caminho.' : analysis?.forcedPass ? 'Sem colocação legal para esta cor.' : busy ? 'Conferindo as próximas colocações…' : isComputerTurn() ? 'O assistente prepara a resposta do adversário.' : 'Arraste um ovo até uma casa iluminada, ou selecione e toque.');
}

function paintCell(cell) {
  if (!draft || busy) return;
  draft.board[cell - 1] = paint ? (paint.color === 'white' ? 0 : 3) + paint.size : 0;
  error = '';
  render();
}

function canDragPiece(piece) {
  if (busy || $('dialog[open]')) return false;
  if (draft) return true;
  const p = position();
  return !!analysis && !analysis.terminal && !analysis.forcedPass && !isComputerTurn() &&
    piece.color === p.turn && p.reserves[piece.color][piece.size - 1] > 0;
}

function canDropPiece(piece, cell) {
  return cell >= 1 && cell <= 9 && canDragPiece(piece) && (!!draft ||
    analysis.moves.some(move => move.cell === cell && move.size === piece.size));
}

function cellAtPointer(event) {
  const target = document.elementFromPoint(event.clientX, event.clientY)?.closest('[data-cell]');
  return target && board.contains(target) ? Number(target.dataset.cell) : 0;
}

function cancelDrag(message) {
  if (!drag) return;
  const previous = drag;
  drag = null;
  previous.ghost?.remove();
  previous.source.classList.remove('drag-origin');
  document.body.classList.remove('is-dragging');
  if (previous.source.hasPointerCapture(previous.pointerId)) previous.source.releasePointerCapture(previous.pointerId);
  if (!previous.active) return;
  suppressDragClick = true;
  $('#board-hint').style.minHeight = '';
  for (const cell of board.children) cell.classList.remove('drop-legal', 'drop-target', 'drop-invalid');
  renderBoard();
  boardHint(message);
}

function moveDrag(event) {
  if (!drag || event.pointerId !== drag.pointerId) return;
  if (!canDragPiece(drag)) { cancelDrag('Arraste cancelado. A posição foi mantida.'); return; }
  if (!drag.active) {
    if (Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) < 8) return;
    drag.active = true;
    // Keep shorter feedback from moving the board through scroll anchoring.
    $('#board-hint').style.minHeight = `${$('#board-hint').getBoundingClientRect().height}px`;
    drag.source.classList.add('drag-origin');
    document.body.classList.add('is-dragging');
    const bounds = drag.source.querySelector('img').getBoundingClientRect();
    drag.ghost = document.createElement('span');
    drag.ghost.className = 'piece drag-piece';
    drag.ghost.dataset.color = drag.color;
    drag.ghost.setAttribute('aria-hidden', 'true');
    drag.ghost.style.width = `${bounds.width}px`;
    drag.ghost.innerHTML = `${image(drag.color)}<span class="piece-size">${letters[drag.size]}</span>`;
    document.body.append(drag.ghost);
    renderBoard(drag.size);
  }
  event.preventDefault();
  const cell = cellAtPointer(event);
  const valid = canDropPiece(drag, cell);
  drag.ghost.style.left = `${event.clientX}px`;
  drag.ghost.style.top = `${event.clientY - (event.pointerType === 'touch' ? 28 : 0)}px`;
  drag.ghost.classList.toggle('invalid', !!cell && !valid);
  for (const button of board.children) {
    const number = Number(button.dataset.cell);
    button.classList.toggle('drop-legal', canDropPiece(drag, number));
    button.classList.toggle('drop-target', number === cell && valid);
    button.classList.toggle('drop-invalid', number === cell && !valid);
  }
  boardHint(valid ? `Solte para colocar a ${sizes[drag.size].toLowerCase()} ${singular[drag.color]} na casa ${cell}.` : cell ? 'Esta casa não permite a colocação. Solte fora para cancelar.' : 'Leve o ovo até uma casa iluminada. Solte fora para cancelar.');
}

document.addEventListener('pointerdown', event => {
  if (!event.isPrimary || event.button !== 0) return;
  cancelDrag();
  suppressDragClick = false;
  const source = event.target.closest('.stock-button');
  if (!source || source.disabled) return;
  const piece = { color: source.dataset.color, size: Number(source.dataset.size) };
  if (!canDragPiece(piece)) return;
  drag = { ...piece, source, pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, active: false };
  source.setPointerCapture(event.pointerId);
});
document.addEventListener('pointermove', moveDrag, { passive: false });
document.addEventListener('pointerup', event => {
  if (!drag || event.pointerId !== drag.pointerId) return;
  if (!drag.active) { cancelDrag(); return; }
  event.preventDefault();
  const piece = drag;
  const cell = cellAtPointer(event);
  const valid = canDropPiece(piece, cell);
  cancelDrag(valid ? undefined : cell ? 'Colocação não permitida. A posição foi mantida.' : 'Arraste cancelado. A posição foi mantida.');
  if (!valid) return;
  if (draft) {
    paint = { color: piece.color, size: piece.size };
    paintCell(cell);
  } else {
    selectedSize = piece.size;
    performMove({ cell, size: piece.size });
  }
});
document.addEventListener('pointercancel', event => {
  if (drag?.pointerId === event.pointerId) cancelDrag('Arraste cancelado. A posição foi mantida.');
});
document.addEventListener('lostpointercapture', event => {
  if (drag?.pointerId === event.pointerId) cancelDrag('Arraste cancelado. A posição foi mantida.');
});
document.addEventListener('click', event => {
  if (!suppressDragClick || event.detail === 0) return;
  suppressDragClick = false;
  event.preventDefault();
  event.stopImmediatePropagation();
}, true);
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && drag) {
    event.preventDefault();
    cancelDrag('Arraste cancelado. A posição foi mantida.');
  }
});
window.addEventListener('blur', () => cancelDrag('Arraste cancelado. A posição foi mantida.'));
document.addEventListener('visibilitychange', () => {
  if (document.hidden) cancelDrag();
});

function renderReserves() {
  const p = position();
  for (const color of COLORS) {
    const disabled = !draft && (busy || !analysis || analysis.terminal || color !== p.turn || isComputerTurn());
    const buttons = [3, 2, 1].map(size => {
      const count = p.reserves[color][size - 1];
      const selected = draft ? paint?.color === color && paint.size === size : color === p.turn && selectedSize === size;
      return `<div><button id="${color}-size-${size}" type="button" class="stock-button${selected ? ' selected' : ''}" data-color="${color}" data-size="${size}" aria-pressed="${selected}" aria-label="Selecionar ${sizes[size].toLowerCase()} ${singular[color]}, ${count} na reserva" ${disabled || (!draft && !count) || busy ? 'disabled' : ''}>${image(color)}<span class="stock-count">${count}</span><span class="stock-label">${sizes[size]}</span></button>${draft ? `<input class="reserve-count-input" id="count-${color}-${size}" data-count-color="${color}" data-count-size="${size}" aria-label="Reserva de ${sizes[size].toLowerCase()} ${singular[color]}" type="number" min="0" max="${size === 3 ? 2 : 3}" step="1" value="${count}" ${busy ? 'disabled' : ''}>` : ''}</div>`;
    }).join('');
    $(`#${color}-reserve`).innerHTML = `<h2 class="reserve-name">${names[color]}</h2><span class="reserve-role">${color === session.settings.userColor ? 'Você' : 'Adversário'}</span><div class="reserve-pieces">${buttons}</div>`;
  }
}

function actionLabel(action) {
  if (!action) return 'Início';
  return action.kind === 'pass' ? 'Passou' : `${letters[action.size]}${action.cell}`;
}

function renderHistory() {
  $('#history').innerHTML = session.history.map((entry, index) => `<li><button type="button" class="history-step${index === session.cursor ? ' current' : ''}${index > session.cursor ? ' future' : ''}" data-history="${index}" data-color="${entry.action?.actor ?? ''}" ${session.mode === 'train' || draft ? 'disabled' : ''} ${index === session.cursor ? 'aria-current="step"' : ''} aria-label="${index === 0 ? 'Posição inicial' : `${names[entry.action.actor]}, ${entry.action.kind === 'pass' ? 'passou a vez' : `${sizes[entry.action.size].toLowerCase()} na casa ${entry.action.cell}`}`}">${actionLabel(entry.action)}</button></li>`).join('');
  const count = session.history.slice(0, session.cursor + 1).filter(entry => entry.action?.kind === 'move').length;
  $('#move-count').textContent = `${count} ${count === 1 ? 'jogada' : 'jogadas'}`;
  $('#undo').disabled = !!draft || undoIndex(session) === session.cursor;
  $('#redo').disabled = !!draft || redoIndex(session) === session.cursor;
}

function outcome(value) {
  return value > 0 ? 'Você vence' : value < 0 ? 'Rival vence' : 'Empate';
}

function resultClass(value) { return value < 0 ? 'loss' : value === 0 ? 'draw' : 'win'; }

function editorHTML() {
  return `<div class="edit-controls"><h3>Monte seu cenário</h3><p>Arraste uma peça de qualquer cor para uma casa, ou selecione e toque. Depois ajuste as reservas conforme o jogo, contando também as peças já cobertas.</p><div class="edit-legend">${paint ? image(paint.color) : '<span aria-hidden="true">⌫</span>'}<span>${paint ? `${sizes[paint.size]} ${singular[paint.color]} selecionada` : 'Toque numa casa para apagar'}</span></div><div class="edit-buttons"><button class="button button-subtle${!paint ? ' selected' : ''}" id="erase-piece" type="button" ${busy ? 'disabled' : ''}>Apagar peça</button><button class="button button-subtle" id="example-position" type="button" ${busy ? 'disabled' : ''}>Usar exemplo</button></div><label>Quem joga agora?<select id="edit-turn" ${busy ? 'disabled' : ''}><option value="white" ${draft.turn === 'white' ? 'selected' : ''}>Brancas</option><option value="purple" ${draft.turn === 'purple' ? 'selected' : ''}>Pretas</option></select></label>${error ? `<div class="inline-error" role="alert">${escape(error)}</div>` : ''}<div class="edit-actions"><button class="button button-primary button-wide" id="save-position" type="button" ${busy ? 'disabled' : ''}>${busy ? 'Conferindo posição…' : 'Analisar posição'}</button><button class="button button-subtle button-wide" id="cancel-edit" type="button">Cancelar edição</button></div></div>`;
}

function renderAnalysis() {
  const container = $('#analysis');
  if (draft) { container.innerHTML = editorHTML(); return; }
  if (error) {
    container.innerHTML = `<div class="analysis-content"><div class="inline-error" role="alert">${escape(error)}</div><button id="retry-analysis" type="button" class="button button-primary button-wide">Tentar novamente</button><button id="fix-position" type="button" class="button button-subtle button-wide" style="margin-top:10px">Corrigir posição</button></div>`;
    return;
  }
  if (busy || !analysis) {
    container.innerHTML = '<div class="analysis-empty"><div class="spinner" aria-hidden="true"></div><h3>Olhando as possibilidades…</h3><p>Um instante para encontrar seu próximo lance.</p></div>';
    return;
  }
  const p = position();
  const value = userValue(analysis.actorValue, p, session.settings.userColor);
  const title = analysis.terminal ? value > 0 ? 'Você venceu!' : value < 0 ? 'O adversário venceu' : 'A partida empatou' : value > 0 ? 'Você pode forçar vitória' : value < 0 ? 'O rival pode forçar vitória' : 'Você pode garantir empate';
  const detail = analysis.terminal ? analysis.reason === 'line' ? 'Três peças alinhadas encerram a partida.' : 'Resultado pela quantidade de peças visíveis.' : 'Considerando as melhores respostas dos dois lados.';
  const verdict = `<div class="verdict ${resultClass(value)}"><span class="verdict-symbol" aria-hidden="true">${value > 0 ? '✧' : value === 0 ? '＝' : '◇'}</span><div><strong>${title}</strong><small>${detail}</small></div></div>`;
  const footnote = `<p class="analysis-footnote"><span>${p.blocked === 'pass' ? 'Hipótese de passagem' : 'Regra por contagem'} · jogo perfeito</span><span>${analysis.cached ? 'Em memória' : `${analysis.elapsedMs} ms`}</span></p>`;
  if (analysis.terminal) {
    const counts = COLORS.map(color => p.board.filter(v => colorOf(v) === color).length);
    container.innerHTML = `<div class="analysis-content">${verdict}<div class="scoreline"><span>${image('white')}${counts[0]}</span><span aria-hidden="true">·</span><span>${image('purple')}${counts[1]}</span></div><p class="explanation">Volte pelo histórico para explorar outro caminho, ou comece uma nova partida.</p><button id="restart-game" type="button" class="button button-primary button-wide">Nova partida</button>${footnote}</div>`;
    return;
  }
  if (analysis.forcedPass) {
    container.innerHTML = `<div class="analysis-content">${verdict}<div class="suggestion"><p class="suggestion-caption">${names[p.turn]} sem colocação legal</p><h3>É preciso passar a vez.</h3><p>Você está usando a hipótese de passagem. O outro lado ainda pode jogar.</p><button id="pass-turn" type="button" class="button button-primary button-wide">Passar a vez</button></div>${footnote}</div>`;
    return;
  }
  const best = analysis.moves[0];
  const bestCount = analysis.moves.filter(move => move.actorValue === best.actorValue).length;
  const canAct = !isComputerTurn();
  const rows = analysis.moves.map(move => {
    const v = userValue(move.actorValue, p, session.settings.userColor);
    return `<button class="move-option" type="button" data-move-cell="${move.cell}" data-move-size="${move.size}" aria-label="Testar ${sizes[move.size].toLowerCase()} na casa ${move.cell}, ${outcome(v).toLowerCase()}" ${canAct ? '' : 'disabled'}><span class="mini-size ${p.turn}">${letters[move.size]}</span><span class="move-text">${sizes[move.size]} · casa ${move.cell}</span><span class="outcome ${resultClass(v)}">${outcome(v)}</span></button>`;
  }).join('');
  container.innerHTML = `<div class="analysis-content">${verdict}<div class="suggestion"><p class="suggestion-caption">${p.turn === session.settings.userColor ? 'SUA MELHOR CONTINUAÇÃO' : `MELHOR RESPOSTA DAS ${names[p.turn].toUpperCase()}`}</p><div class="suggestion-move">${image(p.turn)}<div><strong>${sizes[best.size]} na casa ${best.cell}</strong><small>${bestCount} ${bestCount === 1 ? 'lance preserva' : 'lances preservam'} o melhor resultado</small></div></div><p>${canAct ? 'Teste a sugestão ou explore outro lance.' : 'Observe a resposta do adversário.'}</p><button id="apply-best" type="button" class="button button-primary button-wide" ${canAct ? '' : 'disabled'}>${canAct ? 'Aplicar sugestão' : 'Adversário jogando…'}</button></div><section class="alternatives"><div class="alternatives-heading"><h3>Todas as possibilidades</h3><span>${analysis.moves.length} lances</span></div><div class="move-list">${rows}</div></section>${footnote}</div>`;
}

function render() {
  cancelDrag();
  const focused = document.activeElement?.id;
  const p = position();
  document.querySelectorAll('[data-mode]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.mode === session.mode)));
  document.querySelectorAll('[data-user-color]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.userColor === session.settings.userColor)));
  $('#screen-title').textContent = draft ? 'Imagine outro caminho.' : session.mode === 'train' ? 'Sua estratégia, em jogo.' : 'Cada jogada abre um caminho.';
  $('#turn-label').textContent = draft ? 'Montando posição' : analysis?.terminal ? 'Fim de partida' : `${names[p.turn]} jogam`;
  $('#turn-label').dataset.color = p.turn;
  $('#game-note').textContent = draft ? 'As reservas são ajustadas manualmente.' : session.mode === 'train' ? `Você joga com as ${names[session.settings.userColor].toLowerCase()}.` : 'As pretas sempre começam.';
  $('#rule-name').textContent = p.blocked === 'pass' ? 'Hipótese de passagem' : 'Regra por contagem';
  boardHint();
  $('#edit-position').disabled = !!draft;
  renderBoard();
  renderReserves();
  renderHistory();
  renderAnalysis();
  if (focused && document.activeElement?.id !== focused) document.getElementById(focused)?.focus({ preventScroll: true });
}

board.addEventListener('click', event => {
  const cell = Number(event.target.closest('[data-cell]')?.dataset.cell);
  if (!cell || busy) return;
  if (draft) paintCell(cell);
  else performMove({ cell, size: selectedSize });
});
board.addEventListener('keydown', event => {
  const active = event.target.closest('[data-cell]');
  if (!active) return;
  const index = Number(active.dataset.cell) - 1;
  const offset = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -3, ArrowDown: 3 }[event.key];
  if (offset === undefined) return;
  event.preventDefault();
  let next = index + offset;
  while (next >= 0 && next < 9) {
    if (!board.children[next].disabled) { board.children[next].focus(); return; }
    next += offset;
  }
});

document.addEventListener('click', event => {
  const colorChoice = event.target.closest('[data-user-color]');
  if (colorChoice) { selectUserColor(colorChoice.dataset.userColor); return; }
  const stock = event.target.closest('.stock-button');
  if (stock && !stock.disabled) {
    if (draft) paint = { color: stock.dataset.color, size: Number(stock.dataset.size) };
    else selectedSize = Number(stock.dataset.size);
    render();
    return;
  }
  const move = event.target.closest('[data-move-cell]');
  if (move && !move.disabled) { performMove({ cell: Number(move.dataset.moveCell), size: Number(move.dataset.moveSize) }); return; }
  const history = event.target.closest('[data-history]');
  if (history && !history.disabled) { goTo(Number(history.dataset.history)); return; }
  const mode = event.target.closest('[data-mode]');
  if (mode && mode.dataset.mode !== session.mode) {
    cancelWork();
    draft = null;
    session.mode = mode.dataset.mode;
    persist();
    refresh();
    return;
  }
  const close = event.target.closest('[data-close]');
  if (close) document.getElementById(close.dataset.close).close();
});

document.addEventListener('change', event => {
  if (!draft || busy) return;
  const countColor = event.target.dataset.countColor;
  if (countColor) {
    const size = Number(event.target.dataset.countSize);
    const n = Number(event.target.value);
    const count = Math.max(0, Math.min(size === 3 ? 2 : 3, Number.isFinite(n) ? Math.trunc(n) : 0));
    draft.reserves[countColor][size - 1] = count;
    event.target.value = count;
    const stock = document.getElementById(`${countColor}-size-${size}`);
    stock.querySelector('.stock-count').textContent = count;
    stock.setAttribute('aria-label', `Selecionar ${sizes[size].toLowerCase()} ${singular[countColor]}, ${count} na reserva`);
    error = '';
    $('#analysis .inline-error')?.remove();
  } else if (event.target.id === 'edit-turn') {
    draft.turn = event.target.value;
    error = '';
    render();
  }
});

$('#analysis').addEventListener('click', event => {
  const id = event.target.closest('button')?.id;
  if (id === 'apply-best') performMove(analysis.moves[0]);
  else if (id === 'retry-analysis') refresh();
  else if (id === 'fix-position') enterEditor();
  else if (id === 'pass-turn') passTurn();
  else if (id === 'erase-piece') { paint = null; render(); }
  else if (id === 'example-position') {
    draft = { board: [0,0,0,2,5,0,0,0,4], reserves: { white: [3,2,2], purple: [2,2,2] }, turn: 'white', blocked: session.settings.blocked };
    paint = { color: 'white', size: 3 };
    error = '';
    render();
  } else if (id === 'save-position') refresh({ saveDraft: true });
  else if (id === 'cancel-edit') cancelEditor();
  else if (id === 'restart-game') openSetup();
});

$('#edit-position').addEventListener('click', enterEditor);
$('#undo').addEventListener('click', () => goTo(undoIndex(session)));
$('#redo').addEventListener('click', () => goTo(redoIndex(session)));

function openSetup() {
  cancelDrag();
  clearTimeout(computerTimer);
  const form = $('#setup-form');
  for (const key of ['userColor', 'blocked']) form.elements[key].value = session.settings[key];
  $('#setup-dialog').showModal();
}
$('#new-game').addEventListener('click', openSetup);
$('#rules-button').addEventListener('click', () => { cancelDrag(); clearTimeout(computerTimer); $('#rules-dialog').showModal(); });
document.querySelectorAll('dialog').forEach(dialog => {
  dialog.addEventListener('close', scheduleComputer);
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
  });
});
$('#setup-form').addEventListener('submit', event => {
  event.preventDefault();
  cancelWork();
  const form = event.currentTarget;
  session = newSession({ userColor: form.elements.userColor.value, blocked: form.elements.blocked.value }, session.mode);
  draft = null;
  selectedSize = 2;
  lastCell = null;
  analysis = null;
  $('#setup-dialog').close();
  persist();
  refresh();
});

persist();
render();
refresh();
