import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    // ===== DEV API PROXY =====
    // Forwards backend-bound requests from the Vite dev server (5173) to the
    // Express API (5000), so the frontend can call "/api/..." without CORS
    // issues or hardcoding absolute URLs during local development.
    proxy: {
      '/api': {
        target: 'http://localhost:5000',
        changeOrigin: true,
      },
      // Equipment images and other uploaded files are served by the backend too
      '/uploads': {
        target: 'http://localhost:5000',
        changeOrigin: true,
      },
    },
  },
})