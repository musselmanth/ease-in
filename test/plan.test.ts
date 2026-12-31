import { describe, expect, it } from 'vitest';
import { addDays, weekday } from '../src/plan/dates';
import { coachNote } from '../src/plan/coach';
import { liftDays, moveOptions, planDays, readLog } from '../src/plan/engine';
import { mendLog } from '../src/plan/mend';
import { asPlanned, lookAhead, nextTarget, placeOn, workoutTargets } from '../src/plan/progress';
import type { DayType, Feel, LogEvent, NewEvent, Profile } from '../src/plan/types';

const week: DayType[] = ['lift', 'rest', 'lift', 'rest', 'lift', 'rest', 'yoga'];
const profile: Profile = { sex: 'male', age: 35, weightLb: 200, experience: 'new', week };
const START = '2026-12-30'; // a Wednesday

let n = 0;
const log = (...events: NewEvent[]) => events.map((e) => ({ ...e, id: String(++n), at: n }) as LogEvent);
const begin = (p = profile): NewEvent => ({ type: 'profile', day: START, profile: p });
const done = (day: string, workout: 'A' | 'B' | 'C' = 'A', results: any[] = []): NewEvent => ({
  type: 'done',
  day,
  workout,
  results,
  cardio: true,
});
const skip = (day: string): NewEvent => ({ type: 'skip', day, skipped: true });
const lifts = (events: LogEvent[], today: string, until: string) =>
  planDays(readLog(events), today, until)
    .filter((d) => d.type === 'lift' && d.status === 'planned')
    .map((d) => `${d.day} ${d.workout}`);

/** Four workouts finished, which starts phase 2. */
const phase2 = () => [
  begin(),
  done('2026-12-31', 'A'),
  done('2027-01-03', 'B'),
  done('2027-01-07', 'A'),
  done('2027-01-10', 'B'),
];

describe('calendar', () => {
  it('spreads two lifting days in phase 1 and uses all three after four workouts', () => {
    expect(liftDays(week, 1)).toEqual([0, 4]);
    expect(lifts(log(begin()), START, '2027-01-17')).toEqual([
      '2026-12-31 A',
      '2027-01-03 B',
      '2027-01-07 A',
      '2027-01-10 B',
      '2027-01-12 C',
      '2027-01-14 A',
      '2027-01-17 B',
    ]);
  });

  it('moves a skipped workout to the next day, then returns to the usual days with a rest day between', () => {
    expect(lifts(log(...phase2(), skip('2027-01-12')), '2027-01-12', '2027-01-19')).toEqual([
      '2027-01-13 C',
      '2027-01-17 A',
      '2027-01-19 B',
    ]);
  });

  it('moves a workout past yoga', () => {
    const events = log(...phase2(), done('2027-01-12'), skip('2027-01-14'), skip('2027-01-15'));
    expect(lifts(events, '2027-01-14', '2027-01-17')).toEqual(['2027-01-17 B']);
  });

  it('treats an unlogged past workout as missed and keeps the sequence', () => {
    const days = planDays(readLog(log(begin())), '2027-01-01', '2027-01-03');
    expect(days.map((d) => `${d.type} ${d.status}`)).toEqual([
      'rest planned',
      'lift missed',
      'lift planned',
      'yoga planned',
      'lift planned',
    ]);
    expect(days[2]).toMatchObject({ workout: 'A', moved: true });
  });

  it('undoes a skip and deletes a workout', () => {
    const events = log(
      begin(),
      skip('2026-12-31'),
      { type: 'skip', day: '2026-12-31', skipped: false },
      done('2026-12-31'),
    );
    events.push(...log({ type: 'delete', day: '2026-12-31', target: events.at(-1)!.id }));
    expect(lifts(events, START, '2026-12-31')).toEqual(['2026-12-31 A']);
  });

  it('undoing a delete brings the workout back exactly as it was', () => {
    const events = log(begin(), done('2026-12-31'));
    const before = readLog(events).done;
    events.push(...log({ type: 'delete', day: '2026-12-31', target: before[0]!.id }));
    expect(readLog(events).done).toEqual([]);
    events.push(...log({ type: 'delete', day: '2026-12-31', target: events.at(-1)!.id }));
    expect(readLog(events).done).toEqual(before);
    events.push(...log({ type: 'delete', day: '2026-12-31', target: before[0]!.id }));
    expect(readLog(events).done).toEqual([]);
  });

  it('a lighter version is offered after a short break, once', () => {
    const note = (events: LogEvent[], day: string) => {
      const state = readLog(events);
      return coachNote(state, planDays(state, day, day).at(-1)!, day)?.offer;
    };
    const flu = { type: 'pause', day: '2027-01-02', until: '2027-01-04' } as const;
    const events = log(begin(), done('2026-12-31'), flu);
    const back = lifts(events, '2027-01-05', '2027-01-14')
      .find((d) => d >= '2027-01-05')!
      .slice(0, 10);
    expect(note(events, back)).toBe('light');
    expect(note(log(begin(), done('2026-12-31')), back)).toBeUndefined();
    expect(note(log(begin(), done('2026-12-31'), { ...flu, until: '2027-01-03' }), back)).toBeUndefined();
    // Still sick, so the break gets longer. The later day wins.
    const longer = log(begin(), done('2026-12-31'), flu, { ...flu, until: '2027-01-07' });
    expect(
      planDays(readLog(longer), '2027-01-05', '2027-01-08')
        .map((d) => d.status)
        .slice(-2),
    ).toEqual(['paused', 'planned']);
  });

  it('changing the week affects the future, not the past', () => {
    const newWeek: DayType[] = ['rest', 'lift', 'rest', 'lift', 'rest', 'lift', 'rest'];
    const events = log(begin(), done('2026-12-31'), {
      type: 'profile',
      day: '2027-01-04',
      profile: { ...profile, week: newWeek },
    });
    const days = planDays(readLog(events), '2027-01-04', '2027-01-08');
    expect(days.find((d) => d.day === '2027-01-02')?.type).toBe('yoga');
    expect(days.find((d) => d.day === '2027-01-04')).toMatchObject({ type: 'lift', workout: 'B' });
  });

  it('never puts lifting on back-to-back days, whatever is skipped or chosen', () => {
    for (let seed = 1; seed <= 200; seed++) {
      let x = seed;
      const random = () => (x = (x * 48271) % 2147483647) / 2147483647;
      const types: DayType[] = ['lift', 'lift', 'rest', 'yoga', 'cardio'];
      const w = Array.from({ length: 7 }, () => types[Math.floor(random() * types.length)]!);
      const skips = Array.from({ length: 60 }, (_, i) => addDays(START, i))
        .filter(() => random() < 0.3)
        .map(skip);
      const perWeek = seed % 4 === 0 ? (3 as const) : undefined;
      const moves = Array.from({ length: 4 }, () => {
        const from = Math.floor(random() * 50);
        const to = addDays(START, from + 1 + Math.floor(random() * 6));
        return { type: 'move' as const, day: addDays(START, from), to };
      });
      const pinned = new Set(moves.map((move) => move.to));
      const pause: NewEvent = { type: 'pause', day: addDays(START, 20), until: addDays(START, 26) };
      const events = log(begin({ ...profile, week: w, perWeek }), ...skips, ...moves, pause);
      const days = planDays(readLog(events), START, addDays(START, 60));
      const planned = days.map((d) => d.type === 'lift' && d.status === 'planned');
      planned.forEach((on, i) => expect(on && planned[i + 1]).toBeFalsy());
      days.forEach((d) => {
        if (w[weekday(d.day)] === 'yoga' && d.status !== 'paused' && !pinned.has(d.day))
          expect(d.type).toBe('yoga');
      });
      const order = days.filter((_, i) => planned[i]).map((d) => d.workout);
      order.forEach((id, i) => expect(id).toBe(i < 4 ? 'AB'[i % 2] : 'CAB'[(i - 4) % 3]));
    }
  });
});

describe('changing plans', () => {
  const at = (events: LogEvent[], today: string, day: string) =>
    planDays(readLog(events), today, day).at(-1)!;

  it('moves a workout, then carries on as usual', () => {
    const events = log(...phase2(), { type: 'move', day: '2027-01-12', to: '2027-01-13' });
    expect(lifts(events, '2027-01-12', '2027-01-19')).toEqual([
      '2027-01-13 C',
      '2027-01-17 A',
      '2027-01-19 B',
    ]);
    expect(at(events, '2027-01-12', '2027-01-12')).toMatchObject({
      status: 'skipped',
      movedTo: '2027-01-13',
    });
  });

  it('only offers days that keep the order and a rest day', () => {
    const state = readLog(log(...phase2()));
    const thursday = planDays(state, '2027-01-11', '2027-01-14').at(-1)!;
    // Not Monday through Wednesday, because Sunday and Tuesday are lifting days. Saturday can take yoga's place.
    expect(moveOptions(state, '2027-01-11', thursday)).toEqual(['2027-01-15', '2027-01-16', '2027-01-17']);
  });

  it('can move a workout twice, and back again', () => {
    const twice = [
      ...phase2(),
      { type: 'move', day: '2027-01-12', to: '2027-01-13' },
      { type: 'move', day: '2027-01-13', to: '2027-01-12' },
    ] as NewEvent[];
    expect(lifts(log(...twice), '2027-01-11', '2027-01-14')).toEqual(['2027-01-12 C', '2027-01-14 A']);
  });

  it('changes one week without touching the next', () => {
    const only: DayType[] = ['rest', 'rest', 'rest', 'lift', 'rest', 'lift', 'rest'];
    const events = log(...phase2(), { type: 'week', day: '2027-01-11', start: '2027-01-10', week: only });
    expect(lifts(events, '2027-01-11', '2027-01-19')).toEqual([
      '2027-01-13 C',
      '2027-01-15 A',
      '2027-01-17 B',
      '2027-01-19 C',
    ]);
    events.push(...log({ type: 'week', day: '2027-01-11', start: '2027-01-10', week: null }));
    expect(lifts(events, '2027-01-11', '2027-01-14')).toEqual(['2027-01-12 C', '2027-01-14 A']);
  });

  it('waits during a break without counting anything as missed', () => {
    const events = log(...phase2(), { type: 'pause', day: '2027-01-12', until: '2027-01-20' });
    expect(lifts(events, '2027-01-12', '2027-01-24')).toEqual(['2027-01-21 C', '2027-01-24 A']);
    expect(
      planDays(readLog(events), '2027-01-25', '2027-01-20').some(
        (d) => d.type === 'lift' && d.status === 'missed',
      ),
    ).toBe(false);
    // Back early.
    events.push(...log({ type: 'pause', day: '2027-01-12', until: '2027-01-14' }));
    expect(lifts(events, '2027-01-15', '2027-01-17')).toEqual(['2027-01-17 C']);
  });

  it('with no fixed days, keeps a workout ready until the weekly goal is met', () => {
    const open = begin({ ...profile, perWeek: 3 });
    const events = log(open, ...phase2().slice(1));
    expect(at(events, '2027-01-12', '2027-01-12')).toMatchObject({
      type: 'lift',
      status: 'planned',
      workout: 'C',
    });
    // Not going isn't a miss. It's still ready the next day.
    expect(at(events, '2027-01-13', '2027-01-13')).toMatchObject({
      type: 'lift',
      status: 'planned',
      workout: 'C',
    });
    expect(at(events, '2027-01-13', '2027-01-12')).toMatchObject({ type: 'rest' });
    const full = [...events, ...log(done('2027-01-12', 'C'), done('2027-01-14', 'A'))];
    expect(at(full, '2027-01-16', '2027-01-16').type).toBe('yoga');
    expect(lifts(full, '2027-01-15', '2027-01-17')).toEqual(['2027-01-17 B']);
  });
});

describe('weights', () => {
  const press = (reps: number[], feel: Feel, weight = 50, aim = 10) => ({
    exercise: 'chest-press',
    weight,
    aim,
    plannedSets: 2,
    sets: reps,
    feel,
  });
  const after = (day: string, ...sessions: any[]) =>
    nextTarget(
      'chest-press',
      readLog(log(begin(), ...sessions.map((r, i) => done(addDays('2026-12-31', i * 3), 'A', [r])))),
      day,
    );

  it('starts a 200 lb beginner light', () => {
    const state = readLog(log(begin()));
    const weights = Object.fromEntries(
      (['A', 'B'] as const)
        .flatMap((w) => workoutTargets(w, 3, state, START))
        .map((t) => [t.exercise.id, t.weight]),
    );
    expect(weights).toMatchObject({
      'leg-press': 90,
      'chest-press': 50,
      'cable-row': 60,
      'db-rdl': 20,
      'goblet-squat': 25,
      'lat-pulldown': 70,
      'db-shoulder-press': 15,
      'leg-curl': 50,
      'cable-crunch': 30,
      'lateral-raise': 7.5,
      'dead-bug': 0,
    });
  });

  it('adds reps first, then weight', () => {
    expect(after('2027-01-01', press([10, 10], 'good'))).toMatchObject({ weight: 50, aim: 11, why: 'same' });
    expect(after('2027-01-01', press([12, 12], 'good'))).toMatchObject({ weight: 55, aim: 10, why: 'up' });
    expect(after('2027-01-01', press([12, 12], 'hard'))).toMatchObject({ weight: 50, why: 'same' });
    expect(after('2027-01-01', press([12], 'good'))).toMatchObject({ weight: 50, why: 'same' });
  });

  it('moves up sooner when it felt easy', () => {
    expect(after('2027-01-01', press([10, 10], 'easy')).weight).toBe(55);
    expect(after('2027-01-01', press([12, 12], 'easy')).weight).toBe(60);
  });

  it('builds more reps first when the next weight is a big jump', () => {
    const raise = (day: string, reps: number, feel: Feel = 'good', weight = 7.5) =>
      done(day, 'A', [
        { exercise: 'lateral-raise', weight, aim: 15, plannedSets: 2, sets: [reps, reps], feel },
      ]);
    const next = (...events: NewEvent[]) =>
      nextTarget('lateral-raise', readLog(log(begin(), ...events)), '2027-01-03');
    expect(next(raise('2026-12-31', 15))).toMatchObject({ weight: 7.5, aim: 16 });
    expect(next(raise('2026-12-31', 15, 'easy'))).toMatchObject({ weight: 7.5, aim: 18 });
    expect(next(raise('2026-12-31', 23))).toMatchObject({ weight: 10, aim: 10, why: 'up' });
    // From 40 pounds the same step is small, so the usual top of the range is enough.
    expect(next(raise('2026-12-31', 15, 'good', 40))).toMatchObject({ weight: 42.5, aim: 12 });
  });

  it('adds reps at home once the heaviest dumbbell is reached', () => {
    const home: Profile = { ...profile, place: 'dumbbells', heaviestLb: 25 };
    const row = (weight: number, reps: number, aim = 12) =>
      done('2026-12-31', 'A', [
        { exercise: 'db-row', weight, aim, plannedSets: 2, sets: [reps, reps], feel: 'good' },
      ]);
    const next = (p: Profile, ...events: NewEvent[]) =>
      nextTarget('db-row', readLog(log(begin(p), ...events)), '2027-01-03');
    expect(next(home, row(25, 12))).toMatchObject({ weight: 25, aim: 13 });
    expect(next(home, row(25, 30, 30))).toMatchObject({ weight: 25, aim: 30 });
    expect(next(home, row(30, 10, 10))).toMatchObject({ weight: 25, aim: 19 });
    // At a full gym there's always a heavier one.
    expect(next({ ...home, place: 'gym' }, row(50, 12)).weight).toBe(55);
  });

  it('drops right away after missing by a lot', () => {
    const press = {
      exercise: 'chest-press',
      weight: 60,
      aim: 10,
      plannedSets: 2,
      sets: [6, 5],
      feel: 'hard',
    };
    expect(
      nextTarget('chest-press', readLog(log(begin(), done('2026-12-31', 'A', [press]))), '2027-01-03'),
    ).toMatchObject({ weight: 50, why: 'down' });
  });

  it('drops after two misses in a row, or after a break', () => {
    expect(after('2027-01-01', press([10, 6], 'hard')).weight).toBe(50);
    expect(after('2027-01-04', press([7, 6], 'hard'), press([7, 6], 'hard'))).toMatchObject({
      weight: 45,
      why: 'down',
    });
    expect(after('2027-01-10', press([10, 10], 'hard')).weight).toBe(50);
    expect(after('2027-01-11', press([10, 10], 'hard'))).toMatchObject({ weight: 45, why: 'break' });
    expect(after('2027-01-22', press([10, 10], 'hard')).weight).toBe(40);
  });

  it('starts lighter the longer the break, for every exercise and not just the first workout', () => {
    const history = [begin(), done('2026-12-31', 'A', [press([10, 10], 'hard')])];
    const weightOn = (day: string, ...more: NewEvent[]) =>
      nextTarget('chest-press', readLog(log(...history, ...more)), day).weight;
    expect(
      ['2027-01-09', '2027-01-11', '2027-01-22', '2027-03-15', '2027-06-01'].map((d) => weightOn(d)),
    ).toEqual([50, 45, 40, 35, 30]);
    // Back after five months, and this exercise only comes up in the second workout.
    expect(weightOn('2027-06-03', done('2027-06-01', 'B'))).toBe(30);
    // Training the whole time without this exercise isn't a break.
    const steady = ['2027-01-07', '2027-01-14', '2027-01-21', '2027-01-28'].map((d) => done(d, 'B'));
    expect(weightOn('2027-02-01', ...steady)).toBe(50);
  });

  it('keeps to two sets for the first three workouts after a long break', () => {
    const regular = { ...profile, experience: 'regular', minutes: 60 } as Profile;
    const most = (...days: string[]) => {
      const state = readLog(
        log(begin(regular), done('2026-12-31'), done('2027-01-02'), ...days.map((d) => done(d))),
      );
      return Math.max(...workoutTargets('A', 3, state, '2027-03-20').map((t) => t.sets));
    };
    expect(most('2027-03-17', '2027-03-18', '2027-03-19')).toBe(3);
    expect(most('2027-03-17', '2027-03-18')).toBe(2);
    expect(most()).toBe(2);
  });

  it('adds time to holds up to a limit', () => {
    const plank = (aim: number) => ({
      exercise: 'plank',
      weight: 0,
      aim,
      plannedSets: 2,
      sets: [aim, aim],
      feel: 'good',
    });
    const next = (aim: number) =>
      nextTarget('plank', readLog(log(begin(), done('2026-12-31', 'A', [plank(aim)]))), '2027-01-01').aim;
    expect(next(20)).toBe(25);
    expect(next(60)).toBe(60);
  });
});

describe('plan styles', () => {
  const planned = (style: 'split' | 'ppl', days: number[], extra: Partial<Profile> = {}) => {
    const p = {
      sex: 'male',
      age: 35,
      weightLb: 200,
      experience: 'regular',
      style,
      week: Array.from({ length: 7 }, (_, i) => (days.includes(i) ? 'lift' : 'rest')),
      ...extra,
    } as Profile;
    const event = { type: 'profile', day: '2027-01-03', profile: p, id: '0', at: 0 } as LogEvent;
    return planDays(readLog([event]), '2027-01-03', '2027-01-16').filter((d) => d.type === 'lift');
  };
  it('rotates upper and lower on back-to-back days', () => {
    expect(
      planned('split', [0, 1, 3, 4])
        .slice(0, 5)
        .map((d) => [d.day.slice(8), d.workout]),
    ).toEqual([
      ['03', 'upper1'],
      ['04', 'lower1'],
      ['06', 'upper2'],
      ['07', 'lower2'],
      ['10', 'upper1'],
    ]);
  });
  it('fits six push, pull and legs days in a week', () => {
    const lifts = planned('ppl', [0, 1, 2, 3, 4, 5]);
    expect(lifts).toHaveLength(12);
    expect(lifts[5]!.workout).toBe('legs2');
  });
  it('leaves rest days when the days are open', () => {
    const lifts = planned('split', [], { perWeek: 4 });
    expect(lifts.map((d) => d.day.slice(8))).toEqual(['03', '04', '06', '07', '10', '11', '13', '14']);
  });
});

describe('time zones', () => {
  it('still has a plan when today is before the day it was made', () => {
    const days = planDays(readLog(log(begin())), addDays(START, -1), addDays(START, 3));
    expect(days[0]!.day).toBe(addDays(START, -1));
  });
});

describe('working out somewhere else', () => {
  const start = {
    type: 'profile',
    day: '2027-01-03',
    profile: {
      sex: 'male',
      age: 35,
      weightLb: 200,
      experience: 'new',
      week: ['lift', 'rest', 'lift', 'rest', 'lift', 'rest', 'rest'],
    },
  };
  const at = (...events: object[]) =>
    readLog([start, ...events].map((e, i) => ({ ...e, id: String(i), at: i }) as LogEvent));
  const trip = { type: 'place', day: '2027-01-04', place: 'none', until: '2027-01-10' };
  it('changes the exercises for a trip, and goes back after it', () => {
    const state = at(trip);
    const first = (day: string) => workoutTargets('A', 1, state, day)[0]!.exercise.id;
    expect(first('2027-01-03')).toBe('leg-press');
    expect(first('2027-01-07')).toBe('squat');
    expect(first('2027-01-11')).toBe('leg-press');
  });
  it('can end a trip early', () => {
    const state = at(trip, { type: 'place', day: '2027-01-06', place: 'gym', until: '9999-12-31' });
    expect(placeOn(state, '2027-01-05').place).toBe('none');
    expect(placeOn(state, '2027-01-07').place).toBe('gym');
  });
});

describe('fixing a workout', () => {
  it('uses the corrected numbers from then on', () => {
    const wrong = [
      { exercise: 'chest-press', weight: 500, aim: 10, plannedSets: 2, sets: [10, 10], feel: 'good' },
    ];
    const events = log(begin(), done('2026-12-31', 'A', wrong));
    const fix = {
      type: 'fix',
      day: '2027-01-02',
      target: events[1]!.id,
      results: [{ ...wrong[0]!, weight: 50 }],
      id: 'fix',
      at: 1e9,
    };
    const state = readLog([...events, fix as LogEvent]);
    expect(nextTarget('chest-press', state, '2027-01-03').weight).toBe(50);
    // The day can be wrong too, and a later fix of only the numbers keeps it.
    const moved = { ...fix, moved: '2027-01-01', id: 'fix2', at: 1e9 + 1 };
    const again = { ...fix, id: 'fix3', at: 1e9 + 2 };
    const after = readLog([...events, fix, moved, again] as LogEvent[]);
    expect(after.done.find((d) => d.id === events[1]!.id)!.day).toBe('2027-01-01');
  });
});

describe('coach', () => {
  it('offers a different week after two weeks that mostly did not happen', () => {
    const on = (today: string, ...events: NewEvent[]) => {
      const state = readLog(log(...events));
      return coachNote(
        state,
        planDays(state, today, today).find((d) => d.day === today)!,
        today,
      )?.changeWeek;
    };
    const slow = [...phase2(), done('2027-01-20'), done('2027-01-28')];
    expect(on('2027-01-31', ...slow)).toBe(true);
    expect(on('2027-01-31', ...slow, done('2027-01-24'))).toBeUndefined();
    // Not for someone who just came back, either.
    expect(on('2027-03-14', ...slow, done('2027-03-11'))).toBeUndefined();
    // Not in the middle of the week, after a planned break, or right after changing it.
    expect(on('2027-02-04', ...slow)).toBeUndefined();
    expect(on('2027-01-31', ...slow, { type: 'pause', day: '2027-01-21', until: '2027-01-26' })).not.toBe(
      'week',
    );
    expect(on('2027-01-31', ...slow, { type: 'profile', day: '2027-01-29', profile })).toBeUndefined();
  });
});

describe('balance practice', () => {
  it('is suggested from 65 on, up to three times a week', () => {
    const note = (age: number, days: string[], today = '2027-01-08') => {
      const did = days.map((day): NewEvent => ({
        type: 'active',
        day,
        activity: 'stretch',
        minutes: 4,
        effort: 0,
        name: 'Balance',
      }));
      const state = readLog(log(begin({ ...profile, age }), done('2027-01-07'), ...did));
      return !!coachNote(state, planDays(state, today, today).at(-1)!, today)?.balance;
    };
    expect(note(70, [])).toBe(true);
    expect(note(64, [])).toBe(false);
    expect(note(70, ['2027-01-04', '2027-01-06'])).toBe(true);
    expect(note(70, ['2027-01-08'])).toBe(false);
    expect(note(70, ['2027-01-03', '2027-01-05', '2027-01-07'])).toBe(false);
  });
});

describe('a damaged copy', () => {
  const good = () => log(begin(), done('2026-12-31'));
  it('keeps every usable entry exactly as it was', () => {
    const copy = good();
    expect(mendLog(copy)).toEqual(copy);
  });
  it('leaves out what it cannot use', () => {
    const [profileEvent, workout] = good() as [LogEvent, any];
    const result = { exercise: 'leg-press', weight: 90, aim: 10, plannedSets: 2, sets: [10], feel: 'good' };
    const broken = [
      profileEvent,
      null,
      'x',
      { type: 'done' },
      { ...workout, id: 'a', results: null },
      { ...workout, id: 'b', results: [{ exercise: 'leg-press' }] },
      { ...workout, id: 'c', results: [{ ...result, exercise: 'gone' }, result] },
      { type: 'active', id: 'd', at: 9, day: '2027-01-01' },
    ];
    const mended = mendLog(broken) as any[];
    expect(mended.map((e) => e.id)).toEqual([profileEvent.id, 'c']);
    expect(mended[1].results).toEqual([result]);
  });
});

describe('looking ahead', () => {
  const numbers = (targets: { exercise: { id: string }; sets: number; weight: number; aim: number }[]) =>
    targets.map((t) => [t.exercise.id, t.sets, t.weight, t.aim]);

  it('shows every coming workout just as it turns out when all goes to plan', () => {
    const events = phase2();
    const today = '2027-01-12';
    const until = '2027-03-31';
    const state = readLog(log(...events));
    const coming = lookAhead(planDays(state, today, until), state);
    expect(coming.length).toBeGreaterThan(30);
    coming.forEach((d, i) => {
      const real = workoutTargets(d.workout, d.phase, readLog(log(...events)), d.day);
      expect(numbers(d.targets), d.day).toEqual(numbers(real));
      expect(d.guess).toBe(i > 0);
      events.push(done(d.day, d.workout as 'A', asPlanned(real)));
    });
  });

  const ahead = (...events: NewEvent[]) => {
    const state = readLog(log(begin(), ...events));
    return lookAhead(planDays(state, START, '2027-05-01'), state);
  };
  const slotOn = (list: ReturnType<typeof ahead>, day: string, slot: string) =>
    list.find((d) => d.day === day)!.targets.find((t) => t.slot === slot)!.exercise.id;

  it('says when the plan itself changes, and what swaps', () => {
    const turns = ahead().flatMap((d) => d.turn ?? []);
    expect(turns.map((t) => [t.day, t.kind])).toEqual([
      ['2027-01-12', 'more'],
      ['2027-02-09', 'fresh'],
      ['2027-03-23', 'fresh'],
    ]);
    expect(turns[1]!.swaps).toContainEqual({
      slot: 'A-triceps',
      from: 'triceps-pushdown',
      to: 'triceps-extension',
    });
  });

  it('marks what is new or heavier, but not a first time through', () => {
    const list = ahead();
    expect(list[0]!.different.size + list[1]!.different.size).toBe(0);
    const fresh = list.find((d) => d.day === '2027-02-11')!;
    expect(fresh.different.get('cable-lateral-raise')).toBe('new');
    expect(list.some((d) => [...d.different.values()].includes('up'))).toBe(true);
    expect(list.some((d) => [...d.different.values()].includes('back'))).toBe(true);
    // Between those, there's nearly always a little more to do.
    expect(list.find((d) => d.day === '2027-01-07')!.different.get('leg-press')).toBe('more');
  });

  it('lets a pick last until the next change, or for good', () => {
    const pick = (until?: number): NewEvent => ({
      type: 'prefer',
      day: START,
      slot: 'A-triceps',
      exercise: 'close-push-up',
      ...(until !== undefined && { until }),
    });
    const [short, always] = [ahead(pick(0)), ahead(pick())];
    for (const list of [short, always]) expect(slotOn(list, '2027-01-14', 'A-triceps')).toBe('close-push-up');
    expect(slotOn(short, '2027-02-11', 'A-triceps')).toBe('triceps-extension');
    expect(slotOn(always, '2027-02-11', 'A-triceps')).toBe('close-push-up');
  });
});
