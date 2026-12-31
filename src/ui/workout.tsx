import { useEffect, useState } from 'preact/hooks';
import { EXERCISES } from '../plan/exercises';
import type { State } from '../plan/engine';
import { phaseAfter } from '../plan/engine';
import {
  cardioFor,
  nextTarget,
  slotsFor,
  WARM_UP_MINUTES,
  targetsFor,
  shortSlots,
  type Target,
} from '../plan/progress';
import type { Day, Feel, Phase, WorkoutId } from '../plan/types';
import { record, setSession, useApp, type Session, type SessionItem } from '../store';
import { formatAim, formatWeight, GearIcon, HowTo, Sheet, Stepper, whyText } from './parts';

const toItem = (target: Target, options: string[]): SessionItem => ({
  options,
  exercise: target.exercise.id,
  weight: target.weight,
  aim: target.aim,
  plannedSets: target.sets,
  reps: target.aim,
  sets: [],
});

export function startSession(workout: WorkoutId, phase: Phase, state: State, day: Day, short = false) {
  const slots = short ? shortSlots(workout) : slotsFor(workout, phase);
  const items = targetsFor(slots, state, day).map((t, i) => toItem(t, slots[i]!.options));
  setSession({ day, workout, step: 0, items, short });
  location.hash = '#/workout';
}

/** Saves the finished sets. A workout with no finished sets is dropped instead. */
export function saveSession(session: Session, cardio: boolean) {
  const results = session.items
    .filter((item) => item.sets.length)
    .map(({ exercise, weight, aim, plannedSets, sets, feel }) => ({
      exercise,
      weight,
      aim,
      plannedSets,
      sets,
      feel: feel ?? 'good',
    }));
  if (results.length) record({ type: 'done', day: session.day, workout: session.workout, results, cardio });
  setSession(null);
}

/** Keeps the screen on, where the browser supports it. */
function useWakeLock() {
  useEffect(() => {
    let lock: WakeLockSentinel | undefined;
    let closed = false;
    const request = async () => {
      if (document.visibilityState !== 'visible') return;
      try {
        lock = await navigator.wakeLock?.request('screen');
        if (closed) lock?.release();
      } catch {
        // Low battery or unsupported. The workout still works.
      }
    };
    request();
    document.addEventListener('visibilitychange', request);
    return () => {
      closed = true;
      document.removeEventListener('visibilitychange', request);
      lock?.release();
    };
  }, []);
}

export function WorkoutScreen({ session }: { session: Session }) {
  const { state } = useApp();
  const [leaving, setLeaving] = useState(false);
  useWakeLock();

  const { step, items } = session;
  const last = items.length + 1;
  const item = items[step - 1];
  const go = (to: number) => {
    setSession({ ...session, step: to, restUntil: undefined });
    scrollTo(0, 0);
  };
  const leave = (action: () => void) => {
    location.hash = '#/';
    action();
  };
  const cardio = cardioFor(session.workout, phaseAfter(state.done.length));
  const anySets = items.some((i) => i.sets.length);

  return (
    <main class="workout">
      <header>
        <progress value={step} max={last} aria-label="Workout progress" />
        <div>
          <button class="text" disabled={step === 0} onClick={() => go(step - 1)}>
            Back
          </button>
          <span>
            {step === 0
              ? 'Warm-up'
              : item
                ? `Exercise ${step} of ${items.length}`
                : session.short
                  ? 'Done'
                  : 'Cardio'}
          </span>
          <button class="text" onClick={() => setLeaving(true)}>
            Leave
          </button>
        </div>
      </header>

      {step === 0 && (
        <>
          <h1>Warm up for {WARM_UP_MINUTES} minutes</h1>
          <p>
            Get on any treadmill, bike or elliptical and go easy. Use the time to look around and spot your
            first machine.
          </p>
          <p>
            First up: <b>{EXERCISES[items[0]!.exercise]!.name}</b>. {EXERCISES[items[0]!.exercise]!.find}
          </p>
          <div class="actions">
            <button class="button" onClick={() => go(1)}>
              I'm warm
            </button>
          </div>
        </>
      )}
      {item && (
        <ExerciseStep
          key={`${step}-${item.exercise}`}
          session={session}
          item={item}
          index={step - 1}
          state={state}
          onNext={() => go(step + 1)}
        />
      )}
      {step === last && session.short && (
        <>
          <h1>That's the short version</h1>
          <p>It counts just like a full workout. Walk around for a minute or two before you leave.</p>
          <div class="actions">
            <button class="button" onClick={() => leave(() => saveSession(session, false))}>
              Finish workout
            </button>
          </div>
          {!anySets && <p class="muted">You haven't logged any sets, so this won't count as a workout.</p>}
        </>
      )}
      {step === last && !session.short && (
        <>
          <h1>{cardio.minutes} minutes of cardio</h1>
          <p>{cardio.how}</p>
          <p>Slow down for the last two minutes. Then you're done.</p>
          <div class="actions">
            <button class="button" onClick={() => leave(() => saveSession(session, true))}>
              Finish workout
            </button>
            <button class="button quiet" onClick={() => leave(() => saveSession(session, false))}>
              Finish without cardio
            </button>
          </div>
          {!anySets && <p class="muted">You haven't logged any sets, so this won't count as a workout.</p>}
        </>
      )}

      {leaving && (
        <Sheet title="Leave this workout?" onClose={() => setLeaving(false)}>
          <div class="actions stack">
            <button class="button" onClick={() => leave(() => {})}>
              Pause and come back later
            </button>
            {anySets && (
              <button class="button quiet" onClick={() => leave(() => saveSession(session, false))}>
                End now and save what I did
              </button>
            )}
            <button class="button quiet danger" onClick={() => leave(() => setSession(null))}>
              Throw it away
            </button>
          </div>
        </Sheet>
      )}
    </main>
  );
}

const FEEL: { value: Feel; label: string; hint: string }[] = [
  { value: 'easy', label: 'Easy', hint: '4 or more left' },
  { value: 'good', label: 'Good', hint: '1 to 3 left' },
  { value: 'hard', label: 'Hard', hint: 'None left' },
];
const FEEL_BODYWEIGHT = { easy: 'Plenty left', good: 'A little left', hard: 'Nothing left' };

function ExerciseStep(props: {
  session: Session;
  item: SessionItem;
  index: number;
  state: State;
  onNext: () => void;
}) {
  const { session, item, index, state } = props;
  const [swapping, setSwapping] = useState(false);
  const exercise = EXERCISES[item.exercise]!;
  const target = nextTarget(item.exercise, item.plannedSets, state, session.day);
  const { load } = exercise;
  const weighted = load.kind === 'weight';
  const finished = item.sets.length >= item.plannedSets;

  const update = (change: Partial<SessionItem>, more: Partial<Session> = {}) =>
    setSession({ ...session, ...more, items: session.items.with(index, { ...item, ...change }) });
  const finishSet = () => {
    const sets = [...item.sets, item.reps];
    const rest = sets.length < item.plannedSets ? Date.now() + (weighted ? 90_000 : 45_000) : undefined;
    update({ sets }, { restUntil: rest });
  };
  const swap = (id: string) => {
    update(toItem(nextTarget(id, item.plannedSets, state, session.day), item.options));
    setSwapping(false);
  };

  return (
    <>
      <div class="exercise-title">
        <GearIcon gear={exercise.gear} />
        <div>
          <h1>{exercise.name}</h1>
          <p class="muted">{exercise.muscles}</p>
        </div>
      </div>

      {weighted ? (
        <Stepper
          label="weight"
          value={item.weight}
          text={formatWeight(exercise, item.weight)}
          step={load.step}
          min={load.step}
          onChange={(weight) => update({ weight })}
        />
      ) : (
        <p class="big-weight">Bodyweight</p>
      )}
      <p>{whyText(target)}</p>

      <ol class="sets">
        {Array.from({ length: item.plannedSets }, (_, i) => {
          const done = item.sets[i];
          const current = i === item.sets.length;
          return (
            <li key={i} class={done !== undefined ? 'done' : current ? 'current' : ''}>
              <span>Set {i + 1}</span>
              {done !== undefined ? (
                <b>{formatAim(exercise, done)}</b>
              ) : current ? (
                <Stepper
                  label={load.kind === 'seconds' ? 'seconds' : 'reps'}
                  value={item.reps}
                  text={formatAim(exercise, item.reps)}
                  step={load.kind === 'seconds' ? 5 : 1}
                  min={load.kind === 'seconds' ? 5 : 1}
                  onChange={(reps) => update({ reps })}
                />
              ) : (
                <span class="muted">{formatAim(exercise, item.aim)}</span>
              )}
            </li>
          );
        })}
      </ol>

      {session.restUntil && !finished && (
        <RestTimer
          until={session.restUntil}
          onSkip={() => setSession({ ...session, restUntil: undefined })}
        />
      )}

      {finished ? (
        <fieldset class="feel">
          <legend>{weighted ? 'How many more reps could you have done?' : 'How did that feel?'}</legend>
          {FEEL.map((option) => (
            <button
              key={option.value}
              type="button"
              aria-pressed={item.feel === option.value}
              onClick={() => {
                update({ feel: option.value });
                props.onNext();
              }}
            >
              {option.label}
              <small>{weighted ? option.hint : FEEL_BODYWEIGHT[option.value]}</small>
            </button>
          ))}
        </fieldset>
      ) : (
        <div class="actions">
          <button class="button" onClick={finishSet}>
            Finish set {item.sets.length + 1}
          </button>
        </div>
      )}
      <div class="minor">
        {item.sets.length > 0 ? (
          <button
            class="text"
            onClick={() =>
              update(
                { sets: item.sets.slice(0, -1), reps: item.sets.at(-1)!, feel: undefined },
                { restUntil: undefined },
              )
            }
          >
            Undo last set
          </button>
        ) : (
          <button class="text" onClick={() => setSwapping(true)}>
            Use something else
          </button>
        )}
        <button class="text" onClick={props.onNext}>
          {finished ? 'Next' : 'Skip exercise'}
        </button>
      </div>

      <details open={target.why === 'first'}>
        <summary>How to do it</summary>
        <HowTo exercise={exercise} />
      </details>

      {swapping && (
        <SwapSheet
          session={session}
          item={item}
          state={state}
          onPick={swap}
          onClose={() => setSwapping(false)}
        />
      )}
    </>
  );
}

function SwapSheet(props: {
  session: Session;
  item: SessionItem;
  state: State;
  onPick: (id: string) => void;
  onClose: () => void;
}) {
  const { session, item, state } = props;
  const [never, setNever] = useState(false);
  const inUse = session.items.map((i) => i.exercise);
  const options = item.options.filter((id) => !inUse.includes(id));
  const name = EXERCISES[item.exercise]!.name;
  return (
    <Sheet title="Use something else" onClose={props.onClose}>
      <p>These work the same muscles.</p>
      <ul class="targets">
        {options.map((id) => {
          const target = nextTarget(id, item.plannedSets, state, session.day);
          return (
            <li key={id}>
              <button
                onClick={() => {
                  if (never)
                    record({ type: 'equipment', day: session.day, exercise: item.exercise, missing: true });
                  props.onPick(id);
                }}
              >
                <GearIcon gear={target.exercise.gear} />
                <span>
                  {target.exercise.name}
                  {state.missing.has(id) && <small>Marked as not at your gym</small>}
                </span>
                <strong>{formatWeight(target.exercise, target.weight)}</strong>
              </button>
            </li>
          );
        })}
      </ul>
      <label class="check">
        <input type="checkbox" checked={never} onChange={() => setNever(!never)} />
        <span>My gym doesn't have this ({name}). Always use an alternative.</span>
      </label>
    </Sheet>
  );
}

function RestTimer({ until, onSkip }: { until: number; onSkip: () => void }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(timer);
  }, []);
  const left = Math.ceil((until - now) / 1000);
  if (left <= 0)
    return (
      <p class="rest-timer over" role="status">
        Rest is over. Start your next set when you're ready.
      </p>
    );
  return (
    <div class="rest-timer">
      <span>
        Rest{' '}
        <b>
          {Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}
        </b>
      </span>
      <button class="text" onClick={onSkip}>
        Skip rest
      </button>
    </div>
  );
}
