import { api, createAccount } from './sync';
import { latest, setAccount, setSettings } from './store';

export type NotifyState = 'unsupported' | 'install-first' | 'blocked' | 'off' | 'on';

const isApple = () => /iPhone|iPad/.test(navigator.userAgent);

export async function notifyState(): Promise<NotifyState> {
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window))
    // On iPhone, notifications only exist once the app is on the home screen.
    return isApple() ? 'install-first' : 'unsupported';
  if (Notification.permission === 'denied') return 'blocked';
  const registration = await navigator.serviceWorker.getRegistration();
  return (await registration?.pushManager.getSubscription()) && latest().account ? 'on' : 'off';
}

/** Asks the phone for permission and signs this device up. Must start from a tap. */
export async function turnOn() {
  const permission = await Notification.requestPermission();
  if (permission !== 'granted')
    throw new Error(
      permission === 'denied'
        ? "Notifications are blocked. You can allow them in your phone's settings for this app."
        : 'Tap Allow when your phone asks, and reminders will be on.',
    );
  if (!latest().account) await createAccount();
  const registration = await navigator.serviceWorker.ready;
  const { key } = await api<{ key: string }>('push/key');
  const subscription =
    (await registration.pushManager.getSubscription()) ??
    (await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key }));
  await api('push', { subscription: subscription.toJSON() });
  setSettings({ ...latest().settings, askedNotify: true });
}

export async function turnOff() {
  const registration = await navigator.serviceWorker.getRegistration();
  await (await registration?.pushManager.getSubscription())?.unsubscribe();
  await api('push', { subscription: null });
  // The online copy was only there for this, so it goes too.
  if (!latest().account?.kept) {
    await api('leave');
    setAccount(null);
  }
}

/** Says a rest is over when the app is in the background, such as while someone picks a song. */
export async function restOver(body: string) {
  if (document.visibilityState === 'visible' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted' || latest().settings.quietRest) return;
  const registration = await navigator.serviceWorker?.getRegistration();
  await registration?.showNotification('Rest is over', {
    body,
    tag: 'rest',
    icon: '/icons/icon-192.png',
    badge: '/icons/badge.png',
    data: { url: '#/workout' },
  });
}
