import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { startOnFirstTap } from './ui/music';
import { registerSW } from 'virtual:pwa-register';
import { App } from './App';
import { handleAuthRedirect } from './cloud/cloud';
import { navigate } from './ui/router';
import { preventZoom } from './ui/no-zoom';
import { applyTextSize } from './ui/text-size';
import { SpotifyDock } from './ui/spotify';
import './styles.css';

registerSW({ immediate: true });

const root = document.getElementById('root');
if (!root) throw new Error('missing #root');
startOnFirstTap();
preventZoom();
applyTextSize();
// A password reset link from the email: sign in from it, then open the Account screen.
handleAuthRedirect(navigate);
createRoot(root).render(
  <StrictMode>
    <App />
    <SpotifyDock />
  </StrictMode>,
);
