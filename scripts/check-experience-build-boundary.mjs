import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve('dist/experience');
for (const path of ['.git', '.agents', '.specify', '.codex', 'specs', 'docs/engineering', 'AGENTS.md']) {
  assert.equal(existsSync(resolve(root, path)), false, 'Development metadata in built PWA: ' + path);
}
for (const path of ['index.html', 'manifest.webmanifest', 'sw.mjs', 'offline.html']) {
  assert.equal(existsSync(resolve(root, path)), true, 'Missing public PWA asset: ' + path);
}
console.log('PWA build boundary verified: public assets preserved, development metadata excluded.');
