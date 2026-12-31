import { useSyncExternalStore } from 'preact/compat';
import { localDay } from './plan/dates';
import { readLog, type State } from './plan/engine';
import type { Day, Feel, LogEvent, NewEvent, WorkoutId } from './plan/types';

const LOG_KEY = 'ease-in-log-v1';
const SESSION_KEY = 'ease-in-session-v1';

/** A workout in progress. Saved on every change, so closing the app loses nothing. */
export interface Session {
  day: Day;
  workout: WorkoutId;
  /** 0 is the warm-up, then one step per exercise, then cardio. */
  step: number;
  items: SessionItem[];
  /** The short version, with no cardio at the end. */
  short?: boolean;
  /** When the rest timer ends, in ms. */
  restUntil?: number;
}

export interface SessionItem {
  /** This exercise's alternatives, its usual one first. */
  options: string[];
  exercise: string;
  weight: number;
  aim: number;
  plannedSets: number;
  /** Reps shown for the set being done now. */
  reps: number;
  sets: number[];
  feel?: Feel;
}

interface Snapshot {
  log: LogEvent[];
  state: State;
  session: Session | null;
  today: Day;
  /** False when the browser refused to save. */
  saved: boolean;
}

function load<T>(key: string, fallback: T): T {
  try {
    return (JSON.parse(localStorage.getItem(key) ?? 'null') as T) ?? fallback;
  } catch {
    return fallback;
  }
}

function save(key: string, value: unknown): boolean {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

const initial = load<LogEvent[]>(LOG_KEY, []);
let snapshot: Snapshot = {
  log: initial,
  state: readLog(initial),
  session: load<Session | null>(SESSION_KEY, null),
  today: localDay(),
  saved: true,
};
const listeners = new Set<() => void>();

function update(change: Partial<Snapshot>) {
  snapshot = { ...snapshot, ...change };
  listeners.forEach((listener) => listener());
}

export function record(...events: NewEvent[]) {
  // Re-read first, in case the app is open in another tab too.
  const before = load<LogEvent[]>(LOG_KEY, snapshot.log);
  // Always later than everything logged so far, even if two taps share a millisecond or the clock moves back.
  const at = Math.max(Date.now(), ...before.map((event) => event.at + 1));
  const log = [
    ...before,
    ...events.map((event, i) => ({ ...event, id: crypto.randomUUID(), at: at + i }) as LogEvent),
  ];
  update({ saved: save(LOG_KEY, log), log, state: readLog(log) });
}

export function setSession(session: Session | null) {
  update({ saved: save(SESSION_KEY, session), session });
}

export function eraseEverything() {
  save(LOG_KEY, null);
  save(SESSION_KEY, null);
  update({ log: [], state: readLog([]), session: null });
}

// The app can stay open overnight, so check the date whenever it comes back into view.
const refresh = () => {
  if (document.visibilityState === 'visible' && localDay() !== snapshot.today) update({ today: localDay() });
};
document.addEventListener('visibilitychange', refresh);
setInterval(refresh, 60_000);
window.addEventListener('storage', (event) => {
  if (event.key !== LOG_KEY && event.key !== SESSION_KEY) return;
  const log = load<LogEvent[]>(LOG_KEY, []);
  update({ log, state: readLog(log), session: load(SESSION_KEY, null) });
});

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
