import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

// Error handling
window.onerror = function(message, source, lineno, colno, error) {
  console.error('Global error:', message, source, lineno, colno, error);
  const root = document.getElementById('root');
  if (root) {
    root.innerHTML = `
      <div style="padding: 20px; color: #ff4444; background: #1a1a1a; border-radius: 8px; margin: 20px;">
        <h2>Error Loading App</h2>
        <p>${message}</p>
        <p>Source: ${source}:${lineno}:${colno}</p>
        <pre style="overflow: auto; background: #000; padding: 10px; border-radius: 4px;">${error?.stack || 'No stack trace'}</pre>
      </div>
    `;
  }
  return false;
};

try {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
  console.log('App rendered successfully');
} catch (error) {
  console.error('Failed to render app:', error);
  const root = document.getElementById('root');
  if (root) {
    root.innerHTML = `
      <div style="padding: 20px; color: #ff4444; background: #1a1a1a; border-radius: 8px; margin: 20px;">
        <h2>Failed to Load App</h2>
        <pre style="overflow: auto; background: #000; padding: 10px; border-radius: 4px;">${error}</pre>
      </div>
    `;
  }
}
