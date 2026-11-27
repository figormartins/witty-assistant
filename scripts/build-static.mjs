import { cp, mkdir, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url);
const dist = new URL('dist/', root);
await rm(dist, { recursive: true, force: true });
await mkdir(new URL('engine/', dist), { recursive: true });
for (const file of ['index.html', 'app.js', 'game.mjs', 'styles.css', 'analysis-policy.mjs', 'analyzer-client.mjs', 'analyzer.worker.mjs', 'assets']) {
  await cp(new URL(`web/${file}`, root), new URL(file, dist), { recursive: true });
}
await writeFile(new URL('.nojekyll', dist), '');
console.log(`Interface estática preparada em ${fileURLToPath(dist)}`);
