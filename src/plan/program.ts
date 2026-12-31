import { EXERCISES, isPerSide } from './exercises';
import type { Focus, Phase, Place, WorkoutId } from './types';

/** The muscle groups the plan keeps track of, in the order shown. */
export const MUSCLES = {
  chest: 'Chest',
  back: 'Back',
  shoulders: 'Shoulders',
  biceps: 'Biceps',
  triceps: 'Triceps',
  thighs: 'Thighs',
  hamstrings: 'Hamstrings',
  glutes: 'Glutes',
  calves: 'Calves',
  core: 'Core',
} as const;
export type MuscleGroup = keyof typeof MUSCLES;

interface Facts {
  /** The least equipment it needs: a full gym, dumbbells (and maybe a chair), or nothing. */
  needs: Place | 'bands';
  /** Muscles it trains directly, which count as a full set. */
  main: MuscleGroup[];
  /** Muscles that help, which count as half a set. */
  helps?: MuscleGroup[];
  /** The next step up once this one tops out. */
  harder?: string;
}

const f = (
  needs: Facts['needs'],
  main: MuscleGroup[],
  helps: MuscleGroup[] = [],
  harder?: string,
): Facts => ({
  needs,
  main,
  helps,
  harder,
});

export const FACTS: Record<string, Facts> = {
  'leg-press': f('gym', ['thighs', 'glutes']),
  'goblet-squat': f('dumbbells', ['thighs', 'glutes'], ['core']),
  squat: f('none', ['thighs', 'glutes'], [], 'split-squat'),
  'db-split-squat': f('dumbbells', ['thighs', 'glutes'], ['hamstrings']),
  'split-squat': f('none', ['thighs', 'glutes'], ['hamstrings']),
  'step-up': f('dumbbells', ['thighs', 'glutes'], ['hamstrings']),
  'leg-extension': f('gym', ['thighs']),
  'db-rdl': f('dumbbells', ['hamstrings', 'glutes']),
  'single-leg-rdl': f('dumbbells', ['hamstrings', 'glutes'], ['core']),
  'leg-curl': f('gym', ['hamstrings']),
  'back-extension': f('gym', ['hamstrings', 'glutes'], ['back']),
  'glute-bridge': f('none', ['glutes', 'hamstrings'], [], 'single-leg-bridge'),
  'single-leg-bridge': f('none', ['glutes', 'hamstrings'], ['core']),
  'machine-calf-raise': f('gym', ['calves']),
  'db-calf-raise': f('dumbbells', ['calves']),
  'calf-raise': f('none', ['calves']),
  'chest-press': f('gym', ['chest'], ['triceps', 'shoulders']),
  'db-bench': f('gym', ['chest'], ['triceps', 'shoulders']),
  'incline-press': f('gym', ['chest'], ['triceps', 'shoulders']),
  'floor-press': f('dumbbells', ['chest'], ['triceps', 'shoulders']),
  'chest-fly': f('gym', ['chest']),
  'incline-push-up': f('none', ['chest'], ['triceps', 'shoulders'], 'push-up'),
  'push-up': f('none', ['chest'], ['triceps', 'shoulders', 'core']),
  'close-push-up': f('none', ['triceps', 'chest'], ['shoulders']),
  'cable-row': f('gym', ['back'], ['biceps']),
  'row-machine': f('gym', ['back'], ['biceps']),
  'db-row': f('dumbbells', ['back'], ['biceps']),
  'table-row': f('none', ['back'], ['biceps']),
  'lat-pulldown': f('gym', ['back'], ['biceps']),
  'straight-arm-pulldown': f('gym', ['back']),
  'db-shoulder-press': f('dumbbells', ['shoulders'], ['triceps']),
  'shoulder-press': f('gym', ['shoulders'], ['triceps']),
  'kneeling-press': f('dumbbells', ['shoulders'], ['triceps', 'core']),
  'pike-push-up': f('none', ['shoulders'], ['triceps', 'chest']),
  'lateral-raise': f('dumbbells', ['shoulders']),
  'cable-lateral-raise': f('gym', ['shoulders']),
  'face-pull': f('gym', ['shoulders'], ['back']),
  'reverse-fly': f('dumbbells', ['shoulders'], ['back']),
  'prone-w': f('none', ['back', 'shoulders']),
  'triceps-pushdown': f('gym', ['triceps']),
  'triceps-extension': f('dumbbells', ['triceps']),
  'db-curl': f('dumbbells', ['biceps']),
  'cable-curl': f('gym', ['biceps']),
  'hammer-curl': f('dumbbells', ['biceps']),
  'dead-bug': f('none', ['core']),
  'reverse-crunch': f('none', ['core']),
  'bird-dog': f('none', ['core'], ['glutes']),
  plank: f('none', ['core']),
  'knee-plank': f('none', ['core'], [], 'plank'),
  'side-plank': f('none', ['core']),
  'cable-crunch': f('gym', ['core']),
  'ab-machine': f('gym', ['core']),
  'pallof-press': f('gym', ['core']),
  'back-squat': f('gym', ['thighs', 'glutes'], ['core']),
  'barbell-bench': f('gym', ['chest'], ['triceps', 'shoulders']),
  deadlift: f('gym', ['hamstrings', 'glutes'], ['back', 'thighs']),
  'barbell-rdl': f('gym', ['hamstrings', 'glutes']),
  'barbell-row': f('gym', ['back'], ['biceps']),
  'barbell-press': f('gym', ['shoulders'], ['triceps']),
  'hip-thrust': f('gym', ['glutes', 'hamstrings']),
  'pull-up': f('gym', ['back'], ['biceps']),
  'hip-abduction': f('gym', ['glutes']),
  'hip-adduction': f('gym', ['thighs']),
  'assisted-pull-up': f('gym', ['back'], ['biceps'], 'pull-up'),
  'assisted-dip': f('gym', ['triceps', 'chest'], ['shoulders']),
  'farmers-carry': f('dumbbells', ['core'], ['shoulders', 'back']),
  'cable-twist': f('gym', ['core']),
  'band-row': f('bands', ['back'], ['biceps']),
  'band-pulldown': f('bands', ['back'], ['biceps']),
  'band-pull-apart': f('bands', ['shoulders'], ['back']),
  'band-curl': f('bands', ['biceps']),
  'kb-swing': f('dumbbells', ['glutes', 'hamstrings']),
  'mountain-climber': f('none', ['core'], ['shoulders']),
  'high-knees': f('none', [], ['thighs', 'core']),
  'wall-sit': f('none', ['thighs'], ['glutes']),
  'jumping-jack': f('none', [], ['calves', 'shoulders']),
};

/** main is a big lift, small is a single-muscle exercise, and core is core. */
export type SlotKind = 'main' | 'small' | 'core';

export interface Slot {
  /** Never changes, because favorites are saved by it. */
  id: string;
  kind: SlotKind;
  /** Best first. Which ones apply depends on the equipment. */
  options: string[];
  /** How many of the leading options to rotate through over the months. */
  rotate?: number;
  /** Someone picked this workout for what's in it, so only swap when the first choice isn't possible. */
  fixed?: boolean;
}

const slot = (id: string, kind: SlotKind, options: string, rotate = 1): Slot => ({
  id,
  kind,
  options: options.split(' '),
  rotate,
});

/** In order of priority: when time is short, the ones at the end drop off first. */
const SLOTS: Record<WorkoutId, Slot[]> = {
  A: [
    slot('A-legs', 'main', 'leg-press goblet-squat step-up squat split-squat back-squat'),
    slot('A-push', 'main', 'chest-press db-bench floor-press incline-push-up push-up barbell-bench'),
    slot('A-pull', 'main', 'cable-row db-row row-machine band-row table-row barbell-row'),
    slot('A-hinge', 'main', 'db-rdl leg-curl glute-bridge single-leg-bridge barbell-rdl'),
    slot('A-core', 'core', 'dead-bug reverse-crunch bird-dog', 3),
    slot('A-side', 'small', 'lateral-raise cable-lateral-raise', 2),
    slot('A-triceps', 'small', 'triceps-pushdown triceps-extension close-push-up', 2),
    slot('A-calves', 'small', 'machine-calf-raise db-calf-raise calf-raise', 2),
    slot('A-hold', 'core', 'plank farmers-carry knee-plank side-plank', 2),
  ],
  B: [
    slot('B-legs', 'main', 'goblet-squat leg-press step-up squat split-squat'),
    slot(
      'B-pull',
      'main',
      'lat-pulldown assisted-pull-up straight-arm-pulldown band-pulldown db-row table-row pull-up',
    ),
    slot('B-press', 'main', 'db-shoulder-press shoulder-press kneeling-press pike-push-up barbell-press'),
    slot('B-hamstrings', 'main', 'leg-curl db-rdl glute-bridge single-leg-bridge deadlift'),
    slot('B-core', 'core', 'cable-crunch ab-machine reverse-crunch', 3),
    slot('B-chest', 'small', 'chest-fly push-up incline-push-up'),
    slot('B-curl', 'small', 'db-curl cable-curl hammer-curl band-curl', 3),
    slot('B-rear', 'small', 'face-pull reverse-fly band-pull-apart prone-w', 2),
    slot('B-calves', 'small', 'db-calf-raise machine-calf-raise calf-raise', 2),
    slot('B-twist', 'core', 'pallof-press cable-twist side-plank bird-dog', 2),
  ],
  C: [
    slot('C-legs', 'main', 'db-split-squat step-up leg-press split-squat squat'),
    slot('C-push', 'main', 'incline-press db-bench floor-press chest-press push-up incline-push-up'),
    slot('C-pull', 'main', 'db-row row-machine cable-row band-row table-row'),
    slot('C-hinge', 'main', 'back-extension single-leg-rdl db-rdl single-leg-bridge glute-bridge hip-thrust'),
    slot('C-core', 'core', 'side-plank pallof-press bird-dog', 3),
    slot('C-calves', 'small', 'calf-raise db-calf-raise'),
    slot('C-curl', 'small', 'hammer-curl cable-curl band-curl', 2),
    slot('C-thighs', 'small', 'leg-extension hip-adduction step-up squat', 2),
    slot('C-side', 'small', 'cable-lateral-raise lateral-raise pike-push-up', 2),
    slot('C-triceps', 'small', 'triceps-extension triceps-pushdown assisted-dip close-push-up', 2),
  ],

  upper1: [
    slot('U1-press', 'main', 'chest-press db-bench floor-press push-up incline-push-up barbell-bench'),
    slot('U1-row', 'main', 'cable-row row-machine db-row band-row table-row barbell-row'),
    slot('U1-overhead', 'main', 'db-shoulder-press shoulder-press kneeling-press pike-push-up barbell-press'),
    slot(
      'U1-pulldown',
      'main',
      'lat-pulldown assisted-pull-up straight-arm-pulldown band-pulldown reverse-fly prone-w',
    ),
    slot('U1-core', 'core', 'pallof-press dead-bug bird-dog', 3),
    slot('U1-curl', 'small', 'db-curl cable-curl hammer-curl', 3),
    slot('U1-triceps', 'small', 'triceps-pushdown triceps-extension close-push-up', 2),
    slot('U1-side', 'small', 'lateral-raise cable-lateral-raise', 2),
    slot('U1-rear', 'small', 'face-pull reverse-fly band-pull-apart hammer-curl'),
  ],
  lower1: [
    slot('L1-squat', 'main', 'leg-press goblet-squat squat back-squat'),
    slot('L1-hinge', 'main', 'db-rdl single-leg-rdl back-extension glute-bridge barbell-rdl'),
    slot('L1-single', 'main', 'db-split-squat step-up split-squat'),
    slot('L1-curl', 'main', 'leg-curl back-extension single-leg-bridge'),
    slot('L1-core', 'core', 'cable-crunch reverse-crunch dead-bug', 3),
    slot('L1-calves', 'small', 'machine-calf-raise db-calf-raise calf-raise', 2),
    slot('L1-thighs', 'small', 'leg-extension hip-adduction step-up goblet-squat', 2),
    slot('L1-hold', 'core', 'side-plank plank'),
  ],
  upper2: [
    slot('U2-pulldown', 'main', 'lat-pulldown assisted-pull-up band-pulldown db-row table-row pull-up'),
    slot('U2-incline', 'main', 'incline-press db-bench floor-press chest-press push-up incline-push-up'),
    slot('U2-row', 'main', 'db-row row-machine cable-row band-row reverse-fly prone-w'),
    slot('U2-overhead', 'main', 'shoulder-press kneeling-press db-shoulder-press pike-push-up'),
    slot('U2-core', 'core', 'ab-machine reverse-crunch dead-bug', 3),
    slot('U2-side', 'small', 'cable-lateral-raise lateral-raise', 2),
    slot('U2-chest', 'small', 'chest-fly push-up'),
    slot('U2-curl', 'small', 'hammer-curl cable-curl band-curl', 2),
    slot('U2-triceps', 'small', 'triceps-extension triceps-pushdown assisted-dip close-push-up', 2),
  ],
  lower2: [
    slot('L2-hinge', 'main', 'back-extension single-leg-rdl db-rdl single-leg-bridge deadlift'),
    slot('L2-squat', 'main', 'goblet-squat leg-press squat'),
    slot('L2-curl', 'main', 'leg-curl db-rdl glute-bridge'),
    slot('L2-single', 'main', 'step-up db-split-squat split-squat hip-thrust'),
    slot('L2-core', 'core', 'side-plank bird-dog', 2),
    slot('L2-calves', 'small', 'db-calf-raise machine-calf-raise calf-raise', 2),
    slot('L2-thighs', 'small', 'hip-abduction leg-extension db-split-squat', 2),
    slot('L2-hold', 'core', 'farmers-carry plank knee-plank', 2),
  ],

  push1: [
    slot('P1-press', 'main', 'chest-press db-bench floor-press push-up barbell-bench'),
    slot('P1-overhead', 'main', 'db-shoulder-press shoulder-press kneeling-press pike-push-up barbell-press'),
    slot('P1-incline', 'main', 'incline-press push-up incline-push-up'),
    slot('P1-core', 'core', 'dead-bug pallof-press', 2),
    slot('P1-side', 'small', 'lateral-raise cable-lateral-raise', 2),
    slot('P1-triceps', 'small', 'triceps-pushdown triceps-extension close-push-up', 2),
    slot('P1-chest', 'small', 'chest-fly close-push-up incline-push-up'),
  ],
  pull1: [
    slot('Q1-pulldown', 'main', 'lat-pulldown assisted-pull-up band-pulldown db-row table-row pull-up'),
    slot('Q1-row', 'main', 'cable-row row-machine db-row band-row table-row barbell-row'),
    slot('Q1-rear', 'main', 'face-pull reverse-fly band-pull-apart prone-w'),
    slot('Q1-core', 'core', 'cable-crunch reverse-crunch', 2),
    slot('Q1-curl', 'small', 'db-curl cable-curl band-curl', 2),
    slot('Q1-lats', 'small', 'straight-arm-pulldown prone-w table-row'),
    slot('Q1-hammer', 'small', 'hammer-curl cable-curl db-curl'),
  ],
  legs1: [
    slot('G1-squat', 'main', 'leg-press goblet-squat squat back-squat'),
    slot('G1-hinge', 'main', 'db-rdl single-leg-rdl glute-bridge barbell-rdl'),
    slot('G1-single', 'main', 'db-split-squat step-up split-squat'),
    slot('G1-core', 'core', 'plank side-plank', 2),
    slot('G1-curl', 'small', 'leg-curl back-extension single-leg-bridge'),
    slot('G1-calves', 'small', 'machine-calf-raise db-calf-raise calf-raise', 2),
    slot('G1-thighs', 'small', 'leg-extension hip-adduction step-up goblet-squat', 2),
  ],
  push2: [
    slot('P2-incline', 'main', 'incline-press db-bench floor-press push-up'),
    slot('P2-overhead', 'main', 'shoulder-press kneeling-press db-shoulder-press pike-push-up'),
    slot('P2-press', 'main', 'db-bench chest-press push-up incline-push-up'),
    slot('P2-core', 'core', 'pallof-press bird-dog', 2),
    slot('P2-side', 'small', 'cable-lateral-raise lateral-raise', 2),
    slot('P2-triceps', 'small', 'triceps-extension triceps-pushdown assisted-dip close-push-up', 2),
    slot('P2-chest', 'small', 'chest-fly close-push-up incline-push-up'),
  ],
  pull2: [
    slot('Q2-row', 'main', 'db-row row-machine cable-row band-row table-row'),
    slot(
      'Q2-pulldown',
      'main',
      'lat-pulldown assisted-pull-up band-pulldown reverse-fly table-row prone-w pull-up',
    ),
    slot('Q2-back', 'main', 'row-machine cable-row prone-w'),
    slot('Q2-core', 'core', 'ab-machine reverse-crunch dead-bug', 3),
    slot('Q2-curl', 'small', 'hammer-curl db-curl band-curl', 2),
    slot('Q2-rear', 'small', 'reverse-fly face-pull band-pull-apart', 2),
    slot('Q2-cable-curl', 'small', 'cable-curl db-curl hammer-curl'),
  ],
  legs2: [
    slot('G2-hinge', 'main', 'back-extension single-leg-rdl db-rdl single-leg-bridge deadlift'),
    slot('G2-squat', 'main', 'goblet-squat leg-press squat'),
    slot('G2-single', 'main', 'step-up db-split-squat split-squat hip-thrust'),
    slot('G2-core', 'core', 'side-plank bird-dog', 2),
    slot('G2-curl', 'small', 'leg-curl db-rdl glute-bridge'),
    slot('G2-calves', 'small', 'db-calf-raise machine-calf-raise calf-raise', 2),
    slot('G2-thighs', 'small', 'hip-abduction leg-extension db-split-squat', 2),
  ],
};

const FOCUS: Record<Exclude<Focus, 'balanced'>, { muscles: MuscleGroup[]; extra: Slot[] }> = {
  arms: {
    muscles: ['biceps', 'triceps', 'shoulders'],
    extra: [
      slot('F-curl', 'small', 'cable-curl hammer-curl db-curl band-curl', 2),
      slot('F-triceps', 'small', 'triceps-extension triceps-pushdown close-push-up', 2),
    ],
  },
  chest: {
    muscles: ['chest'],
    extra: [slot('F-chest', 'small', 'chest-fly push-up close-push-up incline-push-up')],
  },
  back: {
    muscles: ['back'],
    extra: [slot('F-back', 'small', 'straight-arm-pulldown reverse-fly band-pulldown prone-w table-row')],
  },
  legs: {
    muscles: ['thighs', 'hamstrings', 'glutes', 'calves'],
    extra: [slot('F-legs', 'small', 'leg-extension step-up split-squat squat single-leg-bridge calf-raise')],
  },
  core: { muscles: ['core'], extra: [slot('F-core', 'core', 'reverse-crunch plank dead-bug side-plank')] },
};

const LEVEL: Record<Place, number> = { none: 0, dumbbells: 1, gym: 2 };
/** What there is to work out with. A profile is one too. */
export interface Kit {
  place?: Place;
  bands?: boolean;
}
export function fits(id: string, kit: Kit): boolean {
  const { needs } = FACTS[id]!;
  return needs === 'bands' ? !!kit.bands : LEVEL[needs] <= LEVEL[kit.place ?? 'gym'];
}

/** Minutes for one set, with its rest. */
export const setMinutes = (id: string, kind: SlotKind) =>
  (kind === 'main' ? 2.25 : kind === 'small' ? 1.9 : 1.5) + (isPerSide(EXERCISES[id]!) ? 0.4 : 0);

export const WARM_UP_MINUTES = 5;

export interface PlannedSlot extends Slot {
  sets: number;
}

/** Growth levels off at about 11 sets for a muscle in one workout, counting helpers as half. */
const MOST_PER_WORKOUT = 11;

/** Minutes of lifting in a long workout. An hour leaves about this much after the warm-up and cardio. */
const LONG = 40;

/** Picks which slots fit in the time, then adds third sets while there's room. */
/**
 * With no equipment there are only so many ways to push or pull. Rather than four kinds of push-up, those
 * days keep their two best moves and add some legs.
 */
const NO_GEAR_LEGS: Record<'push' | 'pull', Slot[]> = {
  push: [slot('N1-squat', 'main', 'squat'), slot('N1-hips', 'main', 'glute-bridge')],
  pull: [slot('N2-single', 'main', 'split-squat'), slot('N2-hips', 'main', 'single-leg-bridge')],
};

function slotsAt(workout: WorkoutId, kit: Kit): Slot[] {
  const slots = SLOTS[workout].filter((s) => s.options.some((id) => fits(id, kit)));
  const day = workout.startsWith('push') ? 'push' : workout.startsWith('pull') ? 'pull' : null;
  if (kit.place !== 'none' || !day) return slots;
  const seen = new Set<string>();
  const own = slots
    .filter((s) => s.kind === 'main')
    .filter((s) => {
      const best = s.options.find((id) => fits(id, kit) && !seen.has(id));
      if (!best) return false;
      seen.add(best);
      return true;
    })
    .slice(0, 2);
  const [first, second] = NO_GEAR_LEGS[day];
  // Taking turns lets one half rest while the other works.
  return [own[0]!, first!, ...own.slice(1), second!, ...slots.filter((s) => s.kind === 'core')];
}

export function planSlots(options: {
  workout: WorkoutId;
  phase: Phase;
  kit: Kit;
  focus: Focus;
  /** Minutes for lifting alone. */
  budget: number;
}): PlannedSlot[] {
  const { workout, phase, kit, budget } = options;
  const focus = options.focus === 'balanced' ? null : FOCUS[options.focus];
  const usable = (s: Slot) => s.options.some((id) => fits(id, kit));
  const all = slotsAt(workout, kit);
  const inFocus = (s: Slot) => {
    const best = s.options.find((id) => fits(id, kit))!;
    return !!focus && FACTS[best]!.main.some((m) => focus.muscles.includes(m));
  };
  const cost = (s: Slot) =>
    setMinutes(
      s.options.find((id) => fits(id, kit))!,
      s.kind,
    );

  // On a split, extra work goes on the days that already train those muscles.
  const trained = new Set(all.flatMap((s) => FACTS[s.options.find((id) => fits(id, kit))!]!.main));
  const extra =
    focus?.extra
      .filter(usable)
      .filter(
        (s) =>
          ['A', 'B', 'C'].includes(workout) ||
          FACTS[s.options.find((id) => fits(id, kit))!]!.main.some((m) => trained.has(m)),
      ) ?? [];

  const mains = all.filter((s) => s.kind === 'main');
  const core = all.filter((s) => s.kind === 'core');

  const chosen: PlannedSlot[] = [];
  let used = 0;
  const room = (minutes: number) => used + minutes <= budget + 0.5;
  const add = (s: Slot) => {
    // The main lifts always stay, even when time is very short.
    if (s.kind !== 'main' && (!room(2 * cost(s)) || full(s, 2))) return;
    chosen.push({ ...s, sets: 2 });
    used += 2 * cost(s);
  };
  /** Whether another set would go past what one workout can use for a muscle. */
  const full = (s: Slot, more: number) => {
    const best = (c: Slot) => c.options.find((id) => fits(id, kit))!;
    const sets = countSets(chosen.map((c) => ({ exercise: best(c), sets: c.sets })));
    return FACTS[best(s)]!.main.some((m) => sets[m] + more > MOST_PER_WORKOUT);
  };
  const isSmall = (s: Slot) => s.kind === 'small';

  // Everything gets two sets first, since covering the whole body matters most. Then the big lifts get a
  // third set, and any time left goes to more small exercises.
  mains.forEach(add);
  if (phase === 1) core.forEach(add);
  else {
    const small = all.filter(isSmall);
    const smalls = [...small.filter(inFocus), ...extra, ...small.filter((s) => !inFocus(s))];
    add(core[0]!);
    // With an hour, one more small exercise does more good than a third set of everything big.
    const early = phase === 3 && budget >= LONG ? 3 : 2;
    smalls.slice(0, early).forEach(add);
    // Early on, two sets and two smaller exercises are plenty to learn at once.
    if (phase === 3) {
      for (const s of [...chosen.filter(inFocus), ...chosen.filter((c) => c.kind === 'main' && !inFocus(c))])
        if (room(cost(s)) && !full(s, 1)) {
          s.sets = 3;
          used += cost(s);
        }
      smalls.slice(early).forEach(add);
    }
    core.slice(1).forEach(add);
  }
  // Core goes last, so a tired middle doesn't limit the big lifts.
  return [...chosen.filter((s) => s.kind !== 'core'), ...chosen.filter((s) => s.kind === 'core')];
}

/** The first 16 workouts use the first choices. After that, smaller exercises change every 18 workouts. */
export const BLOCK = 18;
export const blockAfter = (workouts: number) => (workouts < 16 ? 0 : 1 + Math.floor((workouts - 16) / BLOCK));

/** Other exercises for the same main muscle, closest match first. */
export function similar(id: string, kit: Kit): string[] {
  const [main, ...rest] = FACTS[id]!.main;
  const shared = (x: string) => FACTS[x]!.main.filter((m) => rest.includes(m)).length;
  return Object.keys(FACTS)
    .filter((x) => x !== id && main && FACTS[x]!.main[0] === main && fits(x, kit))
    .sort((a, b) => shared(b) - shared(a))
    .slice(0, 6);
}

/** Every slot by ID, for showing favorites. */
export const ALL_SLOTS: Slot[] = [
  ...Object.values(SLOTS).flat(),
  ...Object.values(FOCUS).flatMap((x) => x.extra),
  ...Object.values(NO_GEAR_LEGS).flat(),
];

/** Weekly sets for each muscle group, counting helpers as half. */
export function countSets(items: { exercise: string; sets: number }[]): Record<MuscleGroup, number> {
  const totals = Object.fromEntries(Object.keys(MUSCLES).map((m) => [m, 0])) as Record<MuscleGroup, number>;
  for (const { exercise, sets } of items) {
    const facts = FACTS[exercise];
    for (const m of facts?.main ?? []) totals[m] += sets;
    for (const m of facts?.helps ?? []) totals[m] += sets / 2;
  }
  return totals;
}
