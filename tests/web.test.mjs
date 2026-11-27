import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { createApp, normalize } from '../server.mjs';

const run = promisify(execFile);
const solver = fileURLToPath(new URL('../build/witty_solver', import.meta.url));
const initial = (turn = 'purple') => ({ board: Array(9).fill(0), reserves: { white: [3,3,2], purple: [3,3,2] }, turn, blocked: 'count' });
let app, base;
before(async () => {
  app = createApp();
  app.listen(0, '127.0.0.1');
  await once(app, 'listening');
  base = `http://127.0.0.1:${app.address().port}`;
});
after(async () => { app.closeAllConnections(); await new Promise(resolve => app.close(resolve)); });

async function analyze(position) {
  const response = await fetch(base + '/api/analyze', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(position) });
  return { status: response.status, body: await response.json() };
}

test('initial position lists all 26 legal actions, sorted with medium in house 1 first', async () => {
  const { status, body } = await analyze(initial());
  assert.equal(status, 200);
  assert.equal(body.actorValue, 1);
  assert.equal(body.moves.length, 26);
  assert.equal(body.moves.some(m => m.cell === 5 && m.size === 3), false);
  assert.deepEqual(body.moves[0], { cell: 1, size: 2, actorValue: 1 });
});

test('fixed colors are normalized only for the actor, without changing house numbers', async () => {
  const white = initial('white');
  white.board[4] = 5;
  white.reserves.purple = [3,2,2];
  assert.deepEqual(normalize(white), ['000050000', '332', '322', 'count']);
  const first = await analyze(white);
  const second = await analyze(structuredClone(white));
  assert.equal(first.body.actorValue, 1);
  assert.ok(first.body.moves.some(m => m.cell === 5 && m.size === 3 && m.actorValue === 1));
  assert.deepEqual(second.body.moves, first.body.moves);
  assert.equal(second.body.cached, true);
  const asymmetric = { board: [0,0,0,2,5,0,0,0,4], reserves: { white: [3,2,2], purple: [2,2,2] }, turn: 'white', blocked: 'count' };
  const blackTurn = { board: [0,0,0,2,5,0,0,0,2], reserves: { white: [3,1,2], purple: [2,2,2] }, turn: 'purple', blocked: 'count' };
  assert.deepEqual(normalize(blackTurn), ['000520005', '222', '312', 'count']);
  const a = await analyze(asymmetric);
  const b = await analyze(blackTurn);
  assert.equal(a.status, 200);
  assert.equal(b.status, 200);
  assert.ok(a.body.moves.some(m => m.cell === 9 && m.size === 2 && m.actorValue === 1));
  assert.ok(b.body.moves.some(m => m.cell === 9 && m.size === 3));
  const expected = JSON.parse((await run(solver, ['position', '000520005', '222', '312', '--json'])).stdout);
  assert.deepEqual([...b.body.moves].sort((x,y) => x.cell-y.cell || x.size-y.size), expected.moves.sort((x,y) => x.cell-y.cell || x.size-y.size));
});

test('finished count position reports the black actor result after all sixteen placements', async () => {
  const p = { board: [...'256633415'].map(Number), reserves: { white: [0,0,0], purple: [0,0,0] }, turn: 'purple', blocked: 'count' };
  const a = await analyze(p);
  assert.equal(a.body.actorValue, 1);
  assert.equal(a.body.terminal, true);
  assert.equal(a.body.reason, 'count');
  assert.deepEqual(a.body.moves, []);
  assert.equal((await analyze({ ...p, turn: 'white' })).status, 422);
});

test('blocked profiles stay separate in the cache and expose passes', async () => {
  const p = { board: [...'362265521'].map(Number), reserves: { white: [2,0,1], purple: [3,0,0] }, turn: 'purple', blocked: 'count' };
  assert.equal((await analyze(p)).body.terminal, true);
  const pass = await analyze({ ...p, blocked: 'pass' });
  assert.equal(pass.body.terminal, false);
  assert.equal(pass.body.forcedPass, true);
  assert.equal(pass.body.cached, false);
  assert.deepEqual(pass.body.moves, []);
});

test('invalid stocks and structurally impossible positions are rejected in Portuguese', async () => {
  const p = initial();
  p.board[0] = 3;
  const result = await analyze(p);
  assert.equal(result.status, 422);
  assert.match(result.body.error, /reserva|estoque/i);
  assert.equal((await analyze({ ...initial(), turn: 'invalid' })).status, 422);
  assert.equal((await analyze({ ...initial(), board: [0] })).status, 422);
  assert.equal((await analyze({ ...initial(), reserves: { white: [3,3,3], purple: [3,3,2] } })).status, 422);
});

test('white openings and count-profile turns inconsistent with black starting are rejected', async () => {
  for (const blocked of ['count', 'pass']) {
    const result = await analyze({ ...initial('white'), blocked });
    assert.equal(result.status, 422);
    assert.match(result.body.error, /pretas sempre começam/);
    assert.equal((await analyze({ ...initial(), blocked })).status, 200);
  }
  const p = initial();
  p.board[0] = 5;
  p.reserves.purple = [3,2,2];
  assert.equal((await analyze(p)).status, 422);
  assert.equal((await analyze({ ...p, turn: 'white' })).status, 200);
  const afterPass = { board: [...'362265521'].map(Number), reserves: { white: [2,0,1], purple: [3,0,0] }, turn: 'white', blocked: 'pass' };
  assert.equal((await analyze(afterPass)).status, 200);
});

test('malformed requests fail without exposing files outside the interface', async () => {
  const response = await fetch(base + '/api/analyze', { method: 'POST', body: '{' });
  assert.equal(response.status, 422);
  assert.equal((await fetch(base + '/server.mjs')).status, 404);
  assert.equal((await fetch(base + '/src/witty_solver.cpp')).status, 404);
  const page = await fetch(base);
  assert.equal(page.status, 200);
  assert.match(await page.text(), /Witty Assistant/);
  assert.equal((await fetch(base + '/assets/white.svg')).status, 200);
});

test('optional JSON preserves every result and action of the text CLI', async () => {
  for (const args of [
    ['000000000','332','332'], ['000250004','322','222'], ['256633415','000','000'],
  ]) {
    const text = (await run(solver, ['position', ...args])).stdout;
    const json = JSON.parse((await run(solver, ['position', ...args, '--json'])).stdout);
    assert.equal(json.actorValue, Number(text.match(/position value (-?\d)/)[1]));
    const choices = [...text.matchAll(/cell (\d+) size (\d+) value (-?\d)/g)].map(m => ({ cell: +m[1], size: +m[2], actorValue: +m[3] }));
    assert.deepEqual(json.moves, choices);
    assert.equal(json.terminal, text.includes('terminal yes'));
  }
});

test('JSON errors remain valid JSON including quoted and multiline arguments', async () => {
  try {
    await run(solver, ['position', '0', '332', '332', '--json', '--bad="quoted\nargument']);
    assert.fail('Expected an invalid argument');
  } catch (error) {
    assert.equal(error.code, 2);
    const parsed = JSON.parse(error.stdout);
    assert.equal(parsed.error.code, 'INVALID_POSITION');
    assert.match(parsed.error.message, /quoted\nargument/);
  }
});
