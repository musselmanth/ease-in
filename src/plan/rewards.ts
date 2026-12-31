import { heartGoal, FULL_GOAL, weekHeartMinutes } from './cardio';
import { addDays, daysBetween } from './dates';
import { weekStart, type State } from './engine';
import { EXERCISES, isHelp, isPerSide } from './exercises';
import { placeOn, repRange, unitsOf } from './progress';
import { toPounds } from './units';
import type { Day, DoneEvent, Result } from './types';

/* ---- Personal bests ---- */

export interface Best {
  exercise: string;
  kind: 'weight' | 'reps';
  value: number;
  before: number;
}

interface Record_ {
  weight: number;
  /** Most reps (or seconds) at that weight. */
  reps: number;
}

type Numbers = Pick<Result, 'exercise' | 'weight' | 'sets'>;

/** More weight is harder, except on a machine that helps. */
const harder = (exercise: string, a: number, b: number) => (isHelp(EXERCISES[exercise]!) ? a < b : a > b);

/** The record after one more result. Only the heaviest weight done for a full set counts. */
function withResult(best: Record_ | null, r: Numbers): Record_ | null {
  const weighted = EXERCISES[r.exercise]!.load.kind === 'weight';
  const low = repRange(EXERCISES[r.exercise]!)[0];
  for (const reps of r.sets) {
    if (weighted && reps < low) continue;
    if (!best || harder(r.exercise, r.weight, best.weight) || (r.weight === best.weight && reps > best.reps))
      best = { weight: r.weight, reps };
  }
  return best;
}

/** The heaviest weight done for a full set, and the most reps at it. Null if it's new. */
function recordOf(events: DoneEvent[], exercise: string): Record_ | null {
  let best: Record_ | null = null;
  for (const event of events)
    for (const r of event.results) if (r.exercise === exercise) best = withResult(best, r);
  return best;
}

/** Whether one set beats everything before it. The first time never counts, since there's nothing to beat. */
export function setBest(earlier: DoneEvent[], exercise: string, weight: number, reps: number): Best | null {
  return beats(recordOf(earlier, exercise), exercise, weight, reps);
}

function beats(record: Record_ | null, exercise: string, weight: number, reps: number): Best | null {
  if (!record) return null;
  const weighted = EXERCISES[exercise]!.load.kind === 'weight';
  if (weighted && harder(exercise, weight, record.weight) && reps >= repRange(EXERCISES[exercise]!)[0])
    return { exercise, kind: 'weight', value: weight, before: record.weight };
  if (weight === record.weight && reps > record.reps)
    return { exercise, kind: 'reps', value: reps, before: record.reps };
  return null;
}

/** The bests in one workout, at most one per exercise. */
export function workoutBests(
  earlier: DoneEvent[],
  results: Pick<Result, 'exercise' | 'weight' | 'sets'>[],
): Best[] {
  return results.flatMap((r) => {
    const best = EXERCISES[r.exercise] && setBest(earlier, r.exercise, r.weight, Math.max(0, ...r.sets));
    return best ? [best] : [];
  });
}

/** How many bests each workout had. Light days don't count. */
const bestCounts = (state: State) => {
  const records = new Map<string, Record_ | null>();
  return state.done.map((e) => {
    const known = e.results.filter((r) => EXERCISES[r.exercise]);
    const count = known.filter((r) =>
      beats(records.get(r.exercise) ?? null, r.exercise, r.weight, Math.max(0, ...r.sets)),
    ).length;
    for (const r of known) records.set(r.exercise, withResult(records.get(r.exercise) ?? null, r));
    return e.light ? 0 : count;
  });
};

/* ---- Total weight ---- */

/** Weight moved in one workout, in the units given. Bodyweight exercises don't count. */
export function totalLifted(results: Pick<Result, 'exercise' | 'weight' | 'sets'>[]): number {
  return results.reduce((sum, r) => {
    const exercise = EXERCISES[r.exercise];
    // Carries count steps, and a machine's help isn't weight they lifted.
    if (!exercise || exercise.load.kind !== 'weight' || exercise.walk || isHelp(exercise)) return sum;
    const times = (exercise.load.each ? 2 : 1) * (isPerSide(exercise) ? 2 : 1);
    return sum + r.weight * times * r.sets.reduce((a, b) => a + b, 0);
  }, 0);
}

const THINGS: [number, string][] = [
  [400, 'a full-grown lion'],
  [1000, 'a grand piano'],
  [3000, 'a small car'],
  [5000, 'a pickup truck'],
  [12000, 'an elephant'],
  [25000, 'a school bus'],
  [60000, 'a humpback whale'],
  [165000, 'a space shuttle'],
  [300000, 'a blue whale'],
  [450000, 'the Statue of Liberty'],
  [1000000, 'two and a half jumbo jets'],
];

/** A rough, friendly comparison, or null when it's too little to compare. */
export function asHeavyAs(pounds: number): string | null {
  return THINGS.findLast(([weight]) => pounds >= weight)?.[1] ?? null;
}

/* ---- Weeks in a row ---- */

const paused = (state: State, week: Day) =>
  [...state.pauses].some(([from, until]) => from <= addDays(week, 6) && until >= week);

const isActive = (state: State) => new Set([...state.done, ...state.active].map((e) => weekStart(e.day)));

/**
 * Weeks in a row with at least one workout or activity. This week can't break it until it's over, and a week
 * with a planned break is skipped instead of ending it.
 */
export function streak(state: State, today: Day): number {
  const active = isActive(state);
  const first = [...active].sort()[0];
  if (!first) return 0;
  const thisWeek = weekStart(today);
  let count = 0;
  for (let week = thisWeek; week >= first; week = addDays(week, -7)) {
    if (active.has(week)) count++;
    else if (week !== thisWeek && !paused(state, week)) break;
  }
  return count;
}

/** The longest that number has ever been, so a badge is never taken back. */
function longestStreak(state: State): number {
  const active = isActive(state);
  const weeks = [...active].sort();
  let run = 0;
  let longest = 0;
  for (let week = weeks[0]; week && week <= weeks.at(-1)!; week = addDays(week, 7)) {
    if (active.has(week)) longest = Math.max(longest, ++run);
    else if (!paused(state, week)) run = 0;
  }
  return longest;
}

export interface WeekSummary {
  start: Day;
  workouts: number;
  activities: number;
  heart: number;
  bests: number;
  pounds: number;
}

export function weekSummary(state: State, start: Day): WeekSummary {
  const end = addDays(start, 6);
  const inWeek = (e: { day: Day }) => e.day >= start && e.day <= end;
  const done = state.done.filter(inWeek);
  const counts = bestCounts(state);
  return {
    start,
    workouts: done.length,
    activities: state.active.filter(inWeek).length,
    heart: weekHeartMinutes(state, start),
    bests: state.done.reduce((sum, e, i) => sum + (inWeek(e) ? counts[i]! : 0), 0),
    pounds: done.reduce((sum, e) => sum + toPounds(totalLifted(e.results), unitsOf(state.profile)), 0),
  };
}

/* ---- Badges ---- */

export type BadgeGroup = 'showing-up' | 'strength' | 'heart' | 'balance';

export interface Badge {
  id: string;
  group: BadgeGroup;
  name: string;
  /** What it takes, shown before it's earned. */
  how: string;
  /** Said when it's earned. */
  praise: string;
  /** Short text on the plate. */
  mark: string;
  goal: number;
  count: (facts: Facts) => number;
}

interface Facts {
  workouts: number;
  weeks: number;
  bests: number;
  pounds: number;
  /** The most any exercise has grown, as a percentage. */
  growth: number;
  goalWeeks: number;
  fullWeeks: number;
  pushUps: number;
  plank: number;
  circuits: number;
  extras: number;
  places: number;
  intervals: number;
  stretches: number;
  roundedWeeks: number;
  lightDays: number;
  comebacks: number;
}

const badge = (
  id: string,
  group: BadgeGroup,
  mark: string,
  goal: number,
  key: keyof Facts,
  name: string,
  how: string,
  praise: string,
): Badge => ({ id, group, mark, goal, count: (f) => f[key], name, how, praise });

export const BADGES: Badge[] = [
  badge(
    'first',
    'showing-up',
    '1',
    1,
    'workouts',
    'First step',
    'Finish a workout',
    'You showed up. That was the hard part.',
  ),
  badge(
    'five',
    'showing-up',
    '5',
    5,
    'workouts',
    'Finding your feet',
    'Finish 5 workouts',
    'Five in. You know your way around now.',
  ),
  badge(
    'ten',
    'showing-up',
    '10',
    10,
    'workouts',
    'Double digits',
    'Finish 10 workouts',
    'Ten workouts. This is something you do now.',
  ),
  badge(
    'twenty-five',
    'showing-up',
    '25',
    25,
    'workouts',
    'Regular',
    'Finish 25 workouts',
    'Twenty-five. People probably recognize you.',
  ),
  badge(
    'fifty',
    'showing-up',
    '50',
    50,
    'workouts',
    'Built to last',
    'Finish 50 workouts',
    'Fifty workouts. Look how far you have come.',
  ),
  badge(
    'hundred',
    'showing-up',
    '100',
    100,
    'workouts',
    'Century',
    'Finish 100 workouts',
    'One hundred. Very few people ever get here.',
  ),
  badge(
    'weeks-4',
    'showing-up',
    '4w',
    4,
    'weeks',
    'New habit',
    'Be active 4 weeks in a row',
    'Four weeks running. The habit is taking hold.',
  ),
  badge(
    'weeks-12',
    'showing-up',
    '12w',
    12,
    'weeks',
    'Whole season',
    'Be active 12 weeks in a row',
    'Twelve weeks straight. That is a lifestyle.',
  ),
  badge(
    'weeks-26',
    'showing-up',
    '26w',
    26,
    'weeks',
    'Half a year',
    'Be active 26 weeks in a row',
    'Half a year without missing a week. Remarkable.',
  ),

  badge(
    'best-1',
    'strength',
    'PB',
    1,
    'bests',
    'Stronger than before',
    'Beat your own best once',
    'You just did more than you ever have.',
  ),
  badge(
    'best-25',
    'strength',
    '25',
    25,
    'bests',
    'Leveling up',
    'Beat your own best 25 times',
    'Twenty-five personal bests. It is working.',
  ),
  badge(
    'best-100',
    'strength',
    '100',
    100,
    'bests',
    'Unstoppable',
    'Beat your own best 100 times',
    'A hundred times, you outdid yourself.',
  ),
  badge(
    'growth-50',
    'strength',
    '+50%',
    50,
    'growth',
    'Half again',
    'Lift 50% more than you started with on any exercise',
    'Half again as strong as day one.',
  ),
  badge(
    'growth-100',
    'strength',
    '2x',
    100,
    'growth',
    'Doubled',
    'Double your starting weight on any exercise',
    'Twice what you started with. Twice.',
  ),
  badge(
    'tons-50',
    'strength',
    '50k',
    50000,
    'pounds',
    'Heavy hauler',
    'Lift 50,000 pounds in total',
    'Fifty thousand pounds, one rep at a time.',
  ),
  badge(
    'tons-500',
    'strength',
    '500k',
    500000,
    'pounds',
    'Monumental',
    'Lift 500,000 pounds in total',
    'Half a million pounds. More than the Statue of Liberty.',
  ),

  badge(
    'heart-1',
    'heart',
    '1',
    1,
    'goalWeeks',
    'Heart starter',
    'Reach your heart minutes goal in a week',
    'Goal reached. Your heart says thanks.',
  ),
  badge(
    'heart-4',
    'heart',
    '4',
    4,
    'goalWeeks',
    'Steady beat',
    'Reach your heart goal 4 times',
    'Four goal weeks. You will feel it on the stairs.',
  ),
  badge(
    'heart-150',
    'heart',
    '150',
    1,
    'fullWeeks',
    'Full heart',
    'Get 150 heart minutes in one week',
    'The full amount health experts recommend.',
  ),
  badge(
    'intervals-1',
    'heart',
    'HI',
    1,
    'intervals',
    'Change of pace',
    'Finish an interval session',
    'Intervals done. That takes some nerve.',
  ),

  badge(
    'rounded',
    'balance',
    '3',
    1,
    'roundedWeeks',
    'Well rounded',
    'Lift, do cardio and stretch or do yoga in one week',
    'Strength, heart and flexibility in one week.',
  ),
  badge(
    'stretch-5',
    'balance',
    '5',
    5,
    'stretches',
    'Loosened up',
    'Stretch or do yoga 5 times',
    'Five sessions. Your joints noticed.',
  ),
  badge(
    'light',
    'balance',
    'Zz',
    1,
    'lightDays',
    'Knows when to ease off',
    'Choose a lighter day when you need it',
    'Listening to your body is a skill. You have it.',
  ),
  badge(
    'comeback',
    'balance',
    'Hi',
    1,
    'comebacks',
    'Welcome back',
    'Work out again after 10 or more days away',
    'Coming back is harder than starting. You did it.',
  ),

  // The long road, and a few surprises
  badge(
    'two-hundred',
    'showing-up',
    '200',
    200,
    'workouts',
    'Part of the furniture',
    'Finish 200 workouts',
    'Two hundred. This is just who you are now.',
  ),
  badge(
    'weeks-52',
    'showing-up',
    '1y',
    52,
    'weeks',
    'All year long',
    'Be active 52 weeks in a row',
    'A whole year, every single week. Incredible.',
  ),
  badge(
    'best-250',
    'strength',
    '250',
    250,
    'bests',
    'Always climbing',
    'Beat your own best 250 times',
    'Two hundred and fifty times better than before.',
  ),
  badge(
    'tons-1000',
    'strength',
    '1M',
    1000000,
    'pounds',
    'The million',
    'Lift 1,000,000 pounds in total',
    'One million pounds. One. Million.',
  ),
  badge(
    'push-ups-10',
    'strength',
    '10x',
    10,
    'pushUps',
    'Ten of the best',
    'Do 10 full push-ups in one set',
    'Ten full push-ups in a row. That takes real strength.',
  ),
  badge(
    'plank-45',
    'strength',
    ':45',
    45,
    'plank',
    'Rock solid',
    'Hold a plank for 45 seconds',
    'Forty-five seconds without moving. Solid.',
  ),
  badge(
    'circuit',
    'heart',
    'GO',
    1,
    'circuits',
    'Round and round',
    'Finish a circuit',
    'Start to finish, against the clock.',
  ),
  badge(
    'extra',
    'balance',
    '+1',
    1,
    'extras',
    'Off the map',
    'Do a workout from outside your plan',
    'A little curiosity keeps this fun.',
  ),
  badge(
    'anywhere',
    'balance',
    '2',
    2,
    'places',
    'Anywhere will do',
    'Work out in 2 different kinds of places',
    'New place, same you. Nothing stops you now.',
  ),
];

const GENTLE = new Set(['stretch', 'yoga', 'pilates']);

const mostIn = (state: State, id: string) =>
  Math.max(
    0,
    ...state.done.flatMap((e) => e.results.filter((r) => r.exercise === id).flatMap((r) => r.sets)),
  );

function facts(state: State): Facts {
  let comebacks = 0;
  let growth = 0;
  const firstWeight = new Map<string, number>();
  state.done.forEach((event, i) => {
    const before = state.done[i - 1];
    if (before && daysBetween(before.day, event.day) >= 10) comebacks++;
    if (event.light) return;
    for (const r of event.results) {
      if (!r.weight || !r.sets.length) continue;
      const start = firstWeight.get(r.exercise) ?? r.weight;
      firstWeight.set(r.exercise, start);
      // Going from 5 to 10 pounds is one step, so very light starts don't count.
      if (toPounds(start, unitsOf(state.profile)) < 20) continue;
      growth = Math.max(growth, Math.round((r.weight / start - 1) * 100));
    }
  });

  const weeks = [...isActive(state)];
  const heart = new Map(weeks.map((week) => [week, weekHeartMinutes(state, week)]));
  const lifted = new Set(state.done.map((e) => weekStart(e.day)));
  const gentle = new Set(state.active.filter((e) => GENTLE.has(e.activity)).map((e) => weekStart(e.day)));
  return {
    workouts: state.done.length,
    weeks: longestStreak(state),
    bests: bestCounts(state).reduce((a, b) => a + b, 0),
    pounds: state.done.reduce((sum, e) => sum + toPounds(totalLifted(e.results), unitsOf(state.profile)), 0),
    growth,
    goalWeeks: weeks.filter((week) => heart.get(week)! >= heartGoal(state, week)).length,
    fullWeeks: weeks.filter((week) => heart.get(week)! >= FULL_GOAL).length,
    pushUps: mostIn(state, 'push-up'),
    plank: mostIn(state, 'plank'),
    circuits: state.active.filter((e) => e.name).length,
    extras: state.done.filter((e) => e.extra).length,
    places: new Set(state.done.map((e) => placeOn(state, e.day).place)).size,
    intervals: state.active.filter((e) => e.intervals).length,
    stretches: state.active.filter((e) => GENTLE.has(e.activity)).length,
    roundedWeeks: weeks.filter((week) => lifted.has(week) && gentle.has(week) && heart.get(week)! > 0).length,
    lightDays: state.done.filter((e) => e.light).length,
    comebacks,
  };
}

export interface BadgeState extends Badge {
  value: number;
  earned: boolean;
}

export function badges(state: State): BadgeState[] {
  const all = facts(state);
  return BADGES.map((b) => {
    const value = Math.min(b.goal, b.count(all));
    return { ...b, value, earned: value >= b.goal };
  });
}

export const earnedIds = (state: State) =>
  badges(state)
    .filter((b) => b.earned)
    .map((b) => b.id);

/* ---- Words ---- */

const SET_PRAISE = ['Nice', 'Solid', 'Good one', 'Strong', 'Smooth', "That's it", 'Well done', 'Clean'];
/** A short word after a set. It goes in order, so the same one never shows twice in a row. */
export const setPraise = (n: number) => SET_PRAISE[n % SET_PRAISE.length]!;

const FINISH_PRAISE = [
  'You did it',
  'That one counts',
  'Stronger already',
  'Look at you go',
  'Another one in the bank',
  'Future you says thanks',
];
export const finishPraise = (count: number) =>
  count === 1 ? 'You did it' : FINISH_PRAISE[count % FINISH_PRAISE.length]!;
