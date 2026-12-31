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

export function weekProblem(draft: Pick<Draft, 'week' | 'perWeek'>): string | null {
  if (draft.perWeek) return null;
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
const OTHER_TYPES: typeof TYPES = [
  { value: 'rest', label: 'Open' },
  { value: 'yoga', label: 'Yoga' },
  { value: 'cardio', label: 'Cardio' },
];

/** A choice for each weekday. `first` leaves out days that have passed. */
export function WeekPicker(props: {
  week: DayType[];
  onChange: (week: DayType[]) => void;
  flexible?: boolean;
  first?: number;
}) {
  const { week, onChange, flexible, first = 0 } = props;
  return (
    <div class="week-fields">
      {WEEKDAYS.map((name, i) => {
        if (i < first) return null;
        const value = flexible && week[i] === 'lift' ? 'rest' : week[i];
        return (
          <label key={name} class={value}>
            {name}
            <select value={value} onChange={(e) => onChange(week.with(i, e.currentTarget.value as DayType))}>
              {(flexible ? OTHER_TYPES : TYPES).map((type) => (
                <option key={type.value} value={type.value}>
                  {type.label}
                </option>
              ))}
            </select>
          </label>
        );
      })}
    </div>
  );
}

export function WeekFields({ draft, onChange }: Props) {
  const { week, perWeek } = draft;
  const picker = (
    <WeekPicker week={week} flexible={!!perWeek} onChange={(next) => onChange({ ...draft, week: next })} />
  );
  return (
    <>
      <Choice
        legend="When do you lift?"
        value={perWeek ? 'open' : 'fixed'}
        onChange={(value) => onChange({ ...draft, perWeek: value === 'open' ? 3 : undefined })}
        options={[
          { value: 'fixed', label: 'On set days' },
          {
            value: 'open',
            label: 'It changes every week',
            hint: 'Your next workout is ready whenever you are',
          },
        ]}
      />
      {perWeek ? (
        <>
          <Choice
            legend="How many times a week?"
            value={String(perWeek)}
            onChange={(value) => onChange({ ...draft, perWeek: Number(value) as 2 | 3 })}
            options={[
              { value: '2', label: 'Twice' },
              { value: '3', label: 'Three times' },
            ]}
          />
          <details>
            <summary>Yoga or cardio on set days</summary>
            {picker}
          </details>
        </>
      ) : (
        picker
      )}
    </>
  );
}
