import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react-swc'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const apiTarget = env.VITE_API_TARGET || env.VITE_API_URL

  return {
    plugins: [
      tailwindcss(),
      react()
    ],
    preview: {
      allowedHosts: true
    },
    server: {
      proxy: {
        '/api': {
          target: apiTarget,
          changeOrigin: true,
          secure: false,
          rewrite: (path) => path.replace(/^\/api/, '')
        }
      }
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks: (id) => {
            if (!id.includes('node_modules')) return undefined

            if (id.includes('react-router-dom')) return 'router'
            if (id.includes('react-dom') || id.includes('react')) return 'react'
            if (id.includes('recharts')) return 'charts'
            if (id.includes('animejs')) return 'animations'

            return 'vendor'
          }
        }
      }
    }
  }
})
