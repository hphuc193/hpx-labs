import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';

function renderSafeFatalOverlay(title: string, detail: string, stack?: string) {
  const div = document.createElement('div');
  div.style.cssText =
    'position:fixed;top:0;left:0;width:100vw;height:100vh;background:#18181b;color:#f87171;padding:24px;font-family:sans-serif;z-index:99999;overflow:auto;';

  const h2 = document.createElement('h2');
  h2.style.cssText = 'font-size:20px;font-weight:bold;margin-bottom:12px;';
  h2.textContent = title;

  const p = document.createElement('p');
  p.style.cssText = 'font-weight:600;margin-bottom:8px;';
  p.textContent = detail;

  div.appendChild(h2);
  div.appendChild(p);

  if (stack) {
    const pre = document.createElement('pre');
    pre.style.cssText =
      'background:#27272a;color:#f4f4f5;padding:16px;border-radius:8px;margin-top:16px;font-size:12px;white-space:pre-wrap;';
    pre.textContent = stack;
    div.appendChild(pre);
  }

  document.body.appendChild(div);
}

window.addEventListener('error', (e) => {
  console.error('WINDOW ERROR CAUGHT:', e.message, e.filename, e.lineno);
  renderSafeFatalOverlay(
    'HPX labs Runtime Exception',
    `${e.message} (${e.filename}:${e.lineno})`,
    e.error?.stack
  );
});

window.addEventListener('unhandledrejection', (e) => {
  console.error('UNHANDLED REJECTION CAUGHT:', e.reason);
});

const rootEl = document.getElementById('root');

if (rootEl) {
  try {
    ReactDOM.createRoot(rootEl).render(
      <React.StrictMode>
        <App />
      </React.StrictMode>
    );
  } catch (err) {
    console.error('FATAL RENDER ERROR:', err);
    renderSafeFatalOverlay('HPX labs Render Error', String(err));
  }
}
