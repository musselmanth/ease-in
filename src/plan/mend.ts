import { EXERCISES } from './exercises';
import type { LogEvent, Result } from './types';

const isDay = (x: unknown) => typeof x === 'string' && /^\d{4}-\d\d-\d\d$/.test(x) && !isNaN(Date.parse(x));
const isNumber = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
const isText = (x: unknown): x is string => typeof x === 'string';

const goodResult = (r: any): r is Result =>
  !!r &&
  isText(r.exercise) &&
  r.exercise in EXERCISES &&
  [r.weight, r.aim, r.plannedSets].every(isNumber) &&
  Array.isArray(r.sets) &&
  r.sets.every(isNumber);

/** What each kind of entry can't do without. A kind that isn't here needs nothing more than a day. */
const NEEDS: Partial<Record<LogEvent['type'], (e: any) => boolean>> = {
  profile: ({ profile: p }) =>
    !!p && [p.age, p.weightLb].every(isNumber) && Array.isArray(p.week) && p.week.length === 7,
  done: (e) => isText(e.workout) && Array.isArray(e.results),
  fix: (e) => isText(e.target) && Array.isArray(e.results),
  delete: (e) => isText(e.target),
  move: (e) => isDay(e.to),
  week: (e) => isDay(e.start) && (e.week === null || e.week?.length === 7),
  pause: (e) => e.until === null || isDay(e.until),
  active: (e) => isText(e.activity) && isNumber(e.minutes) && isNumber(e.effort),
  prefer: (e) => isText(e.slot),
  note: (e) => isText(e.exercise) && isText(e.text),
  template: (e) =>
    isText(e.template) &&
    Array.isArray(e.items) &&
    e.items.every((i: any) => i?.exercise in EXERCISES && isNumber(i.sets)),
  place: (e) => isText(e.place) && isDay(e.until),
  equipment: (e) => isText(e.exercise),
};

/** The usable entries from a saved copy. One damaged entry shouldn't cost someone all the others. */
export function mendLog(input: unknown[]): LogEvent[] {
  return input.flatMap((e: any) => {
    if (!e || !isText(e.type) || !isText(e.id) || !isNumber(e.at) || !isDay(e.day)) return [];
    if (NEEDS[e.type as LogEvent['type']]?.(e) === false) return [];
    if (e.type !== 'done' && e.type !== 'fix') return [e as LogEvent];
    const results = e.results.filter(goodResult);
    // An early version could save a workout with nothing in it, which still counts as showing up.
    return results.length || !e.results.length ? [{ ...e, results } as LogEvent] : [];
  });
}
