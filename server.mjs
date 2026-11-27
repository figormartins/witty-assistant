import http from 'node:http';
import { execFile } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import { promisify } from 'node:util';
import { InputError, normalize, translate, orderAnalysis } from './web/analysis-policy.mjs';
export { normalize } from './web/analysis-policy.mjs';

const execute = promisify(execFile);
const root = path.dirname(fileURLToPath(import.meta.url));
const solver = path.join(root, 'build/witty_solver');
const files = new Map([
  ['/', ['web/index.html', 'text/html; charset=utf-8']],
  ['/app.js', ['web/app.js', 'text/javascript; charset=utf-8']],
  ['/game.mjs', ['web/game.mjs', 'text/javascript; charset=utf-8']],
  ['/analyzer-client.mjs', ['web/native-client.mjs', 'text/javascript; charset=utf-8']],
  ['/styles.css', ['web/styles.css', 'text/css; charset=utf-8']],
  ['/assets/white.svg', ['web/assets/white.svg', 'image/svg+xml']],
  ['/assets/purple.svg', ['web/assets/purple.svg', 'image/svg+xml']],
]);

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
      const result = orderAnalysis(JSON.parse(stdout));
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
