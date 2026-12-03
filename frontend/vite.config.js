import path from 'node:path'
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
})
