import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    // SECURITY A6: PWA install + offline session logging
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['apple-touch-icon.png', 'mask-icon.svg'],
      manifest: {
        name: 'Fitness Hub',
        short_name: 'FitnessHub',
        description:
          'Injury-aware training, reviewed physio rehab, and deterministic safety rules.',
        theme_color: '#FBF9F5',
        background_color: '#FBF9F5',
        display: 'standalone',
        start_url: '/',
        icons: [
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' }
        ]
      },
      workbox: {
        // Exclude authenticated API and health endpoints from service worker navigation & cache (PRD S-12, Section 6)
        navigateFallbackDenylist: [/^\/api/, /^\/healthz/, /^\/readyz/, /^\/checkup/],
        runtimeCaching: [
          {
            urlPattern: /\.(js|css|woff2?|png|webp|svg|ico)$/i,
            handler: 'StaleWhileRevalidate',
            options: { cacheName: 'static-assets', expiration: { maxEntries: 100 } }
          }
        ]
      }
    })
  ],
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          'react-vendor': ['react', 'react-dom'],
          'rules-engine': ['@fitness-hub/rules']
        }
      }
    }
  },
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:3000',
        changeOrigin: true,
        secure: false
      }
    }
  },
  test: {
    environment: 'jsdom',
    globals: true
  }
});
