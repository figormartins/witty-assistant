import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import createSolver from '../dist/engine/solver.mjs';
import { normalize, orderAnalysis } from '../web/analysis-policy.mjs';

const run = promisify(execFile);
const module = await createSolver();
const raw = (board, own, other, blocked = 'count') => JSON.parse(module.ccall('analyze_position', 'string',
  ['string', 'string', 'string', 'number'], [board, own, other, Number(blocked === 'pass')]));
async function native(board, own, other, blocked = 'count') {
  return JSON.parse((await run('./build/witty_solver', ['position', board, own, other, `--blocked=${blocked}`, '--json'])).stdout);
}
const comparable = result => orderAnalysis(structuredClone(result));

test('Wasm and native results and every action match for openings, captures, terminal states and both blocked profiles', async () => {
  for (const args of [
    ['000000000', '332', '332'], ['000000000', '332', '332', 'pass'],
    ['000250004', '322', '222'], ['256633415', '000', '000'], ['036653152', '000', '000'],
    ['635532254', '300', '201'], ['635532254', '300', '201', 'pass'],
  ]) assert.deepEqual(comparable(raw(...args)), comparable(await native(...args)));
});

test('fixed black and white positions normalize identically before calling Wasm', async () => {
  const fixtures = [
    { board: Array(9).fill(0), reserves: { white: [3,3,2], purple: [3,3,2] }, turn: 'purple', blocked: 'count' },
    { board: [0,0,0,2,5,0,0,0,4], reserves: { white: [3,2,2], purple: [2,2,2] }, turn: 'white', blocked: 'count' },
  ];
  for (const position of fixtures) {
    const args = normalize(position);
    assert.deepEqual(comparable(raw(...args)), comparable(await native(...args)));
  }
});

test('sequential reuse resets profile and search state, including after invalid input', () => {
  const before = raw('635532254', '300', '201');
  assert.equal(before.terminal, true);
  assert.equal(raw('635532254', '300', '201', 'pass').forcedPass, true);
  assert.equal(raw('0', '332', '332').error.code, 'INVALID_POSITION');
  assert.equal(raw('036653152', '000', '000').actorValue, 0);
  assert.deepEqual(raw('635532254', '300', '201'), before);
  assert.throws(() => orderAnalysis(raw('300000000', '332', '332')), /reserva/);
});

test('all actions of deterministic reachable positions match native evaluation', async t => {
  let seed = 42, comparisons = 0;
  for (let game = 0; game < 8; game++) {
    let board = Array(9).fill(0), own = [3,3,2], other = [3,3,2];
    for (let ply = 0; ply < 16; ply++) {
      const args = [board.join(''), own.join(''), other.join('')];
      const result = raw(...args);
      assert.ok(!result.error);
      if (ply >= 3) {
        assert.deepEqual(comparable(result), comparable(await native(...args)));
        comparisons++;
      }
      if (result.terminal) break;
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const move = result.moves[seed % result.moves.length];
      board[move.cell - 1] = move.size;
      own[move.size - 1]--;
      board = board.map(v => v === 0 ? 0 : v <= 3 ? v + 3 : v - 3);
      [own, other] = [other, own];
    }
  }
  assert.ok(comparisons >= 24);
  t.diagnostic(`${comparisons} reachable positions compared, including every legal action.`);
});
