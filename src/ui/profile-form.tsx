import { WEEKDAYS } from '../plan/dates';
import { liftDays } from '../plan/engine';
import { STYLES, styleFor } from '../plan/styles';
import type { DayType, Focus, Place, PlanStyle, Profile, Units } from '../plan/types';
import { fromPounds, toPounds } from '../plan/units';
import { ACTIVITY_LIST } from '../plan/activities';
import { Choice, Segments } from './parts';

export type Draft = Omit<Profile, 'age' | 'weightLb' | 'heaviestLb'> & {
  age: string;
  weightLb: string;
  heaviestLb?: string;
};

export const emptyDraft: Draft = {
  sex: 'unspecified',
  age: '',
  weightLb: '',
  experience: 'new',
  week: ['lift', 'rest', 'lift', 'rest', 'lift', 'rest', 'rest'],
};

const shown = (pounds: number, units: Units = 'lb') =>
  String(units === 'kg' ? Math.round(fromPounds(pounds, 'kg') * 10) / 10 : pounds);

/** While editing, `weightLb` holds whatever was typed, in the chosen units. */
export const toDraft = (p: Profile): Draft => ({
  ...p,
  age: String(p.age),
  weightLb: shown(p.weightLb, p.units),
  heaviestLb: p.heaviestLb ? shown(p.heaviestLb, p.units) : undefined,
});

export function aboutProblem(draft: Draft): string | null {
  const age = Number(draft.age);
  const weight = Number(draft.weightLb);
  if (!Number.isInteger(age) || age < 1 || age > 110) return 'Enter your age in years.';
  if (age < 18) return 'This plan is made for adults 18 and over.';
  const pounds = toPounds(weight, draft.units ?? 'lb');
  if (!(pounds >= 70 && pounds <= 700))
    return draft.units === 'kg'
      ? 'Enter your weight in kilograms, between 32 and 317.'
      : 'Enter your weight in pounds, between 70 and 700.';
  return null;
}

const COUNTS = ['', 'one', 'two', 'three', 'four', 'five', 'six'];

export function weekProblem(draft: Pick<Draft, 'week' | 'perWeek' | 'style' | 'place'>): string | null {
  if (draft.perWeek) return null;
  const style = STYLES[styleFor(draft, 2)];
  const days = liftDays(draft.week, 2);
  if (!days.length) return 'Pick at least one lifting day.';
  if (style.gap === 2 && days.some((day) => days.includes((day + 1) % 7)))
    return 'Leave a day between full-body days. Your muscles do their growing then.';
  if (days.length > style.days[1])
    return `That's a lot. Pick up to ${COUNTS[style.days[1]]} lifting days, so your body can recover.`;
  return null;
}

export const toProfile = (draft: Draft): Profile => ({
  ...draft,
  name: draft.name?.trim() || undefined,
  age: Number(draft.age),
  weightLb: Math.round(toPounds(Number(draft.weightLb), draft.units ?? 'lb') * 10) / 10,
  heaviestLb: Math.round(toPounds(Number(draft.heaviestLb) || 0, draft.units ?? 'lb') * 10) / 10 || undefined,
});

interface Props {
  draft: Draft;
  onChange: (draft: Draft) => void;
}

export function AboutFields({ draft, onChange }: Props) {
  const set = (change: Partial<Draft>) => onChange({ ...draft, ...change });
  return (
    <>
      <label class="field">
        First name (optional)
        <input
          autocomplete="given-name"
          autocapitalize="words"
          maxLength={30}
          value={draft.name ?? ''}
          onInput={(e) => set({ name: e.currentTarget.value })}
        />
      </label>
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
          Weight in {draft.units === 'kg' ? 'kilograms' : 'pounds'}
          <input
            inputMode="decimal"
            autocomplete="off"
            value={draft.weightLb}
            onInput={(e) => set({ weightLb: e.currentTarget.value.trim() })}
          />
        </label>
      </div>
      <Segments
        legend="Weights in"
        value={draft.units ?? 'lb'}
        onChange={(units) => {
          const convert = (text = '') => {
            const pounds = toPounds(Number(text), draft.units ?? 'lb');
            return text && pounds ? shown(Math.round(pounds), units) : text;
          };
          set({ units, weightLb: convert(draft.weightLb), heaviestLb: convert(draft.heaviestLb) });
        }}
        options={[
          { value: 'lb', label: 'Pounds' },
          { value: 'kg', label: 'Kilograms' },
        ]}
      />
      <Segments
        legend="Sex"
        hint="Only used to guess your first weights."
        value={draft.sex}
        onChange={(sex) => set({ sex })}
        options={[
          { value: 'male', label: 'Male' },
          { value: 'female', label: 'Female' },
          { value: 'unspecified', label: 'Skip' },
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

const activityOptions = ACTIVITY_LIST.map((a) => (
  <option key={a.id} value={a.id}>
    {a.name}
  </option>
));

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
              {!flexible && <option value="lift">Lifting</option>}
              <option value="rest">{flexible ? 'Open' : 'Rest'}</option>
              <optgroup label="Something else">{activityOptions}</optgroup>
            </select>
          </label>
        );
      })}
    </div>
  );
}

export function WeekFields({ draft, onChange }: Props) {
  const { week, perWeek } = draft;
  const style = STYLES[styleFor(draft, 2)];
  const [low, high] = style.days;
  const counts = Array.from({ length: high - low + 1 }, (_, i) => low + i).filter((n) => n > 1);
  const picker = (
    <>
      <WeekPicker week={week} flexible={!!perWeek} onChange={(next) => onChange({ ...draft, week: next })} />
      {week.includes('class') && (
        <label class="field">
          What's your class called?
          <input
            maxLength={24}
            placeholder="Spin, kickboxing, dance"
            value={draft.className ?? ''}
            onInput={(e) => onChange({ ...draft, className: e.currentTarget.value })}
          />
        </label>
      )}
    </>
  );
  return (
    <>
      <Segments
        legend="When do you lift?"
        value={perWeek ? 'open' : 'fixed'}
        onChange={(value) => onChange({ ...draft, perWeek: value === 'open' ? style.best : undefined })}
        options={[
          { value: 'fixed', label: 'On set days' },
          { value: 'open', label: 'It changes' },
        ]}
      />
      {perWeek ? (
        <>
          <p class="muted">
            Your next workout will be ready whenever you are, until you reach your number for the week.
          </p>
          <Segments
            legend="How many times a week?"
            value={perWeek}
            onChange={(value) => onChange({ ...draft, perWeek: value })}
            options={counts.map((n) => ({ value: n, label: String(n) }))}
          />
          <details open={week.some((d) => d !== 'lift' && d !== 'rest')}>
            <summary>Add yoga, cardio or a class on set days</summary>
            {picker}
          </details>
        </>
      ) : (
        <>
          <p class="muted">
            {style.gap === 2
              ? 'Two or three lifting days work best, with a day between.'
              : `Aim for ${COUNTS[style.best]} lifting days, or whatever you can keep up.`}{' '}
            Add anything else you like to do.
          </p>
          {picker}
        </>
      )}
    </>
  );
}

/** Common days for each style, used when someone switches and their days no longer fit. */
const USUAL: Record<PlanStyle, number[]> = { full: [0, 2, 4], split: [0, 1, 3, 4], ppl: [0, 1, 2, 3, 4, 5] };

export function StyleFields({ draft, onChange }: Props) {
  const pick = (style: PlanStyle) => {
    const { days, best } = STYLES[style];
    const next = { ...draft, style: style === 'full' ? undefined : style };
    if (draft.perWeek) return onChange({ ...next, perWeek: Math.min(days[1], Math.max(best, days[0])) });
    // Keep yoga, classes and anything else that's already on a day.
    const week = draft.week.map((type, i): DayType =>
      type === 'lift' || type === 'rest' ? (USUAL[style].includes(i) ? 'lift' : 'rest') : type,
    );
    onChange({ ...next, week });
  };
  const styles: PlanStyle[] = draft.place === 'none' ? ['full', 'split'] : ['full', 'split', 'ppl'];
  return (
    <>
      <Choice
        legend="How do you want to divide it up?"
        value={styleFor(draft, 2)}
        onChange={pick}
        options={styles.map((value) => ({ value, label: STYLES[value].name, hint: STYLES[value].about }))}
      />
      <p class="muted">
        For the same amount of work, they build about the same muscle. Pick the one that fits your week.
        {draft.experience === 'new' &&
          ' Everyone new starts with four full-body workouts to learn the basics.'}
      </p>
    </>
  );
}

export const PLACE_LABEL: Record<Place, string> = {
  gym: 'Full gym',
  dumbbells: 'Just dumbbells',
  none: 'No equipment',
};
export const FOCUS_LABEL: Record<Focus, string> = {
  balanced: 'Balanced',
  arms: 'Arms and shoulders',
  chest: 'Chest',
  back: 'Back',
  legs: 'Legs and glutes',
  core: 'Abs',
};

export function PlaceFields({ draft, onChange }: Props) {
  return (
    <>
      <Choice
        legend="Where will you work out?"
        value={draft.place ?? 'gym'}
        onChange={(place) => onChange({ ...draft, place })}
        options={[
          { value: 'gym', label: 'Full gym', hint: 'Machines, cables and dumbbells' },
          {
            value: 'dumbbells',
            label: 'Just dumbbells',
            hint: 'At home or a small gym, with a sturdy chair or bench',
          },
          { value: 'none', label: 'No equipment', hint: 'Just you, some floor and a solid table' },
        ]}
      />
      {(draft.place ?? 'gym') !== 'gym' && (
        <label class="check">
          <input
            type="checkbox"
            checked={!!draft.bands}
            onChange={() => onChange({ ...draft, bands: !draft.bands || undefined })}
          />
          <span>I have resistance bands</span>
        </label>
      )}
      {draft.place === 'dumbbells' && (
        <label class="field">
          Your heaviest dumbbell, in {draft.units === 'kg' ? 'kilograms' : 'pounds'}
          <input
            inputMode="decimal"
            autocomplete="off"
            value={draft.heaviestLb ?? ''}
            onInput={(e) => onChange({ ...draft, heaviestLb: e.currentTarget.value.trim() })}
          />
          <small>When you reach it, the plan adds reps instead. Leave it empty if you have a full set.</small>
        </label>
      )}
    </>
  );
}

export function MinutesFields({ draft, onChange }: Props) {
  return (
    <Segments
      legend="How long do you have?"
      hint="Warm-up and cardio included."
      value={draft.minutes ?? 45}
      onChange={(minutes) => onChange({ ...draft, minutes })}
      options={[
        { value: 30, label: '30 min' },
        { value: 45, label: '45 min' },
        { value: 60, label: '60 min' },
      ]}
    />
  );
}

export function FocusFields({ draft, onChange }: Props) {
  return (
    <Segments
      legend="Want extra work on anything?"
      hint="You'll still train your whole body. This starts after the first four workouts."
      value={draft.focus ?? 'balanced'}
      onChange={(focus) => onChange({ ...draft, focus })}
      options={(Object.keys(FOCUS_LABEL) as Focus[]).map((value) => ({ value, label: FOCUS_LABEL[value] }))}
    />
  );
}
