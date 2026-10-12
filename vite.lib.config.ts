import path from "node:path"
import { readFileSync } from "node:fs"
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import dts from 'vite-plugin-dts'

// npm package build: React components for host apps (see src/index.ts).
// Dependencies stay external so the host's React, wagmi and react-query are used.
export default defineConfig({
  plugins: [
    react(),
    dts({ tsconfigPath: "./tsconfig.app.json", include: ["src"], exclude: ["src/main.tsx", "src/dev", "src/components/Web3Provider.tsx", "src/embeds/ConnectButton.tsx"] }),
    {
      name: "emit-theme-css",
      generateBundle() {
        this.emitFile({
          type: "asset",
          fileName: "theme.css",
          source: readFileSync("src/theme.css", "utf8"),
        })
      },
    },
  ],
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "./src"),
    },
  },
  build: {
    outDir: "dist-lib",
    copyPublicDir: false,
    minify: false,
    sourcemap: true,
    lib: {
      entry: "src/index.ts",
      formats: ["es"],
      fileName: "index",
    },
    rolldownOptions: {
      external: (id) => !id.startsWith(".") && !id.startsWith("@/") && !path.isAbsolute(id),
      output: {
        // Next.js app router: the components use hooks, so the bundle is client only
        banner: '"use client";',
      },
    },
  },
})
