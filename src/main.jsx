import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import '@fontsource/public-sans/latin-400.css';
import '@fontsource/public-sans/latin-ext-400.css';
import '@fontsource/public-sans/latin-600.css';
import '@fontsource/public-sans/latin-ext-600.css';
import '@fontsource/fraunces/latin-600.css';
import '@fontsource/fraunces/latin-ext-600.css';
import '@fontsource/fraunces/latin-700.css';
import '@fontsource/fraunces/latin-ext-700.css';
import './index.css';
import { App } from './App';
registerSW({ immediate: true });
createRoot(document.getElementById('root')).render(<StrictMode>
    <App />
  </StrictMode>);
