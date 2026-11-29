import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

/**
 * GitHub Pages для project-сайта отдаёт приложение по подпути `/<repo>/`,
 * поэтому для режима `ghpages` базовый путь отличается от корня.
 * Cloudflare Workers, `npm run dev` и обычная сборка работают из корня.
 */
const GH_PAGES_BASE = '/workout_plan_fin/';

export default defineConfig(({ mode }) => {
  const base = mode === 'ghpages' ? GH_PAGES_BASE : '/';

  return {
    base,
    server: { host: true },
    plugins: [
      react(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: [
          'icons/icon-192.png',
          'icons/icon-512.png',
          'icons/maskable-192.png',
          'icons/maskable-512.png',
          'icons/apple-touch-icon.png',
          'favicon.svg',
        ],
        manifest: {
          name: 'Тренировки — план и прогресс',
          short_name: 'Тренировки',
          description:
            'Личный офлайн-дневник тренировок, замеров состава тела и питания. Данные хранятся только на устройстве.',
          lang: 'ru',
          // start_url и scope обязаны совпадать с base, иначе установленная
          // PWA открывается не туда (на GitHub Pages — в корень домена).
          start_url: base,
          scope: base,
          display: 'standalone',
          orientation: 'portrait',
          theme_color: '#0e1014',
          background_color: '#0e1014',
          icons: [
            { src: `${base}icons/icon-192.png`, sizes: '192x192', type: 'image/png' },
            { src: `${base}icons/icon-512.png`, sizes: '512x512', type: 'image/png' },
            {
              src: `${base}icons/maskable-192.png`,
              sizes: '192x192',
              type: 'image/png',
              purpose: 'maskable',
            },
            {
              src: `${base}icons/maskable-512.png`,
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
          navigateFallback: 'index.html',
          cleanupOutdatedCaches: true,
          runtimeCaching: [
            {
              urlPattern: /\.(?:png|jpg|jpeg|svg|webp|gif)$/i,
              handler: 'StaleWhileRevalidate',
              options: { cacheName: 'images' },
            },
          ],
        },
        // В dev-режиме service worker не нужен: офлайн проверяем на собранной
        // версии по HTTPS, иначе создаётся ложное впечатление, что он есть.
        devOptions: { enabled: false },
      }),
    ],
  };
});
