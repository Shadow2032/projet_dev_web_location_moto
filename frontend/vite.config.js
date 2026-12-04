import path from 'node:path'
import process from 'node:process'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    // Alias "@" = dossier src : import { Button } from "@/components/ui/button"
    // (convention exigée par shadcn/ui)
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
  },
  server: {
    watch: {
      // Dans Docker sous Windows, les modifications de fichiers ne sont pas signalées au conteneur :
      // Vite vérifie alors les fichiers à intervalle régulier (variable définie dans compose.yml).
      usePolling: process.env.WATCH_POLLING === 'true',
    },
  },
})
