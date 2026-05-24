import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import './index.css';

// Initialize Telegram WebApp
if (window.Telegram?.WebApp) {
  const tg = window.Telegram.WebApp;
  tg.ready();
  tg.expand();
  const supportsHeaderColor =
    typeof tg.isVersionAtLeast === 'function'
      ? tg.isVersionAtLeast('6.1')
      : false;
  if (supportsHeaderColor && typeof tg.setHeaderColor === 'function') {
    try {
      tg.setHeaderColor('#0a0d0a');
    } catch {
      /* older clients */
    }
  }
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
