import { describe, expect, it } from 'vitest';
import { localTime, momentOf } from '../src/plan/clock';
import { readLog } from '../src/plan/engine';
import { cleanPrefs, DEFAULT_PREFS, remindersFor, type ReminderPrefs } from '../src/plan/reminders';
import type { DayType, LogEvent, NewEvent } from '../src/plan/types';

const week: DayType[] = ['lift', 'rest', 'lift', 'rest', 'lift', 'rest', 'yoga'];
const begin: NewEvent = {
  type: 'profile',
  day: '2027-01-03',
  profile: { sex: 'male', age: 35, weightLb: 200, experience: 'some', week },
};
const done = (day: string): NewEvent => ({ type: 'done', day, workout: 'A', results: [], cardio: false });
const state = (...events: NewEvent[]) =>
  readLog([begin, ...events].map((e, i) => ({ ...e, id: String(i), at: i }) as LogEvent));
const all: ReminderPrefs = cleanPrefs(
  Object.fromEntries(Object.entries(DEFAULT_PREFS).map(([k, v]) => [k, { ...v, on: true }])),
);
const kinds = (s: ReturnType<typeof state>, day: string, prefs = all) =>
  remindersFor(s, prefs, day, day).map((r) => r.kind);

describe('reminders', () => {
  it('say what today is and how to move it', () => {
    const [first] = remindersFor(state(), DEFAULT_PREFS, '2027-01-03', '2027-01-03');
    expect(first).toMatchObject({ kind: 'day', title: 'Your first workout is today', time: '08:00' });
    expect(first!.body).toMatch(/^About \d+ minutes\. First up: leg press, \d+ lb\.$/);
    expect(first!.actions).toEqual([{ action: 'move', title: 'Move to tomorrow' }]);
  });
  it('stay quiet on rest days, and once it is done', () => {
    expect(kinds(state(done('2027-01-03')), '2027-01-04')).toEqual(['before']);
    expect(kinds(state(done('2027-01-05')), '2027-01-05')).toEqual([]);
    expect(kinds(state(), '2027-01-05')).toEqual(['day', 'later']);
  });
  it("don't nag people with no set days", () => {
    const open = {
      ...begin,
      profile: { ...begin.profile, perWeek: 3, week: week.map(() => 'rest') },
    } as NewEvent;
    const s = readLog([open, done('2027-01-03')].map((e, i) => ({ ...e, id: String(i), at: i }) as LogEvent));
    const days = ['04', '05', '06', '07', '08', '09'].map(
      (d) => kinds(s, `2027-01-${d}`, DEFAULT_PREFS).length,
    );
    expect(days).toEqual([0, 1, 0, 1, 0, 1]);
    expect(remindersFor(s, DEFAULT_PREFS, '2027-01-05', '2027-01-05')[0]!.title).toMatch(
      /ready when you are$/,
    );
  });
  it('cover yoga too', () => {
    const s = state(done('2027-01-03'), done('2027-01-05'), done('2027-01-07'));
    expect(remindersFor(s, DEFAULT_PREFS, '2027-01-09', '2027-01-09')[0]!.title).toBe('Yoga today');
  });
  it('stop after a while instead of nagging', () => {
    const s = state(done('2027-01-03'));
    expect(kinds(s, '2027-01-12')).toContain('day');
    expect(kinds(s, '2027-01-13')).toEqual(['back']);
    for (const day of ['2027-01-14', '2027-01-19', '2027-01-26', '2027-02-02', '2027-03-02'])
      expect(kinds(s, day)).toEqual([]);
    expect(kinds(s, '2027-01-27')).toEqual(['back']);
  });
  it('say nothing on a break, except that it ends tomorrow', () => {
    const s = state(done('2027-01-03'), { type: 'pause', day: '2027-01-05', until: '2027-01-11' });
    expect(kinds(s, '2027-01-07')).toEqual([]);
    expect(remindersFor(s, all, '2027-01-11', '2027-01-11').map((r) => r.title)).toEqual([
      'Your break ends tomorrow',
    ]);
  });
  it('recap on Sunday when there is something to say', () => {
    expect(kinds(state(done('2027-01-05')), '2027-01-10')).toContain('recap');
    expect(kinds(state(), '2027-01-03')).not.toContain('recap');
  });
  it('fix broken settings', () => {
    expect(cleanPrefs({ day: { on: 'yes', time: '25:00' }, later: { on: true } })).toEqual({
      ...DEFAULT_PREFS,
      later: { on: true, time: '17:00' },
    });
  });
});

describe('clock', () => {
  it('converts both ways, through clock changes', () => {
    for (const [zone, day, time] of [
      ['America/Denver', '2027-01-03', '05:00'],
      ['America/Denver', '2027-03-14', '05:00'],
      ['America/Denver', '2027-11-07', '05:00'],
      ['Asia/Kolkata', '2027-06-01', '00:15'],
      ['Pacific/Auckland', '2027-01-01', '23:59'],
    ] as const)
      expect(localTime(zone, momentOf(zone, day, time))).toEqual({ day, time });
    expect(momentOf('America/Denver', '2027-01-03', '05:00')).toBe(Date.parse('2027-01-03T12:00:00Z'));
  });

  it('can use a later time on weekends', () => {
    const prefs = cleanPrefs({ day: { on: true, time: '05:00', weekend: '09:00' } });
    const time = (day: string) => remindersFor(state(), prefs, day, day).find((r) => r.kind === 'day')?.time;
    expect(time('2027-01-03')).toBe('09:00'); // Sunday
    expect(time('2027-01-05')).toBe('05:00'); // Tuesday
    expect(cleanPrefs({ day: { on: true, time: '05:00', weekend: 'soon' } }).day).toEqual({
      on: true,
      time: '05:00',
    });
  });
});
