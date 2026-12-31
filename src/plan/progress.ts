import { finisher } from './cardio';
import { daysBetween } from './dates';
import { PHASE_STARTS, phaseAfter, planCount, stageCount, type PlanDay, type State } from './engine';
import { rotationFor } from './styles';
import { EXERCISES, isHelp, type Exercise } from './exercises';
import {
  blockAfter,
  FACTS,
  fits,
  planSlots,
  setMinutes,
  WARM_UP_MINUTES,
  type PlannedSlot,
  type SlotKind,
} from './program';
import type { Day, DoneEvent, Phase, Place, Profile, Result, Units, WorkoutId } from './types';
import { fromPounds, lightest, stepOf } from './units';

export interface Target {
  exercise: Exercise;
  sets: number;
  weight: number;
  /** Reps (or seconds) to aim for in each set. */
  aim: number;
  why: 'first' | 'up' | 'same' | 'down' | 'break' | 'light';
  /** What was used last time, if this exercise has been done before. */
  lastWeight?: number;
  /** The reps or seconds it asked for last time. */
  lastAim?: number;
  /** Which slot it fills, and everything else that could. */
  slot: string;
  kind: SlotKind;
  options: string[];
}

export const DEFAULT_REPS: [number, number] = [8, 12];
export const repRange = (exercise: Exercise) => exercise.reps ?? DEFAULT_REPS;

const EXPERIENCE = { new: 1, some: 1.25, regular: 1.5 };

function startingWeight(exercise: Exercise, profile: Profile) {
  const { load } = exercise;
  if (load.kind !== 'weight') return 0;
  const body = Math.min(240, Math.max(110, profile.weightLb));
  const sex = { male: 1, female: load.lower ? 0.7 : 0.55, unspecified: load.lower ? 0.85 : 0.75 }[
    profile.sex
  ];
  const age = profile.age >= 65 ? 0.7 : profile.age >= 50 ? 0.85 : 1;
  const pounds = load.start * body * sex * age * EXPERIENCE[profile.experience];
  const units = unitsOf(profile);
  if (load.help) {
    // What's left to lift is up to them, and the machine takes the rest.
    const help = round(fromPounds(profile.weightLb - pounds, units), stepOf(exercise, units));
    return Math.min(help, mostHelp(exercise, profile));
  }
  return Math.max(lightest(exercise, units), round(fromPounds(pounds, units), stepOf(exercise, units)));
}

/** Rounds to the nearest step the equipment allows, never below one step. */
const round = (weight: number, step: number) => Math.max(step, Math.round(weight / step) * step);
const roundDown = (weight: number, step: number) => Math.max(step, Math.floor(weight / step) * step);

/** A machine that lifted everything would leave nothing to do. */
const mostHelp = (exercise: Exercise, profile: Profile) =>
  roundDown(fromPounds(profile.weightLb * 0.8, unitsOf(profile)), stepOf(exercise, unitsOf(profile)));

/** The same exercise at part of the effort, which means more help on a machine that helps. */
function eased(exercise: Exercise, weight: number, part: number, profile: Profile): number {
  const step = stepOf(exercise, unitsOf(profile));
  if (!isHelp(exercise)) return roundDown(weight * part, step);
  const body = fromPounds(profile.weightLb, unitsOf(profile));
  const help = Math.ceil((body - (body - weight) * part) / step) * step;
  return Math.max(weight, Math.min(help, mostHelp(exercise, profile)));
}

/**
 * How many reps to reach before adding weight. Going from 7.5 to 10 pounds is a third more, so small weights
 * need extra reps first, or the next one is too heavy to do well. Uses the common estimate that each rep
 * is worth about a thirtieth of the most you can lift, and allows for two reps left in the tank.
 */
export function topReps(exercise: Exercise, weight: number, step: number): number {
  const [low, high] = repRange(exercise);
  const needed = Math.ceil((30 + low) * ((weight + step) / weight) - 30) - 2;
  return Math.min(high + 8, Math.max(high, needed));
}

/** The most reps that still build muscle well, for when there's nothing heavier to use. */
const MOST_REPS = 30;

/** The heaviest this exercise can go with the dumbbells they own. */
export function heaviest(exercise: Exercise, profile: Profile): number {
  const dumbbell = exercise.gear === 'dumbbell' || exercise.gear === 'dumbbells';
  if (!dumbbell || !profile.heaviestLb || placeOf(profile) !== 'dumbbells') return Infinity;
  return Math.round(fromPounds(profile.heaviestLb, unitsOf(profile)) * 2) / 2;
}

/** After this many days away, how much of the last weight to start with. */
const RESTART: [days: number, part: number][] = [
  [120, 0.6],
  [60, 0.7],
  [21, 0.8],
  [10, 0.9],
];
const LONG_BREAK = 21;
/** Workouts after a long break that stay at two sets. */
const EASY_WORKOUTS = 3;

/**
 * The longest stretch without any workout between two days. An exercise that hasn't come up since a break
 * still needs an easier start, even when other workouts have been done since.
 */
function longestGap(done: DoneEvent[], from: Day, to: Day): number {
  let longest = 0;
  let next = to;
  for (let i = done.length - 1; i >= 0; i--) {
    const { day } = done[i]!;
    if (day >= next) continue;
    if (day <= from) break;
    longest = Math.max(longest, daysBetween(day, next));
    next = day;
  }
  return Math.max(longest, daysBetween(from, next));
}

/** True for the first few workouts after a long break. */
function easingIn(done: DoneEvent[], day: Day): boolean {
  const recent = done.filter((e) => e.day < day).slice(-EASY_WORKOUTS);
  return !!recent[0] && longestGap(recent, recent[0].day, day) > LONG_BREAK;
}

type Numbers = Pick<Target, 'exercise' | 'weight' | 'aim' | 'why' | 'lastWeight' | 'lastAim'>;

/** What to do for one exercise, from its own history. */
export function nextTarget(id: string, state: State, day: Day): Numbers {
  const exercise = EXERCISES[id]!;
  const { load } = exercise;
  const step = stepOf(exercise, unitsOf(state.profile!));
  const weighted = load.kind === 'weight';
  const help = isHelp(exercise);
  const [lowReps, highReps] = repRange(exercise);
  const startReps = lowReps + 2;
  const most = heaviest(exercise, placeOn(state, day));
  let weight = startingWeight(exercise, state.profile!);
  let aim = weighted ? startReps : load.start;
  let why: Target['why'] = 'first';
  let lastWeight: number | undefined;
  let lastAim: number | undefined;
  let lastDay: Day | undefined;
  let misses = 0;

  for (const event of state.done) {
    if (event.day > day) break;
    // A lighter day is for recovery, so it doesn't change what comes next.
    if (event.light) continue;
    const result = event.results.find((r) => r.exercise === id);
    if (!result?.sets.length) continue;
    const lowest = Math.min(...result.sets);
    const complete = result.sets.length >= result.plannedSets && result.feel !== 'hard';
    lastWeight = result.weight;
    lastAim = result.aim;
    lastDay = event.day;
    weight = result.weight;
    aim = result.aim;
    why = 'same';

    if (!weighted) {
      if (complete && lowest >= aim && aim < load.max) {
        aim = Math.min(load.max, aim + load.step * (result.feel === 'easy' ? 2 : 1));
        why = 'up';
      }
      continue;
    }
    const top = help ? highReps : weight >= most ? MOST_REPS : topReps(exercise, weight, step);
    const bigJump = top > highReps;
    if (lowest < lowReps) {
      // One rough day is normal. Two in a row, or missing by a lot, means it's too heavy.
      if (++misses >= 2 || lowest <= lowReps - 3) {
        weight = eased(exercise, weight, 0.9, state.profile!);
        aim = startReps;
        misses = 0;
        why = 'down';
      }
      continue;
    }
    misses = 0;
    const easy = result.feel === 'easy' && lowest >= aim;
    const steps = bigJump
      ? lowest >= top && weight < most
        ? 1
        : 0
      : (lowest >= highReps ? 1 : 0) + (easy ? 1 : 0);
    if (complete && steps && !(help && weight <= step)) {
      weight = help ? Math.max(step, weight - step * steps) : weight + step * steps;
      aim = bigJump ? lowReps : startReps;
      why = 'up';
    } else if (complete && lowest >= aim) {
      aim = Math.min(top, lowest + (easy ? 3 : 1) * (exercise.walk ? 4 : 1));
    }
  }

  const away = lastDay ? longestGap(state.done, lastDay, day) : 0;
  const part = RESTART.find(([days]) => away > days)?.[1];
  if (part && weighted) {
    weight = eased(exercise, weight, part, state.profile!);
    aim = startReps;
    why = 'break';
  } else if (part && away > LONG_BREAK && aim > load.start) {
    aim = Math.max(load.start, Math.floor((aim * part) / load.step) * load.step);
    why = 'break';
  }
  if (weighted) weight = Math.max(weight, lightest(exercise, unitsOf(state.profile!)));
  if (weight > most) {
    // More reps make up for the missing weight.
    aim = Math.min(MOST_REPS, Math.max(aim, Math.round(((30 + aim) * weight) / most - 30)));
    weight = most;
    if (why === 'up') why = 'same';
  }
  return { exercise, weight, aim, why, lastWeight, lastAim };
}

export const unitsOf = (profile: Profile | null) => profile?.units ?? 'lb';
export const placeOf = (profile: Profile) => profile.place ?? 'gym';

/** The profile with the place they'll be at on a day, which may be a hotel or home for a while. */
export function placeOn(state: State, day: Day): Profile & { place: Place } {
  const away = state.places.findLast((p) => p.from <= day && day <= p.until);
  return { ...state.profile!, place: away?.place ?? placeOf(state.profile!) };
}
export const minutesOf = (profile: Profile) => profile.minutes ?? 45;

/** True once a bodyweight exercise has been done at its top number without a struggle. */
function toppedOut(id: string, state: State): boolean {
  const exercise = EXERCISES[id]!;
  const { load } = exercise;
  if (load.kind === 'weight' && !load.help) return false;
  const last = state.done.findLast((e) => !e.light && e.results.some((r) => r.exercise === id));
  const result = last?.results.find((r) => r.exercise === id);
  return (
    !!result &&
    result.feel !== 'hard' &&
    result.sets.length >= result.plannedSets &&
    (load.kind === 'weight'
      ? result.weight <= stepOf(exercise, unitsOf(state.profile)) &&
        Math.min(...result.sets) >= repRange(exercise)[1]
      : Math.min(...result.sets) >= load.max)
  );
}

/** What could fill a slot here, best first. */
const usable = (options: string[], state: State) => options.filter((id) => fits(id, state.profile!));

/** Saved as a slot's favorite when someone doesn't want that exercise at all. */
export const LEAVE_OUT = 'none';

/** Which round of smaller exercises someone is on. */
export const blockOf = (state: State) =>
  state.profile!.steady ? 0 : blockAfter(stageCount(state, planCount(state)));

/** Their own choice for a slot, while it lasts. */
export function pickFor(slot: string, state: State): string | undefined {
  const pick = state.prefers.get(slot);
  return pick && (pick.until === undefined || blockOf(state) <= pick.until) ? pick.exercise : undefined;
}

/**
 * The exercise for each slot. Favorites win, then what the gym has, and nothing repeats in a workout.
 * Null means everything that could fill the slot is already in the workout.
 */
export function chooseExercises(
  slots: Pick<PlannedSlot, 'id' | 'options' | 'rotate' | 'fixed'>[],
  state: State,
): (string | null)[] {
  const block = blockOf(state);
  const barbells = state.profile!.barbells && phaseAfter(stageCount(state, planCount(state))) > 1;
  const chosen: (string | null)[] = [];
  for (const slot of slots) {
    const free = usable(slot.options, state).filter((id) => !chosen.includes(id));
    const here = free.filter((id) => !state.missing.has(id));
    const favorite = pickFor(slot.id, state);
    if (favorite === LEAVE_OUT) {
      chosen.push(null);
      continue;
    }
    const rotating = here.slice(0, slot.rotate ?? 1);
    let pick =
      (favorite && here.includes(favorite) ? favorite : null) ??
      (barbells && !slot.fixed ? here.find((id) => EXERCISES[id]!.gear === 'barbell') : null) ??
      rotating[block % Math.max(1, rotating.length)] ??
      free[0];
    if (!pick) {
      chosen.push(null);
      continue;
    }
    // Once a bodyweight exercise gets easy, move up to a harder one.
    const { harder } = FACTS[pick]!;
    if (!slot.fixed && pick !== favorite && harder && !chosen.includes(harder) && toppedOut(pick, state))
      pick = harder;
    chosen.push(pick);
  }
  return chosen;
}

const hasOtherCardio = (profile: Profile) =>
  profile.week.some((d) => d !== 'lift' && d !== 'rest' && d !== 'yoga');

export const cardioFor = (workout: WorkoutId, phase: Phase, profile: Profile) =>
  finisher({
    minutes: minutesOf(profile),
    phase,
    workout,
    place: placeOf(profile),
    onlyCardio: !hasOtherCardio(profile),
  });

export type Version = 'full' | 'short' | 'light';

export function slotsFor(workout: WorkoutId, phase: Phase, profile: Profile, version: Version = 'full') {
  const budget =
    version === 'full'
      ? minutesOf(profile) - WARM_UP_MINUTES - cardioFor(workout, phase, profile).minutes
      : 40;
  const slots = planSlots({
    workout,
    phase,
    kit: profile,
    focus: profile.focus ?? 'balanced',
    budget,
  });
  if (version === 'short') return slots.filter((s) => s.kind === 'main').map((s) => ({ ...s, sets: 2 }));
  if (version === 'light') return slots.slice(0, 6).map((s) => ({ ...s, sets: 2 }));
  return slots;
}

export function workoutTargets(
  workout: WorkoutId,
  phase: Phase,
  state: State,
  day: Day,
  version: Version = 'full',
): Target[] {
  const profile = placeOn(state, day);
  state = { ...state, profile };
  const slots = slotsFor(workout, phase, profile, version);
  const targets = targetsFor(slots, state, day, version === 'light');
  return easingIn(state.done, day) ? targets.map((t) => ({ ...t, sets: Math.min(2, t.sets) })) : targets;
}

/** What a workout looks like as results, if every set goes exactly to plan. */
export const asPlanned = (targets: Target[]): Result[] =>
  targets.map((t) => ({
    exercise: t.exercise.id,
    weight: t.weight,
    aim: t.aim,
    plannedSets: t.sets,
    sets: Array<number>(t.sets).fill(t.aim),
    feel: 'good',
  }));

/** What's different about an exercise since the last workout of this kind. */
export type Difference = 'new' | 'back' | 'up' | 'down' | 'more';

/** What changed in a workout since last time, by exercise. */
export function differences(targets: Target[], workout: WorkoutId, state: State, day: Day) {
  const found = new Map<string, Difference>();
  const planned = state.done.filter((e) => !e.extra);
  const i = planned.findLastIndex((e) => e.workout === workout);
  const before = new Map<string, string | null>();
  if (i >= 0) {
    // What the plan chose then, not what was done, since someone may have been short on time.
    const profile = placeOn(state, day);
    const then = { ...state, profile, done: planned.slice(0, i) };
    const slots = slotsFor(workout, phaseAfter(stageCount(then, i)), profile);
    chooseExercises(slots, then).forEach((id, n) => before.set(slots[n]!.id, id));
  }
  for (const t of targets) {
    const { id } = t.exercise;
    if (i >= 0 && before.get(t.slot) !== id) found.set(id, t.lastWeight === undefined ? 'new' : 'back');
    else if (t.lastWeight !== undefined && t.weight !== t.lastWeight)
      // Less help is harder, but it isn't a weight going up.
      found.set(
        id,
        isHelp(t.exercise)
          ? t.weight < t.lastWeight
            ? 'more'
            : 'down'
          : t.weight > t.lastWeight
            ? 'up'
            : 'down',
      );
    else if (t.lastAim !== undefined && t.aim > t.lastAim) found.set(id, 'more');
  }
  return found;
}

/** A day when the plan itself changes, beyond the weights. */
export interface Turn {
  /** The first full-size workouts, or other smaller exercises. */
  kind: 'more' | 'fresh';
  day: Day;
  swaps: { slot: string; from: string; to: string }[];
}

export interface Upcoming {
  day: Day;
  workout: WorkoutId;
  phase: Phase;
  block: number;
  targets: Target[];
  cardio: ReturnType<typeof cardioFor>;
  different: Map<string, Difference>;
  /** True when other workouts come first, because the numbers will follow how those really go. */
  guess: boolean;
  turn?: Turn;
}

/** The change that starts with this workout, if any. */
function turnAt(state: State, phase: Phase, day: Day): Turn | undefined {
  const count = planCount(state);
  if (!count) return;
  const stage = stageCount(state, count);
  if (stage === PHASE_STARTS[2]) return { kind: 'more', day, swaps: [] };
  const profile = placeOn(state, day);
  const now = { ...state, profile };
  const planned = state.done.filter((e) => !e.extra);
  const before = { ...now, done: planned.slice(0, -1) };
  if (blockOf(now) === blockOf(before)) return;
  const swaps = rotationFor(profile, phase).flatMap((workout) => {
    const slots = slotsFor(workout, phase, profile);
    const [old, fresh] = [chooseExercises(slots, before), chooseExercises(slots, now)];
    return slots.flatMap((slot, i) =>
      old[i] && fresh[i] && old[i] !== fresh[i] ? [{ slot: slot.id, from: old[i], to: fresh[i] }] : [],
    );
  });
  return swaps.length ? { kind: 'fresh', day, swaps } : undefined;
}

/**
 * The workouts still to come. The ones before each haven't happened yet, so this supposes they all go to
 * plan. It's worked out again after every workout.
 */
export function lookAhead(plan: PlanDay[], state: State): Upcoming[] {
  const done = [...state.done];
  return plan
    .filter((d) => d.type === 'lift' && d.status === 'planned')
    .map(({ day, workout, phase }, i) => {
      const then = { ...state, done: [...done] };
      const targets = workoutTargets(workout!, phase, then, day);
      done.push({
        type: 'done',
        id: `ahead-${day}`,
        at: 0,
        day,
        workout: workout!,
        results: asPlanned(targets),
        cardio: false,
      });
      return {
        day,
        workout: workout!,
        phase,
        block: blockOf(then),
        targets,
        cardio: cardioFor(workout!, phase, placeOn(state, day)),
        different: differences(targets, workout!, then, day),
        guess: i > 0,
        turn: turnAt(then, phase, day),
      };
    });
}

/** Picks an exercise for each slot and works out its numbers. */
export function targetsFor(slots: PlannedSlot[], state: State, day: Day, light = false): Target[] {
  state = { ...state, profile: placeOn(state, day) };
  return chooseExercises(slots, state).flatMap((id, i) => {
    if (!id) return [];
    const slot = slots[i]!;
    const numbers = nextTarget(id, state, day);
    if (light && numbers.exercise.load.kind === 'weight') {
      numbers.weight = Math.max(
        lightest(numbers.exercise, unitsOf(state.profile!)),
        eased(numbers.exercise, numbers.weight, 0.8, state.profile!),
      );
      numbers.why = 'light';
    }
    return {
      ...numbers,
      sets: slot.sets,
      slot: slot.id,
      kind: slot.kind,
      options: usable(slot.options, state),
    };
  });
}

/** Seconds of rest after a set. */
export const restSeconds = (kind: SlotKind) => ({ main: 90, small: 75, core: 45 })[kind];

/** An easy first set for the first two big lifts, when they're heavy enough to need one. */
export function warmUpSet(
  targets: Pick<Target, 'exercise' | 'weight' | 'kind'>[],
  index: number,
  units: Units,
): number | null {
  const { exercise, weight, kind } = targets[index]!;
  if (index > 1 || kind !== 'main' || exercise.load.kind !== 'weight' || isHelp(exercise)) return null;
  const half = Math.max(lightest(exercise, units), roundDown(weight / 2, stepOf(exercise, units)));
  return half < weight ? half : null;
}

/** Shorter, because one exercise rests while the other works. */
export const PAIR_REST = 60;

export interface Paired extends Target {
  /** Two exercises with the same number go back and forth. */
  pair?: number;
}

/** Puts exercises that don't share muscles side by side, keeping the big lifts early. */
export function pairUp(targets: Target[]): Paired[] {
  const muscles = (t: Target) => [...FACTS[t.exercise.id]!.main, ...(FACTS[t.exercise.id]!.helps ?? [])];
  const left = [...targets];
  const out: Paired[] = [];
  let pair = 0;
  while (left.length) {
    const first = left.shift()!;
    const at = left.findIndex((t) => !muscles(t).some((m) => muscles(first).includes(m)));
    if (at < 0) {
      out.push(first);
      continue;
    }
    const [second] = left.splice(at, 1);
    out.push({ ...first, pair }, { ...second!, pair });
    pair++;
  }
  return out;
}

/** Minutes saved by going back and forth: one full rest for every round. */
export function pairedMinutes(targets: Paired[], cardio: number) {
  const saved = targets.reduce((sum, t, i) => {
    const next = targets[i + 1];
    if (t.pair === undefined || next?.pair !== t.pair) return sum;
    return (
      sum + (Math.min(t.sets, next.sets) * (restSeconds(t.kind) + restSeconds(next.kind) - PAIR_REST)) / 60
    );
  }, 0);
  return Math.round((minutesFor(targets, cardio) - saved) / 5) * 5;
}

const minutesFor = (targets: Target[], cardio: number) =>
  WARM_UP_MINUTES + targets.reduce((sum, t) => sum + t.sets * setMinutes(t.exercise.id, t.kind), 0) + cardio;

export function workoutMinutes(targets: Target[], cardio: number) {
  return Math.round(minutesFor(targets, cardio) / 5) * 5;
}
