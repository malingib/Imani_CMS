import path from 'path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ command }) => {
    return {
      plugins: [react()],
      resolve: {
        alias: {
          '@': path.resolve(__dirname, '.'),
        }
      },
      server: {
        middlewareMode: false,
      },
      build: {
        rollupOptions: {
          output: {
            manualChunks(id) {
              if (!id.includes('node_modules')) return undefined;
              if (id.includes('@supabase')) return 'supabase';
              if (id.includes('recharts') || id.includes('/d3-')) return 'charts';
              if (id.includes('lucide-react')) return 'icons';
              if (/\/react\/|\/react-dom\/|\/react-router|\/scheduler\//.test(id)) return 'react-vendor';
              return undefined;
            },
          },
        },
      },
      test: {
        include: ['src/**/*.test.ts', 'src/**/*.spec.ts', 'src/**/*.test.tsx', 'src/**/*.spec.tsx'],
        exclude: ['e2e/**', 'node_modules/**'],
      },
      css: {
        postcss: './postcss.config.js',
      }
    };
});
