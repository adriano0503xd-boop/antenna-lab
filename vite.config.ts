import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

/** Deja solo las fuentes WOFF2, que todos los navegadores actuales admiten. */
const woff2Only = (): Plugin => ({
  name: 'woff2-only', enforce: 'pre',
  transform(code, id) {
    if (/\.css($|\?)/.test(id) && code.includes('@font-face'))
      return code.replace(/,\s*url\([^)]*\.(?:woff|ttf)\)\s*format\(["']?(?:woff|truetype)["']?\)/g, '')
  },
})
export default defineConfig({
  base: './', // rutas relativas: funciona en la raíz de un dominio y en subcarpetas (GitHub Pages)
  plugins: [woff2Only(), react()],
  define: { global: 'globalThis' },
  build: { target: 'es2021', chunkSizeWarningLimit: 1600, assetsInlineLimit: 0 },
})
