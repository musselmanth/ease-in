import { ACTIVITIES } from './activities';
import { addDays, daysBetween, weekday } from './dates';
import type {
  ActiveEvent,
  Day,
  DayType,
  DoneEvent,
  LogEvent,
  Phase,
  Place,
  Profile,
  Units,
  WorkoutId,
} from './types';
import { EXERCISES } from './exercises';
import { rotationFor, STYLES, styleFor, workoutAfter } from './styles';
import { convert } from './units';

export interface State {
  profile: Profile | null;
  profiles: { day: Day; profile: Profile }[];
  done: DoneEvent[];
  skips: Set<Day>;
  moves: Map<Day, Day>;
  weeks: Map<Day, { from: Day; week: DayType[] }>;
  pauses: Map<Day, Day>;
  activities: Set<Day>;
  active: ActiveEvent[];
  prefers: Map<string, { exercise: string; until?: number }>;
  missing: Set<string>;
  notes: Map<string, string>;
  templates: Map<string, { name: string; items: { exercise: string; sets: number }[] }>;
  /** Times away from the usual place. The latest one that covers a day wins. */
  places: { from: Day; until: Day; place: Place }[];
}

const toggle = <T>(set: Set<T>, value: T, on: boolean) => (on ? set.add(value) : set.delete(value));

function inUnits(event: DoneEvent, from: Units, to: Units): DoneEvent {
  if (from === to) return event;
  const results = event.results.map((r) => {
    const exercise = EXERCISES[r.exercise];
    return exercise ? { ...r, weight: convert(r.weight, from, to, exercise) } : r;
  });
  return { ...event, results };
}

/** Reads the log, oldest first, into the current state. */
export function readLog(log: LogEvent[]): State {
  const events = [...log].sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1));
  const deletes = events.filter((e) => e.type === 'delete');
  const undone = new Set(deletes.map((e) => e.target));
  const deleted = new Set(deletes.filter((e) => !undone.has(e.id)).map((e) => e.target));
  const state: State = {
    profile: null,
    profiles: [],
    done: [],
    skips: new Set(),
    moves: new Map(),
    weeks: new Map(),
    pauses: new Map(),
    activities: new Set(),
    active: [],
    prefers: new Map(),
    missing: new Set(),
    notes: new Map(),
    templates: new Map(),
    places: [],
  };
  // Older workouts may have been logged in the other unit.
  const lastProfile = events.findLast((e) => e.type === 'profile' && !deleted.has(e.id));
  const units = lastProfile?.type === 'profile' ? (lastProfile.profile.units ?? 'lb') : 'lb';
  for (const e of events) {
    if (deleted.has(e.id)) continue;
    if (e.type === 'profile') {
      state.profile = e.profile;
      state.profiles.push({ day: e.day, profile: e.profile });
    } else if (e.type === 'done') state.done.push(inUnits(e, state.profile?.units ?? 'lb', units));
    else if (e.type === 'skip') {
      toggle(state.skips, e.day, e.skipped);
      state.moves.delete(e.day);
    } else if (e.type === 'move') {
      state.skips.add(e.day);
      state.moves.set(e.day, e.to);
      state.skips.delete(e.to);
      state.moves.delete(e.to);
    } else if (e.type === 'week') {
      if (e.week) state.weeks.set(e.start, { from: e.day, week: e.week });
      else state.weeks.delete(e.start);
    } else if (e.type === 'pause') {
      if (e.until) state.pauses.set(e.day, e.until);
      else state.pauses.delete(e.day);
    } else if (e.type === 'active') state.active.push(e);
    else if (e.type === 'prefer') {
      if (e.exercise) state.prefers.set(e.slot, { exercise: e.exercise, until: e.until });
      else state.prefers.delete(e.slot);
    } else if (e.type === 'activity') toggle(state.activities, e.day, e.done);
    else if (e.type === 'fix') {
      const i = state.done.findIndex((d) => d.id === e.target);
      if (i >= 0)
        state.done[i] = inUnits(
          { ...state.done[i]!, results: e.results, day: e.moved ?? state.done[i]!.day },
          state.profile?.units ?? 'lb',
          units,
        );
    } else if (e.type === 'template') {
      if (e.items.length) state.templates.set(e.template, { name: e.name, items: e.items });
      else state.templates.delete(e.template);
    } else if (e.type === 'place') {
      // Back at the usual place, so earlier plans to be away are over.
      for (const p of state.places) if (p.until >= e.day) p.until = addDays(e.day, -1);
      if (e.place !== (state.profile?.place ?? 'gym'))
        state.places.push({ from: e.day, until: e.until, place: e.place });
    } else if (e.type === 'note') {
      if (e.text) state.notes.set(e.exercise, e.text);
      else state.notes.delete(e.exercise);
    } else if (e.type === 'equipment') toggle(state.missing, e.exercise, e.missing);
  }
  state.done.sort((a, b) => (a.day === b.day ? a.at - b.at : a.day < b.day ? -1 : 1));
  return state;
}

export const PHASE_STARTS = { 2: 4, 3: 16 } as const;
/** People who already lift skip the learning stage, so their count starts further along. */
const HEAD_START = { new: 0, some: 4, regular: 16 } as const;
/** Workouts from the plan, without extras. */
export const planCount = (state: State) => state.done.filter((e) => !e.extra).length;
/** How far along someone is, in workouts. */
export const stageCount = (state: Pick<State, 'profile'>, workouts: number) =>
  workouts + HEAD_START[state.profile?.experience ?? 'new'];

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
  status: 'planned' | 'done' | 'skipped' | 'missed' | 'paused';
  phase: Phase;
  /** The next workout in the sequence as of this day. */
  next: WorkoutId;
  /** True when a workout landed here because of a skip, a miss or a move. */
  moved: boolean;
  /** Where this day's workout was moved to. */
  movedTo?: Day;
  /** The first day of the break this day is part of. */
  pausedFrom?: Day;
  /** Set when a workout was done. */
  event?: DoneEvent;
}

/** Days after a skipped workout during which it can move to a day that isn't a usual lifting day. */
const CATCH_UP_DAYS = 2;

export const weekStart = (day: Day) => addDays(day, -weekday(day));

/**
 * Walks day by day from the start, replaying what happened and then projecting forward. Skipping or
 * missing a workout moves it to the next free day. Full-body workouts always have a day between them.
 */
export function planDays(state: State, today: Day, until: Day): PlanDay[] {
  const start = state.profiles[0]?.day;
  if (!start) return [];
  const doneByDay = new Map<Day, DoneEvent[]>();
  const planned = state.done.filter((e) => !e.extra);
  for (const e of planned) doneByDay.set(e.day, [...(doneByDay.get(e.day) ?? []), e]);
  // Flying west can make today earlier than the day the plan was made.
  const first = [start, today, planned[0]?.day ?? start].sort()[0]!;
  const pinned = new Set(state.moves.values());
  const activeDays = new Set(state.active.map((e) => e.day));

  const days: PlanDay[] = [];
  let count = 0;
  let last: Day | undefined;
  let next: WorkoutId = 'A';
  let owed = 0;
  let thisWeek = weekStart(first);
  let liftedThisWeek = 0;
  let run = 0;
  const finish = (day: Day, workout: WorkoutId, profile: Profile) => {
    run = last && daysBetween(last, day) <= 1 ? run + 1 : 1;
    count++;
    liftedThisWeek++;
    last = day;
    next = workoutAfter(workout, profile, phaseAfter(stageCount(state, count)));
    owed = 0;
  };

  for (let day = first; day <= until; day = addDays(day, 1)) {
    if (weekStart(day) !== thisWeek) {
      thisWeek = weekStart(day);
      liftedThisWeek = 0;
    }
    const phase = phaseAfter(stageCount(state, count));
    // Past days keep the plan that applied then, so changing it doesn't rewrite history.
    const { profile } = state.profiles.findLast((p) => p.day <= day) ?? state.profiles[0]!;
    const rotation = rotationFor(profile, phase);
    if (!rotation.includes(next)) next = rotation[0]!;
    const style = STYLES[styleFor(profile, phase)];
    const base = { day, phase, next, moved: false };

    const done = doneByDay.get(day);
    if (done) {
      for (const event of done) finish(day, event.workout, profile);
      const event = done.at(-1)!;
      days.push({ ...base, type: 'lift', workout: event.workout, status: 'done', event });
      continue;
    }

    const pausedFrom = [...state.pauses].find(([from, to]) => from <= day && day <= to)?.[0];
    if (pausedFrom) {
      owed = 0;
      days.push({ ...base, type: 'rest', status: 'paused', pausedFrom });
      continue;
    }

    const { week: usualWeek, perWeek } = profile;
    const special = state.weeks.get(thisWeek);
    const isSpecial = special !== undefined && special.from <= day;
    const usual = (isSpecial ? special.week : usualWeek)[weekday(day)] ?? 'rest';
    const open = usual === 'rest' || usual === 'lift';
    // A class or yoga happens at its own time, so workouts move around it. Cardio can share a day.
    const isFixed = usual !== 'rest' && usual !== 'lift' && ACTIVITIES[usual].fixed;

    const past = day < today;
    const pin = pinned.has(day);
    // With no fixed days, a workout is ready on any open day until the week's goal is met.
    const isLiftDay = perWeek
      ? open && liftedThisWeek < Math.min(perWeek, phase === 1 ? 2 : style.days[1])
      : isSpecial
        ? usual === 'lift'
        : liftDays(usualWeek, phase).includes(weekday(day));
    const since = last ? daysBetween(last, day) : 99;
    // On days the plan picks by itself, it also leaves a rest day after a few in a row.
    const chosen = pin || (isLiftDay && !perWeek);
    const rested = since >= style.gap && (chosen || since > 1 || run < style.run);
    const skipped = state.skips.has(day);
    if ((pin || isLiftDay || (owed > 0 && !isFixed)) && rested && !(perWeek && past && !skipped && !pin)) {
      const status = skipped ? 'skipped' : past ? 'missed' : 'planned';
      const movedTo = skipped ? state.moves.get(day) : undefined;
      days.push({ ...base, type: 'lift', workout: next, status, moved: pin || !isLiftDay, movedTo });
      if (status === 'planned') finish(day, next, profile);
      else if (movedTo || perWeek) owed = 0;
      else owed = isLiftDay || pin ? CATCH_UP_DAYS : owed - 1;
      continue;
    }

    const type = usual === 'lift' ? 'rest' : usual;
    const status =
      type === 'rest'
        ? 'planned'
        : state.activities.has(day) || activeDays.has(day)
          ? 'done'
          : skipped
            ? 'skipped'
            : past
              ? 'missed'
              : 'planned';
    days.push({ ...base, type, status });
  }
  return days;
}

/** The days a planned workout could move to without breaking the order or the rest days. */
export function moveOptions(state: State, today: Day, from: PlanDay): Day[] {
  const options: Day[] = [];
  for (let i = 0; i <= 9; i++) {
    const to = addDays(today, i);
    if (to === from.day) continue;
    const skips = new Set(state.skips).add(from.day);
    skips.delete(to);
    const moves = new Map(state.moves).set(from.day, to);
    moves.delete(to);
    const [start, end] = to < from.day ? [to, from.day] : [from.day, to];
    const plan = planDays({ ...state, skips, moves }, today, end);
    const lifts = plan.filter((d) => d.day >= start && d.type === 'lift' && d.status === 'planned');
    // It has to land on that day, with no other workout taking its place in between.
    if (lifts.length === 1 && lifts[0]!.day === to && lifts[0]!.workout === from.workout) options.push(to);
  }
  return options;
}
