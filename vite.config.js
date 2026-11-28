import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// El navegador llama a /api/... y Vite lo reenvía a FastAPI (uvicorn en el puerto 8000).
// Así no hay problemas de CORS mientras desarrollan.
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': {
        target: 'http://localhost:8000',
        changeOrigin: true,
        // Las rutas de FastAPI no llevan prefijo /api (/puzzles, /rankings).
        rewrite: (path) => path.replace(/^\/api/, ''),
      },
    },
  },
});
