import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

const apiProxy = {
  '/api': {
    target: 'http://localhost:8080',
    changeOrigin: true,
    secure: false,
  },
}

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    // For development: proxy API calls directly to Spring Boot
    proxy: apiProxy,
  },
  preview: {
    port: 4173,
    // `npm run preview` behaves like dev: /api/v1 is forwarded to Spring Boot,
    // so a production build works without setting VITE_API_URL.
    proxy: apiProxy,
  },
})
