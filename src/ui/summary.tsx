import { nextChanges } from '../plan/coach';
import { addDays } from '../plan/dates';
import { planDays } from '../plan/engine';
import { useApp } from '../store';
import { startStretch } from './activity';
import { Mark } from './brand';
import { inText } from './change-plans';

/** Shown right after a workout: what it changed, and what comes next. */
export function SummaryScreen() {
  const { state, today } = useApp();
  const event = state.done.at(-1);
  if (!event)
    return (
      <main>
        <h1>No workouts yet</h1>
        <a class="button" href="#/">
          Back to Today
        </a>
      </main>
    );
  const changes = nextChanges(state, event);
  const next = planDays(state, today, addDays(today, 60)).find(
    (d) => d.day > event.day && d.type === 'lift' && d.status === 'planned',
  );
  const count = state.done.length;
  return (
    <main class="summary">
      <Mark class="rising" />
      <h1>{count === 1 ? 'First workout done' : `Workout ${event.workout} done`}</h1>
      <p>
        {count === 1
          ? 'The first one is the hardest to show up for. Being a bit sore tomorrow or the day after is normal.'
          : `That's ${count} workouts so far.`}
        {next && ` Next is Workout ${next.workout}, ${inText(next.day, today)}.`}
      </p>
      <h2>What changes next time</h2>
      <ul class="results">
        {changes.map((change) => (
          <li key={change.name} class={change.direction}>
            <span>{change.name}</span>
            <span>{change.text}</span>
          </li>
        ))}
      </ul>
      <div class="actions dock">
        <a class="button" href="#/">
          Done
        </a>
        <button class="button quiet" onClick={() => startStretch(today, true)}>
          Stretch for 4 minutes
        </button>
      </div>
    </main>
  );
}
