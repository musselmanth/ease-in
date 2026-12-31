/**
 * A year of training for 17 made-up people, to see whether weights keep up and every muscle gets work.
 * Run: npx esbuild scripts/year.ts --bundle --platform=node | node
 */
// @ts-nocheck
const test = (_: string, f: () => void, _t?: number) => f();
import { readLog, planDays } from '../src/plan/engine';
import { workoutTargets, cardioFor, placeOn, workoutMinutes, pairUp } from '../src/plan/progress';
import { countSets } from '../src/plan/program';
import { EXERCISES } from '../src/plan/exercises';
import { addDays } from '../src/plan/dates';
const rng = (s: number) => () => (s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32;
const W: any = { 2: [0, 3], 3: [0, 2, 4], 4: [0, 1, 3, 4], 5: [0, 1, 2, 4, 5], 6: [0, 1, 2, 3, 4, 5] };
function run(name: string, prof: any, opt: { k: number; attend: number; grow: number }) {
  const r = rng(7);
  const p: any = {
    sex: 'male',
    age: 35,
    weightLb: 180,
    experience: 'new',
    week: [0, 1, 2, 3, 4, 5, 6].map((d) => (W[prof.days].includes(d) ? 'lift' : 'rest')),
    ...prof,
  };
  delete p.days;
  const start = '2026-01-04';
  const log: any[] = [{ type: 'profile', day: start, profile: p, id: 'p', at: 1 }];
  const one: Record<string, number> = {};
  const first: Record<string, number> = {};
  const hist: Record<string, any[]> = {};
  const sets: any[] = [];
  const mins: number[] = [];
  let n = 0;
  const used: Record<string, number> = {};
  for (let d = 0; d < 364; d++) {
    const day = addDays(start, d);
    const st = readLog(log);
    const today = planDays(st, day, day).find((x: any) => x.day === day)!;
    if (today.type !== 'lift' || today.status !== 'planned') continue;
    if (r() > opt.attend) continue;
    const T = workoutTargets(today.workout!, today.phase, st, day);
    mins.push(workoutMinutes(T, cardioFor(today.workout!, today.phase, placeOn(st, day)).minutes));
    n++;
    const results = T.map((t) => {
      const id = t.exercise.id;
      used[id] = (used[id] ?? 0) + 1;
      const w = t.exercise.load.kind === 'weight';
      one[id] ??= (w ? t.weight * (1 + 13 / 30) * opt.k : t.aim * 1.6 * opt.k) * (0.85 + 0.3 * r());
      const grown = one[id]! * (1 + opt.grow * (1 - Math.exp(-d / 150)));
      const cap = (w ? 30 * (grown / t.weight - 1) : grown) * (0.95 + 0.1 * r());
      const ss: number[] = [];
      for (let s = 0; s < t.sets; s++)
        ss.push(Math.max(1, Math.min(t.aim, Math.floor(cap - (w ? 1 : cap * 0.08) * s))));
      const rir = w
        ? cap - t.sets + 1 - t.aim
        : (cap * (1 - 0.08 * (t.sets - 1)) - t.aim) / (cap * 0.08 || 1);
      const feel = rir >= 4 ? 'easy' : rir >= 0.8 ? 'good' : 'hard';
      (hist[id] ??= []).push([d, t.weight, t.aim, +rir.toFixed(1), t.why]);
      return { exercise: id, weight: t.weight, aim: t.aim, plannedSets: t.sets, sets: ss, feel };
    });
    sets.push([d, T.map((t) => ({ exercise: t.exercise.id, sets: t.sets }))]);
    log.push({ type: 'done', id: 'd' + d, at: 10 + d, day, workout: today.workout, results, cardio: true });
  }
  const wk = countSets(sets.filter((s) => s[0] >= 182).flatMap((s) => s[1]));
  const per = Object.fromEntries(Object.entries(wk).map(([m, v]) => [m, +(v / 26).toFixed(1)]));
  const late = Object.entries(hist)
    .filter(([id]) => EXERCISES[id]!.load.kind === 'weight')
    .flatMap(([, h]) =>
      h
        .slice(3)
        .filter((x) => x[0] > 42)
        .map((x) => x[3]),
    );
  const early = Object.entries(hist)
    .filter(([id]) => EXERCISES[id]!.load.kind === 'weight')
    .flatMap(([, h]) => h.slice(0, 3).map((x) => x[3]));
  const pc = (a: number[], f: (x: number) => boolean) =>
    Math.round((100 * a.filter(f).length) / Math.max(1, a.length)) + '%';
  process.stdout.write(
    [
      name.padEnd(30),
      'n',
      n,
      'min',
      Math.min(...mins) + '-' + Math.max(...mins),
      '| early fail',
      pc(early, (x) => x < 0),
      '| late fail',
      pc(late, (x) => x < 0),
      'good',
      pc(late, (x) => x >= 0 && x <= 4),
      'easy>5',
      pc(late, (x) => x > 5),
      '|',
      Object.entries(per)
        .map(([m, v]) => m.slice(0, 5) + ' ' + v)
        .join(' '),
    ].join(' ') + '\n',
  );
  return hist;
}
test('year', () => {
  for (const [n, p, o] of [
    ['new 2d gym', { days: 2 }, {}],
    ['new 3d gym', { days: 3 }, {}],
    ['new 3d weak start', { days: 3 }, { k: 0.7 }],
    ['3d strong', { days: 3, experience: 'some' }, { k: 1.7 }],
    ['3d skips half', { days: 3 }, { attend: 0.5 }],
    ['3d 30min', { days: 3, minutes: 30 }, {}],
    ['3d 60min', { days: 3, minutes: 60 }, {}],
    ['4d split 60', { days: 4, style: 'split', experience: 'regular', minutes: 60 }, {}],
    ['4d split 30', { days: 4, style: 'split', experience: 'some', minutes: 30 }, {}],
    ['6d ppl 45', { days: 6, style: 'ppl', experience: 'regular' }, {}],
    ['3d ppl 45', { days: 3, style: 'ppl', experience: 'some' }, {}],
    ['3d dumbbells', { days: 3, place: 'dumbbells' }, {}],
    ['3d none', { days: 3, place: 'none' }, {}],
    ['woman 68 2d', { days: 2, sex: 'female', age: 68, weightLb: 140 }, { grow: 0.2 }],
    ['woman small', { days: 3, sex: 'female', age: 28, weightLb: 115 }, { k: 0.8 }],
    ['kg 3d', { days: 3, units: 'kg' }, {}],
    ['barbell 3d', { days: 3, experience: 'regular', barbells: true }, {}],
  ] as any)
    run(n, p, { k: 1.1, attend: 0.88, grow: 0.35, ...o });
  const h = run('trace', { days: 3 }, { k: 1.1, attend: 0.9, grow: 0.35 });
  for (const id of ['leg-press', 'chest-press', 'lateral-raise', 'plank', 'cable-curl'])
    process.stdout.write([id, (h[id] ?? []).map((x) => x.slice(1, 4).join('/')).join('  ')].join(' ') + '\n');
}, 120000);
