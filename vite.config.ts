import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

/**
 * No build publicado, o próprio navegador proíbe a página de falar com
 * qualquer servidor que não seja o dela (connect-src 'self'). É a garantia,
 * verificável por qualquer um, de que o extrato não sai do computador.
 * Em desenvolvimento a regra fica de fora porque o Vite usa script inline
 * e websocket para recarregar a página.
 */
const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  "worker-src 'self' blob:",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ');

function contentSecurityPolicy(): Plugin {
  return {
    name: 'goteira-csp',
    apply: 'build',
    transformIndexHtml: () => [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: CSP }, injectTo: 'head-prepend' }],
  };
}

export default defineConfig({
  // Caminhos relativos: o mesmo build serve no GitHub Pages (/goteira/) ou na raiz de um domínio.
  base: './',
  plugins: [
    react(),
    tailwindcss(),
    contentSecurityPolicy(),
    VitePWA({
      disable: process.env.VITE_PWA === 'off',
      registerType: 'autoUpdate',
      injectRegister: null,
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Goteira: as assinaturas que pingam do seu extrato',
        short_name: 'Goteira',
        description: 'Quanto suas assinaturas, tarifas e seguros custam por ano, o que subiu, o que cobrou duas vezes e onde cancelar. O extrato não sai do aparelho.',
        lang: 'pt-BR',
        start_url: './',
        scope: './',
        display: 'standalone',
        background_color: '#d9ddd6',
        theme_color: '#d9ddd6',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2,mjs}'],
        // O leitor de PDF também fica guardado: dá para abrir a fatura sem internet.
        maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
        navigateFallback: 'index.html',
      },
    }),
  ],
});
