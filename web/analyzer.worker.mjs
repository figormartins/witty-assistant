import createSolver from './engine/solver.mjs';
import { normalize, orderAnalysis } from './analysis-policy.mjs';

const cache = new Map();
const engine = createSolver();
engine.then(() => self.postMessage({ type: 'ready' }), () => self.postMessage({ type: 'load-error' }));

self.onmessage = async ({ data: { id, position } }) => {
  try {
    const args = normalize(position);
    const key = args.join(':');
    if (cache.has(key)) {
      const result = cache.get(key);
      cache.delete(key);
      cache.set(key, result);
      self.postMessage({ id, result: { ...result, cached: true } });
      return;
    }
    const module = await engine;
    const start = performance.now();
    const json = module.ccall('analyze_position', 'string', ['string', 'string', 'string', 'number'],
      [...args.slice(0, 3), Number(args[3] === 'pass')]);
    const result = { ...orderAnalysis(JSON.parse(json)), elapsedMs: Math.round(performance.now() - start), cached: false };
    cache.set(key, result);
    if (cache.size > 256) cache.delete(cache.keys().next().value);
    self.postMessage({ id, result });
  } catch (error) {
    self.postMessage({ id, error: error.message || 'Não foi possível analisar a posição.' });
  }
};
