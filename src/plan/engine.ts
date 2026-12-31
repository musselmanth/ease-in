import { addDays, daysBetween, weekday } from './dates';
import type { Day, DayType, DoneEvent, LogEvent, Phase, Profile, WorkoutId } from './types';

export interface State {
  profile: Profile | null;
  profiles: { day: Day; profile: Profile }[];
  done: DoneEvent[];
  skips: Set<Day>;
  activities: Set<Day>;
  missing: Set<string>;
}

const toggle = <T>(set: Set<T>, value: T, on: boolean) => (on ? set.add(value) : set.delete(value));

/** Reads the log, oldest first, into the current state. */
export function readLog(log: LogEvent[]): State {
  const events = [...log].sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1));
  const deleted = new Set(events.flatMap((e) => (e.type === 'delete' ? [e.target] : [])));
  const state: State = {
    profile: null,
    profiles: [],
    done: [],
    skips: new Set(),
    activities: new Set(),
    missing: new Set(),
  };
  for (const e of events) {
    if (deleted.has(e.id)) continue;
    if (e.type === 'profile') {
      state.profile = e.profile;
      state.profiles.push({ day: e.day, profile: e.profile });
    } else if (e.type === 'done') state.done.push(e);
    else if (e.type === 'skip') toggle(state.skips, e.day, e.skipped);
    else if (e.type === 'activity') toggle(state.activities, e.day, e.done);
    else if (e.type === 'equipment') toggle(state.missing, e.exercise, e.missing);
  }
  state.done.sort((a, b) => (a.day === b.day ? a.at - b.at : a.day < b.day ? -1 : 1));
  return state;
}

export const PHASE_STARTS = { 2: 4, 3: 16 } as const;
export const phaseAfter = (workouts: number): Phase =>
  workouts < PHASE_STARTS[2] ? 1 : workouts < PHASE_STARTS[3] ? 2 : 3;

/** The weekdays used for lifting. Phase 1 uses two of them, spread as evenly as possible. */
export function liftDays(week: DayType[], phase: Phase): number[] {
  const days = week.flatMap((type, i) => (type === 'lift' ? [i] : []));
  if (phase > 1 || days.length <= 2) return days;
  let best = days.slice(0, 2);
  let bestGap = 0;
  for (const a of days)
    for (const b of days) {
      const gap = Math.min(b - a, 7 - (b - a));
      if (b > a && gap > bestGap) [best, bestGap] = [[a, b], gap];
    }
  return best;
}

export interface PlanDay {
  day: Day;
  type: DayType;
  workout?: WorkoutId;
  status: 'planned' | 'done' | 'skipped' | 'missed';
  phase: Phase;
  /** True when a skipped or missed workout moved here. */
  moved: boolean;
  /** Set when a workout was done. */
  event?: DoneEvent;
}

/** Days after a skipped workout during which it can move to a day that isn't a usual lifting day. */
const CATCH_UP_DAYS = 2;

/**
 * Walks day by day from the start, replaying what happened and then projecting forward. Skipping or
 * missing a workout moves it to the next free day, and lifting days always have a day between them.
 */
export function planDays(state: State, today: Day, until: Day): PlanDay[] {
  const start = state.profiles[0]?.day;
  if (!start) return [];
  const doneByDay = new Map<Day, DoneEvent[]>();
  for (const e of state.done) doneByDay.set(e.day, [...(doneByDay.get(e.day) ?? []), e]);
  const first = state.done[0] && state.done[0].day < start ? state.done[0].day : start;

  const days: PlanDay[] = [];
  let count = 0;
  let last: Day | undefined;
  let next: WorkoutId = 'A';
  let owed = 0;
  const finish = (day: Day, workout: WorkoutId) => {
    count++;
    last = day;
    next = workout === 'A' ? 'B' : 'A';
    owed = 0;
  };

  for (let day = first; day <= until; day = addDays(day, 1)) {
    // Past days keep the week that applied then, so changing it doesn't rewrite history.
    const profile = (state.profiles.findLast((p) => p.day <= day) ?? state.profiles[0]!).profile;
    const phase = phaseAfter(count);
    const usual = profile.week[weekday(day)] ?? 'rest';

    const done = doneByDay.get(day);
    if (done) {
      for (const event of done) finish(day, event.workout);
      const event = done.at(-1)!;
      days.push({ day, type: 'lift', workout: event.workout, status: 'done', phase, moved: false, event });
      continue;
    }

    const past = day < today;
    const isLiftDay = liftDays(profile.week, phase).includes(weekday(day));
    const rested = !last || daysBetween(last, day) >= 2;
    if ((isLiftDay || (owed > 0 && usual !== 'yoga')) && rested) {
      const skipped = state.skips.has(day);
      const status = skipped ? 'skipped' : past ? 'missed' : 'planned';
      days.push({ day, type: 'lift', workout: next, status, phase, moved: !isLiftDay });
      if (status === 'planned') finish(day, next);
      else owed = isLiftDay ? CATCH_UP_DAYS : owed - 1;
      continue;
    }

    const type = usual === 'lift' ? 'rest' : usual;
    const status =
      type === 'rest'
        ? 'planned'
        : state.activities.has(day)
          ? 'done'
          : state.skips.has(day)
            ? 'skipped'
            : past
              ? 'missed'
              : 'planned';
    days.push({ day, type, status, phase, moved: false });
  }
  return days;
}
