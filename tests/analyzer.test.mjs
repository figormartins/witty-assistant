import test from 'node:test';
import assert from 'node:assert/strict';
import { createBrowserAnalyzer } from '../web/analyzer-client.mjs';

function harness(options = {}) {
  const workers = [];
  const analyze = createBrowserAnalyzer({ ...options, workerFactory: () => {
    const worker = { sent: [], terminated: false,
      postMessage(message) { this.sent.push(message); },
      terminate() { this.terminated = true; },
      emit(data) { this.onmessage({ data }); },
    };
    workers.push(worker);
    return worker;
  } });
  return { analyze, workers };
}

test('browser analyzer waits for readiness, snapshots the position, and ignores stale result IDs', async () => {
  const { analyze, workers } = harness();
  const position = { board: [0] };
  const pending = analyze(position);
  position.board[0] = 6;
  const worker = workers[0];
  assert.equal(worker.sent.length, 0);
  worker.emit({ type: 'ready' });
  assert.deepEqual(worker.sent[0].position.board, [0]);
  worker.emit({ id: 999, result: 'stale' });
  worker.emit({ id: worker.sent[0].id, result: 'current' });
  assert.equal(await pending, 'current');
});

test('aborting terminates the active worker; the next request starts a fresh worker', async () => {
  const { analyze, workers } = harness();
  const controller = new AbortController();
  const first = analyze({}, { signal: controller.signal });
  controller.abort();
  await assert.rejects(first, { name: 'AbortError' });
  assert.equal(workers[0].terminated, true);
  const second = analyze({});
  workers[0].emit({ type: 'ready' });
  assert.equal(workers[0].sent.length, 0);
  workers[1].emit({ type: 'ready' });
  workers[1].emit({ id: workers[1].sent[0].id, result: 'fresh' });
  assert.equal(await second, 'fresh');
});

test('abort after completion leaves the idle worker reusable', async () => {
  const { analyze, workers } = harness();
  const controller = new AbortController();
  const first = analyze({}, { signal: controller.signal });
  workers[0].emit({ type: 'ready' });
  workers[0].emit({ id: 1, result: 1 });
  assert.equal(await first, 1);
  controller.abort();
  const second = analyze({});
  assert.equal(workers.length, 1);
  assert.equal(workers[0].terminated, false);
  workers[0].emit({ id: 2, result: 2 });
  assert.equal(await second, 2);
});

test('already aborted signals never create a worker', async () => {
  const { analyze, workers } = harness();
  await assert.rejects(analyze({}, { signal: AbortSignal.abort() }), { name: 'AbortError' });
  assert.equal(workers.length, 0);
});

test('a load failure permits retry with a new worker', async () => {
  const { analyze, workers } = harness();
  const first = analyze({});
  workers[0].emit({ type: 'load-error' });
  await assert.rejects(first, /carregar o motor/);
  const second = analyze({});
  workers[1].emit({ type: 'ready' });
  workers[1].emit({ id: 2, result: 'recovered' });
  assert.equal(await second, 'recovered');
});

test('an analysis timeout terminates computation and supports retry', async () => {
  const { analyze, workers } = harness({ analysisTimeoutMs: 10 });
  const first = analyze({});
  workers[0].emit({ type: 'ready' });
  await assert.rejects(first, /análise demorou/);
  assert.equal(workers[0].terminated, true);
  const second = analyze({});
  workers[1].emit({ type: 'ready' });
  workers[1].emit({ id: 2, result: 'recovered' });
  assert.equal(await second, 'recovered');
});

test('a startup timeout and worker crash provide recoverable errors', async () => {
  const { analyze, workers } = harness({ startupTimeoutMs: 10 });
  await assert.rejects(analyze({}), /carregamento do motor demorou/);
  const second = analyze({});
  workers[1].onerror({ preventDefault() {} });
  await assert.rejects(second, /motor do navegador foi interrompido/);
  assert.equal(workers[1].terminated, true);
});

test('invalid positions reject without discarding an initialized worker', async () => {
  const { analyze, workers } = harness();
  const first = analyze({});
  workers[0].emit({ type: 'ready' });
  workers[0].emit({ id: 1, error: 'Confira as reservas.' });
  await assert.rejects(first, /reservas/);
  const second = analyze({});
  workers[0].emit({ id: 2, result: 'valid' });
  assert.equal(await second, 'valid');
  assert.equal(workers.length, 1);
});
