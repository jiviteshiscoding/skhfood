import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

if ('serviceWorker' in navigator) {
  if (import.meta.env.PROD) {
    window.addEventListener('load', () => {
      navigator.serviceWorker
        .register('./sw.js')
        .then(() => navigator.serviceWorker.ready)
        .then((registration) => {
          // These files loaded before the worker existed, so hand it the list to keep.
          const urls = performance
            .getEntriesByType('resource')
            .map((entry) => entry.name)
            .filter((url) => url.startsWith(location.origin) && url.includes('/assets/'));
          registration.active?.postMessage({ type: 'CACHE_URLS', urls });
        })
        .catch((err) => {
        console.warn('Offline support is unavailable:', err);
      });
    });
  } else {
    // A worker left over from an earlier build serves stale modules in development.
    navigator.serviceWorker.getRegistrations().then((regs) => regs.forEach((r) => r.unregister()));
  }
}
