import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './index.css';

createRoot(document.getElementById('root') as HTMLElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// Depois da primeira visita, o app inteiro fica guardado no aparelho e funciona sem internet.
if (import.meta.env.PROD && import.meta.env.VITE_PWA !== 'off' && 'serviceWorker' in navigator) {
  void import('virtual:pwa-register').then(({ registerSW }) => registerSW({ immediate: true }));
}
