import { useState } from 'preact/hooks';
import { localDay, WEEKDAYS } from '../plan/dates';
import { liftDays } from '../plan/engine';
import { EXERCISES, type Exercise } from '../plan/exercises';
import { fits } from '../plan/program';
import { minutesOf, placeOf, unitsOf } from '../plan/progress';
import { STYLES, styleFor } from '../plan/styles';
import type { Profile } from '../plan/types';
import { backup, record, openCopy, restore, setSettings, setTour, showToast, useApp } from '../store';
import { eraseAll, SavedPlan } from './account';
import { Reminders } from './reminders';
import { MenuItem, Segments, Sheet } from './parts';
import { signal, unlockSound } from './signals';
import {
  AboutFields,
  aboutProblem,
  FOCUS_LABEL,
  FocusFields,
  MinutesFields,
  PLACE_LABEL,
  PlaceFields,
  StyleFields,
  toDraft,
  toProfile,
  WeekFields,
  weekProblem,
  type Draft,
} from './profile-form';

type Page =
  | 'style'
  | 'place'
  | 'minutes'
  | 'focus'
  | 'week'
  | 'about'
  | 'variety'
  | 'barbells'
  | 'equipment'
  | 'sound'
  | 'backup'
  | 'reminders'
  | 'saved';

const joinDays = (days: string[]) =>
  days.length > 1 ? `${days.slice(0, -1).join(', ')} and ${days.at(-1)}` : (days[0] ?? 'None');

export function SettingsScreen({ open }: { open?: Page }) {
  const { state, settings, account } = useApp();
  const [page, setPage] = useState<Page | null>(open ?? null);
  const profile = state.profile!;
  const close = () => setPage(null);
  const item = (label: string, value: string, to: Page) => (
    <MenuItem label={label} value={value} onClick={() => setPage(to)} />
  );
  const lifting = profile.perWeek
    ? `${profile.perWeek} times a week`
    : joinDays(liftDays(profile.week, 2).map((i) => WEEKDAYS[i]!.slice(0, 3)));

  return (
    <>
      <h1>Settings</h1>
      <h2>Your plan</h2>
      <ul class="menu">
        {item(
          'Where you work out',
          PLACE_LABEL[placeOf(profile)] + (profile.bands && placeOf(profile) !== 'gym' ? ', with bands' : ''),
          'place',
        )}
        {item('Workout length', `${minutesOf(profile)} min`, 'minutes')}
        {item('Plan style', STYLES[styleFor(profile, 2)].name, 'style')}
        {item('Your week', lifting, 'week')}
        {item('Extra focus', FOCUS_LABEL[profile.focus ?? 'balanced'], 'focus')}
        {placeOf(profile) === 'gym' &&
          item('Barbells', profile.barbells ? 'For big lifts' : 'Off', 'barbells')}
        {item('Variety', profile.steady ? 'Keep the same' : 'Some', 'variety')}
      </ul>
      <h2>Exercises</h2>
      <ul class="menu">
        {placeOf(profile) !== 'none' &&
          item(
            'Equipment',
            state.missing.size ? `${state.missing.size} missing` : 'Has everything',
            'equipment',
          )}
        <MenuItem
          label="Your plan"
          hint="What's coming, and how to change it"
          onClick={() => (location.hash = '#/routine')}
        />
      </ul>
      <h2>Help</h2>
      <ul class="menu" data-tour="replay">
        <MenuItem
          label="Take the tour"
          hint="A quick look at what everything is for"
          onClick={() => setTour(0)}
        />
      </ul>
      <h2>You and this phone</h2>
      <ul class="menu">
        {item('Reminders', '', 'reminders')}
        {item('Save across devices', account?.kept ? 'On' : 'Off', 'saved')}
        {item('About you', `${profile.age}, ${toDraft(profile).weightLb} ${unitsOf(profile)}`, 'about')}
        {item('Timer sound', settings.sound ? 'Beep and buzz' : 'Buzz only', 'sound')}
        {item('Download a copy', '', 'backup')}
      </ul>
      <p class="muted">
        {account
          ? 'Your plan is saved online and on this device. No ads, and nobody else sees it.'
          : "No ads, and nothing leaves this phone unless you ask. Clearing your browser's data for this site erases it, so save it across devices or download a copy."}
      </p>
      <button
        class="text danger"
        onClick={() =>
          confirm(
            account
              ? "Erase your plan and all your workouts, here and online? This can't be undone."
              : "Erase your plan and all your workouts? This can't be undone.",
          ) && eraseAll()
        }
      >
        Erase everything
      </button>
      <p class="muted version">
        Version from{' '}
        {new Date(__BUILT_AT__).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' })}
      </p>

      {page === 'equipment' && <Equipment onClose={close} />}
      {page === 'reminders' && <Reminders onClose={close} />}
      {page === 'saved' && <SavedPlan onClose={close} />}
      {page === 'backup' && <Backup onClose={close} />}
      {page === 'sound' && (
        <Sheet title="Timer sound" onClose={close}>
          <p>
            When a rest or a timer step ends, your phone buzzes if it can. A beep helps when it's in your
            pocket.
          </p>
          <Segments
            legend="When time is up"
            value={settings.sound ? 'beep' : 'buzz'}
            onChange={(value) => setSettings({ ...settings, sound: value === 'beep' })}
            options={[
              { value: 'buzz', label: 'Buzz only' },
              { value: 'beep', label: 'Beep and buzz' },
            ]}
          />
          <div class="actions">
            <button
              class="button quiet"
              onClick={() => {
                unlockSound();
                signal('strong');
              }}
            >
              Try it
            </button>
          </div>
          <p class="muted">
            Can't feel it? Chrome won't buzz while your phone's ringer is on Silent, so switch the ringer to
            Vibrate or Sound. Do Not Disturb and Battery Saver can stop it too. The beep follows your media
            volume, so it can work even on Silent. iPhones don't let web apps buzz, so choose the beep there.
          </p>
        </Sheet>
      )}
      {page && !['equipment', 'sound', 'backup', 'reminders', 'saved'].includes(page) && (
        <Editor key={page} page={page} profile={profile} onClose={close} />
      )}
    </>
  );
}

/** Downloads everything as one file. */
function saveCopy() {
  const file = new File([backup()], `ease-in-${localDay()}.json`, { type: 'application/json' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(file);
  link.download = file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
}

function Backup({ onClose }: { onClose: () => void }) {
  const [problem, setProblem] = useState('');
  return (
    <Sheet title="Download a copy" onClose={onClose}>
      <p>A copy holds your plan and every workout. Use it to move to another phone, or to be safe.</p>
      <div class="actions stack">
        <button class="button" onClick={saveCopy}>
          Save a copy
        </button>
        <label class="button quiet">
          Restore from a copy
          <input
            class="hidden"
            type="file"
            accept=".json,application/json"
            onChange={async (event) => {
              const input = event.currentTarget;
              const text = await input.files?.[0]?.text();
              input.value = '';
              if (!text) return;
              const copy = openCopy(text);
              if (!copy) return setProblem("That file isn't an Ease In copy, or it's too damaged to use.");
              const { missing, damaged } = copy;
              const loses = `This copy is missing ${missing} ${missing === 1 ? 'workout or activity' : 'workouts or activities'} you have here. Replace everything anyway?`;
              if (!confirm(missing ? loses : 'Replace everything here with this copy?')) return;
              restore(copy);
              onClose();
              showToast(
                'Copy restored',
                damaged
                  ? `${damaged} damaged ${damaged === 1 ? 'entry was' : 'entries were'} left out.`
                  : undefined,
              );
            }}
          />
        </label>
      </div>
      {problem && (
        <p class="problem" role="alert">
          {problem}
        </p>
      )}
    </Sheet>
  );
}

const TITLES: Partial<Record<Page, string>> = {
  style: 'Plan style',
  place: 'Where you work out',
  minutes: 'Workout length',
  focus: 'Extra focus',
  week: 'Your week',
  about: 'About you',
  variety: 'Variety',
  barbells: 'Barbells',
};

function Editor({ page, profile, onClose }: { page: Page; profile: Profile; onClose: () => void }) {
  const { today } = useApp();
  const [draft, setDraft] = useState<Draft>(() => toDraft(profile));
  const [problem, setProblem] = useState<string | null>(null);
  const fields = {
    draft,
    onChange: (next: Draft) => {
      setDraft(next);
      setProblem(null);
    },
  };
  const save = (event: Event) => {
    event.preventDefault();
    const issue =
      page === 'about'
        ? aboutProblem(draft)
        : page === 'week' || page === 'style'
          ? weekProblem(draft)
          : null;
    if (issue) return setProblem(issue);
    record({ type: 'profile', day: today, profile: toProfile(draft) });
    onClose();
  };
  return (
    <Sheet title={TITLES[page]!} onClose={onClose}>
      <form onSubmit={save} noValidate>
        {page === 'place' && <PlaceFields {...fields} />}
        {page === 'style' && <StyleFields {...fields} />}
        {page === 'style' && <WeekFields {...fields} />}
        {page === 'minutes' && <MinutesFields {...fields} />}
        {page === 'focus' && <FocusFields {...fields} />}
        {page === 'week' && <WeekFields {...fields} />}
        {page === 'about' && (
          <>
            <AboutFields {...fields} />
            <p class="muted">
              This only affects exercises you haven't done yet. The rest follow your own progress.
            </p>
          </>
        )}
        {page === 'variety' && (
          <>
            <p>
              Your big lifts stay the same so you can see yourself get stronger. After your first 16 workouts,
              some of the smaller exercises can change now and then, about every 18 workouts.
            </p>
            <Segments
              legend="Smaller exercises"
              value={draft.steady ? 'same' : 'some'}
              onChange={(value) => fields.onChange({ ...draft, steady: value === 'same' || undefined })}
              options={[
                { value: 'some', label: 'Change sometimes' },
                { value: 'same', label: 'Keep the same' },
              ]}
            />
          </>
        )}
        {page === 'barbells' && (
          <>
            <p>
              Barbells let you lift the heaviest and are the best practice if you want to get strong at the
              classic lifts. Machines and dumbbells build about as much muscle, so this is up to you.
            </p>
            <Segments
              legend="For the big lifts"
              value={draft.barbells ? 'on' : 'off'}
              onChange={(value) => fields.onChange({ ...draft, barbells: value === 'on' || undefined })}
              options={[
                { value: 'off', label: 'Machines and dumbbells' },
                { value: 'on', label: 'Barbells' },
              ]}
            />
            <p class="muted">
              You don't need a spotter. Squat and bench inside a rack with the safety bars set, and the app
              shows where they go. Barbells start after your first four workouts.
            </p>
          </>
        )}
        {problem && (
          <p class="problem" role="alert">
            {problem}
          </p>
        )}
        <div class="actions">
          <button class="button">Save</button>
        </div>
      </form>
    </Sheet>
  );
}

/** Where things are in a gym, so that one tap covers a gym with no cables or no barbells. */
const KIT: { name: string; has: (e: Exercise) => boolean }[] = [
  { name: 'Cables', has: (e) => e.gear === 'stack' && /\bcable\b/i.test(e.find) },
  { name: 'Machines', has: (e) => e.gear === 'stack' && !/\bcable\b/i.test(e.find) },
  { name: 'Dumbbells', has: (e) => e.gear === 'dumbbell' || e.gear === 'dumbbells' },
  { name: 'Barbells', has: (e) => e.gear === 'barbell' },
  { name: 'Bands', has: (e) => e.gear === 'band' },
  { name: 'Other', has: (e) => e.gear === 'bar' || e.gear === 'kettlebell' },
];

function Equipment({ onClose }: { onClose: () => void }) {
  const { state, today } = useApp();
  const set = (exercise: string, missing: boolean) => {
    if (state.missing.has(exercise) !== missing) record({ type: 'equipment', day: today, exercise, missing });
  };
  const here = Object.values(EXERCISES)
    .filter((e) => e.gear !== 'floor' && fits(e.id, state.profile!))
    .sort((a, b) => a.name.localeCompare(b.name));
  return (
    <Sheet title="Equipment" onClose={onClose}>
      <p>
        Uncheck anything you can't do where you work out, and the plan uses something else for those muscles.
      </p>
      {KIT.map((kit) => {
        const list = here.filter(kit.has);
        const have = list.filter((e) => !state.missing.has(e.id)).length;
        if (!list.length) return null;
        return (
          <div key={kit.name} class="checks kit" role="group" aria-label={kit.name}>
            <label class="all">
              <input
                type="checkbox"
                checked={have === list.length}
                // A line instead of a check, when it has only some.
                ref={(el) => {
                  if (el) el.indeterminate = have > 0 && have < list.length;
                }}
                onChange={() => list.forEach((e) => set(e.id, have === list.length))}
              />
              <span>{kit.name}</span>
              <small>{have === list.length ? 'All' : have ? `${have} of ${list.length}` : 'None'}</small>
            </label>
            {list.map((e) => (
              <label key={e.id}>
                <input
                  type="checkbox"
                  checked={!state.missing.has(e.id)}
                  onChange={() => set(e.id, !state.missing.has(e.id))}
                />
                <span>{e.name}</span>
              </label>
            ))}
          </div>
        );
      })}
    </Sheet>
  );
}
