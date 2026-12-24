import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/tokens.css';
import './styles/base.css';
import './styles/game.css';
import { App } from './App';
import { initTooltipPolyfills } from './utils/tooltipPolyfills';
import { initPwaUpdater } from './utils/pwaUpdate';

initTooltipPolyfills();
initPwaUpdater();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
