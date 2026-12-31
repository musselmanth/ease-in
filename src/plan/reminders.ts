import { ACTIVITIES, activityName } from './activities';
import { heartGoal, weekHeartMinutes } from './cardio';
import { addDays, daysBetween, weekday } from './dates';
import { moveOptions, planDays, type PlanDay, type State } from './engine';
import { cardioFor, placeOn, unitsOf, workoutMinutes, workoutTargets } from './progress';
import { streak, weekSummary } from './rewards';
import { workoutName } from './styles';
import type { Day } from './types';

/** What someone wants to hear about. Times are 24-hour HH:MM. */
export interface ReminderPrefs {
  /** The morning of a workout, or anything else on the plan. */
  day: { on: boolean; time: string; weekend?: string };
  /** The night before. */
  before: { on: boolean; time: string };
  /** Later the same day, only if it isn't done. */
  later: { on: boolean; time: string };
  /** How last week went, on Sunday. */
  recap: { on: boolean };
  /** When a short walk would finish the heart goal, on Saturday. */
  heart: { on: boolean };
  /** One friendly note after 10 days away, and one after 24. */
  back: { on: boolean };
}

export const DEFAULT_PREFS: ReminderPrefs = {
  day: { on: true, time: '08:00' },
  before: { on: false, time: '20:00' },
  later: { on: false, time: '17:00' },
  recap: { on: true },
  heart: { on: false },
  back: { on: true },
};

export const QUIET_AFTER = 10;
const SECOND_NOTE = 24;

export interface Reminder {
  kind: keyof ReminderPrefs;
  time: string;
  title: string;
  body: string;
  /** Where a tap goes, as a hash route. */
  url: string;
  /** Things that can be done without opening the app. */
  actions?: { action: 'move' | 'skip'; title: string }[];
}

const name = (d: PlanDay, state: State) =>
  d.type === 'lift'
    ? workoutName(d.workout!)
    : d.type === 'rest'
      ? 'Rest'
      : activityName(d.type, state.profile);

/** What to expect from a day, in one line. */
function preview(d: PlanDay, state: State): string {
  if (d.type === 'rest') return '';
  if (d.type !== 'lift') return ACTIVITIES[d.type].note;
  const targets = workoutTargets(d.workout!, d.phase, state, d.day);
  const cardio = cardioFor(d.workout!, d.phase, placeOn(state, d.day));
  const first = targets[0];
  const start = first
    ? ` First up: ${first.exercise.name.toLowerCase()}${
        first.exercise.load.kind === 'weight'
          ? `, ${first.weight} ${unitsOf(state.profile)}${first.exercise.load.each ? ' each' : ''}`
          : ''
      }.`
    : '';
  return `About ${workoutMinutes(targets, cardio.minutes)} minutes.${start}`;
}

/** The morning time for a day. Weekends can have their own. */
const morning = (prefs: ReminderPrefs, day: Day) =>
  [0, 6].includes(weekday(day)) ? (prefs.day.weekend ?? prefs.day.time) : prefs.day.time;

/** Everything worth saying on one day. `today` is where the log stands, so later days are a forecast. */
export function remindersFor(state: State, prefs: ReminderPrefs, today: Day, day: Day): Reminder[] {
  if (!state.profile) return [];
  const plan = planDays(state, today, addDays(day, 1));
  const now = plan.find((d) => d.day === day);
  const next = plan.find((d) => d.day === addDays(day, 1));
  if (!now || !next) return [];
  const list: Reminder[] = [];

  const last = [...state.done, ...state.active].reduce(
    (latest, e) => (e.day > latest ? e.day : latest),
    state.profiles.at(-1)!.day,
  );
  const away = daysBetween(last, day);
  const paused = now.status === 'paused';

  // After a while with nothing logged, daily reminders turn into nagging. So they stop, and there are only
  // two friendly notes.
  if (away >= QUIET_AFTER) {
    if (prefs.back.on && !paused && (away === QUIET_AFTER || away === SECOND_NOTE))
      list.push({
        kind: 'back',
        time: morning(prefs, day),
        title: away === QUIET_AFTER ? 'Your plan is right where you left it' : 'Whenever you are ready',
        body:
          away === QUIET_AFTER
            ? 'Weights start a little lighter after time off. A short version takes about 20 minutes.'
            : "This is the last reminder until you're back. Everything you did is still saved.",
        url: '#/',
      });
    return list;
  }

  // With no set days, a workout waits until it's done. Every other day is enough to hear about it.
  const flexible = !!state.profile.perWeek;
  const lifted = state.done.at(-1)?.day ?? state.profiles.at(-1)!.day;
  const waiting = flexible && now.type === 'lift' && daysBetween(lifted, day) % 2 === 1;
  const due = now.status === 'planned' && now.type !== 'rest' && !waiting;
  const tomorrow = moveOptions(state, day, now).includes(addDays(day, 1));
  const actions: Reminder['actions'] =
    due && now.type === 'lift'
      ? [tomorrow ? { action: 'move', title: 'Move to tomorrow' } : { action: 'skip', title: 'Skip today' }]
      : undefined;

  if (prefs.day.on && due)
    list.push({
      kind: 'day',
      time: morning(prefs, day),
      title:
        now.type !== 'lift'
          ? `${name(now, state)} today`
          : !state.done.length
            ? 'Your first workout is today'
            : `${name(now, state)} ${flexible ? 'is ready when you are' : 'today'}`,
      body: preview(now, state),
      url: '#/',
      actions,
    });
  if (prefs.later.on && due && prefs.later.time > morning(prefs, day))
    list.push({
      kind: 'later',
      time: prefs.later.time,
      title: `Still time for ${now.type === 'lift' ? 'your ' : ''}${name(now, state).toLowerCase()}`,
      body:
        now.type === 'lift'
          ? 'Short on time? Just the big lifts still counts. It is under Change plans.'
          : 'Even 10 minutes counts.',
      url: '#/',
      actions,
    });

  if (prefs.before.on) {
    if (paused && next.status !== 'paused')
      list.push({
        kind: 'before',
        time: prefs.before.time,
        title: 'Your break ends tomorrow',
        body:
          next.type === 'lift'
            ? `${name(next, state)} is up first. Start easy.`
            : 'Your plan picks up again. Start easy.',
        url: '#/calendar',
      });
    else if (next.status === 'planned' && next.type !== 'rest' && !(flexible && next.type === 'lift'))
      list.push({
        kind: 'before',
        time: prefs.before.time,
        title: `Tomorrow: ${name(next, state).toLowerCase()}`,
        body: 'Set out your clothes and water bottle tonight, and the morning is easy.',
        url: `#/calendar/${next.day}`,
      });
  }

  if (prefs.recap.on && weekday(day) === 0) {
    const week = weekSummary(state, addDays(day, -7));
    const weeks = streak(state, addDays(day, -1));
    const parts = [
      week.workouts && `${week.workouts} ${week.workouts === 1 ? 'workout' : 'workouts'}`,
      week.heart && `${week.heart} heart minutes`,
      week.bests && `${week.bests} personal ${week.bests === 1 ? 'best' : 'bests'}`,
      week.activities &&
        !week.heart &&
        `${week.activities} ${week.activities === 1 ? 'activity' : 'activities'}`,
    ].filter(Boolean);
    if (parts.length)
      list.push({
        kind: 'recap',
        time: '10:00',
        title: weeks > 1 ? `${weeks} weeks in a row` : 'Nice week',
        body: `Last week: ${parts.join(', ')}.`,
        url: '#/progress',
      });
  }

  if (prefs.heart.on && weekday(day) === 6 && !paused) {
    const left = heartGoal(state, day) - weekHeartMinutes(state, day);
    if (left > 0 && left <= 45)
      list.push({
        kind: 'heart',
        time: '12:30',
        title: 'Almost at your heart goal',
        body: `A ${Math.max(10, Math.ceil(left / 5) * 5)} minute brisk walk finishes the week.`,
        url: '#/',
      });
  }
  // One at a time: never two at the same minute.
  return list
    .sort((a, b) => a.time.localeCompare(b.time))
    .filter((r, i, all) => all.findIndex((x) => x.time === r.time) === i);
}

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
/** Settings from outside, with anything missing or broken replaced by the default. */
export function cleanPrefs(input: unknown): ReminderPrefs {
  const from = (input ?? {}) as Record<string, { on?: unknown; time?: unknown } | undefined>;
  return Object.fromEntries(
    Object.entries(DEFAULT_PREFS).map(([key, usual]) => {
      const given = from[key];
      const on = typeof given?.on === 'boolean' ? given.on : usual.on;
      if (!('time' in usual)) return [key, { on }];
      const time = typeof given?.time === 'string' && TIME.test(given.time) ? given.time : usual.time;
      const { weekend } = (given ?? {}) as { weekend?: unknown };
      if (key === 'day' && typeof weekend === 'string' && TIME.test(weekend))
        return [key, { on, time, weekend }];
      return [key, { on, time }];
    }),
  ) as unknown as ReminderPrefs;
}
