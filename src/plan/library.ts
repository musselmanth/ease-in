import type { TimerStep } from './cardio';
import type { State } from './engine';
import { EXERCISES, isPerSide } from './exercises';
import { fits, setMinutes, WARM_UP_MINUTES, type PlannedSlot, type SlotKind } from './program';
import { placeOn, targetsFor, type Target } from './progress';
import type { Day, Place } from './types';

/** A ready-made workout. Each line lists the best choice first, then stand-ins for other places. */
export interface LibraryWorkout {
  id: string;
  name: string;
  about: string;
  slots: PlannedSlot[];
}

const workout = (id: string, name: string, about: string, lines: string[]): LibraryWorkout => ({
  id,
  name,
  about,
  slots: lines.map((line, i) => {
    const [kind, sets, ...options] = line.split(' ');
    return { id: `X-${id}-${i + 1}`, kind: kind as SlotKind, sets: Number(sets), options, fixed: true };
  }),
});

export const LIBRARY: LibraryWorkout[] = [
  workout('abs', 'Abs', 'Four moves for the whole middle', [
    'core 2 cable-crunch reverse-crunch',
    'core 2 dead-bug bird-dog',
    'core 2 side-plank',
    'core 2 plank knee-plank',
  ]),
  workout('arms', 'Arms', 'Biceps, triceps and shoulders', [
    'small 3 cable-curl db-curl band-curl',
    'small 3 triceps-pushdown triceps-extension close-push-up',
    'small 2 hammer-curl',
    'small 2 triceps-extension pike-push-up',
    'small 3 lateral-raise',
  ]),
  workout('glutes', 'Glutes and hamstrings', 'The back of your legs, from the hips down', [
    'main 3 hip-thrust single-leg-bridge',
    'main 3 db-rdl glute-bridge',
    'main 2 db-split-squat split-squat',
    'small 2 leg-curl kb-swing',
    'core 2 bird-dog',
  ]),
  workout('legs', 'Leg day', 'Thighs, hamstrings, glutes and calves', [
    'main 3 leg-press goblet-squat squat',
    'main 3 db-rdl single-leg-bridge',
    'main 2 step-up split-squat',
    'small 2 leg-extension wall-sit',
    'small 2 leg-curl glute-bridge',
    'small 2 machine-calf-raise db-calf-raise calf-raise',
  ]),
  workout('chest', 'Chest and triceps', 'Presses, a fly and a finisher', [
    'main 3 db-bench floor-press push-up',
    'main 3 incline-press incline-push-up',
    'small 2 chest-fly close-push-up',
    'small 2 triceps-pushdown triceps-extension',
  ]),
  workout('back', 'Back and posture', 'Good after a long day at a desk', [
    'main 3 cable-row db-row band-row table-row',
    'main 3 lat-pulldown band-pulldown reverse-fly prone-w',
    'small 2 face-pull band-pull-apart prone-w',
    'core 2 bird-dog',
    'core 2 dead-bug',
  ]),
  workout('shoulders', 'Shoulders', 'Front, side and back', [
    'main 3 db-shoulder-press pike-push-up',
    'small 3 cable-lateral-raise lateral-raise',
    'small 3 face-pull reverse-fly prone-w',
    'core 2 pallof-press side-plank',
  ]),
  workout('room', 'Hotel room', 'Whole body in a small space, no equipment', [
    'main 3 squat',
    'main 3 push-up',
    'main 3 single-leg-bridge',
    'main 2 split-squat',
    'small 2 pike-push-up',
    'core 2 plank',
  ]),
  workout('pair', 'One pair of dumbbells', 'Whole body without changing stations', [
    'main 3 goblet-squat',
    'main 3 floor-press',
    'main 3 db-row',
    'main 3 db-rdl',
    'small 2 kneeling-press',
    'core 2 side-plank',
  ]),
  workout('machines', 'All machines', 'Whole body, sitting down for most of it', [
    'main 3 leg-press',
    'main 3 chest-press',
    'main 3 row-machine',
    'main 2 leg-curl',
    'main 2 shoulder-press',
    'core 2 ab-machine',
  ]),
  workout('barbell', 'Barbell basics', 'The classic lifts, in a rack with safety bars', [
    'main 3 back-squat',
    'main 3 barbell-bench',
    'main 3 barbell-row',
    'main 2 barbell-press',
    'main 2 deadlift',
  ]),
];

/** Moves done against the clock, one after another. */
export interface Circuit {
  id: string;
  name: string;
  about: string;
  needs: Place;
  moves: string[];
  work: number;
  rest: number;
  rounds: number;
}

export const CIRCUITS: Circuit[] = [
  {
    id: 'seven',
    name: 'Seven-minute circuit',
    about: 'Ten moves, once through',
    needs: 'none',
    moves:
      'jumping-jack wall-sit push-up reverse-crunch squat high-knees plank split-squat close-push-up side-plank'.split(
        ' ',
      ),
    work: 30,
    rest: 12,
    rounds: 1,
  },
  {
    id: 'gentle',
    name: 'Low impact',
    about: 'No jumping, easy on the knees',
    needs: 'none',
    moves: 'high-knees squat incline-push-up glute-bridge bird-dog'.split(' '),
    work: 40,
    rest: 20,
    rounds: 3,
  },
  {
    id: 'sweat',
    name: 'Quick sweat',
    about: 'Whole body, breathing hard',
    needs: 'none',
    moves: 'jumping-jack squat mountain-climber push-up high-knees'.split(' '),
    work: 30,
    rest: 20,
    rounds: 4,
  },
  {
    id: 'core',
    name: 'Core circuit',
    about: 'All floor, all middle',
    needs: 'none',
    moves: 'dead-bug mountain-climber reverse-crunch plank bird-dog'.split(' '),
    work: 30,
    rest: 15,
    rounds: 3,
  },
  {
    id: 'dumbbell',
    name: 'Dumbbell circuit',
    about: 'Strength and heart together. Pick a light pair.',
    needs: 'dumbbells',
    moves: 'goblet-squat db-row kb-swing floor-press high-knees'.split(' '),
    work: 40,
    rest: 20,
    rounds: 3,
  },
];

export const circuitMinutes = (c: Circuit) =>
  Math.round((c.rounds * c.moves.length * (c.work + c.rest)) / 60);

export function circuitSteps(c: Circuit): TimerStep[] {
  const steps: TimerStep[] = [
    {
      label: 'Get ready',
      hint: `First up: ${EXERCISES[c.moves[0]!]!.name}.`,
      seconds: 10,
      effort: 'easy',
      exercise: c.moves[0]!,
      wait: true,
    },
  ];
  for (let round = 1; round <= c.rounds; round++)
    c.moves.forEach((id, i) => {
      const exercise = EXERCISES[id]!;
      const last = round === c.rounds && i === c.moves.length - 1;
      const next = EXERCISES[c.moves[(i + 1) % c.moves.length]!]!;
      steps.push({
        label: exercise.name,
        hint: isPerSide(exercise) ? 'Switch sides halfway.' : exercise.avoid,
        seconds: c.work,
        effort: 'hard',
        exercise: id,
      });
      if (!last)
        steps.push({
          label: 'Rest',
          hint: `Next: ${next.name}${i === c.moves.length - 1 ? `, round ${round + 1} of ${c.rounds}` : ''}.`,
          seconds: c.rest,
          effort: 'easy',
          exercise: next.id,
        });
    });
  return steps;
}

/** What a ready-made workout looks like with the equipment at hand, or null if most of it can't be done. */
export function libraryTargets(item: LibraryWorkout, state: State, day: Day): Target[] | null {
  const kit = placeOn(state, day);
  // Its first exercises are what it's about, so they all need a match.
  if (item.slots.slice(0, 2).some((s) => !s.options.some((id) => fits(id, kit)))) return null;
  const targets = targetsFor(item.slots, state, day);
  return targets.length >= Math.min(4, item.slots.length) ? targets : null;
}

export const libraryMinutes = (targets: Target[]) =>
  Math.round(
    (WARM_UP_MINUTES + targets.reduce((sum, t) => sum + t.sets * setMinutes(t.exercise.id, t.kind), 0)) / 5,
  ) * 5;

/** A workout someone put together. Every exercise can still be swapped while working out. */
export function customSlots(items: { exercise: string; sets: number }[], alike: (id: string) => string[]) {
  return items
    .filter((i) => EXERCISES[i.exercise])
    .map((i): PlannedSlot => ({
      id: '',
      kind: EXERCISES[i.exercise]!.load.kind === 'weight' ? 'main' : 'core',
      options: [i.exercise, ...alike(i.exercise)],
      sets: i.sets,
      fixed: true,
    }));
}
