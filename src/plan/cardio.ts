import { ACTIVITIES } from './activities';
import { addDays, daysBetween } from './dates';
import { phaseAfter, planCount, stageCount, weekStart, type State } from './engine';
import type { ActivityId, Day, Phase, Place, WorkoutId } from './types';

/** Weekly heart minutes: moderate minutes count once and hard minutes count twice. */
export const FULL_GOAL = 150;
const RECENT_WEEKS = 8;

/**
 * Builds by 15 for each recent week with something in it, so it grows with what someone really does and eases
 * off by itself after time away.
 */
export function heartGoal(state: State, day: Day): number {
  const thisWeek = weekStart(day);
  const from = addDays(thisWeek, -7 * RECENT_WEEKS);
  const active = new Set(
    [...state.active, ...state.done]
      .filter((e) => e.day >= from && e.day < thisWeek)
      .map((e) => weekStart(e.day)),
  );
  return Math.min(FULL_GOAL, 60 + 15 * active.size);
}

export function heartMinutes(state: State, from: Day, to: Day): number {
  const within = (e: { day: Day }) => e.day >= from && e.day <= to;
  // An interval session is part hard and part easy, so it counts one and a half times.
  const active = state.active
    .filter(within)
    .reduce((sum, e) => sum + Math.round(e.minutes * (e.intervals ? 1.5 : e.effort)), 0);
  // Workouts logged by early versions didn't save how long the cardio was.
  const finishers = state.done
    .filter((e) => within(e) && e.cardio)
    .reduce((sum, e) => sum + (e.cardioMinutes ?? 10), 0);
  return active + finishers;
}

export const weekHeartMinutes = (state: State, day: Day) =>
  heartMinutes(state, weekStart(day), addDays(weekStart(day), 6));

export interface Interval {
  rounds: number;
  /** Minutes of hard work and easy recovery in each round. */
  hard: number;
  easy: number;
}

/** Interval sessions get longer efforts over time. Longer ones do the most for fitness. */
const INTERVALS: Interval[] = [
  { rounds: 6, hard: 1, easy: 2 },
  { rounds: 5, hard: 2, easy: 2 },
  { rounds: 4, hard: 3, easy: 3 },
  { rounds: 4, hard: 4, easy: 3 },
];
const SESSIONS_PER_LEVEL = 3;

export interface CardioPlan {
  kind: 'steady' | 'intervals';
  minutes: number;
  interval: Interval;
}

const WARM_UP = 5;
const COOL_DOWN = 3;

/** What to do on a cardio day. One session a week is intervals, once the first few workouts are done. */
export function cardioPlan(state: State, day: Day, activity: ActivityId, steady = false): CardioPlan {
  const sessions = state.active.filter((e) => e.intervals && e.day <= day);
  const interval =
    INTERVALS[Math.min(INTERVALS.length - 1, Math.floor(sessions.length / SESSIONS_PER_LEVEL))]!;
  const recent = sessions.some((e) => daysBetween(e.day, day) < 6);
  const ready =
    phaseAfter(stageCount(state, planCount(state))) > 1 &&
    state.active.some((e) => e.effort > 0 && !e.intervals);
  if (!steady && ACTIVITIES[activity].guided && ready && !recent)
    return {
      kind: 'intervals',
      minutes: WARM_UP + interval.rounds * (interval.hard + interval.easy) + COOL_DOWN,
      interval,
    };
  const weeks = daysBetween(state.profiles[0]?.day ?? day, day) / 7;
  const base = ACTIVITIES[activity].guided ? 20 : ACTIVITIES[activity].minutes;
  const minutes = ACTIVITIES[activity].guided
    ? Math.min(40, base + 5 * Math.floor(Math.max(0, weeks) / 2))
    : base;
  return { kind: 'steady', minutes, interval };
}

export interface TimerStep {
  label: string;
  hint: string;
  seconds: number;
  effort: 'easy' | 'hard';
  /** A stretch to show. */
  stretch?: string;
  /** An exercise to show. */
  exercise?: string;
  /** Holds here, showing what to do, until it's started by hand. */
  wait?: boolean;
}

/** Where a timer is, given the seconds counted before it was last started, and since then if it's running. */
export function timerAt(steps: TimerStep[], counted: number, since?: number) {
  let start = 0;
  let end = 0;
  // The clock never runs into a step that waits.
  for (const s of steps) {
    if (s.wait && end > counted) break;
    end += s.seconds;
  }
  const elapsed = Math.min(end, counted + Math.max(0, since ?? 0));
  let index = 0;
  while (index < steps.length - 1 && elapsed >= start + steps[index]!.seconds)
    start += steps[index++]!.seconds;
  // Just arrived, or not started yet.
  const waiting = !!steps[index]!.wait && elapsed === start && (since === undefined || counted < start);
  return { elapsed, index, start, waiting };
}

export function cardioSteps(plan: CardioPlan): TimerStep[] {
  const easy = (label: string, minutes: number, hint: string): TimerStep => ({
    label,
    hint,
    seconds: minutes * 60,
    effort: 'easy',
  });
  if (plan.kind === 'steady')
    return [
      easy('Warm up', WARM_UP, 'Start slow and let your breathing settle.'),
      easy('Steady pace', plan.minutes - WARM_UP - COOL_DOWN, 'You should be able to talk, but not sing.'),
      easy('Cool down', COOL_DOWN, 'Ease off gradually.'),
    ];
  const { rounds, hard, easy: rest } = plan.interval;
  const steps = [easy('Warm up', WARM_UP, 'Start slow and let your breathing settle.')];
  for (let i = 1; i <= rounds; i++)
    steps.push(
      {
        label: `Harder, ${i} of ${rounds}`,
        hint: 'Go faster or steeper. You should only manage a few words, not be sprinting.',
        seconds: hard * 60,
        effort: 'hard',
      },
      easy('Easy', rest, 'Slow right down and catch your breath.'),
    );
  steps.push(easy('Cool down', COOL_DOWN, 'Ease off gradually.'));
  return steps;
}

/** The cardio at the end of a lifting workout. */
export function finisher(options: {
  minutes: number;
  phase: Phase;
  workout: WorkoutId;
  place: Place;
  /** True when no other cardio is planned in the week. */
  onlyCardio: boolean;
}): { minutes: number; how: string } {
  const { phase, workout, place, onlyCardio } = options;
  const minutes = options.minutes <= 30 ? 0 : phase > 1 && options.minutes >= 60 ? 15 : 10;
  const where =
    place === 'gym' ? 'on a treadmill, bike or elliptical' : 'with a brisk walk, stairs or marching in place';
  if (phase === 1)
    return { minutes, how: `Easy pace ${where}. You should be able to talk in full sentences.` };
  if (phase === 3 && ['A', 'upper1', 'push1'].includes(workout) && onlyCardio)
    return {
      minutes,
      how: `Gentle intervals ${where}: 1 minute a bit faster, then 1 to 2 minutes easy, and repeat.`,
    };
  return { minutes, how: `Steady pace ${where}. You should be able to talk, but not sing.` };
}
