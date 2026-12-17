import path from "node:path"
import tailwindcss from "@tailwindcss/vite"
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
// The web component bundle lands in dist/cdn/. It is uploaded to the CDN under
// embeds/v<version>/ (script/uploadBundle.js) and shipped in the npm package,
// where the version is already part of the URL.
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
        entryFileNames: `cdn/[name].js`,
        chunkFileNames: `cdn/[name].js`,
        assetFileNames: `cdn/[name].[ext]`,
      },
    }
  }
})
