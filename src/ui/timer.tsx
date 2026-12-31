import { useEffect, useRef, useState } from 'preact/hooks';
import { lazy, Suspense } from 'preact/compat';
import { timerAt } from '../plan/cardio';
import { BALANCE_NAME, GUIDED } from '../plan/stretches';
import { record, setTimer, type Timer } from '../store';
import { Sheet } from './parts';
import { signal, unlockSound, useWakeLock } from './signals';

const Figure = lazy(() => import('../figures/figure'));
const clock = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

/** Walks through timed steps, for cardio and stretching. Keeps the right time even if the app is closed. */
export function TimerScreen({ timer }: { timer: Timer }) {
  const [now, setNow] = useState(Date.now());
  const [leaving, setLeaving] = useState(false);
  const balance = timer.name === BALANCE_NAME;
  const running = timer.runningSince !== undefined;
  useWakeLock(running);
  useEffect(() => {
    if (!running) return;
    const tick = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(tick);
  }, [running]);

  const total = timer.steps.reduce((sum, s) => sum + s.seconds, 0);
  const {
    elapsed,
    index,
    start: before,
    waiting,
  } = timerAt(timer.steps, timer.elapsed, running ? (now - timer.runningSince!) / 1000 : undefined);
  const step = timer.steps[index]!;
  const left = Math.max(0, before + step.seconds - elapsed);
  const done = elapsed >= total;

  const lastIndex = useRef(index);
  useEffect(() => {
    // The end of a stretch is the one to feel, since the phone is often on the floor.
    const last = timer.steps[lastIndex.current]!;
    const held = last.stretch && last.label !== 'Switch sides';
    if (index > lastIndex.current) signal(step.effort === 'hard' || held ? 'strong' : 'soft');
    lastIndex.current = index;
  }, [index]);
  useEffect(() => {
    if (done) signal('strong');
  }, [done]);

  // The clock stopped by itself, to show the next stretch.
  useEffect(() => {
    if (waiting && running) setTimer({ ...timer, elapsed, runningSince: undefined });
  }, [waiting, running]);

  const jump = (seconds: number) => {
    const { index: to, waiting: holds } = timerAt(timer.steps, seconds);
    // They skipped here, so there's nothing to announce.
    lastIndex.current = to;
    setTimer({ ...timer, elapsed: seconds, runningSince: running && !holds ? Date.now() : undefined });
    setNow(Date.now());
  };
  /** Stops the clock and keeps the place. A move or stretch cut short starts over. */
  const pause = () => {
    const whole = !waiting && (step.stretch || step.exercise);
    setTimer({ ...timer, elapsed: whole ? before : elapsed, runningSince: undefined });
    location.hash = '#/';
  };
  const leave = (save: boolean) => {
    location.hash = '#/';
    const minutes = Math.round(elapsed / 60);
    if (save && minutes > 0)
      record({
        type: 'active',
        day: timer.day,
        activity: timer.activity,
        minutes,
        effort: timer.effort,
        name: timer.name,
        // Stopping before the hard part makes it an ordinary easy session.
        intervals: timer.intervals && elapsed > total / 2 ? true : undefined,
      });
    setTimer(null);
  };
  // Rests between moves aren't worth announcing.
  const next = timer.steps.slice(index + 1).find((s) => s.label !== 'Rest' && s.label !== 'Switch sides');
  const stretch = GUIDED.find((s) => s.id === step.stretch);
  // Skipping a stretch skips both sides of it.
  const skipTo = timer.steps.reduce(
    (sum, s, i) => (i < index || s.stretch === step.stretch ? sum + s.seconds : sum),
    0,
  );

  return (
    <main class={`workout timer ${!done && step.effort === 'hard' ? 'hard' : ''}`}>
      <header>
        <div
          class="track"
          role="progressbar"
          aria-label="Progress"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round((elapsed / total) * 100)}
        >
          {timer.steps.map((s, i) => (
            <i
              key={i}
              class={`${s.effort} ${i < index || done ? 'past' : i === index ? 'here' : ''}`}
              style={{ flexGrow: s.seconds }}
            />
          ))}
        </div>
        <div>
          <span>{timer.title}</span>
          <button class="text" onClick={() => setLeaving(true)}>
            Leave
          </button>
        </div>
      </header>
      {done ? (
        <>
          <h1>That's it. Nice work.</h1>
          <p>
            {timer.effort
              ? 'Keep moving gently for a minute or two, and have some water.'
              : balance
                ? 'Balance gets better with practice. Three times a week is plenty.'
                : 'A few minutes, most days, is what makes the difference with stretching.'}
          </p>
          <div class="actions dock">
            <button class="button" onClick={() => leave(true)}>
              Save it
            </button>
          </div>
        </>
      ) : (
        <>
          <h1>{step.label}</h1>
          {!waiting && (
            <p class="countdown" role="timer" aria-label={`${Math.ceil(left)} seconds left`}>
              {clock(Math.ceil(left))}
            </p>
          )}
          <p>{step.hint}</p>
          {!waiting && <p class="muted">{clock(Math.ceil(total - elapsed))} left in all</p>}
          {stretch && (
            <Suspense fallback={<div class="figure loading" />}>
              <Figure
                key={stretch.id}
                id={`stretch-${stretch.id}`}
                muscles={stretch.where}
                stretching={!balance}
              />
            </Suspense>
          )}
          {step.exercise && (
            <Suspense fallback={<div class="figure loading" />}>
              <Figure key={step.exercise} id={step.exercise} bare />
            </Suspense>
          )}
          <p class="muted">
            {waiting
              ? !stretch
                ? `When you tap Start, you get ${step.seconds} seconds to get in place.`
                : stretch.perSide
                  ? `${step.seconds} seconds on each side. Start when you're in place.`
                  : `${step.seconds} seconds. Start when you're in place.`
              : step.exercise && step.effort === 'easy'
                ? ''
                : next
                  ? `Next: ${next.label}`
                  : 'Last one'}
          </p>
          <div class="actions dock">
            <button
              class="button"
              onClick={() => {
                unlockSound();
                setTimer({ ...timer, elapsed, runningSince: running ? undefined : Date.now() });
                setNow(Date.now());
              }}
            >
              {waiting ? 'Start' : running ? 'Pause' : 'Continue'}
            </button>
            <button
              class="button quiet"
              onClick={() => jump(waiting && stretch ? skipTo : before + step.seconds)}
            >
              {waiting && stretch ? 'Skip this one' : 'Skip ahead'}
            </button>
          </div>
        </>
      )}
      {leaving && (
        <Sheet title={`Leave ${timer.title.toLowerCase()}?`} onClose={() => setLeaving(false)}>
          <div class="actions stack">
            <button class="button" onClick={pause}>
              Pause and come back later
            </button>
            {elapsed >= 30 && (
              <button class="button quiet" onClick={() => leave(true)}>
                End now and save {Math.round(elapsed / 60)} min
              </button>
            )}
            <button class="button quiet danger" onClick={() => leave(false)}>
              Throw it away
            </button>
          </div>
        </Sheet>
      )}
    </main>
  );
}
