import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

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
  plugins: [react(), tailwindcss(), contentSecurityPolicy()],
});
