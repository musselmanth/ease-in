/** A calendar day in the person's own time zone, as YYYY-MM-DD. */
export type Day = string;
export type DayType = 'lift' | 'yoga' | 'cardio' | 'rest';
export type WorkoutId = 'A' | 'B';
export type Feel = 'easy' | 'good' | 'hard';
export type Phase = 1 | 2 | 3;

export interface Profile {
  sex: 'male' | 'female' | 'unspecified';
  age: number;
  weightLb: number;
  experience: 'new' | 'some' | 'regular';
  /** What each weekday is for, Sunday first. */
  week: DayType[];
  /** Set when there are no fixed lifting days: how many times a week to lift. */
  perWeek?: 2 | 3;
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
    | { type: 'done'; workout: WorkoutId; results: Result[]; cardio: boolean }
    | { type: 'delete'; target: string }
    | { type: 'skip'; skipped: boolean }
    /** Moves this day's workout to another day. */
    | { type: 'move'; to: Day }
    /** A different week, just once, from this day on. `start` is its Sunday, and null undoes it. */
    | { type: 'week'; start: Day; week: DayType[] | null }
    /** A break from this day through `until`. Null cancels it. */
    | { type: 'pause'; until: Day | null }
    | { type: 'activity'; done: boolean }
    | { type: 'equipment'; exercise: string; missing: boolean }
  );

export type DoneEvent = Extract<LogEvent, { type: 'done' }>;
/** An event before the store stamps it with an ID and time. */
export type NewEvent = LogEvent extends infer T ? (T extends LogEvent ? Omit<T, 'id' | 'at'> : never) : never;
