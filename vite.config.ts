import path from "node:path"
import tailwindcss from "@tailwindcss/vite"
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import packageJson from './package.json' with { type: 'json' }

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "./src"),
    },
  },
  build: {
    rolldownOptions: {
      output: {
        entryFileNames: `v${packageJson.version}/[name].js`,
        chunkFileNames: `v${packageJson.version}/[name].js`,
        assetFileNames: `v${packageJson.version}/[name].[ext]`,
      },
    }
  }
})
