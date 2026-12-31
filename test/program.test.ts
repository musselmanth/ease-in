import { describe, expect, it } from 'vitest';
import { cardioPlan, cardioSteps, heartGoal, timerAt, weekHeartMinutes } from '../src/plan/cardio';
import { planDays, readLog, type State } from '../src/plan/engine';
import { EXERCISES, VIDEOS } from '../src/plan/exercises';
import { ALL_SLOTS, countSets, FACTS, fits, similar } from '../src/plan/program';
import { platesFor } from '../src/plan/units';
import {
  cardioFor,
  pairedMinutes,
  pairUp,
  slotsFor,
  targetsFor,
  workoutMinutes,
  workoutTargets,
} from '../src/plan/progress';
import { CIRCUITS, circuitSteps, customSlots, LIBRARY, libraryTargets } from '../src/plan/library';
import { stretchSteps } from '../src/plan/stretches';
import { rotationFor } from '../src/plan/styles';
import type { LogEvent, NewEvent, Phase, Profile, WorkoutId } from '../src/plan/types';

const DAY = '2027-01-01';
const base: Profile = {
  sex: 'male',
  age: 35,
  weightLb: 200,
  experience: 'new',
  week: ['lift', 'rest', 'lift', 'rest', 'lift', 'rest', 'yoga'],
};
const START = { 1: 0, 2: 6, 3: 20 };

function stateWith(profile: Partial<Profile>, workouts = 0, ...events: NewEvent[]): State {
  const all: NewEvent[] = [
    { type: 'profile', day: '2026-12-01', profile: { ...base, ...profile } },
    ...Array.from({ length: workouts }, (): NewEvent => ({
      type: 'done',
      day: '2026-12-30',
      workout: 'A',
      results: [],
      cardio: false,
    })),
    ...events,
  ];
  return readLog(all.map((e, i) => ({ ...e, id: String(i), at: i }) as LogEvent));
}
const rotation = (phase: Phase): WorkoutId[] => (phase === 1 ? ['A', 'B'] : ['A', 'B', 'C']);

const PLACES = ['gym', 'dumbbells', 'none'] as const;
const TIMES = [30, 45, 60] as const;
const FOCUSES = ['balanced', 'arms', 'chest', 'back', 'legs', 'core'] as const;

describe('splits', () => {
  for (const style of ['split', 'ppl'] as const)
    for (const place of PLACES)
      for (const minutes of TIMES)
        for (const focus of FOCUSES)
          it(`covers the body: ${style}, ${place}, ${minutes} minutes, ${focus}`, () => {
            const state = stateWith({ style, place, minutes, focus }, 20);
            const rotation = rotationFor(state.profile!, 3);
            const all = rotation.map((w) => {
              const targets = workoutTargets(w, 3, state, DAY);
              const ids = targets.map((t) => t.exercise.id);
              expect(new Set(ids).size, `${w} repeats an exercise`).toBe(ids.length);
              for (const id of ids) expect(fits(id, place), id).toBe(true);
              expect(targets.length, w).toBeGreaterThanOrEqual(3);
              const cardio = cardioFor(w, 3, state.profile!);
              expect(workoutMinutes(targets, cardio.minutes), w).toBeLessThanOrEqual(minutes + 5);
              const sets = countSets(targets.map((t) => ({ exercise: t.exercise.id, sets: t.sets })));
              // Gains level off at about 11 sets for a muscle in one workout.
              for (const [muscle, n] of Object.entries(sets))
                expect(n, `${w} ${muscle}`).toBeLessThanOrEqual(12.5);
              return sets;
            });
            const total = (m: 'chest' | 'back' | 'thighs' | 'hamstrings' | 'glutes' | 'shoulders') =>
              all.reduce((sum, sets) => sum + sets[m], 0);
            for (const m of ['chest', 'back', 'thighs', 'hamstrings', 'glutes', 'shoulders'] as const)
              expect(total(m), m).toBeGreaterThanOrEqual(4);
          });
});

describe('program', () => {
  it('has facts for every exercise, and every exercise is used', () => {
    expect(Object.keys(FACTS).sort()).toEqual(Object.keys(EXERCISES).sort());
    const used = new Set([
      ...ALL_SLOTS.flatMap((s) => s.options),
      ...LIBRARY.flatMap((w) => w.slots.flatMap((s) => s.options)),
      ...CIRCUITS.flatMap((c) => c.moves),
    ]);
    expect(Object.keys(EXERCISES).filter((id) => !used.has(id))).toEqual([]);
    expect(new Set(ALL_SLOTS.map((s) => s.id)).size).toBe(ALL_SLOTS.length);
    for (const s of ALL_SLOTS) for (const id of s.options) expect(EXERCISES[id], id).toBeDefined();
    for (const { harder } of Object.values(FACTS)) if (harder) expect(EXERCISES[harder]).toBeDefined();
  });

  for (const place of PLACES)
    for (const minutes of TIMES)
      for (const focus of FOCUSES)
        it(`covers the body: ${place}, ${minutes} minutes, ${focus}`, () => {
          for (const phase of [1, 2, 3] as const) {
            const state = stateWith({ place, minutes, focus }, START[phase]);
            const items = rotation(phase).flatMap((w) => {
              const targets = workoutTargets(w, phase, state, DAY);
              const ids = targets.map((t) => t.exercise.id);
              expect(new Set(ids).size, `${w} repeats an exercise`).toBe(ids.length);
              for (const id of ids) expect(fits(id, place), id).toBe(true);
              expect(targets.length).toBeGreaterThanOrEqual(5);
              const total = workoutMinutes(targets, cardioFor(w, phase, state.profile!).minutes);
              expect(total).toBeLessThanOrEqual(Math.max(minutes, 30));
              return targets.map((t) => ({ exercise: t.exercise.id, sets: t.sets }));
            });
            const sets = countSets(items);
            // The first four workouts are for learning, with two workouts a week.
            const least = phase === 1 ? 2 : 4;
            for (const muscle of [
              'chest',
              'back',
              'shoulders',
              'thighs',
              'hamstrings',
              'glutes',
              'core',
            ] as const)
              expect(sets[muscle], `${muscle} in phase ${phase}`).toBeGreaterThanOrEqual(least);
            if (phase > 1)
              for (const muscle of ['biceps', 'triceps'] as const)
                expect(sets[muscle]).toBeGreaterThanOrEqual(2);
            if (phase > 1 && minutes > 30 && (focus === 'balanced' || focus === 'legs'))
              expect(sets.calves).toBeGreaterThanOrEqual(2);
          }
        });

  it('gives a focus area more sets than a balanced plan', () => {
    const muscles = { arms: 'biceps', chest: 'chest', back: 'back', legs: 'thighs', core: 'core' } as const;
    for (const [focus, muscle] of Object.entries(muscles)) {
      const count = (f: any) => {
        const state = stateWith({ focus: f, minutes: 60 }, 20);
        return countSets(
          rotation(3).flatMap((w) =>
            workoutTargets(w, 3, state, DAY).map((t) => ({ exercise: t.exercise.id, sets: t.sets })),
          ),
        )[muscle];
      };
      expect(count(focus), focus).toBeGreaterThan(count('balanced'));
    }
  });

  const names = (state: State, w: WorkoutId, phase: Phase = 3) =>
    workoutTargets(w, phase, state, DAY).map((t) => t.exercise.id);

  it('keeps the first workouts the same as before', () => {
    expect(names(stateWith({}), 'A', 1)).toEqual([
      'leg-press',
      'chest-press',
      'cable-row',
      'db-rdl',
      'dead-bug',
      'plank',
    ]);
    expect(names(stateWith({}), 'B', 1)).toEqual([
      'goblet-squat',
      'lat-pulldown',
      'db-shoulder-press',
      'leg-curl',
      'cable-crunch',
      'pallof-press',
    ]);
  });

  it('rotates smaller exercises over the months but keeps the big lifts', () => {
    const [before, after] = [names(stateWith({}, 15), 'A'), names(stateWith({}, 16), 'A')];
    expect(after.slice(0, 4)).toEqual(before.slice(0, 4));
    expect(after).not.toEqual(before);
    expect(names(stateWith({ steady: true }, 16), 'A')).toEqual(before);
  });

  it('uses favorites, and works around missing equipment', () => {
    const favorite: NewEvent = { type: 'prefer', day: DAY, slot: 'A-push', exercise: 'db-bench' };
    expect(names(stateWith({}, 0, favorite), 'A', 1)[1]).toBe('db-bench');
    const missing: NewEvent = { type: 'equipment', day: DAY, exercise: 'db-bench', missing: true };
    expect(names(stateWith({}, 0, favorite, missing), 'A', 1)[1]).toBe('chest-press');
  });

  it('moves up to a harder bodyweight exercise once one gets easy', () => {
    const push = (reps: number): NewEvent => ({
      type: 'done',
      day: '2026-12-31',
      workout: 'A',
      cardio: false,
      results: [
        {
          exercise: 'incline-push-up',
          weight: 0,
          aim: reps,
          plannedSets: 2,
          sets: [reps, reps],
          feel: 'good',
        },
      ],
    });
    expect(names(stateWith({ place: 'none' }, 0, push(12)), 'A', 1)[1]).toBe('incline-push-up');
    expect(names(stateWith({ place: 'none' }, 0, push(20)), 'A', 1)[1]).toBe('push-up');
  });

  it('has shorter and lighter versions', () => {
    const state = stateWith({}, 20);
    expect(slotsFor('A', 3, state.profile!, 'short').length).toBe(4);
    const full = workoutTargets('A', 3, state, DAY)[0]!;
    const light = workoutTargets('A', 3, state, DAY, 'light')[0]!;
    expect(light.weight).toBeLessThan(full.weight);
    // A light day doesn't change the next real one.
    const results = [
      { exercise: 'leg-press', weight: 70, aim: 10, plannedSets: 2, sets: [10, 10], feel: 'easy' as const },
    ];
    const after = stateWith({}, 0, {
      type: 'done',
      day: '2026-12-31',
      workout: 'A',
      cardio: false,
      light: true,
      results,
    });
    expect(workoutTargets('A', 1, after, DAY)[0]).toMatchObject({ weight: 90, why: 'first' });
  });
});

describe('cardio', () => {
  const active = (day: string, minutes: number, effort: 0 | 1 | 2, intervals?: boolean): NewEvent => ({
    type: 'active',
    day,
    activity: 'bike',
    minutes,
    effort,
    intervals,
  });

  it('counts hard minutes twice, light ones not at all, and workout cardio too', () => {
    const events: NewEvent[] = [
      active('2026-12-28', 20, 1),
      active('2026-12-29', 10, 2),
      active('2026-12-30', 60, 0),
      { type: 'done', day: '2026-12-31', workout: 'A', results: [], cardio: true, cardioMinutes: 15 },
      { type: 'done', day: '2026-12-27', workout: 'A', results: [], cardio: true },
    ];
    expect(weekHeartMinutes(stateWith({}, 0, ...events), '2026-12-31')).toBe(20 + 20 + 15 + 10);
  });

  it('builds the weekly goal up to 150', () => {
    const state = stateWith({});
    expect(heartGoal(state, '2026-12-01')).toBe(60);
    const weeks = ['01', '08', '15', '22'].map((d) => active(`2026-12-${d}`, 30, 1));
    const busy = stateWith({}, 0, ...weeks, active('2026-12-29', 30, 1), active('2027-01-05', 30, 1));
    expect(heartGoal(busy, '2026-12-08')).toBe(75);
    expect(heartGoal(busy, '2027-01-12')).toBe(150);
    // It eases off after time away, and starts over after a long one.
    expect(heartGoal(busy, '2027-02-09')).toBe(120);
    expect(heartGoal(busy, '2027-04-13')).toBe(60);
  });

  it('adds one interval session a week after some steady cardio, and makes them longer over time', () => {
    expect(cardioPlan(stateWith({}, 0, active('2026-12-20', 20, 1)), DAY, 'bike').kind).toBe('steady');
    expect(cardioPlan(stateWith({}, 6), DAY, 'bike').kind).toBe('steady');
    const ready = [active('2026-12-20', 20, 1)];
    expect(cardioPlan(stateWith({}, 6, ...ready), DAY, 'bike')).toMatchObject({
      kind: 'intervals',
      interval: { hard: 1 },
    });
    expect(cardioPlan(stateWith({}, 6, ...ready), DAY, 'bike', true).kind).toBe('steady');
    expect(cardioPlan(stateWith({}, 6, ...ready, active('2026-12-29', 26, 2, true)), DAY, 'bike').kind).toBe(
      'steady',
    );
    const many = ['2026-12-01', '2026-12-08', '2026-12-15'].map((d) => active(d, 26, 2, true));
    expect(cardioPlan(stateWith({}, 6, ...ready, ...many), DAY, 'bike').interval.hard).toBe(2);
  });

  it('has timers that add up', () => {
    for (const count of [0, 3, 6, 9]) {
      const sessions = Array.from({ length: count }, () => active('2026-12-10', 26, 2, true));
      const plan = cardioPlan(stateWith({}, 6, active('2026-12-20', 20, 1), ...sessions), DAY, 'cardio');
      expect(plan.kind).toBe('intervals');
      expect(cardioSteps(plan).reduce((sum, s) => sum + s.seconds, 0)).toBe(plan.minutes * 60);
    }
  });
});

describe('going back and forth', () => {
  it('pairs exercises that share no muscles, loses nothing and saves time', () => {
    for (const place of PLACES)
      for (const w of ['A', 'B', 'C', 'upper1', 'legs2'] as WorkoutId[]) {
        const targets = workoutTargets(w, 3, stateWith({ place }, 20), DAY);
        const paired = pairUp(targets);
        expect(paired.map((t) => t.exercise.id).sort()).toEqual(targets.map((t) => t.exercise.id).sort());
        paired.forEach((t, i) => {
          const other = paired.find((x, j) => j !== i && t.pair !== undefined && x.pair === t.pair);
          if (!other) return;
          const muscles = (id: string) => [...FACTS[id]!.main, ...(FACTS[id]!.helps ?? [])];
          expect(muscles(t.exercise.id).filter((m) => muscles(other.exercise.id).includes(m))).toEqual([]);
        });
        expect(pairedMinutes(paired, 10)).toBeLessThanOrEqual(workoutMinutes(targets, 10));
      }
    const full = workoutTargets('A', 3, stateWith({ minutes: 60 }, 20), DAY);
    expect(workoutMinutes(full, 0) - pairedMinutes(pairUp(full), 0)).toBeGreaterThanOrEqual(10);
  });
});

describe('library', () => {
  it('fits every place, with no repeats', () => {
    for (const place of PLACES) {
      const state = stateWith({ place });
      const open = LIBRARY.flatMap((w) => libraryTargets(w, state, DAY) ?? []);
      expect(open.length, place).toBeGreaterThan(20);
      for (const w of LIBRARY) {
        const ids = libraryTargets(w, state, DAY)?.map((t) => t.exercise.id) ?? [];
        expect(new Set(ids).size, w.id).toBe(ids.length);
        for (const id of ids) expect(fits(id, place), `${w.id} ${id}`).toBe(true);
      }
    }
    for (const c of CIRCUITS) {
      for (const id of c.moves) expect(fits(id, c.needs), id).toBe(true);
      expect(circuitSteps(c)).toHaveLength(2 * c.rounds * c.moves.length);
    }
  });
  it('never moves the plan along', () => {
    const extra: NewEvent = {
      type: 'done',
      day: DAY,
      workout: 'A',
      extra: 'Arms',
      results: [],
      cardio: false,
    };
    const state = stateWith({}, 0, extra);
    const plan = planDays(state, DAY, DAY);
    expect(plan.at(-1)!.next).toBe('A');
    expect(plan.at(-1)!.phase).toBe(1);
  });
  it('keeps the exercises someone chose, even with barbells on', () => {
    const state = stateWith({ barbells: true }, 6);
    const slots = customSlots([{ exercise: 'kb-swing', sets: 2 }], (id) => similar(id, 'gym'));
    expect(targetsFor(slots, state, DAY)[0]!.exercise.id).toBe('kb-swing');
  });
  it('uses barbells when asked, never below the empty bar', () => {
    const state = stateWith({ barbells: true, weightLb: 110, sex: 'female' }, 5);
    const targets = workoutTargets('A', 2, state, DAY).filter((t) => t.exercise.gear === 'barbell');
    expect(targets.map((t) => t.exercise.id)).toContain('back-squat');
    for (const t of targets) expect(t.weight).toBeGreaterThanOrEqual(45);
    expect(platesFor(190, 'lb')).toEqual([45, 25, 2.5]);
    expect(platesFor(60, 'kg')).toEqual([20]);
  });
});

describe('push, pull, legs on a trip with no equipment', () => {
  const state = stateWith({ style: 'ppl', experience: 'some' }, 20, {
    type: 'place',
    day: DAY,
    place: 'none',
    until: '2027-01-10',
  });
  for (const workout of ['push1', 'push2', 'pull1', 'pull2'] as const)
    it(`${workout} mixes in legs instead of repeating one move`, () => {
      const ids = workoutTargets(workout, 3, state, DAY).map((t) => t.exercise.id);
      expect(ids.length).toBeGreaterThanOrEqual(4);
      expect(new Set(ids).size).toBe(ids.length);
      expect(ids.filter((id) => id.includes('push-up')).length).toBeLessThanOrEqual(2);
      const legs = ids.filter((id) => FACTS[id]!.main.some((m) => m === 'glutes'));
      expect(legs).toHaveLength(2);
    });
});

describe('the stretching timer', () => {
  const steps = stretchSteps(true);
  const second = steps.findIndex((s, i) => i > 0 && s.wait);
  const start = steps.slice(0, second).reduce((sum, s) => sum + s.seconds, 0);
  it('shows a stretch and waits, then stops before the next new one', () => {
    expect(timerAt(steps, 0)).toMatchObject({ index: 0, waiting: true });
    expect(timerAt(steps, 0, 0)).toMatchObject({ index: 0, waiting: false });
    expect(timerAt(steps, 0, 5)).toMatchObject({ index: 0, waiting: false, elapsed: 5 });
    // The other side follows without a tap.
    expect(timerAt(steps, 0, 40)).toMatchObject({ index: 2, waiting: false });
    // Even after the phone has been away for an hour.
    expect(timerAt(steps, 0, 3600)).toMatchObject({ index: second, waiting: true, elapsed: start });
    expect(timerAt(steps, start, 5)).toMatchObject({ index: second, waiting: false });
  });
  it('reaches the end', () => {
    const total = steps.reduce((sum, s) => sum + s.seconds, 0);
    expect(timerAt(steps, total - 10, 60).elapsed).toBe(total);
  });
});

describe('a gym with only machines and cables', () => {
  const off = Object.values(EXERCISES).filter((e) => !['stack', 'floor'].includes(e.gear));
  const missing = off.map((e): NewEvent => ({ type: 'equipment', day: DAY, exercise: e.id, missing: true }));
  it('presses on a machine every time, not on the floor', () => {
    const state = stateWith({ experience: 'some' }, 20, ...missing);
    for (const workout of ['A', 'C'] as const)
      expect(workoutTargets(workout, 3, state, DAY).map((t) => t.exercise.id)).toContain('chest-press');
  });
});

describe('videos', () => {
  it('belong to real exercises, once each', () => {
    const ids = Object.values(VIDEOS).map((v) => v.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[\w-]{11}$/);
    for (const id of Object.keys(VIDEOS)) expect(EXERCISES[id], id).toBeDefined();
  });
});
