import http from 'node:http';
import { execFile } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import { promisify } from 'node:util';
import { STARTER } from './web/game.mjs';

const execute = promisify(execFile);
const root = path.dirname(fileURLToPath(import.meta.url));
const solver = path.join(root, 'build/witty_solver');
const maximum = [3, 3, 2];
const files = new Map([
  ['/', ['web/index.html', 'text/html; charset=utf-8']],
  ['/app.js', ['web/app.js', 'text/javascript; charset=utf-8']],
  ['/game.mjs', ['web/game.mjs', 'text/javascript; charset=utf-8']],
  ['/styles.css', ['web/styles.css', 'text/css; charset=utf-8']],
  ['/assets/white.svg', ['web/assets/white.svg', 'image/svg+xml']],
  ['/assets/purple.svg', ['web/assets/purple.svg', 'image/svg+xml']],
]);

class InputError extends Error {}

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

function translate(message = '') {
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

export function createAnalyzer() {
  const cache = new Map();
  const pending = new Map();
  return async function analyze(position) {
    const args = normalize(position);
    const key = args.join(':');
    if (cache.has(key)) {
      const result = cache.get(key);
      cache.delete(key);
      cache.set(key, result);
      return { ...result, cached: true };
    }
    if (pending.has(key)) return pending.get(key);
    const job = (async () => {
      const start = performance.now();
      let stdout;
      try {
        ({ stdout } = await execute(solver, ['position', ...args.slice(0, 3), `--blocked=${args[3]}`, '--json'], {
          timeout: 5000, maxBuffer: 256 * 1024,
        }));
      } catch (error) {
        if (error.code === 2) {
          let message;
          try { message = JSON.parse(error.stdout).error.message; } catch { /* Generic explanation below. */ }
          throw new InputError(translate(message));
        }
        if (error.code === 'ENOENT') throw new Error('O motor ainda não foi compilado. Inicie a interface com make web.');
        throw new Error('A análise não terminou. Tente novamente.');
      }
      const result = JSON.parse(stdout);
      result.moves.sort((a, b) => b.actorValue - a.actorValue || a.size - b.size || a.cell - b.cell);
      const response = { ...result, elapsedMs: Math.round(performance.now() - start), cached: false };
      cache.set(key, response);
      if (cache.size > 256) cache.delete(cache.keys().next().value);
      return response;
    })();
    pending.set(key, job);
    try { return await job; } finally { pending.delete(key); }
  };
}

function json(response, status, body) {
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  response.end(JSON.stringify(body));
}

async function readBody(request) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > 16384) throw new InputError('A posição enviada é muito grande.');
    chunks.push(chunk);
  }
  try { return JSON.parse(Buffer.concat(chunks).toString()); }
  catch { throw new InputError('Envie uma posição válida.'); }
}

export function createApp() {
  const analyze = createAnalyzer();
  return http.createServer(async (request, response) => {
    try {
      const url = new URL(request.url, 'http://127.0.0.1');
      if (request.method === 'POST' && url.pathname === '/api/analyze') {
        json(response, 200, await analyze(await readBody(request)));
        return;
      }
      const file = files.get(url.pathname);
      if (request.method !== 'GET' || !file) { json(response, 404, { error: 'Página não encontrada.' }); return; }
      const content = await readFile(path.join(root, file[0]));
      response.writeHead(200, { 'Content-Type': file[1], 'Cache-Control': 'no-cache' });
      response.end(content);
    } catch (error) {
      json(response, error instanceof InputError ? 422 : 500, { error: error.message });
    }
  });
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  const port = Number(process.env.PORT ?? 3000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    console.error('PORT precisa ser um número entre 1 e 65535.');
    process.exitCode = 1;
  } else {
    const app = createApp();
    app.on('error', error => {
      console.error(error.code === 'EADDRINUSE' ? `A porta ${port} está ocupada. Use PORT=3001 make web.` : error.message);
      process.exitCode = 1;
    });
    app.listen(port, '127.0.0.1', () => console.log(`Witty Assistant: http://127.0.0.1:${port}`));
    process.once('SIGINT', () => app.close());
    process.once('SIGTERM', () => app.close());
  }
}
