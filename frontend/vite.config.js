import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    proxy: {
      // /api වලින් යන requests backend එකට (5000) යවන්න
      '/api': {
        target: 'http://localhost:5000',
        changeOrigin: true,
      },
      // Equipment images (uploads) වලටත් වැඩ කරන්න
      '/uploads': {
        target: 'http://localhost:5000',
        changeOrigin: true,
      },
    },
  },
})