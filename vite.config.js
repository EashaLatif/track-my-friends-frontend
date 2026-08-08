import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// ✅ Change 44300 to your actual backend port
const BACKEND_PORT = 44344

export default defineConfig({
  plugins: [react()],
  server: {
    host: true,
    proxy: {
      '/api': {
        target: `https://localhost:${BACKEND_PORT}`,
        changeOrigin: true,
        secure: false,
      },
      '/Uploads': {        // ← add this block
      target: `https://localhost:${BACKEND_PORT}`,
      changeOrigin: true,
      secure: false,
    },
  },
}})