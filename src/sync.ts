import { applySync, latest, onRecord, setAccount, showToast, type SavedAccount } from './store';
import type { LogEvent } from './plan/types';

/** A message worth showing. Anything else is a bug or a dropped connection. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export async function api<T = any>(path: string, body: object = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api/${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, "Can't reach the internet right now. Try again when you have a signal.");
  }
  const data = (await response.json().catch(() => ({}))) as any;
  if (!response.ok) throw new ApiError(response.status, data.error ?? 'Something went wrong. Try again.');
  return data;
}

const zone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
export const deviceName = () => {
  const ua = navigator.userAgent;
  const kinds: [RegExp, string][] = [
    [/iPhone/, 'iPhone'],
    [/iPad/, 'iPad'],
    [/Android.*Mobile/, 'Android phone'],
    [/Android/, 'Android tablet'],
    [/Mac/, 'Mac'],
    [/Windows/, 'Windows computer'],
    [/CrOS/, 'Chromebook'],
  ];
  return kinds.find(([match]) => match.test(ua))?.[1] ?? 'Computer';
};

interface SyncReply {
  generation: number;
  cursor: number;
  whole: boolean;
  events: LogEvent[];
}

const finish = (reply: SyncReply, sent: string[]) => applySync(reply, sent);

/** Saves this device's plan for the first time. */
export async function createAccount() {
  const { log } = latest();
  const reply = await api<SyncReply>('account', { events: log, zone: zone(), device: deviceName() });
  setAccount({ generation: 0, cursor: 0, pending: [], savedAt: 0 });
  finish(
    { ...reply, whole: false },
    log.map((e) => e.id),
  );
}

let running: Promise<void> | null = null;
let again = false;

/** Sends what's new here and brings in what's new elsewhere. Safe to call any time. */
export function sync(): Promise<void> {
  if (!latest().account) return Promise.resolve();
  if (running) {
    again = true;
    return running;
  }
  running = (async () => {
    const { account, log } = latest();
    const wanted = new Set(account!.pending);
    const events = log.filter((e) => wanted.has(e.id));
    try {
      const reply = await api<SyncReply>('sync', {
        generation: account!.generation,
        cursor: account!.cursor,
        events,
        replace: account!.replace,
        zone: zone(),
      });
      // Signed out or switched accounts while this was on its way.
      if (latest().account) finish(reply, account!.pending);
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        setAccount(null);
        showToast('This device was signed out', 'Your plan is still here.');
      } else throw error;
    }
  })().finally(() => {
    running = null;
    if (again) {
      again = false;
      sync().catch(() => {});
    }
  });
  return running;
}

/** After signing in: use the saved plan, and bring along workouts from here if asked. */
export async function adopt(combine: boolean) {
  const pending = combine
    ? latest()
        .log.filter((e) => e.type !== 'profile')
        .map((e) => e.id)
    : [];
  setAccount({ generation: 0, cursor: 0, pending, kept: true, savedAt: 0 } satisfies SavedAccount);
  await sync();
  // Reminders on this device now belong to the plan it just joined.
  const registration = await navigator.serviceWorker?.getRegistration();
  const subscription = await registration?.pushManager?.getSubscription();
  if (subscription) await api('push', { subscription: subscription.toJSON() }).catch(() => {});
}

let soon: ReturnType<typeof setTimeout>;
/** A moment later, so a run of taps goes out together. Failures wait for the next chance. */
const syncSoon = (wait: number) => {
  clearTimeout(soon);
  soon = setTimeout(() => sync().catch(() => {}), wait);
};

export function startSyncing() {
  onRecord(() => syncSoon(1500));
  const wake = () => document.visibilityState === 'visible' && syncSoon(200);
  document.addEventListener('visibilitychange', wake);
  addEventListener('online', wake);
  navigator.serviceWorker?.addEventListener('message', (event) => event.data === 'sync' && syncSoon(0));
  // A tap on a notification while the app is already open.
  navigator.serviceWorker?.addEventListener('message', (event) => {
    if (event.data?.go && !location.hash.startsWith('#/workout')) location.hash = event.data.go;
  });
  wake();
}
