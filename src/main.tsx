import { startSyncing } from './sync';
import { render } from 'preact';
import { App } from './app';
import { followFocus } from './ui/focus';
import './styles/base.css';

startSyncing();
followFocus();
render(<App />, document.getElementById('app')!);

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  const { serviceWorker } = navigator;
  // When a new version takes over, load it. Progress is saved as it happens, so nothing is lost.
  let firstInstall = !serviceWorker.controller;
  serviceWorker.addEventListener('controllerchange', () => {
    if (firstInstall) firstInstall = false;
    else location.reload();
  });
  serviceWorker
    .register('/sw.js', { updateViaCache: 'none' })
    .then((registration) => {
      // An installed app can stay open for days, so look for updates whenever it comes back into view.
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') registration.update().catch(() => {});
      });
    })
    .catch((error) => console.error('Offline setup failed', error));
}
