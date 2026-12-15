import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Vite config for the Diwali Chittu frontend
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    strictPort: true,
    // Listen on the local network so the app can be opened on an Android phone on the same Wi-Fi
    host: true,
    // Forward /api calls to Spring Boot, so the browser never needs CORS during development
    proxy: {
      '/api': {
        target: 'http://localhost:8080',
        changeOrigin: true,
        // The browser sees one origin (port 5173). Dropping the Origin header stops Spring's CORS
        // check from rejecting phones on the Wi-Fi, whose origin is e.g. http://192.168.1.5:5173
        configure: (proxy) => {
          proxy.on('proxyReq', (proxyReq) => {
            proxyReq.removeHeader('origin')
          })
        },
      },
    },
  },
})
