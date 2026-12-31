import { useMemo, useState } from 'preact/hooks';
import { addDays, formatDay } from '../plan/dates';
import { planDays } from '../plan/engine';
import { EXERCISES, isHelp, type Exercise } from '../plan/exercises';
import { fits } from '../plan/program';
import { LEAVE_OUT, lookAhead, slotsFor, type Turn, type Upcoming } from '../plan/progress';
import { rotationFor, workoutName } from '../plan/styles';
import type { Day } from '../plan/types';
import { record, showToast, useApp } from '../store';
import { formatAim, formatWeight, GearIcon, HowTo, Segments, Sheet, whyText } from './parts';

/** Far enough to always include the next time exercises change, even at one workout a week. */
const LOOK_AHEAD = 200;

/** Even an exercise that stays never stays the same. */
const grows = (exercise: Exercise) =>
  isHelp(exercise)
    ? 'needs less help'
    : { weight: 'gets heavier', reps: 'adds reps', seconds: 'gets longer' }[exercise.load.kind];
const around = (day: Day) => formatDay(day, { month: 'short', day: 'numeric' });

/**
 * How the plan changes over time, and the place to change any exercise in it. Everything goes by date, because
 * none of these workouts is a fixed list.
 */
export function RoutineScreen(props: { opened?: string; day?: Day; from?: string }) {
  const { state, today } = useApp();
  const profile = state.profile!;
  const ahead = useMemo(
    () => lookAhead(planDays(state, today, addDays(today, LOOK_AHEAD)), state),
    [state, today],
  );
  // From the day they came from, one of each kind of workout.
  const start = Math.max(
    0,
    ahead.findIndex((a) => a.day === props.day),
  );
  const kinds = ahead[start] ? rotationFor(profile, ahead[start].phase).length : 0;
  const next = ahead.slice(start, start + kinds);
  const [day, setDay] = useState<Day | undefined>(next[0]?.day);
  const [open, setOpen] = useState<string | null>(null);
  const shown = next.find((a) => a.day === day) ?? next[0];
  const back = props.from === 'today' ? '#/' : props.day ? `#/calendar/${props.day}` : '#/settings';

  const coming = <Coming ahead={ahead} steady={!!profile.steady} />;
  return (
    <main class="routine">
      <a class="back" href={back}>
        Back to {props.from === 'today' ? 'Today' : props.day ? 'the calendar' : 'settings'}
      </a>
      <h1>Your plan</h1>
      <p>It isn't a fixed list. It's worked out again after every workout, so it changes as you do.</p>
      {!props.day && coming}
      {shown ? (
        <>
          <h2>Next workouts</h2>
          <Segments
            legend="Which day?"
            value={shown.day}
            onChange={setDay}
            options={next.map((a) => ({
              value: a.day,
              label: a.day === today ? 'Today' : formatDay(a.day, { weekday: 'short' }),
              hint: around(a.day),
            }))}
          />
          <Workout shown={shown} ahead={ahead} open={open} setOpen={setOpen} />
        </>
      ) : (
        <p class="muted">There are no workouts coming up. Pick your days in Settings.</p>
      )}
      {props.day && coming}
    </main>
  );
}

const nextFresh = (ahead: Upcoming[], after: Day) =>
  ahead.find((a) => a.day > after && a.turn?.kind === 'fresh')?.turn;

/** What changes and when, soonest first. */
function Coming({ ahead, steady }: { ahead: Upcoming[]; steady: boolean }) {
  const more = ahead.find((a) => a.turn?.kind === 'more')?.turn;
  const fresh = ahead.filter((a) => a.turn?.kind === 'fresh').map((a) => a.turn!);
  const swap = fresh[0]?.swaps[0];
  return (
    <section>
      <h2>What changes, and when</h2>
      <ol class="turns">
        <li>
          <b>After every workout</b>
          <p>Weights and reps go up when it felt good, and ease off when it was too hard.</p>
        </li>
        {more && (
          <li>
            <b>Around {around(more.day)}</b>
            <p>You'll know the basics by then, so your full plan starts, with a few more exercises.</p>
          </li>
        )}
        {fresh[0] && swap && (
          <li>
            <b>Around {around(fresh[0].day)}</b>
            <p>
              {fresh[0].swaps.length === 1
                ? 'One of the smaller exercises changes'
                : `${fresh[0].swaps.length} of the smaller exercises change`}
              . For example, {EXERCISES[swap.to]!.name.toLowerCase()} takes over from{' '}
              {EXERCISES[swap.from]!.name.toLowerCase()}.
            </p>
          </li>
        )}
        {fresh[1] && (
          <li>
            <b>Around {around(fresh[1].day)}</b>
            <p>They change again, and keep changing from there.</p>
          </li>
        )}
        <li class="stays">
          <b>What stays</b>
          <p>
            {steady
              ? 'You chose to keep the same exercises. You can turn changes on in Settings, under Variety.'
              : 'The big exercises. Doing them again and again is how you get better at them, and how you can see yourself get stronger. Only their weights and reps change.'}
          </p>
        </li>
      </ol>
    </section>
  );
}

function Workout(props: {
  shown: Upcoming;
  ahead: Upcoming[];
  open: string | null;
  setOpen: (slot: string | null) => void;
}) {
  const { shown, ahead, open, setOpen } = props;
  const { state, today } = useApp();
  const [keep, setKeep] = useState<'now' | 'always'>('now');
  const { workout, phase, targets, block } = shown;
  const slots = slotsFor(workout, phase, state.profile!);
  // As of that day, when some picks may have run out.
  const lasts = (slot: string) => {
    const pick = state.prefers.get(slot);
    return pick && (pick.until === undefined || block <= pick.until) ? pick : undefined;
  };
  const left = slots.filter((s) => lasts(s.id)?.exercise === LEAVE_OUT);
  const target = targets.find((t) => t.slot === open);
  const slot = slots.find((s) => s.id === open);
  const turn = nextFresh(ahead, shown.day);
  // Only the smaller exercises take turns, so only they have a next change to wait for.
  const canExpire = !!turn && !!slot && (slot.rotate ?? 1) > 1;

  const fate = (id: string, exercise: string) => {
    const pick = lasts(id);
    if (pick?.exercise === exercise)
      return pick.until === undefined || !turn
        ? `Your pick, ${grows(EXERCISES[exercise]!)}`
        : `Your pick, until about ${around(turn.day)}`;
    return changes(turn, id)
      ? `Changes around ${around(turn!.day)}`
      : `Stays, ${grows(EXERCISES[exercise]!)}`;
  };
  const set = (id: string, exercise: string | null, forNow = false) => {
    record({ type: 'prefer', day: today, slot: id, exercise, ...(forNow && { until: block }) });
    setOpen(null);
    if (!exercise) return showToast("Back to the plan's choice", 'It can change over time again.');
    const name = exercise === LEAVE_OUT ? 'Left out' : EXERCISES[exercise]!.name;
    showToast(
      name,
      forNow
        ? `Until about ${around(turn!.day)}. After that, your plan picks again.`
        : 'It stays that way until you change it. The rest of your plan keeps adjusting.',
    );
  };

  return (
    <>
      <p class="muted">{workoutName(workout)}. Tap an exercise to see it, change it, or leave it out.</p>
      <ul class="targets">
        {targets.map((t) => (
          <li key={t.slot}>
            <button
              onClick={() => {
                setKeep('now');
                setOpen(t.slot);
              }}
            >
              <GearIcon gear={t.exercise.gear} />
              <span>
                {t.exercise.name}
                <small>{fate(t.slot, t.exercise.id)}</small>
              </span>
            </button>
          </li>
        ))}
      </ul>
      {left.length > 0 && (
        <>
          <h2>Left out</h2>
          <ul class="results">
            {left.map((s) => (
              <li key={s.id}>
                <span>{EXERCISES[s.options.find((id) => fits(id, state.profile!))!]!.name}</span>
                <button class="text" onClick={() => set(s.id, null)}>
                  Put it back
                </button>
              </li>
            ))}
          </ul>
        </>
      )}

      {target && slot && (
        <Sheet title={target.exercise.name} onClose={() => setOpen(null)}>
          <p class="big-weight">{formatWeight(target.exercise, target.weight)}</p>
          <p>
            {target.sets} sets of {formatAim(target.exercise, target.aim)}.{' '}
            {shown.guess ? 'This may change before then.' : whyText(target)}
          </p>
          <p class="changed">{fate(slot.id, target.exercise.id)}.</p>
          <details>
            <summary>Change this exercise</summary>
            {canExpire ? (
              <Segments
                legend="For how long?"
                value={keep}
                onChange={setKeep}
                options={[
                  {
                    value: 'now',
                    label: `Until about ${around(turn.day)}`,
                    hint: 'Then your plan picks again',
                  },
                  { value: 'always', label: 'For good', hint: 'It stops changing' },
                ]}
              />
            ) : (
              <p>Your choice stays until you change it. Its weight still goes up as you get stronger.</p>
            )}
            <ul class="targets">
              {target.options
                .filter((id) => id !== target.exercise.id && !targets.some((t) => t.exercise.id === id))
                .map((id) => (
                  <li key={id}>
                    <button onClick={() => set(slot.id, id, canExpire && keep === 'now')}>
                      <GearIcon gear={EXERCISES[id]!.gear} />
                      <span>
                        {EXERCISES[id]!.name}
                        <small>{EXERCISES[id]!.muscles}</small>
                      </span>
                    </button>
                  </li>
                ))}
            </ul>
            <div class="row">
              {lasts(slot.id) && (
                <button class="text" onClick={() => set(slot.id, null)}>
                  Use the plan's choice
                </button>
              )}
              <button
                class="text danger"
                onClick={() => set(slot.id, LEAVE_OUT, canExpire && keep === 'now')}
              >
                Leave this out
              </button>
            </div>
          </details>
          <HowTo exercise={target.exercise} />
        </Sheet>
      )}
    </>
  );
}

const changes = (turn: Turn | undefined, slot: string) => !!turn?.swaps.some((s) => s.slot === slot);
