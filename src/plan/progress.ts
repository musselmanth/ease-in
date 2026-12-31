import { daysBetween } from './dates';
import type { State } from './engine';
import { EXERCISES, WORKOUTS, type Exercise } from './exercises';
import type { Day, Phase, Profile, WorkoutId } from './types';

export interface Target {
  exercise: Exercise;
  sets: number;
  weight: number;
  /** Reps (or seconds) to aim for in each set. */
  aim: number;
  why: 'first' | 'up' | 'same' | 'down' | 'break';
  /** What was used last time, if this exercise has been done before. */
  lastWeight?: number;
}

export const MIN_REPS = 8;
export const MAX_REPS = 12;
const START_REPS = 10;

const EXPERIENCE = { new: 1, some: 1.25, regular: 1.5 };

function startingWeight(exercise: Exercise, profile: Profile) {
  const { load } = exercise;
  if (load.kind !== 'weight') return 0;
  const body = Math.min(240, Math.max(110, profile.weightLb));
  const sex = { male: 1, female: load.lower ? 0.7 : 0.55, unspecified: load.lower ? 0.85 : 0.75 }[
    profile.sex
  ];
  const age = profile.age >= 65 ? 0.7 : profile.age >= 50 ? 0.85 : 1;
  return round(load.start * body * sex * age * EXPERIENCE[profile.experience], load.step);
}

/** Rounds to the nearest step the equipment allows, never below one step. */
const round = (weight: number, step: number) => Math.max(step, Math.round(weight / step) * step);
const roundDown = (weight: number, step: number) => Math.max(step, Math.floor(weight / step) * step);

/** What to do for one exercise, from its own history. */
export function nextTarget(id: string, sets: number, state: State, day: Day): Target {
  const exercise = EXERCISES[id]!;
  const { load } = exercise;
  const weighted = load.kind === 'weight';
  let weight = startingWeight(exercise, state.profile!);
  let aim = weighted ? START_REPS : load.start;
  let why: Target['why'] = 'first';
  let lastWeight: number | undefined;
  let misses = 0;

  for (const event of state.done) {
    if (event.day > day) break;
    const result = event.results.find((r) => r.exercise === id);
    if (!result?.sets.length) continue;
    const lowest = Math.min(...result.sets);
    const complete = result.sets.length >= result.plannedSets && result.feel !== 'hard';
    lastWeight = result.weight;
    weight = result.weight;
    aim = result.aim;
    why = 'same';

    if (!weighted) {
      if (complete && lowest >= aim && aim < load.max) {
        aim = Math.min(load.max, aim + load.step);
        why = 'up';
      }
      continue;
    }
    if (lowest < MIN_REPS) {
      if (++misses >= 2) {
        weight = roundDown(weight * 0.9, load.step);
        aim = START_REPS;
        misses = 0;
        why = 'down';
      }
      continue;
    }
    misses = 0;
    const steps = (lowest >= MAX_REPS ? 1 : 0) + (result.feel === 'easy' && lowest >= aim ? 1 : 0);
    if (complete && steps) {
      weight += load.step * steps;
      aim = START_REPS;
      why = 'up';
    } else if (complete && lowest >= aim) {
      aim = Math.min(MAX_REPS, lowest + 1);
    }
  }

  const last = state.done.findLast((e) => e.day <= day);
  const away = last ? daysBetween(last.day, day) : 0;
  if (weighted && lastWeight !== undefined && away > 10) {
    weight = roundDown(weight * (away > 21 ? 0.8 : 0.9), load.step);
    aim = START_REPS;
    why = 'break';
  }
  return { exercise, sets, weight, aim, why, lastWeight };
}

export interface Slot {
  /** The usual exercise first, then its alternatives. */
  options: string[];
  sets: number;
}

export function slotsFor(workout: WorkoutId, phase: Phase): Slot[] {
  return WORKOUTS[workout]
    .filter((slot) => phase >= (slot.fromPhase ?? 1))
    .map((slot, i) => ({
      options: slot.options,
      sets: phase === 1 || slot.fromPhase ? 2 : phase === 2 ? (i < 3 ? 3 : 2) : 3,
    }));
}

/** The exercise for each slot, avoiding equipment the gym doesn't have and never repeating one. */
export function chooseExercises(slots: Slot[], missing: Set<string>): string[] {
  const chosen: string[] = [];
  for (const { options } of slots) {
    const free = options.filter((id) => !chosen.includes(id));
    chosen.push(free.find((id) => !missing.has(id)) ?? free[0] ?? options[0]!);
  }
  return chosen;
}

export function workoutTargets(workout: WorkoutId, phase: Phase, state: State, day: Day): Target[] {
  return targetsFor(slotsFor(workout, phase), state, day);
}

export function targetsFor(slots: Slot[], state: State, day: Day): Target[] {
  return chooseExercises(slots, state.missing).map((id, i) => nextTarget(id, slots[i]!.sets, state, day));
}

/** For days with little time: the four main lifts, two sets each. */
export const shortSlots = (workout: WorkoutId): Slot[] => slotsFor(workout, 1).slice(0, 4);

export const WARM_UP_MINUTES = 5;

export function cardioFor(workout: WorkoutId, phase: Phase) {
  if (phase === 1)
    return {
      minutes: 10,
      how: 'Easy pace on a treadmill, bike or elliptical. You should be able to talk in full sentences.',
    };
  if (phase === 3 && workout === 'A')
    return {
      minutes: 15,
      how: 'Gentle intervals: 1 minute a bit faster, then 2 minutes easy. Repeat 5 times on any machine.',
    };
  return { minutes: 15, how: 'Steady pace on any machine. You should be able to talk, but not sing.' };
}

export function workoutMinutes(targets: Target[], cardio: number) {
  const lifting = targets.reduce(
    (sum, t) => sum + t.sets * (t.exercise.load.kind === 'weight' ? 2.5 : 1.5),
    0,
  );
  return Math.round((WARM_UP_MINUTES + lifting + cardio) / 5) * 5;
}
