import { workoutName, workoutText } from '../plan/styles';
import { nextChanges } from '../plan/coach';
import { addDays } from '../plan/dates';
import { planDays } from '../plan/engine';
import { EXERCISES, isHelp, unitOf } from '../plan/exercises';
import { unitsOf } from '../plan/progress';
import { asHeavyAs, finishPraise, streak, totalLifted, workoutBests, type Best } from '../plan/rewards';
import { toPounds } from '../plan/units';
import { latest, showToast, useApp } from '../store';
import { startStretch } from './activity';
import { Mark } from './brand';
import { Burst, CountUp, Plate } from './celebrate';
import { inText } from './change-plans';

export function bestText({ exercise, kind, value, before }: Best): string {
  const { name } = EXERCISES[exercise]!;
  const unit = kind === 'weight' ? unitsOf(latest().state.profile) : unitOf(EXERCISES[exercise]!);
  if (kind === 'weight' && isHelp(EXERCISES[exercise]!))
    return `${name}: ${value} ${unit} of help, down from ${before}`;
  return `${name}: ${value} ${unit}, up from ${before}`;
}

/** Shown right after a workout: a moment to enjoy it, what it changed, and what comes next. */
export function SummaryScreen() {
  const { state, today, freshBadges } = useApp();
  const event = state.done.at(-1);
  if (!event) {
    location.hash = '#/';
    return null;
  }
  const units = unitsOf(state.profile);
  const count = state.done.length;
  const bests = event.light ? [] : workoutBests(state.done.slice(0, -1), event.results);
  const lifted = totalLifted(event.results);
  const heavy = asHeavyAs(toPounds(lifted, units));
  const sets = event.results.reduce((sum, r) => sum + r.sets.length, 0);
  const weeks = streak(state, today);
  const name = state.profile?.name ? `, ${state.profile.name}` : '';
  const changes = nextChanges(state, event).filter((c) => c.direction === 'up');
  const next = planDays(state, today, addDays(today, 60)).find(
    (d) => d.day > event.day && d.type === 'lift' && d.status === 'planned',
  );

  return (
    <main class="summary">
      <section class="finish">
        <div class="finish-mark">
          <Mark class="rising" />
          <Burst count={34} />
        </div>
        <h1>{finishPraise(count)}</h1>
        <p>
          {count === 1
            ? 'Your first workout is done, and the first one is the hardest. A little soreness over the next two days is normal.'
            : `${event.extra ?? workoutName(event.workout)} is done. That's ${count} so far${name}${weeks > 1 ? `, and ${weeks} weeks in a row` : ''}.`}
        </p>
        <dl class="stats">
          <div>
            <dt>{sets === 1 ? 'Set' : 'Sets'}</dt>
            <dd>
              <CountUp to={sets} />
            </dd>
          </div>
          {lifted > 0 && (
            <div>
              <dt>{units === 'kg' ? 'Kilos' : 'Pounds'} lifted</dt>
              <dd>
                <CountUp to={Math.round(lifted)} />
              </dd>
            </div>
          )}
          {!!event.minutes && (
            <div>
              <dt>Minutes</dt>
              <dd>
                <CountUp to={event.minutes} />
              </dd>
            </div>
          )}
        </dl>
        {heavy && <p class="heavy">Added up, that's about as heavy as {heavy}.</p>}
        <button
          class="text"
          onClick={async () => {
            const { shareCard } = await import('./share');
            const stats: [string, string][] = [[String(sets), sets === 1 ? 'set' : 'sets']];
            if (lifted > 0)
              stats.push([
                Math.round(lifted).toLocaleString('en-US'),
                units === 'kg' ? 'kilos lifted' : 'pounds lifted',
              ]);
            if (event.minutes) stats.push([String(event.minutes), 'minutes']);
            else if (weeks > 1) stats.push([String(weeks), 'weeks in a row']);
            await shareCard({
              title: finishPraise(count),
              text: `${event.extra ?? workoutName(event.workout)}, number ${count}`,
              stats,
            }).catch(() => showToast("The picture didn't work", 'Try a screenshot instead.'));
          }}
        >
          Share a picture
        </button>
      </section>

      {freshBadges.map((badge) => (
        <section key={badge.id} class="new-badge">
          <Plate badge={badge} />
          <div>
            <h2>{badge.name}</h2>
            <p>{badge.praise}</p>
          </div>
        </section>
      ))}

      {bests.length > 0 && (
        <section>
          <h2>{bests.length === 1 ? 'A new personal best' : `${bests.length} new personal bests`}</h2>
          <ul class="results">
            {bests.map((best) => (
              <li key={best.exercise} class="up">
                <span>{bestText(best)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {changes.length > 0 && (
        <section>
          <h2>You've earned a step up</h2>
          <ul class="results">
            {changes.map((change) => (
              <li key={change.name}>
                <span>{change.name}</span>
                <span>{change.text}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {next && (
        <p class="muted">
          Your next {workoutText(next.workout!)} is {inText(next.day, today)}. It's adjusted for how today
          went.
          {next.day > addDays(event.day, 1) && ' Rest until then is part of the plan.'}
        </p>
      )}

      <div class="actions dock">
        <a class="button" href="#/">
          Done
        </a>
        <button class="button quiet" onClick={() => startStretch(today, true)}>
          Stretch, 4 min
        </button>
      </div>
    </main>
  );
}
