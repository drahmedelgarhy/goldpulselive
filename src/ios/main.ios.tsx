import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import IosApp from './IosApp';
import './ios.css';

const rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(rootEl).render(
    <StrictMode>
      <IosApp />
    </StrictMode>
  );
}
