import { rm } from 'node:fs/promises'
import { resolve } from 'node:path'
import { gzipSync } from 'node:zlib'
import { Buffer } from 'node:buffer'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    {
      name: 'report-initial-js-cost',
      apply: 'build',
      generateBundle(_options, bundle) {
        const seen = new Set();
        const visit = name => {
          const chunk = bundle[name];
          if (seen.has(name) || chunk?.type !== 'chunk') return;
          seen.add(name);
          for (const dependency of chunk.imports) visit(dependency);
        };
        for (const chunk of Object.values(bundle)) if (chunk.type === 'chunk' && chunk.isEntry) visit(chunk.fileName);
        const files = [...seen].sort().map(name => ({
          name,
          bytes: Buffer.byteLength(bundle[name].code),
          gzipBytes: gzipSync(bundle[name].code).length,
          firestore: Object.keys(bundle[name].modules).some(id => id.replaceAll('\\', '/').includes('/@firebase/firestore/')),
        }));
        this.info('[initial-js-cost] ' + JSON.stringify({ files, bytes: files.reduce((n, f) => n + f.bytes, 0), gzipBytes: files.reduce((n, f) => n + f.gzipBytes, 0) }));
        if (files.some(file => file.firestore)) this.error('Firestore must stay outside the static startup graph');
      },
    },
    {
      name: 'strip-experience-development-metadata',
      apply: 'build',
      async writeBundle({ dir }) {
        for (const path of ['.git', '.agents', '.specify', '.codex', 'specs', 'docs/engineering', 'AGENTS.md']) {
          await rm(resolve(dir, 'experience', path), { force: true, recursive: true })
        }
      },
    },
  ],
})
