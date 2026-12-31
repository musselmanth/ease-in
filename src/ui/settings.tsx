import { useState } from 'preact/hooks';
import { EXERCISES, WORKOUTS } from '../plan/exercises';
import { eraseEverything, record, useApp } from '../store';
import { AboutFields, aboutProblem, toDraft, toProfile, WeekFields, weekProblem } from './profile-form';

const USUAL = [...new Set([...WORKOUTS.A, ...WORKOUTS.B].flatMap((slot) => slot.options))]
  .map((id) => EXERCISES[id]!)
  .filter((exercise) => exercise.gear !== 'floor')
  .sort((a, b) => a.name.localeCompare(b.name));

export function SettingsScreen() {
  const { state, today } = useApp();
  const [draft, setDraft] = useState(() => toDraft(state.profile!));
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);

  const saveProfile = (event: Event) => {
    event.preventDefault();
    const problem = aboutProblem(draft) ?? weekProblem(draft);
    if (problem) return setStatus({ ok: false, text: problem });
    record({ type: 'profile', day: today, profile: toProfile(draft) });
    setStatus({ ok: true, text: 'Saved. Your calendar is up to date.' });
  };
  const change = (next: typeof draft) => {
    setDraft(next);
    setStatus(null);
  };

  return (
    <>
      <h1>Settings</h1>
      <form onSubmit={saveProfile} noValidate>
        <h2>Your week</h2>
        <WeekFields draft={draft} onChange={change} />
        <h2>About you</h2>
        <AboutFields draft={draft} onChange={change} />
        <p class="muted">
          These only affect exercises you haven't done yet. The rest follow your own progress.
        </p>
        {status && (
          <p class={status.ok ? 'saved' : 'problem'} role="status">
            {status.text}
          </p>
        )}
        <div class="actions">
          <button class="button">Save changes</button>
        </div>
      </form>

      <h2>Equipment</h2>
      <p>Uncheck anything your gym doesn't have, and the plan will use an alternative.</p>
      <div class="checks">
        {USUAL.map((exercise) => {
          const missing = state.missing.has(exercise.id);
          return (
            <label key={exercise.id}>
              <input
                type="checkbox"
                checked={!missing}
                onChange={() =>
                  record({ type: 'equipment', day: today, exercise: exercise.id, missing: !missing })
                }
              />
              <span>{exercise.name}</span>
            </label>
          );
        })}
      </div>

      <h2>Your data</h2>
      <p>Everything is stored on this device only.</p>
      <button
        class="button quiet danger"
        onClick={() =>
          confirm("Erase your plan and all your workouts? This can't be undone.") && eraseEverything()
        }
      >
        Erase everything
      </button>
      <p class="muted version">
        Version from{' '}
        {new Date(__BUILT_AT__).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' })}
      </p>
    </>
  );
}
