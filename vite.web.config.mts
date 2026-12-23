// Browser-only preview of the renderer (in-memory API, no Electron). `npm run dev:web`
import { resolve } from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

const root = import.meta.dirname
export default defineConfig({
  root: resolve(root, 'src/renderer'),
  resolve: { alias: { '@shared': resolve(root, 'src/shared'), '@': resolve(root, 'src/renderer/src') } },
  plugins: [react(), tailwindcss()],
  server: { port: 5287, strictPort: true }
})
