import test from 'node:test';
import assert from 'node:assert/strict';
import { STARTER, newSession, current, append, applyMove, undoIndex, redoIndex, userValue, winningCells, validSession, changeUserColor, restoreSession } from '../web/game.mjs';

function move(session, cell, size) {
  const p = current(session);
  return append(session, applyMove(p, { cell, size }, [{ cell, size }]), { kind: 'move', actor: p.turn, cell, size });
}

test('captures consume only the acting reserve and history restores the covered piece', () => {
  let s = newSession();
  s = move(s, 1, 1);
  const before = structuredClone(current(s));
  s = move(s, 1, 2);
  assert.equal(current(s).board[0], 2);
  assert.deepEqual(current(s).reserves, { white: [3,2,2], purple: [2,3,2] });
  s.cursor = undoIndex(s);
  assert.deepEqual(current(s), before);
  s.cursor = redoIndex(s);
  assert.equal(current(s).board[0], 2);
});

test('a branch replaces only the future history', () => {
  let s = move(move(newSession(), 1, 2), 5, 2);
  s.cursor = 1;
  s = move(s, 9, 1);
  assert.equal(s.history.length, 3);
  assert.equal(current(s).board[4], 0);
  assert.equal(current(s).board[8], 1);
  assert.equal(redoIndex(s), s.cursor);
});

test('training undo groups a human decision with its AI response, even while response is pending', () => {
  let s = newSession({ userColor: 'purple' }, 'train');
  s = move(s, 1, 1);
  assert.equal(undoIndex(s), 0);
  s = move(s, 5, 1);
  s = move(s, 9, 1);
  assert.equal(undoIndex(s), 2);
  s = move(s, 2, 1);
  assert.equal(undoIndex(s), 2);
  s.cursor = 2;
  assert.equal(redoIndex(s), 4);
});

test('player 2 undo preserves the opening computer move', () => {
  let s = newSession({ userColor: 'white', first: 'white', blocked: 'count' }, 'train');
  s = move(s, 1, 2);
  assert.equal(undoIndex(s), 1);
  s = move(s, 5, 2);
  s = move(s, 9, 2);
  assert.equal(undoIndex(s), 1);
  s.cursor = 1;
  assert.equal(redoIndex(s), 3);
});

test('passes are part of history without becoming human decisions', () => {
  let s = move(newSession({ userColor: 'purple' }, 'train'), 1, 1);
  const p = structuredClone(current(s));
  p.turn = 'purple';
  s = append(s, p, { kind: 'pass', actor: 'white' });
  assert.equal(undoIndex(s), 0);
});

test('outcomes always refer to the selected user color', () => {
  assert.equal(userValue(1, { turn: 'purple' }, 'white'), -1);
  assert.equal(userValue(-1, { turn: 'purple' }, 'white'), 1);
  assert.equal(userValue(1, { turn: 'purple' }, 'purple'), 1);
  assert.equal(userValue(0, { turn: 'white' }, 'purple'), 0);
});

test('illegal actions cannot be applied even when a stock is selected', () => {
  const p = current(newSession());
  assert.throws(() => applyMove(p, { cell: 5, size: 3 }, [{ cell: 1, size: 2 }]), /legal/);
  assert.equal(p.board[4], 0);
});

test('winning highlights accept mixed sizes, rows and diagonals of either color', () => {
  assert.deepEqual(winningCells([1,2,3,0,0,0,0,0,0]), [0,1,2]);
  assert.deepEqual(winningCells([4,0,0,0,5,0,0,0,6]), [0,4,8]);
  assert.deepEqual(winningCells(Array(9).fill(0)), []);
});

test('storage restores complete sessions and rejects broken history', () => {
  const s = move(move(newSession(), 1, 1), 5, 1);
  const restored = JSON.parse(JSON.stringify(s));
  assert.equal(validSession(restored), true);
  assert.deepEqual(current(restored), current(s));
  restored.history[1].action = null;
  assert.equal(validSession(restored), false);
  assert.equal(validSession({ ...s, cursor: 500 }), false);
  assert.equal(validSession({ ...s, version: 99 }), false);
});

test('black always opens in both modes regardless of the selected user color or legacy first setting', () => {
  assert.equal(STARTER, 'purple');
  for (const mode of ['analyze', 'train']) for (const userColor of ['white', 'purple']) {
    const s = newSession({ userColor, first: 'white' }, mode);
    assert.equal(current(s).turn, 'purple');
    assert.equal(s.settings.first, 'purple');
    assert.equal(s.settings.userColor, userColor);
    assert.equal(validSession(s), true);
  }
});

test('changing the user color preserves the complete history, stocks, turn and cursor', () => {
  let s = move(move(newSession(), 1, 2), 5, 2);
  s.cursor = 1;
  const original = structuredClone(s);
  const changed = changeUserColor(s, 'purple');
  assert.deepEqual(changed.history, original.history);
  assert.equal(changed.cursor, original.cursor);
  assert.deepEqual(current(changed), current(original));
  assert.equal(changed.settings.userColor, 'purple');
  assert.equal(s.settings.userColor, 'white');
  assert.equal(userValue(1, current(changed), changed.settings.userColor), -userValue(1, current(s), s.settings.userColor));
  assert.throws(() => changeUserColor(s, 'invalid'), /cor/);
});

test('restoring an empty legacy session corrects its opening without mutating saved data', () => {
  const saved = newSession();
  saved.settings.first = 'white';
  saved.history[0].position.turn = 'white';
  const restored = restoreSession(saved);
  assert.equal(current(restored).turn, 'purple');
  assert.equal(restored.settings.first, 'purple');
  assert.equal(current(saved).turn, 'white');
});

test('restoring a played legacy session preserves every historical position, including future entries', () => {
  let saved = newSession();
  saved.history[0].position.turn = 'white';
  saved.settings.first = 'white';
  saved = move(move(saved, 1, 2), 5, 2);
  saved.cursor = 1;
  const restored = restoreSession(saved);
  assert.deepEqual(restored.history, saved.history);
  assert.equal(restored.cursor, saved.cursor);
  assert.equal(restored.settings.first, 'purple');
  assert.equal(restoreSession({}), null);
});
