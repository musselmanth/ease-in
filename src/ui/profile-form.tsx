import { WEEKDAYS } from '../plan/dates';
import { liftDays } from '../plan/engine';
import type { DayType, Profile } from '../plan/types';
import { Choice } from './parts';

export type Draft = Omit<Profile, 'age' | 'weightLb'> & { age: string; weightLb: string };

export const emptyDraft: Draft = {
  sex: 'unspecified',
  age: '',
  weightLb: '',
  experience: 'new',
  week: ['lift', 'rest', 'lift', 'rest', 'lift', 'rest', 'rest'],
};

export const toDraft = (p: Profile): Draft => ({ ...p, age: String(p.age), weightLb: String(p.weightLb) });

export function aboutProblem(draft: Draft): string | null {
  const age = Number(draft.age);
  const weight = Number(draft.weightLb);
  if (!Number.isInteger(age) || age < 1 || age > 110) return 'Enter your age in years.';
  if (age < 18) return 'This plan is made for adults 18 and over.';
  if (!(weight >= 70 && weight <= 700)) return 'Enter your weight in pounds, between 70 and 700.';
  return null;
}

export function weekProblem(draft: Draft): string | null {
  const days = liftDays(draft.week, 2);
  if (!days.length) return 'Pick at least one lifting day.';
  if (days.some((day) => days.includes((day + 1) % 7)))
    return 'Leave a day between lifting days. Your muscles do their growing then.';
  return null;
}

export const toProfile = (draft: Draft): Profile => ({
  ...draft,
  age: Number(draft.age),
  weightLb: Number(draft.weightLb),
});

interface Props {
  draft: Draft;
  onChange: (draft: Draft) => void;
}

export function AboutFields({ draft, onChange }: Props) {
  const set = (change: Partial<Draft>) => onChange({ ...draft, ...change });
  return (
    <>
      <div class="fields">
        <label class="field">
          Age
          <input
            inputMode="numeric"
            autocomplete="off"
            value={draft.age}
            onInput={(e) => set({ age: e.currentTarget.value.trim() })}
          />
        </label>
        <label class="field">
          Weight in pounds
          <input
            inputMode="decimal"
            autocomplete="off"
            value={draft.weightLb}
            onInput={(e) => set({ weightLb: e.currentTarget.value.trim() })}
          />
        </label>
      </div>
      <Choice
        legend="Sex, for estimating starting weights"
        value={draft.sex}
        onChange={(sex) => set({ sex })}
        options={[
          { value: 'male', label: 'Male' },
          { value: 'female', label: 'Female' },
          { value: 'unspecified', label: 'Prefer not to say' },
        ]}
      />
      <Choice
        legend="Lifting experience"
        value={draft.experience}
        onChange={(experience) => set({ experience })}
        options={[
          { value: 'new', label: 'New to it', hint: 'Or it has been years' },
          { value: 'some', label: 'Some', hint: 'I know a few of the machines' },
          { value: 'regular', label: 'Regular', hint: 'I have lifted most weeks lately' },
        ]}
      />
    </>
  );
}

const TYPES: { value: DayType; label: string }[] = [
  { value: 'lift', label: 'Lifting' },
  { value: 'yoga', label: 'Yoga' },
  { value: 'cardio', label: 'Cardio' },
  { value: 'rest', label: 'Rest' },
];

export function WeekFields({ draft, onChange }: Props) {
  return (
    <div class="week-fields">
      {WEEKDAYS.map((name, i) => (
        <label key={name} class={draft.week[i]}>
          {name}
          <select
            value={draft.week[i]}
            onChange={(e) =>
              onChange({ ...draft, week: draft.week.with(i, e.currentTarget.value as DayType) })
            }
          >
            {TYPES.map((type) => (
              <option key={type.value} value={type.value}>
                {type.label}
              </option>
            ))}
          </select>
        </label>
      ))}
    </div>
  );
}
