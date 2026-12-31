import { useSyncExternalStore } from 'preact/compat';
import { heartGoal, weekHeartMinutes } from './plan/cardio';
import { localDay } from './plan/dates';
import { mendLog } from './plan/mend';
import { EXERCISES } from './plan/exercises';
import { unitsOf } from './plan/progress';
import { convert } from './plan/units';
import { BADGES, earnedIds, type Badge } from './plan/rewards';
import { readLog, type State } from './plan/engine';
import type { TimerStep } from './plan/cardio';
import type { SlotKind } from './plan/program';
import type { ActivityId, Day, Effort, Feel, LogEvent, NewEvent, WorkoutId } from './plan/types';

const LOG_KEY = 'ease-in-log-v1';
const SESSION_KEY = 'ease-in-session-v1';
const TIMER_KEY = 'ease-in-timer-v1';
const SETTINGS_KEY = 'ease-in-settings-v1';
const ACCOUNT_KEY = 'ease-in-account-v1';

/** Set once the plan is saved online. The sign-in itself is a cookie that scripts can't read. */
export interface SavedAccount {
  /** Where this device is in the saved log. */
  generation: number;
  cursor: number;
  /** Events that haven't been sent yet. */
  pending: string[];
  /** Replace the saved log with this one, after restoring a copy. */
  replace?: boolean;
  /** There's a way back to it from another device. False when it's only here for reminders. */
  kept?: boolean;
  savedAt: number;
}

/** A workout in progress. Saved on every change, so closing the app loses nothing. */
export interface Session {
  day: Day;
  workout: WorkoutId;
  /** The name of a workout from outside the plan. */
  extra?: string;
  /** When it was started, in ms. */
  startedAt?: number;
  /** 0 is the warm-up, then one step per exercise, then cardio. */
  step: number;
  items: SessionItem[];
  /** The short version, with no cardio at the end. */
  short?: boolean;
  /** A lighter day, which doesn't affect later weights. */
  light?: boolean;
  /** When the rest timer ends, in ms. */
  restUntil?: number;
}

export interface SessionItem {
  /** The slot this fills. Missing in workouts started by early versions. */
  slot?: string;
  kind?: SlotKind;
  /** Goes back and forth with the other one that has this number. */
  pair?: number;
  /** This exercise's alternatives, its usual one first. */
  options: string[];
  exercise: string;
  weight: number;
  aim: number;
  plannedSets: number;
  /** Sets added on top of the plan. */
  added?: number;
  /** Reps shown for the set being done now. */
  reps: number;
  sets: number[];
  feel?: Feel;
}

/** A guided timer in progress. */
export interface Timer {
  day: Day;
  activity: ActivityId;
  title: string;
  /** Saved with the activity, for circuits. */
  name?: string;
  steps: TimerStep[];
  effort: Effort;
  intervals?: boolean;
  /** Seconds counted before the last pause. */
  elapsed: number;
  /** When it was last started, in ms. Missing while paused. */
  runningSince?: number;
}

export interface Settings {
  /** Beep when a rest or timer step ends. */
  sound: boolean;
  /** They don't want to be asked about the home screen again. */
  hideInstall?: boolean;
  /** The last week whose recap was closed. */
  recapSeen?: Day;
  /** Already offered reminders, or a saved plan. */
  askedNotify?: boolean;
  askedSave?: boolean;
  /** Had a chance to give a first name. */
  askedName?: boolean;
  /** Has started or turned down the tour. */
  toured?: boolean;
  /** No notification when a rest ends. */
  quietRest?: boolean;
}

export interface ToastMessage {
  id: number;
  title: string;
  text?: string;
  badge?: Badge;
  party?: boolean;
  /** Shows an Undo button. */
  undo?: () => void;
}

interface Snapshot {
  log: LogEvent[];
  state: State;
  session: Session | null;
  timer: Timer | null;
  settings: Settings;
  today: Day;
  /** False when the browser refused to save. */
  saved: boolean;
  account: SavedAccount | null;
  /** Which stop of the app tour is showing, or null. */
  tour: number | null;
  toast: ToastMessage | null;
  /** Badges earned by the latest workout, for the finish screen. */
  freshBadges: Badge[];
}

function load<T>(key: string, fallback: T): T {
  try {
    return (JSON.parse(localStorage.getItem(key) ?? 'null') as T) ?? fallback;
  } catch {
    return fallback;
  }
}

/** What a full phone or private browsing kept us from saving. Tried again with every later save. */
const unsaved = new Map<string, unknown>();

/** Returns false while anything at all is still unsaved. */
function save(key: string, value: unknown): boolean {
  unsaved.delete(key);
  unsaved.set(key, value);
  // Newest first, since clearing something finished can make room for the rest.
  for (const [name, content] of [...unsaved].reverse())
    try {
      if (content === null) localStorage.removeItem(name);
      else localStorage.setItem(name, JSON.stringify(content));
      unsaved.delete(name);
    } catch {
      // It stays on the list.
    }
  return !unsaved.size;
}

/** The log as stored, in case the app is open in another tab too, plus anything that couldn't be stored. */
function currentLog(): LogEvent[] {
  const stored = load<LogEvent[]>(LOG_KEY, snapshot.log);
  if (!unsaved.has(LOG_KEY)) return stored;
  const known = new Set(stored.map((event) => event.id));
  return [...stored, ...snapshot.log.filter((event) => !known.has(event.id))];
}

const initial = load<LogEvent[]>(LOG_KEY, []);
let snapshot: Snapshot = {
  log: initial,
  state: readLog(initial),
  session: load<Session | null>(SESSION_KEY, null),
  timer: load<Timer | null>(TIMER_KEY, null),
  settings: load<Settings>(SETTINGS_KEY, { sound: false }),
  today: localDay(),
  saved: true,
  account: load<SavedAccount | null>(ACCOUNT_KEY, null),
  tour: null,
  toast: null,
  freshBadges: [],
};
const listeners = new Set<() => void>();

function update(change: Partial<Snapshot>) {
  snapshot = { ...snapshot, ...change };
  listeners.forEach((listener) => listener());
}

let recorded = () => {};
export const onRecord = (listener: () => void) => {
  recorded = listener;
};

export function setAccount(account: SavedAccount | null) {
  save(ACCOUNT_KEY, account);
  update({ account });
}

/** Brings in what the server has, and forgets what it now knows about. */
export function applySync(
  reply: { generation: number; cursor: number; whole: boolean; events: LogEvent[] },
  sent: string[],
) {
  const account = load<SavedAccount | null>(ACCOUNT_KEY, snapshot.account);
  if (!account) return;
  const done = new Set(sent);
  const pending = account.pending.filter((id) => !done.has(id));
  const mine = currentLog();
  const keep = reply.whole ? mine.filter((e) => pending.includes(e.id)) : mine;
  const known = new Set(keep.map((e) => e.id));
  const fresh = reply.events.filter((e) => !known.has(e.id));
  setAccount({
    generation: reply.generation,
    cursor: reply.cursor,
    pending,
    kept: account.kept,
    savedAt: Date.now(),
  });
  if (!fresh.length && keep.length === mine.length) return;
  const log = [...keep, ...fresh];
  const state = readLog(log);
  const session = sessionIn(state);
  update({ saved: save(LOG_KEY, log), log, state, session });
}

/** The workout under way, in the plan's units. They can change partway, in Settings or from another device. */
function sessionIn(state: State): Session | null {
  const { session } = snapshot;
  const [from, to] = [unitsOf(snapshot.state.profile), unitsOf(state.profile)];
  if (!session || from === to) return session;
  const items = session.items.map((item) => ({
    ...item,
    weight: convert(item.weight, from, to, EXERCISES[item.exercise]!),
  }));
  const converted = { ...session, items };
  save(SESSION_KEY, converted);
  return converted;
}

export function record(...events: NewEvent[]) {
  const before = currentLog();
  // Always later than everything logged so far, even if two taps share a millisecond or the clock moves back.
  const at = Math.max(Date.now(), ...before.map((event) => event.at + 1));
  const stamped = events.map((event, i) => ({ ...event, id: crypto.randomUUID(), at: at + i }) as LogEvent);
  const log = [...before, ...stamped];
  if (snapshot.account)
    setAccount({
      ...snapshot.account,
      pending: [...snapshot.account.pending, ...stamped.map((event) => event.id)],
    });
  const state = readLog(log);
  const change: Partial<Snapshot> = { saved: save(LOG_KEY, log), log, state };

  const added = events.find((event) => event.type === 'done' || event.type === 'active');
  if (added && state.profile) {
    const had = new Set(earnedIds(snapshot.state));
    const has = new Set(earnedIds(state));
    const fresh = BADGES.filter(({ id }) => has.has(id) && !had.has(id));
    // A workout has its own finish screen. Anything else gets a quick message.
    if (added.type === 'done') change.freshBadges = fresh;
    else {
      const goal = heartGoal(state, snapshot.today);
      const before = weekHeartMinutes(snapshot.state, snapshot.today);
      const now = weekHeartMinutes(state, snapshot.today);
      const [first] = fresh;
      if (first)
        change.toast = {
          id: at,
          title: `New badge: ${first.name}`,
          text: first.praise,
          badge: first,
          party: true,
        };
      else if (before < goal && now >= goal)
        change.toast = {
          id: at,
          title: 'Heart goal reached',
          text: `${now} heart minutes this week.`,
          party: true,
        };
      else
        change.toast = {
          id: at,
          title: 'Added',
          text:
            now > before
              ? `${now - before} more heart minutes. ${now} this week.`
              : 'Every bit of movement helps.',
        };
    }
  }
  update({ ...change, session: sessionIn(state) });
  recorded();
}

/** Takes something out of the log, with a moment to change your mind. */
export function remove(day: Day, target: string) {
  record({ type: 'delete', day, target });
  const deletion = snapshot.log.at(-1)!.id;
  const undo = () => {
    record({ type: 'delete', day, target: deletion });
    update({ toast: { id: Date.now(), title: "It's back" } });
  };
  update({ toast: { id: Date.now(), title: 'Deleted', undo } });
}

export const clearToast = () => update({ toast: null });
export const showToast = (title: string, text?: string, party = false) =>
  update({ toast: { id: Date.now(), title, text, party } });

/** Everything needed to move to another phone or start over from a saved copy. */
export const backup = () => JSON.stringify({ app: 'ease-in', version: 1, log: snapshot.log }, null, 1);

export interface Copy {
  log: LogEvent[];
  /** Entries that were too damaged to use. */
  damaged: number;
  /** Workouts and activities here that the copy doesn't have. */
  missing: number;
}

/** Looks inside a saved copy without changing anything. Null if the file isn't one. */
export function openCopy(text: string): Copy | null {
  try {
    const data = JSON.parse(text) as { app?: string; log?: unknown[] };
    if (data.app !== 'ease-in' || !Array.isArray(data.log)) return null;
    const log = mendLog(data.log);
    const { profile, done, active } = readLog(log);
    if (!profile) return null;
    const inside = new Set([...done, ...active].map((e) => e.id));
    const here = [...snapshot.state.done, ...snapshot.state.active];
    return {
      log,
      damaged: data.log.length - log.length,
      missing: here.filter((e) => !inside.has(e.id)).length,
    };
  } catch {
    return null;
  }
}

/** Replaces everything with a saved copy. */
export function restore({ log }: Copy) {
  save(TIMER_KEY, null);
  setSession(null);
  update({ saved: save(LOG_KEY, log), log, state: readLog(log), timer: null });
  if (snapshot.account) {
    setAccount({ ...snapshot.account, replace: true, pending: log.map((e) => e.id) });
    recorded();
  }
}

/** Notes the day of a workout in progress where the service worker can see it, so no reminder interrupts it. */
function tellWorker(day?: Day) {
  if (typeof caches === 'undefined') return;
  caches
    .open('now')
    .then<unknown>((cache) => (day ? cache.put('/now', new Response(day)) : cache.delete('/now')))
    .catch(() => {});
}

export function setSession(session: Session | null) {
  tellWorker(session?.day);
  update({ saved: save(SESSION_KEY, session), session });
}

export function setTimer(timer: Timer | null) {
  update({ saved: save(TIMER_KEY, timer), timer });
}

export function setSettings(settings: Settings) {
  update({ saved: save(SETTINGS_KEY, settings), settings });
}

/** Shows a stop of the tour. Starting it counts as having seen it. */
export function setTour(tour: number | null) {
  update({ tour });
  if (!snapshot.settings.toured) setSettings({ ...snapshot.settings, toured: true });
}

export function eraseEverything() {
  save(TIMER_KEY, null);
  save(LOG_KEY, null);
  save(SESSION_KEY, null);
  save(ACCOUNT_KEY, null);
  update({ log: [], state: readLog([]), session: null, timer: null, account: null });
}

// The app can stay open overnight, so check the date whenever it comes back into view.
const refresh = () => {
  if (document.visibilityState === 'visible' && localDay() !== snapshot.today) update({ today: localDay() });
};
document.addEventListener('visibilitychange', refresh);
setInterval(refresh, 60_000);
window.addEventListener('storage', (event) => {
  if (![LOG_KEY, SESSION_KEY, ACCOUNT_KEY].includes(event.key ?? '')) return;
  const log = event.newValue === null && event.key === LOG_KEY ? [] : currentLog();
  const session = unsaved.has(SESSION_KEY) ? snapshot.session : load<Session | null>(SESSION_KEY, null);
  update({ log, state: readLog(log), session, account: load(ACCOUNT_KEY, null) });
});

/** False while something would be lost by reloading. */
export const allSaved = () => !unsaved.size;
/** False during a workout or a timer too, so an update never interrupts one. */
export const goodTimeToReload = () =>
  allSaved() && !snapshot.session && !snapshot.timer && location.hash !== '#/summary';

/** The latest state, for reading back right after `record`. */
export const latest = () => snapshot;

export const useApp = () =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => snapshot,
  );
