import { describe, expect, it } from 'vitest';
import { readLog } from '../src/plan/engine';
import {
  asHeavyAs,
  BADGES,
  badges,
  earnedIds,
  totalLifted,
  setBest,
  streak,
  weekSummary,
} from '../src/plan/rewards';
import type { LogEvent, NewEvent, Result } from '../src/plan/types';

const profile: NewEvent = {
  type: 'profile',
  day: '2027-01-03',
  profile: {
    sex: 'male',
    age: 35,
    weightLb: 200,
    experience: 'new',
    week: ['lift', 'rest', 'lift', 'rest', 'lift', 'rest', 'yoga'],
  },
};
const stateOf = (...events: NewEvent[]) =>
  readLog([profile, ...events].map((e, i) => ({ ...e, id: String(i), at: i }) as LogEvent));
const result = (weight: number, sets: number[], exercise = 'chest-press'): Result => ({
  exercise,
  weight,
  aim: 10,
  plannedSets: 2,
  sets,
  feel: 'good',
});
const done = (day: string, results: Result[] = [], light?: boolean): NewEvent => ({
  type: 'done',
  day,
  workout: 'A',
  results,
  cardio: false,
  light,
});

describe('personal bests', () => {
  const before = stateOf(done('2027-01-03', [result(50, [10, 10])])).done;
  it('needs something to beat', () => {
    expect(setBest([], 'chest-press', 50, 10)).toBeNull();
  });
  it('counts more weight, or more reps at the same weight', () => {
    expect(setBest(before, 'chest-press', 55, 9)).toMatchObject({ kind: 'weight', value: 55, before: 50 });
    expect(setBest(before, 'chest-press', 50, 11)).toMatchObject({ kind: 'reps', value: 11, before: 10 });
    expect(setBest(before, 'chest-press', 50, 10)).toBeNull();
    // Too few reps to count as a real set at that weight.
    expect(setBest(before, 'chest-press', 80, 3)).toBeNull();
    expect(setBest(before, 'chest-press', 45, 12)).toBeNull();
  });
});

describe('totals', () => {
  it('counts both dumbbells and both sides', () => {
    expect(totalLifted([result(50, [10, 10])])).toBe(1000);
    expect(totalLifted([result(20, [10], 'db-rdl')])).toBe(400);
    expect(totalLifted([result(10, [10], 'db-split-squat')])).toBe(400);
    expect(totalLifted([result(0, [20], 'plank')])).toBe(0);
  });
  it('compares to familiar things', () => {
    expect(asHeavyAs(100)).toBeNull();
    expect(asHeavyAs(3500)).toBe('a small car');
  });
});

describe('streak', () => {
  it('counts weeks, and the current one only once something is done', () => {
    const state = stateOf(done('2027-01-03'), done('2027-01-12'));
    expect(streak(state, '2027-01-12')).toBe(2);
    expect(streak(state, '2027-01-18')).toBe(2);
    expect(streak(state, '2027-01-25')).toBe(0);
  });
  it('survives a planned break', () => {
    const pause: NewEvent = { type: 'pause', day: '2027-01-17', until: '2027-01-30' };
    const state = stateOf(done('2027-01-03'), done('2027-01-12'), pause, done('2027-02-01'));
    expect(streak(state, '2027-02-01')).toBe(3);
  });
});

describe('badges', () => {
  it('have unique IDs and start unearned', () => {
    expect(new Set(BADGES.map((b) => b.id)).size).toBe(BADGES.length);
    expect(earnedIds(stateOf(), '2027-01-03')).toEqual([]);
  });
  it('reward showing up, strength, heart and easing off', () => {
    const state = stateOf(
      done('2027-01-03', [result(50, [10, 10])]),
      done('2027-01-05', [result(75, [10, 10])], false),
      done('2027-01-16', [result(40, [10, 10])], true),
      { type: 'active', day: '2027-01-04', activity: 'run', minutes: 30, effort: 2 },
      { type: 'active', day: '2027-01-06', activity: 'yoga', minutes: 60, effort: 0 },
    );
    expect(earnedIds(state, '2027-01-16').sort()).toEqual(
      ['best-1', 'comeback', 'first', 'growth-50', 'heart-1', 'light', 'rounded'].sort(),
    );
    expect(badges(state, '2027-01-16').find((b) => b.id === 'five')).toMatchObject({
      value: 3,
      earned: false,
    });
    expect(weekSummary(state, '2027-01-03')).toMatchObject({
      workouts: 2,
      activities: 2,
      heart: 60,
      bests: 1,
    });
  });
  it('are never taken back when a streak ends', () => {
    const weeks = ['2027-01-03', '2027-01-10', '2027-01-17', '2027-01-24'].map((d) => done(d));
    expect(earnedIds(stateOf(...weeks), '2027-06-01')).toContain('weeks-4');
  });
});
