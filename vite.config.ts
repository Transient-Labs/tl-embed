import path from "node:path"
import tailwindcss from "@tailwindcss/vite"
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
// The web component bundle lands in dist/cdn/ and ships in the npm package,
// which npm CDNs (jsDelivr, unpkg) serve at a versioned URL.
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
