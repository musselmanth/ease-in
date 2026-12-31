import type { Phase, PlanStyle, Profile, WorkoutId } from './types';

interface StyleInfo {
  name: string;
  about: string;
  /** In order, and then around again. */
  workouts: WorkoutId[];
  /** Fewest and most lifting days a week. */
  days: [number, number];
  best: number;
  /** Days from one workout to the next. */
  gap: 1 | 2;
  /** Most days in a row the plan picks by itself. Someone's own fixed days can go over this. */
  run: number;
}

export const STYLES: Record<PlanStyle, StyleInfo> = {
  full: {
    name: 'Full body',
    about: 'Every muscle, every workout. The most from 2 or 3 days a week.',
    workouts: ['A', 'B', 'C'],
    days: [1, 3],
    best: 3,
    gap: 2,
    run: 1,
  },
  split: {
    name: 'Upper and lower',
    about: 'Upper body one day, legs the next. Best with 4 days a week.',
    workouts: ['upper1', 'lower1', 'upper2', 'lower2'],
    days: [2, 5],
    best: 4,
    gap: 1,
    run: 2,
  },
  ppl: {
    name: 'Push, pull, legs',
    about: 'Three kinds of days, each more focused. Best with 5 or 6 days a week.',
    workouts: ['push1', 'pull1', 'legs1', 'push2', 'pull2', 'legs2'],
    days: [3, 6],
    best: 6,
    gap: 1,
    run: 3,
  },
};

/**
 * Named for what they work, not A or B. What's in them changes over time, and a letter sounds like it doesn't.
 */
const NAMES: Record<WorkoutId, [name: string, short: string]> = {
  A: ['Full-body workout', 'Lift'],
  B: ['Full-body workout', 'Lift'],
  C: ['Full-body workout', 'Lift'],
  upper1: ['Upper-body workout', 'Upper'],
  lower1: ['Lower-body workout', 'Lower'],
  push1: ['Push workout', 'Push'],
  pull1: ['Pull workout', 'Pull'],
  legs1: ['Leg workout', 'Legs'],
  upper2: ['Upper-body workout', 'Upper'],
  lower2: ['Lower-body workout', 'Lower'],
  push2: ['Push workout', 'Push'],
  pull2: ['Pull workout', 'Pull'],
  legs2: ['Leg workout', 'Legs'],
};
export const workoutName = (id: WorkoutId) => NAMES[id][0];
/** For the middle of a sentence. */
export const workoutText = (id: WorkoutId) => NAMES[id][0].toLowerCase();
/** Fits in a calendar cell. */
export const workoutShort = (id: WorkoutId) => NAMES[id][1];

export const PUSH_DAYS: WorkoutId[] = ['push1', 'push2'];

/** The style in use. Everyone new starts with full-body workouts, to learn the basics more often. */
export function styleFor(profile: Pick<Profile, 'style' | 'place'>, phase: Phase): PlanStyle {
  const style = profile.style ?? 'full';
  if (phase === 1) return 'full';
  // Pull days need something to pull, so there's no push, pull, legs without equipment.
  return style === 'ppl' && profile.place === 'none' ? 'split' : style;
}

/** The workouts someone rotates through. The first four alternate A and B, and then C joins in. */
export const rotationFor = (profile: Pick<Profile, 'style' | 'place'>, phase: Phase): WorkoutId[] =>
  phase === 1 ? ['A', 'B'] : STYLES[styleFor(profile, phase)].workouts;

export function workoutAfter(
  workout: WorkoutId,
  profile: Pick<Profile, 'style' | 'place'>,
  phase: Phase,
): WorkoutId {
  const rotation = rotationFor(profile, phase);
  // Moving from A and B to the whole rotation carries on with C.
  return rotation[(rotation.indexOf(workout) + 1) % rotation.length]!;
}
