import type { Day } from './types';

/** The day and time (24-hour HH:MM) somewhere, at a moment in ms. */
export function localTime(zone: string, at: number): { day: Day; time: string } {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: zone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(at);
  const get = (type: string) => parts.find((p) => p.type === type)!.value;
  return { day: `${get('year')}-${get('month')}-${get('day')}`, time: `${get('hour')}:${get('minute')}` };
}

/** The moment in ms when it's this day and time somewhere. Times skipped by daylight saving land just after. */
export function momentOf(zone: string, day: Day, time: string): number {
  const wanted = Date.parse(`${day}T${time}:00Z`);
  let at = wanted;
  // The offset can differ on each side of a clock change, so correct twice.
  for (let i = 0; i < 2; i++) {
    const there = localTime(zone, at);
    at += wanted - Date.parse(`${there.day}T${there.time}:00Z`);
  }
  return at;
}

export const isZone = (zone: unknown): zone is string => {
  try {
    return typeof zone === 'string' && !!new Intl.DateTimeFormat('en-US', { timeZone: zone });
  } catch {
    return false;
  }
};
