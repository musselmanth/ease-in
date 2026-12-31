import { useSyncExternalStore } from 'preact/compat';
import { localDay } from './plan/dates';
import { readLog, type State } from './plan/engine';
import type { TimerStep } from './plan/cardio';
import type { SlotKind } from './plan/program';
import type { ActivityId, Day, Effort, Feel, LogEvent, NewEvent, WorkoutId } from './plan/types';

const LOG_KEY = 'ease-in-log-v1';
const SESSION_KEY = 'ease-in-session-v1';
const TIMER_KEY = 'ease-in-timer-v1';
const SETTINGS_KEY = 'ease-in-settings-v1';

/** A workout in progress. Saved on every change, so closing the app loses nothing. */
export interface Session {
  day: Day;
  workout: WorkoutId;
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

/** A guided timer in progress. */
export interface Timer {
  day: Day;
  activity: ActivityId;
  title: string;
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
  timer: load<Timer | null>(TIMER_KEY, null),
  settings: load<Settings>(SETTINGS_KEY, { sound: false }),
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

export function setTimer(timer: Timer | null) {
  update({ saved: save(TIMER_KEY, timer), timer });
}

export function setSettings(settings: Settings) {
  update({ saved: save(SETTINGS_KEY, settings), settings });
}

export function eraseEverything() {
  save(TIMER_KEY, null);
  save(LOG_KEY, null);
  save(SESSION_KEY, null);
  update({ log: [], state: readLog([]), session: null, timer: null });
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
