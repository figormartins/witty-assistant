export const analysisLabel = 'Análise no navegador · sem conexão com o jogo';

const abortError = () => new DOMException('Análise cancelada.', 'AbortError');

export function createBrowserAnalyzer({
  workerFactory = () => new Worker(new URL('./analyzer.worker.mjs', import.meta.url), { type: 'module' }),
  startupTimeoutMs = 30000,
  analysisTimeoutMs = 15000,
} = {}) {
  let worker, ready = false, active, nextId = 0;

  function finish(error, result) {
    if (!active) return;
    const job = active;
    active = null;
    clearTimeout(job.timer);
    job.signal?.removeEventListener('abort', job.abort);
    if (error) job.reject(error);
    else job.resolve(result);
  }

  function stop(error) {
    worker?.terminate();
    worker = undefined;
    ready = false;
    finish(error);
  }

  function send() {
    if (!active) return;
    clearTimeout(active.timer);
    active.timer = setTimeout(() => stop(new Error('A análise demorou demais. Tente novamente.')), analysisTimeoutMs);
    worker.postMessage({ id: active.id, position: active.position });
  }

  function start() {
    const instance = workerFactory();
    worker = instance;
    instance.onmessage = ({ data }) => {
      if (worker !== instance) return;
      if (data.type === 'ready') { ready = true; send(); return; }
      if (data.type === 'load-error') {
        stop(new Error('Não foi possível carregar o motor. Confira sua conexão e tente novamente.'));
        return;
      }
      if (!active || data.id !== active.id) return;
      if (data.error) finish(new Error(data.error));
      else finish(null, data.result);
    };
    instance.onerror = event => {
      if (worker !== instance) return;
      event.preventDefault?.();
      stop(new Error('O motor do navegador foi interrompido. Tente novamente.'));
    };
  }

  return function analyze(position, { signal } = {}) {
    if (signal?.aborted) return Promise.reject(abortError());
    if (active) stop(abortError());
    return new Promise((resolve, reject) => {
      active = { id: ++nextId, position: structuredClone(position), signal, resolve, reject };
      active.abort = () => stop(abortError());
      signal?.addEventListener('abort', active.abort, { once: true });
      active.timer = setTimeout(() => stop(new Error('O carregamento do motor demorou demais. Confira sua conexão e tente novamente.')), startupTimeoutMs);
      try {
        if (!worker) start();
        if (ready) send();
      } catch {
        stop(new Error('Não foi possível iniciar o motor neste navegador. Atualize o navegador e tente novamente.'));
      }
    });
  };
}

export const analyze = createBrowserAnalyzer();
