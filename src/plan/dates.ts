import type { Day } from './types';

// Days are handled as UTC midnights so daylight saving changes can't shift them.
const ms = (day: Day) => Date.parse(`${day}T00:00:00Z`);
const DAY_MS = 86_400_000;

export const addDays = (day: Day, n: number): Day =>
  new Date(ms(day) + n * DAY_MS).toISOString().slice(0, 10);
export const daysBetween = (from: Day, to: Day) => Math.round((ms(to) - ms(from)) / DAY_MS);
export const weekday = (day: Day) => new Date(ms(day)).getUTCDay();

export function localDay(date = new Date()): Day {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export const formatDay = (day: Day, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('en-US', { ...options, timeZone: 'UTC' }).format(ms(day));

export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
