import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  optimizeDeps: { exclude: ['@duckdb/duckdb-wasm'] },
  plugins: [react()],
  // Production build: no source maps, no comments, no debug logging left in the shipped code.
  build: { sourcemap: false },
  esbuild: { legalComments: 'none', drop: ['debugger'], pure: ['console.log', 'console.debug'] },
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: process.env.VITE_API_URL || 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
      '/auth': {
        target: process.env.VITE_AUTH_URL || 'http://localhost:4000',
        changeOrigin: true,
      },
    },
  },
})
