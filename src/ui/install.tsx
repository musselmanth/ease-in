import { useEffect, useState } from 'preact/hooks';
import { setSettings, useApp } from '../store';
import { Mark } from './brand';

interface InstallEvent extends Event {
  prompt: () => Promise<void>;
}

// Chrome fires this once, early, so it's caught here and used when the button shows.
let saved: InstallEvent | null = null;
const listeners = new Set<() => void>();
addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  saved = event as InstallEvent;
  listeners.forEach((listener) => listener());
});

const isInstalled = () =>
  matchMedia('(display-mode: standalone)').matches ||
  (navigator as { standalone?: boolean }).standalone === true;
const isApple = () => /iPhone|iPad/.test(navigator.userAgent);

/** Offers to put the app on the home screen, until it's installed or dismissed. */
export function InstallCard() {
  const { settings } = useApp();
  const [, refresh] = useState(0);
  useEffect(() => {
    const update = () => refresh((n) => n + 1);
    listeners.add(update);
    return () => {
      listeners.delete(update);
    };
  }, []);
  if (settings.hideInstall || isInstalled() || !(saved || isApple())) return null;
  const hide = () => setSettings({ ...settings, hideInstall: true });
  return (
    <aside class="install">
      <Mark />
      <div>
        <b>Keep it one tap away</b>
        <p>
          {saved
            ? 'Add Ease In to your home screen. It opens like an app and works without a signal.'
            : 'In Safari, tap Share, then "Add to Home Screen". Do this first, because the app keeps its own saved data.'}
        </p>
        <div class="row">
          {saved && (
            <button
              class="button small"
              onClick={async () => {
                await saved?.prompt();
                saved = null;
                refresh((n) => n + 1);
              }}
            >
              Add it
            </button>
          )}
          <button class="text" onClick={hide}>
            Not now
          </button>
        </div>
      </div>
    </aside>
  );
}
