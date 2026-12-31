/** A calendar day in the person's own time zone, as YYYY-MM-DD. */
export type Day = string;
export type ActivityId =
  'cardio' | 'walk' | 'run' | 'bike' | 'swim' | 'hike' | 'yoga' | 'pilates' | 'stretch' | 'class' | 'sport';
export type DayType = 'lift' | 'rest' | ActivityId;
export type WorkoutId =
  | 'A'
  | 'B'
  | 'C'
  | 'upper1'
  | 'lower1'
  | 'upper2'
  | 'lower2'
  | 'push1'
  | 'pull1'
  | 'legs1'
  | 'push2'
  | 'pull2'
  | 'legs2';
/** Full body, upper and lower, or push, pull and legs. */
export type PlanStyle = 'full' | 'split' | 'ppl';
export type Feel = 'easy' | 'good' | 'hard';
export type Phase = 1 | 2 | 3;

export type Place = 'gym' | 'dumbbells' | 'none';
export type Focus = 'balanced' | 'arms' | 'chest' | 'back' | 'legs' | 'core';
/** 0 is light, 1 is moderate (can talk, can't sing), 2 is hard (only a few words at a time). */
export type Effort = 0 | 1 | 2;

export type Units = 'lb' | 'kg';

export interface Profile {
  /** Their first name, if they gave one. Only for saying hello. */
  name?: string;
  sex: 'male' | 'female' | 'unspecified';
  age: number;
  weightLb: number;
  experience: 'new' | 'some' | 'regular';
  /** What each weekday is for, Sunday first. */
  week: DayType[];
  /** Set when there are no fixed lifting days: how many times a week to lift. */
  perWeek?: number;
  /** How the lifting is divided up. Full body if not set. */
  style?: PlanStyle;
  /** Where they work out. A full gym if not set. */
  place?: Place;
  /** Has resistance bands to use at home. */
  bands?: boolean;
  /** The heaviest dumbbell they have, for places with just dumbbells. No limit if not set. */
  heaviestLb?: number;
  /** Length of a whole workout, warm-up and cardio included. 45 if not set. */
  minutes?: 30 | 45 | 60;
  focus?: Focus;
  /** Uses barbells for the big lifts, once the first four workouts are done. */
  barbells?: boolean;
  /** Keeps the same exercises instead of rotating the smaller ones. */
  steady?: boolean;
  /** Units for lifting weights. Pounds if not set. */
  units?: Units;
  /** What they call their class, such as "Spin" or "Kickboxing". */
  className?: string;
}

export interface Result {
  exercise: string;
  /** Per dumbbell for dumbbell pairs; 0 for bodyweight. */
  weight: number;
  /** Reps (or seconds) this exercise was aiming for. */
  aim: number;
  plannedSets: number;
  /** Reps (or seconds) in each finished set. */
  sets: number[];
  feel: Feel;
}

interface Base {
  id: string;
  at: number;
  day: Day;
}

/** The log. Everything the app shows is worked out from these events. */
export type LogEvent = Base &
  (
    | { type: 'profile'; profile: Profile }
    | {
        type: 'done';
        workout: WorkoutId;
        results: Result[];
        cardio: boolean;
        cardioMinutes?: number;
        light?: boolean;
        /** The name of a workout from outside the plan. It doesn't move the plan along. */
        extra?: string;
        /** How long it took. */
        minutes?: number;
      }
    /** Takes back an entry. Its target can be another delete, which undoes that one. */
    | { type: 'delete'; target: string }
    | { type: 'skip'; skipped: boolean }
    /** Moves this day's workout to another day. */
    | { type: 'move'; to: Day }
    /** A different week, just once, from this day on. `start` is its Sunday, and null undoes it. */
    | { type: 'week'; start: Day; week: DayType[] | null }
    /** A break from this day through `until`. Null cancels it. */
    | { type: 'pause'; until: Day | null }
    /** From early versions: that day's planned activity was done. */
    | { type: 'activity'; done: boolean }
    /** Anything other than lifting that was done. */
    | {
        type: 'active';
        activity: ActivityId;
        minutes: number;
        effort: Effort;
        intervals?: boolean;
        name?: string;
      }
    /**
     * Use this exercise in a slot. Null goes back to the plan's choice. With `until`, it only lasts through that
     * block, and the plan picks again when the smaller exercises next change.
     */
    | { type: 'prefer'; slot: string; exercise: string | null; until?: number }
    /** Their own reminder for an exercise, such as a seat setting. */
    | { type: 'note'; exercise: string; text: string }
    /** Corrected numbers for a finished workout, in the units used now, and its day if that was wrong. */
    | { type: 'fix'; target: string; results: Result[]; moved?: Day }
    /** A workout someone made. No items deletes it. */
    | { type: 'template'; template: string; name: string; items: { exercise: string; sets: number }[] }
    /** Working out somewhere else from this day through `until`. */
    | { type: 'place'; place: Place; until: Day }
    | { type: 'equipment'; exercise: string; missing: boolean }
  );

export type DoneEvent = Extract<LogEvent, { type: 'done' }>;
export type ActiveEvent = Extract<LogEvent, { type: 'active' }>;
/** An event before the store stamps it with an ID and time. */
export type NewEvent = LogEvent extends infer T ? (T extends LogEvent ? Omit<T, 'id' | 'at'> : never) : never;
