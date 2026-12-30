import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import { loadStateSync } from './lib/storage';
import { applyThemeToDocument } from './lib/themes';
import { App } from './App';

applyThemeToDocument(loadStateSync().settings.theme);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
