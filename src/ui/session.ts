import type { State } from '../plan/engine';
import { pairUp, workoutTargets, type Paired, type Target, type Version } from '../plan/progress';
import type { Day, Phase, WorkoutId } from '../plan/types';
import { record, setSession, type Session, type SessionItem } from '../store';

export const toItem = (target: Paired): SessionItem => ({
  pair: target.pair,
  slot: target.slot,
  kind: target.kind,
  options: target.options,
  exercise: target.exercise.id,
  weight: target.weight,
  aim: target.aim,
  plannedSets: target.sets,
  reps: target.aim,
  sets: [],
});

export function startSession(
  workout: WorkoutId,
  phase: Phase,
  state: State,
  day: Day,
  version: Version = 'full',
  paired = false,
) {
  const targets = workoutTargets(workout, phase, state, day, version);
  const items = (paired ? pairUp(targets) : targets).map(toItem);
  setSession({
    day,
    workout,
    step: 0,
    startedAt: Date.now(),
    items,
    short: version === 'short' || undefined,
    light: version === 'light' || undefined,
  });
  location.hash = '#/workout';
}

/** Starts something from outside the plan. */
export function startExtra(name: string, targets: Target[], day: Day) {
  setSession({ day, workout: 'A', extra: name, step: 0, startedAt: Date.now(), items: targets.map(toItem) });
  location.hash = '#/workout';
}

/** Saves the finished sets, and says whether there were any. A workout with none is dropped. */
export function saveSession(session: Session, cardioMinutes: number): boolean {
  const results = session.items
    .filter((item) => item.sets.length)
    .map(({ exercise, weight, aim, plannedSets, added = 0, sets, feel }) => ({
      exercise,
      weight,
      aim,
      // An extra set is a bonus, so leaving it out never counts as falling short.
      plannedSets: plannedSets - added,
      sets,
      feel: feel ?? 'good',
    }));
  if (results.length)
    record({
      type: 'done',
      day: session.day,
      workout: session.workout,
      results,
      cardio: cardioMinutes > 0,
      cardioMinutes,
      light: session.light,
      extra: session.extra,
      minutes: session.startedAt
        ? Math.min(180, Math.round((Date.now() - session.startedAt) / 60_000))
        : undefined,
    });
  setSession(null);
  return results.length > 0;
}
