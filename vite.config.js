import { rm } from 'node:fs/promises'
import { resolve } from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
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
