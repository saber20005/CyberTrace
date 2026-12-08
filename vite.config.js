import { rm } from 'node:fs/promises'
import { resolve } from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    {
      name: 'strip-experience-git-metadata',
      apply: 'build',
      async writeBundle({ dir }) {
        await rm(resolve(dir, 'experience/.git'), { force: true })
      },
    },
  ],
})
