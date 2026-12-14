import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { CursorFX } from './components/CursorFX';
import { LivingBackground } from './components/LivingBackground';
import './styles.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <LivingBackground />
    <App />
    <CursorFX />
  </StrictMode>,
);
