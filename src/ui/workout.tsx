import { useEffect, useRef, useState } from 'preact/hooks';
import { phaseAfter, planCount, stageCount, type State } from '../plan/engine';
import { EXERCISES } from '../plan/exercises';
import { customSlots } from '../plan/library';
import { similar, WARM_UP_MINUTES } from '../plan/program';
import {
  cardioFor,
  nextTarget,
  placeOn,
  restSeconds,
  targetsFor,
  unitsOf,
  warmUpSet,
  workoutTargets,
  PAIR_REST,
  pairUp,
  type Paired,
  type Target,
  type Version,
} from '../plan/progress';
import { restOver } from '../notify';
import { setBest, setPraise, type Best } from '../plan/rewards';
import type { Day, Feel, Phase, WorkoutId } from '../plan/types';
import { lightest, platesFor, stepOf } from '../plan/units';
import { latest, record, setSession, useApp, type Session, type SessionItem } from '../store';
import { Burst } from './celebrate';
import { ExerciseList } from './exercise-list';
import { bestText } from './summary';
import {
  Animation,
  Choice,
  formatAim,
  formatWeight,
  GearIcon,
  HowTo,
  Sheet,
  Stepper,
  whyText,
} from './parts';
import { Info } from './info';
import { useSwipe } from './gestures';
import { signal, unlockSound, useWakeLock } from './signals';

const toItem = (target: Paired): SessionItem => ({
  pair: target.pair,
  slot: target.slot,
  kind: target.kind,
  options: target.options,
  exercise: target.exercise.id,
  weight: target.weight,
  aim: target.aim,
  plannedSets: target.sets,
  reps: target.aim,
  sets: [],
});

export function startSession(
  workout: WorkoutId,
  phase: Phase,
  state: State,
  day: Day,
  version: Version = 'full',
  paired = false,
) {
  const targets = workoutTargets(workout, phase, state, day, version);
  const items = (paired ? pairUp(targets) : targets).map(toItem);
  setSession({
    day,
    workout,
    step: 0,
    startedAt: Date.now(),
    items,
    short: version === 'short' || undefined,
    light: version === 'light' || undefined,
  });
  location.hash = '#/workout';
}

/** Starts something from outside the plan. */
export function startExtra(name: string, targets: Target[], day: Day) {
  setSession({ day, workout: 'A', extra: name, step: 0, startedAt: Date.now(), items: targets.map(toItem) });
  location.hash = '#/workout';
}

/** Saves the finished sets, and says whether there were any. A workout with none is dropped. */
export function saveSession(session: Session, cardioMinutes: number): boolean {
  const results = session.items
    .filter((item) => item.sets.length)
    .map(({ exercise, weight, aim, plannedSets, added = 0, sets, feel }) => ({
      exercise,
      weight,
      aim,
      // An extra set is a bonus, so leaving it out never counts as falling short.
      plannedSets: plannedSets - added,
      sets,
      feel: feel ?? 'good',
    }));
  if (results.length)
    record({
      type: 'done',
      day: session.day,
      workout: session.workout,
      results,
      cardio: cardioMinutes > 0,
      cardioMinutes,
      light: session.light,
      extra: session.extra,
      minutes: session.startedAt
        ? Math.min(180, Math.round((Date.now() - session.startedAt) / 60_000))
        : undefined,
    });
  setSession(null);
  return results.length > 0;
}

interface Cheer {
  word: string;
  best?: Best;
}

export function WorkoutScreen({ session }: { session: Session }) {
  const { state } = useApp();
  const [leaving, setLeaving] = useState(false);
  const [adding, setAdding] = useState(false);
  // Kept here so praise survives moving between two paired exercises.
  const [cheer, setCheer] = useState<Cheer | null>(null);
  useWakeLock();

  const { step, items } = session;
  const last = items.length + 1;
  const item = items[step - 1];
  const go = (to: number) => {
    setCheer(null);
    setSession({ ...latest().session!, step: to, restUntil: undefined });
    scrollTo(0, 0);
  };
  const partnerOf = (index: number) =>
    items.findIndex(
      (other, i) => i !== index && other.pair !== undefined && other.pair === items[index]!.pair,
    );
  /** After an exercise is done: its partner if that still has sets, or whatever comes after them both. */
  const next = () => {
    const index = step - 1;
    const partner = partnerOf(index);
    if (partner < 0) return go(step + 1);
    const { sets, plannedSets } = latest().session!.items[partner]!;
    go(sets.length < plannedSets ? partner + 1 : Math.max(index, partner) + 2);
  };
  const finish = (cardioMinutes: number) => {
    location.hash = saveSession(session, cardioMinutes) ? '#/summary' : '#/';
    scrollTo(0, 0);
  };
  const cardio = cardioFor(
    session.workout,
    phaseAfter(stageCount(state, planCount(state))),
    placeOn(state, session.day),
  );
  const noCardio = !!session.extra || session.short || session.light || cardio.minutes === 0;
  const anySets = items.some((i) => i.sets.length);
  const first = EXERCISES[items[0]!.exercise]!;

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
                : noCardio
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
            {placeOn(state, session.day).place === 'gym'
              ? 'Get on any treadmill, bike or elliptical and go easy. Use the time to look around and spot your first exercise.'
              : 'March in place, climb some stairs or take a brisk walk. Then swing your arms and do a few easy squats.'}
          </p>
          <h2>First up: {first.name}</h2>
          <p>{first.find}</p>
          <div class="actions dock">
            <button
              class="button"
              onClick={() => {
                unlockSound();
                go(1);
              }}
            >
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
          onNext={next}
          onSkip={() => go(step + 1)}
          partner={partnerOf(step - 1)}
          cheer={cheer}
          setCheer={setCheer}
          onBack={() => go(step - 1)}
        />
      )}
      {step === last && (
        <>
          {noCardio ? (
            <>
              <h1>That's everything</h1>
              <p>
                {session.light
                  ? 'Easy days keep you going. Your weights go back to normal next time.'
                  : 'It counts just like a longer workout. Walk around for a minute or two before you leave.'}
              </p>
            </>
          ) : (
            <>
              <h1>{cardio.minutes} minutes of cardio</h1>
              <p>{cardio.how}</p>
              <p>Slow down for the last two minutes.</p>
            </>
          )}
          <button class="text add-more" onClick={() => setAdding(true)}>
            Add another exercise
          </button>
          {!anySets && <p class="muted">You haven't logged any sets, so this won't count as a workout.</p>}
          <div class="actions dock">
            <button class="button" onClick={() => finish(noCardio ? 0 : cardio.minutes)}>
              Finish workout
            </button>
            {!noCardio && (
              <button class="button quiet" onClick={() => finish(0)}>
                Finish without cardio
              </button>
            )}
          </div>
        </>
      )}

      {adding && (
        <Sheet title="Add another exercise" onClose={() => setAdding(false)}>
          <ExerciseList
            here
            picked={items.map((i) => i.exercise)}
            onPick={(id) => {
              if (items.some((i) => i.exercise === id)) return;
              const { place } = placeOn(state, session.day);
              const [target] = targetsFor(
                customSlots([{ exercise: id, sets: 2 }], (e) => similar(e, place)),
                state,
                session.day,
              );
              if (!target) return;
              setSession({ ...session, items: [...items, toItem(target)] });
              setAdding(false);
              scrollTo(0, 0);
            }}
          />
        </Sheet>
      )}
      {leaving && (
        <Sheet title="Leave this workout?" onClose={() => setLeaving(false)}>
          <div class="actions stack">
            <a class="button" href="#/">
              Pause and come back later
            </a>
            {anySets && (
              <button class="button quiet" onClick={() => finish(0)}>
                End now and save what I did
              </button>
            )}
            <button
              class="button quiet danger"
              onClick={() => {
                location.hash = '#/';
                setSession(null);
              }}
            >
              Throw it away
            </button>
          </div>
        </Sheet>
      )}
    </main>
  );
}

const FEEL: { value: Feel; label: string; hint: string }[] = [
  { value: 'easy', label: 'Easy', hint: '4 or more' },
  { value: 'good', label: 'Good', hint: '1 to 3' },
  { value: 'hard', label: 'Hard', hint: 'None' },
];
const FEEL_BODYWEIGHT = { easy: 'Plenty left', good: 'A little left', hard: 'Nothing left' };

function ExerciseStep(props: {
  session: Session;
  item: SessionItem;
  index: number;
  state: State;
  onNext: () => void;
  onSkip: () => void;
  onBack: () => void;
  cheer: Cheer | null;
  setCheer: (cheer: Cheer | null) => void;
  /** The index of the exercise this one goes back and forth with, or -1. */
  partner: number;
}) {
  const { session, item, index, state } = props;
  const swipe = useSwipe<HTMLDivElement>((direction) => (direction === 1 ? props.onSkip() : props.onBack()));
  const [swapping, setSwapping] = useState<SwapFor | null>(null);
  const [hurts, setHurts] = useState(false);
  const exercise = EXERCISES[item.exercise]!;
  const target = nextTarget(item.exercise, state, session.day);
  const { load } = exercise;
  const weighted = load.kind === 'weight';
  const finished = item.sets.length >= item.plannedSets;
  const kind = item.kind ?? 'main';
  const isNew = target.why === 'first';
  const units = unitsOf(state.profile);
  const { cheer, setCheer } = props;
  const last = state.done.findLast((e) => !e.light && e.results.some((r) => r.exercise === item.exercise));
  const lastTime = last?.results.find((r) => r.exercise === item.exercise);
  const easySet = warmUpSet(
    session.items.map((i) => ({
      exercise: EXERCISES[i.exercise]!,
      weight: i.weight,
      kind: i.kind ?? 'main',
    })),
    index,
    units,
  );

  const update = (change: Partial<SessionItem>, more: Partial<Session> = {}) =>
    setSession({ ...session, ...more, items: session.items.with(index, { ...item, ...change }) });
  const finishSet = () => {
    unlockSound();
    const sets = [...item.sets, item.reps];
    // Only call out a best the first time it happens in this workout.
    const best = session.light ? null : setBest(state.done, item.exercise, item.weight, item.reps);
    const already = item.sets.some((reps) => setBest(state.done, item.exercise, item.weight, reps));
    const count = session.items.reduce((sum, i) => sum + i.sets.length, 0);
    setCheer({ word: setPraise(count), best: best && !already ? best : undefined });
    navigator.vibrate?.(best && !already ? [40, 60, 40, 60, 90] : 35);
    const rest = sets.length < item.plannedSets ? Date.now() + restSeconds(kind) * 1000 : undefined;
    const other = session.items[props.partner];
    const otherLeft = !!other && other.sets.length < other.plannedSets;
    // Back and forth: straight to the partner, and rest only after both have had a turn.
    if (other && otherLeft && sets.length < item.plannedSets) {
      const bothDone = other.sets.length >= sets.length;
      update(
        { sets },
        { step: props.partner + 1, restUntil: bothDone ? Date.now() + PAIR_REST * 1000 : undefined },
      );
      scrollTo(0, 0);
      return;
    }
    update({ sets }, { restUntil: rest });
  };

  return (
    <>
      <div class="exercise-title" ref={swipe}>
        <GearIcon gear={exercise.gear} />
        <div>
          <h1>{exercise.name}</h1>
          <p class="muted">{exercise.muscles}</p>
        </div>
      </div>

      {/* The first time, seeing it matters more than anything else on the screen. */}
      {isNew && <Animation exercise={exercise} />}
      {props.partner >= 0 && (
        <p class="paired">
          Back and forth with <b>{EXERCISES[session.items[props.partner]!.exercise]!.name.toLowerCase()}</b>
          <Info about="pairs" />
        </p>
      )}
      {weighted && (
        <div class="set-weight">
          <Stepper
            label="weight"
            value={item.weight}
            text={formatWeight(exercise, item.weight)}
            step={stepOf(exercise, units)}
            min={lightest(exercise, units)}
            onChange={(weight) => update({ weight })}
          />
        </div>
      )}
      {load.kind === 'weight' && load.bar && (
        <p class="plates">
          {platesFor(item.weight, units).length ? (
            <>
              On each side: <b>{platesFor(item.weight, units).join(' + ')}</b>
              <Info about="bar" />
            </>
          ) : (
            'Just the empty bar'
          )}
        </p>
      )}
      {lastTime && (
        <p class="last-time">
          Last time: {weighted && `${formatWeight(exercise, lastTime.weight)}, `}
          {lastTime.sets.join(', ')} {load.kind === 'seconds' ? 'seconds' : 'reps'}
        </p>
      )}
      {weighted && lastTime && item.weight >= lastTime.weight * 2 && item.weight > lastTime.weight + 20 ? (
        <p class="problem" role="alert">
          That's at least double last time. Check that it's what you meant.
        </p>
      ) : (
        <p>{whyText(session.light && weighted ? { ...target, why: 'light' } : target)}</p>
      )}
      {easySet !== null && item.sets.length === 0 && !session.light && (
        <p class="coach">
          Do one easy set first to wake up the muscles: 8 reps with {formatWeight(exercise, easySet)}. It
          doesn't count.
        </p>
      )}

      <ol class="sets">
        {Array.from({ length: item.plannedSets }, (_, i) => {
          const done = item.sets[i];
          const current = i === item.sets.length;
          return (
            <li key={i} class={done !== undefined ? 'done' : current ? 'current' : ''}>
              <span>
                {done !== undefined && (
                  <svg class="tick" viewBox="0 0 24 24" aria-label="Done">
                    <path d="M5 12.5 10 17.5 19 7" />
                  </svg>
                )}
                Set {i + 1}
              </span>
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
          <button class="text" onClick={() => setSwapping('today')}>
            Use something else
          </button>
        )}
        {finished ? (
          <button
            class="text"
            onClick={() => update({ plannedSets: item.plannedSets + 1, added: (item.added ?? 0) + 1 })}
          >
            One more set
          </button>
        ) : (
          <button class="text" onClick={props.partner >= 0 || item.sets.length ? props.onNext : props.onSkip}>
            {item.added ? 'Move on' : 'Skip exercise'}
          </button>
        )}
      </div>

      <Note exercise={item.exercise} />
      <button class="text" onClick={() => setHurts(true)}>
        Does something hurt?
      </button>

      <details open={isNew}>
        <summary>
          <h2>How to do it</h2>
        </summary>
        <HowTo exercise={exercise} words={isNew} />
      </details>

      <p class="hidden" role="status">
        {item.sets.length > 0 &&
          `Set ${item.sets.length} done. ${
            finished
              ? 'That was the last one. How did it feel?'
              : `Rest, then set ${item.sets.length + 1}: ${formatAim(exercise, item.reps)}.`
          }`}
      </p>
      <div class="dock">
        {cheer?.best && (
          <p class="best" role="status">
            {cheer.best.kind === 'weight' && <Burst />}
            <b>New best.</b> {bestText(cheer.best)}
          </p>
        )}
        {session.restUntil && !finished && (
          <RestTimer
            key={item.sets.length}
            until={session.restUntil}
            upNext={`Set ${item.sets.length + 1} of ${exercise.name.toLowerCase()}: ${weighted ? `${formatWeight(exercise, item.weight)}, ` : ''}${formatAim(exercise, item.aim)}`}
            cheer={cheer?.word}
            onMore={() =>
              setSession({ ...session, restUntil: Math.max(Date.now(), session.restUntil!) + 15_000 })
            }
            onSkip={() => setSession({ ...session, restUntil: undefined })}
          />
        )}

        {finished ? (
          <fieldset class="feel">
            <legend>
              {weighted ? 'How many more reps could you have done?' : 'How did that feel?'}
              <Info about="effort" />
            </legend>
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
              <small>{formatAim(exercise, item.reps)}</small>
            </button>
          </div>
        )}
      </div>

      {hurts && (
        <Sheet title="Does something hurt?" onClose={() => setHurts(false)}>
          <p>A muscle that burns or gets tired is doing its job, and you can carry on.</p>
          <p>
            If it's a sharp pain, or it's in a joint like your shoulder or knee, stop this exercise. One set
            never matters that much, and other exercises work the same muscles.
          </p>
          <div class="actions stack">
            <button
              class="button"
              onClick={() => {
                setHurts(false);
                if (item.sets.length) props.onNext();
                else props.onSkip();
              }}
            >
              {item.sets.length ? 'Stop here and move on' : 'Skip it today'}
            </button>
            {(item.slot || !item.sets.length) && (
              <button
                class="button quiet"
                onClick={() => {
                  setHurts(false);
                  setSwapping(item.slot ? 'always' : 'today');
                }}
              >
                {item.sets.length ? 'Stop, and pick another for next time' : 'Use something else'}
              </button>
            )}
          </div>
          <p class="muted">
            See a doctor if it's sharp or constant, makes you limp, swells, or still hurts two hours after you
            finish. If you have chest pain, faint, or can't catch your breath, stop and call for emergency
            help.
          </p>
        </Sheet>
      )}

      {swapping && (
        <SwapSheet
          session={session}
          item={item}
          state={state}
          until={swapping}
          onPick={(id) => {
            // Partway through, keep what was done. The new one starts next time.
            if (item.sets.length) {
              setSwapping(null);
              return props.onNext();
            }
            const next = nextTarget(id, state, session.day);
            update({
              exercise: id,
              weight: next.weight,
              aim: next.aim,
              reps: next.aim,
              sets: [],
              feel: undefined,
            });
            setSwapping(null);
          }}
          onClose={() => setSwapping(null)}
        />
      )}
    </>
  );
}

/** A personal reminder, such as which seat setting to use. */
function Note({ exercise }: { exercise: string }) {
  const { state, today } = useApp();
  const saved = state.notes.get(exercise) ?? '';
  const [text, setText] = useState(saved);
  const [editing, setEditing] = useState(false);
  if (!editing)
    return (
      <button class={`note ${saved ? 'filled' : ''}`} onClick={() => setEditing(true)}>
        {saved || 'Add a note, like your seat setting'}
      </button>
    );
  return (
    <form
      class="note-form"
      onSubmit={(event) => {
        event.preventDefault();
        if (text.trim() !== saved) record({ type: 'note', day: today, exercise, text: text.trim() });
        setEditing(false);
      }}
    >
      <label class="field">
        Your note
        <input
          maxLength={80}
          placeholder="Seat on 4, back on 2"
          value={text}
          onInput={(e) => setText(e.currentTarget.value)}
          ref={(input) => {
            if (input && document.activeElement !== input) input.focus();
          }}
        />
      </label>
      <button class="button small">Save note</button>
    </form>
  );
}

type SwapFor = 'today' | 'always' | 'missing';

function SwapSheet(props: {
  session: Session;
  item: SessionItem;
  state: State;
  until: SwapFor;
  onPick: (id: string) => void;
  onClose: () => void;
}) {
  const { session, item, state } = props;
  const [until, setUntil] = useState<SwapFor>(props.until);
  const inUse = session.items.map((i) => i.exercise);
  // Anything marked as not at this gym goes to the end, in case it turns up after all.
  const options = item.options
    .filter((id) => !inUse.includes(id))
    .sort((a, b) => Number(state.missing.has(a)) - Number(state.missing.has(b)));
  const { name } = EXERCISES[item.exercise]!;
  const pick = (id: string) => {
    if (until === 'missing')
      record({ type: 'equipment', day: session.day, exercise: item.exercise, missing: true });
    if (until === 'always' && item.slot)
      record({ type: 'prefer', day: session.day, slot: item.slot, exercise: id });
    if (state.missing.has(id)) record({ type: 'equipment', day: session.day, exercise: id, missing: false });
    props.onPick(id);
  };
  if (!options.length)
    return (
      <Sheet title="Use something else" onClose={props.onClose}>
        <p>There's nothing else for these muscles with your equipment. You can skip this one instead.</p>
      </Sheet>
    );
  return (
    <Sheet title="Use something else" onClose={props.onClose}>
      {item.sets.length > 0 ? (
        <p>From next time, instead of {name.toLowerCase()}. You can change it back in Settings.</p>
      ) : (
        <Choice
          legend={`Instead of ${name.toLowerCase()}`}
          value={until}
          onChange={setUntil}
          options={[
            { value: 'today', label: 'Just today', hint: 'It is taken, or you want a change' },
            ...(item.slot
              ? [{ value: 'always' as const, label: 'From now on', hint: 'The other one suits you better' }]
              : []),
            ...(EXERCISES[item.exercise]!.gear === 'floor'
              ? []
              : [{ value: 'missing' as const, label: "My gym doesn't have it" }]),
          ]}
        />
      )}
      <p class="label">Pick one. They work the same muscles.</p>
      <ul class="targets">
        {options.map((id) => {
          const target = nextTarget(id, state, session.day);
          return (
            <li key={id}>
              <button onClick={() => pick(id)}>
                <GearIcon gear={target.exercise.gear} />
                <span>
                  {target.exercise.name}
                  {state.missing.has(id) && <small>Marked as not at your gym</small>}
                </span>
                {target.exercise.load.kind === 'weight' && (
                  <strong>{formatWeight(target.exercise, target.weight)}</strong>
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </Sheet>
  );
}

function RestTimer(props: {
  upNext: string;
  until: number;
  cheer?: string;
  onMore: () => void;
  onSkip: () => void;
}) {
  const { until, cheer, onMore, onSkip } = props;
  const [now, setNow] = useState(Date.now());
  const over = now >= until;
  const wasRunning = useRef(!over);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    if (over && wasRunning.current) {
      signal();
      restOver(props.upNext);
    }
    wasRunning.current = !over;
  }, [over]);
  const left = Math.ceil((until - now) / 1000);
  if (over)
    return (
      <p class="rest-timer over" role="status">
        Rest is over. Start your next set when you're ready.
      </p>
    );
  return (
    <div class="rest-timer">
      <span>
        {cheer && <em class="cheer">{cheer}. </em>}
        Rest{' '}
        <b>
          {Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}
        </b>
      </span>
      <button class="text" onClick={onMore} aria-label="+15 s more rest">
        +15 s
      </button>
      <button class="text" onClick={onSkip}>
        Skip
      </button>
    </div>
  );
}
