import type { ActivityId, Effort, Profile } from './types';

export interface Activity {
  id: ActivityId;
  name: string;
  /** Usual length in minutes. */
  minutes: number;
  effort: Effort;
  /** Happens at a set time, like a class, so lifting shouldn't land on the same day. */
  fixed: boolean;
  /** Cardio the app can guide, steady or in intervals. */
  guided: boolean;
  note: string;
}

const list: Activity[] = [
  {
    id: 'cardio',
    name: 'Cardio',
    minutes: 25,
    effort: 1,
    fixed: false,
    guided: true,
    note: 'Any machine, or outside.',
  },
  {
    id: 'walk',
    name: 'Walk',
    minutes: 30,
    effort: 1,
    fixed: false,
    guided: false,
    note: 'Brisk enough that you could talk but not sing.',
  },
  {
    id: 'run',
    name: 'Run',
    minutes: 25,
    effort: 2,
    fixed: false,
    guided: true,
    note: 'Walk breaks are fine, and a smart way to start.',
  },
  {
    id: 'bike',
    name: 'Bike',
    minutes: 30,
    effort: 1,
    fixed: false,
    guided: true,
    note: 'Outside or on a stationary bike. Easy on the joints.',
  },
  {
    id: 'swim',
    name: 'Swim',
    minutes: 25,
    effort: 1,
    fixed: false,
    guided: false,
    note: 'Any stroke. Rest at the wall whenever you need to.',
  },
  {
    id: 'hike',
    name: 'Hike',
    minutes: 60,
    effort: 1,
    fixed: false,
    guided: false,
    note: 'Hills count as leg work, too.',
  },
  {
    id: 'yoga',
    name: 'Yoga',
    minutes: 60,
    effort: 0,
    fixed: true,
    guided: false,
    note: 'Good for flexibility, balance and winding down.',
  },
  {
    id: 'pilates',
    name: 'Pilates',
    minutes: 45,
    effort: 0,
    fixed: true,
    guided: false,
    note: 'Good for core control and posture.',
  },
  {
    id: 'stretch',
    name: 'Stretching',
    minutes: 10,
    effort: 0,
    fixed: false,
    guided: false,
    note: 'A guided full-body routine, about 10 minutes.',
  },
  {
    id: 'class',
    name: 'Class',
    minutes: 45,
    effort: 2,
    fixed: true,
    guided: false,
    note: 'Spin, dance, kickboxing, boot camp or anything else.',
  },
  {
    id: 'sport',
    name: 'Sport',
    minutes: 60,
    effort: 2,
    fixed: true,
    guided: false,
    note: 'Basketball, tennis, climbing, skiing or anything else.',
  },
];

export const ACTIVITIES = Object.fromEntries(list.map((a) => [a.id, a])) as Record<ActivityId, Activity>;
export const ACTIVITY_LIST = list;

export const activityName = (id: ActivityId, profile: Profile | null) =>
  (id === 'class' && profile?.className?.trim()) || ACTIVITIES[id].name;

export const EFFORTS: { value: Effort; label: string; hint: string }[] = [
  { value: 0, label: 'Light', hint: 'Could sing' },
  { value: 1, label: 'Moderate', hint: 'Could talk, not sing' },
  { value: 2, label: 'Hard', hint: 'Only a few words' },
];
