import { FULL_GOAL, heartGoal, weekHeartMinutes } from './cardio';
import { addDays, daysBetween, weekday } from './dates';
import { liftDays, PHASE_STARTS, planCount, stageCount, type PlanDay, type State } from './engine';
import { BLOCK, blockAfter } from './program';
import { nextTarget, unitsOf } from './progress';
import { BALANCE_NAME } from './stretches';
import type { Day, DoneEvent } from './types';
import { EXERCISES, isHelp, unitOf } from './exercises';

export interface CoachNote {
  text: string;
  /** A version of today's workout that fits the note, one tap away. */
  offer?: 'light' | 'short';
  /** Starts the balance practice. */
  balance?: boolean;
  /** Links to where their days are set. */
  changeWeek?: boolean;
}
const say = (text: string, offer?: CoachNote['offer']): CoachNote => ({ text, offer });

/**
 * True after two weeks of making less than half of the planned workouts. Breaks and a week that was just
 * changed don't count, and neither does having just come back from a long time away.
 */
function weekDoesNotFit(state: State, now: PlanDay, today: Day): boolean {
  const from = addDays(today, -14);
  const profile = state.profile!;
  const planned = profile.perWeek ?? liftDays(profile.week, now.phase).length;
  const paused = [...state.pauses].some(([start, until]) => start < today && until >= from);
  const recent = state.done.filter((e) => !e.extra && e.day >= from && e.day < today).length;
  const first = state.done.findIndex((e) => e.day >= from);
  const justBack = first > 0 && daysBetween(state.done[first - 1]!.day, state.done[first]!.day) > 21;
  return planned > 1 && !paused && !justBack && state.profiles.at(-1)!.day <= from && recent < planned;
}

/**
 * True for the first workout after a break of three days or more. The app never asks why someone was away, so
 * the note has to make sense whether it was the flu or a holiday.
 */
function justBack(state: State, last: Day, today: Day): boolean {
  return [...state.pauses].some(
    ([from, until]) => until < today && until >= last && daysBetween(from, until) >= 2,
  );
}

/** Guidelines ask for balance practice from 65 on, and three times a week worked best in trials. */
const BALANCE_AGE = 65;
const BALANCE_TIMES = 3;
function needsBalance(state: State, now: PlanDay, today: Day): boolean {
  if (state.profile!.age < BALANCE_AGE || now.status === 'paused') return false;
  const week = state.active.filter((e) => e.name === BALANCE_NAME && e.day > addDays(today, -7));
  return week.length < BALANCE_TIMES && !week.some((e) => e.day === today);
}

/** One short, timely tip for the Today screen, or nothing when there's nothing worth saying. */
export function coachNote(state: State, now: PlanDay, today: Day): CoachNote | null {
  const count = planCount(state);
  const stage = stageCount(state, count);
  const last = state.done.at(-1);
  const lifting = now.type === 'lift' && now.status === 'planned';

  if (lifting) {
    if (count === 0)
      return say(
        state.profile!.experience === 'regular'
          ? 'These first weights are guesses. Change them to match what you already lift, and the plan takes it from there.'
          : "Your first one. Go light, take your time, and leave feeling like you could have done more. That's the plan working.",
      );
    if (last && daysBetween(last.day, today) > 60)
      return say(
        "Good to see you again. Weights are a lot lighter today, and that's on purpose. Strength comes back faster than it took to build. Expect to be a little sore.",
        'short',
      );
    if (last && daysBetween(last.day, today) > 10)
      return say(
        "Welcome back. Weights start a little lighter today, and they'll climb back quickly. Just want to get through the door? Do the short version.",
        'short',
      );
    if (last && justBack(state, last.day, today))
      return say(
        "Welcome back. If you've been sick, wait until any fever has been gone for a day, then start with a lighter one. It won't set you back.",
        'light',
      );
    // Early in the week only, so it's an offer and not nagging.
    if (count > 0 && weekday(today) <= 2 && weekDoesNotFit(state, now, today))
      return {
        text: "Busy couple of weeks? If these days aren't working, pick ones that fit you better. Fewer days still build strength.",
        changeWeek: true,
      };
    if (count > 0 && stage === PHASE_STARTS[2])
      return say("You've got the basics down. Your full plan starts now, with a few new exercises.");
    if (count > 0 && stage === PHASE_STARTS[3])
      return say(
        'You have a solid base now. From here, you get third sets when there is time, and smaller exercises change every month or two.',
      );
    if (
      !state.profile!.steady &&
      count > 0 &&
      blockAfter(stage) > 1 &&
      (stage - PHASE_STARTS[3]) % BLOCK === 0
    )
      return say(
        'Time for something fresh. Some of your smaller exercises change today, and your big lifts stay the same.',
      );
    const recent = state.done.slice(-2);
    const hard = recent.flatMap((e) => e.results).filter((r) => r.feel === 'hard').length;
    const all = recent.flatMap((e) => e.results).length;
    if (recent.length === 2 && all && hard / all >= 0.6)
      return say(
        "Your last two workouts felt hard. If you're tired today, take it easier. It won't set you back.",
        'light',
      );
    return null;
  }

  // Toward the end of the week, point out an easy way to reach the heart goal.
  const goal = heartGoal(state, today);
  const left = goal - weekHeartMinutes(state, today);
  if (weekday(today) >= 4 && left > 0 && left <= 45 && now.status !== 'paused')
    return say(
      `A ${Math.max(10, Math.ceil(left / 5) * 5)} minute brisk walk would finish your heart minutes for the week.`,
    );
  if (needsBalance(state, now, today))
    return {
      text: 'Got 4 minutes? Practicing your balance a few times a week helps you stay steady and avoid falls.',
      balance: true,
    };
  if (count === 0 && now.type === 'rest')
    return say(
      `Want to do something today? A walk counts toward your heart minutes. The goal builds slowly to ${FULL_GOAL} a week.`,
    );
  return null;
}

export interface Change {
  name: string;
  text: string;
  direction: 'up' | 'same' | 'down';
}

/** What a finished workout changes about next time, for the summary screen. */
export function nextChanges(state: State, event: DoneEvent): Change[] {
  return event.results.map((result) => {
    const next = nextTarget(result.exercise, state, event.day);
    const exercise = EXERCISES[result.exercise]!;
    const { name } = exercise;
    const lb = unitsOf(state.profile);
    const unit = unitOf(exercise);
    if (event.light) return { name, text: 'Back to normal next time', direction: 'same' };
    if (isHelp(exercise) && next.weight !== result.weight)
      return next.weight < result.weight
        ? {
            name,
            text: `${next.weight} ${lb} of help next time, down from ${result.weight}`,
            direction: 'up',
          }
        : { name, text: `${next.weight} ${lb} of help next time`, direction: 'down' };
    if (next.weight > result.weight)
      return { name, text: `${next.weight} ${lb} next time, up from ${result.weight}`, direction: 'up' };
    if (next.weight < result.weight)
      return { name, text: `${next.weight} ${lb} next time, a bit lighter`, direction: 'down' };
    if (next.aim > result.aim) return { name, text: `${next.aim} ${unit} next time`, direction: 'up' };
    return { name, text: 'Same again next time', direction: 'same' };
  });
}
