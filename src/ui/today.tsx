import { useState } from 'preact/hooks';
import { addDays, formatDay } from '../plan/dates';
import { PHASE_STARTS, phaseAfter, planDays, type PlanDay } from '../plan/engine';
import { cardioFor, workoutMinutes, workoutTargets, type Target } from '../plan/progress';
import { record, useApp } from '../store';
import { relativeDay } from './calendar';
import { formatAim, formatWeight, GearIcon, HowTo, Sheet, whyText } from './parts';
import { saveSession, startSession } from './workout';

const TITLES = { yoga: 'Yoga', cardio: 'Cardio', rest: 'Rest day' };

export function TodayScreen() {
  const { state, session, today } = useApp();
  const [open, setOpen] = useState<Target | null>(null);

  const days = planDays(state, today, addDays(today, 21));
  const index = days.findIndex((d) => d.day === today);
  const now = days[index]!;
  const nextLift = days.slice(index + 1).find((d) => d.type === 'lift' && d.status === 'planned');
  const shown = now.type === 'lift' && now.status === 'planned' ? now : nextLift;
  const targets = shown ? workoutTargets(shown.workout!, shown.phase, state, shown.day) : [];
  const cardio = shown && cardioFor(shown.workout!, shown.phase);
  const isToday = shown?.day === today;
  const lifted = now.type === 'lift' && now.status === 'done';

  const skip = () => record({ type: 'skip', day: today, skipped: true });
  const start = () => {
    startSession(shown!.workout!, shown!.phase, state, today);
    location.hash = '#/workout';
  };

  return (
    <>
      <WeekStrip days={days.slice(index, index + 7)} today={today} />
      {session ? (
        <section class="resume">
          <h1>Workout {session.workout} in progress</h1>
          {session.day !== today && <p>You started it {relativeDay(session.day, today).toLowerCase()}.</p>}
          <div class="actions">
            {session.day === today ? (
              <a class="button" href="#/workout">
                Continue workout
              </a>
            ) : (
              <>
                <button class="button" onClick={() => saveSession(session, false)}>
                  Save what I did
                </button>
                <a class="button quiet" href="#/workout">
                  Open it
                </a>
              </>
            )}
          </div>
        </section>
      ) : (
        <>
          <Heading now={now} minutes={cardio ? workoutMinutes(targets, cardio.minutes) : 0} />
          <NowActions now={now} onSkip={skip} onStart={start} />
        </>
      )}

      {shown && cardio && !session && (
        <section>
          {!isToday && (
            <>
              <h2>
                {relativeDay(shown.day, today)}: Workout {shown.workout}
              </h2>
              <p class="muted">
                About {workoutMinutes(targets, cardio.minutes)} minutes. Tap an exercise to see how it's done
                before you go.
              </p>
            </>
          )}
          <TargetList targets={targets} onOpen={setOpen} />
          <p class="cardio-line">
            <b>Then {cardio.minutes} minutes of cardio.</b> {cardio.how}
          </p>
          {!isToday && !lifted && (
            <button class="button quiet" onClick={start}>
              Do this workout today
            </button>
          )}
        </section>
      )}
      {!session && <PhaseNote />}

      {open && (
        <Sheet title={open.exercise.name} onClose={() => setOpen(null)}>
          <p class="big-weight">{formatWeight(open.exercise, open.weight)}</p>
          <p>
            {open.sets} sets of {formatAim(open.exercise, open.aim)}. {whyText(open)}
          </p>
          <HowTo exercise={open.exercise} />
        </Sheet>
      )}
    </>
  );
}

function Heading({ now, minutes }: { now: PlanDay; minutes: number }) {
  if (now.type !== 'lift') {
    const text = {
      rest: 'Nothing to do today. This is when your muscles recover and grow.',
      yoga:
        now.phase === 1
          ? 'Your usual yoga is plenty today.'
          : 'If you have energy left, add 20 easy minutes on a bike or a walk.',
      cardio: '20 to 30 minutes on any machine, or outside. You should be able to talk the whole time.',
    }[now.type];
    return (
      <>
        <h1>
          {now.status === 'done'
            ? `${TITLES[now.type]} done`
            : now.status === 'skipped'
              ? `${TITLES[now.type]} skipped`
              : TITLES[now.type]}
        </h1>
        <p>{text}</p>
      </>
    );
  }
  if (now.status === 'done')
    return (
      <>
        <h1>Workout {now.workout} done</h1>
        <p>That's it for today. Tomorrow is for recovery.</p>
      </>
    );
  if (now.status === 'skipped')
    return (
      <>
        <h1>Skipped today</h1>
        <p>No problem. Your calendar has been rearranged.</p>
      </>
    );
  return (
    <>
      <h1>Workout {now.workout}</h1>
      <p>
        {now.moved ? 'Moved from an earlier day. ' : ''}About {minutes} minutes, starting with a 5 minute
        warm-up. Tap an exercise to see how it's done.
      </p>
    </>
  );
}

function NowActions({ now, onSkip, onStart }: { now: PlanDay; onSkip: () => void; onStart: () => void }) {
  if (now.status === 'skipped')
    return (
      <div class="actions">
        <button class="button quiet" onClick={() => record({ type: 'skip', day: now.day, skipped: false })}>
          Undo skip
        </button>
      </div>
    );
  if (now.type === 'rest' || (now.type === 'lift' && now.status === 'done')) return null;
  if (now.type === 'lift')
    return (
      <div class="actions">
        <button class="button" onClick={onStart}>
          Start workout
        </button>
        <button class="button quiet" onClick={onSkip}>
          Skip today
        </button>
      </div>
    );
  const done = now.status === 'done';
  return (
    <div class="actions">
      <button
        class={`button ${done ? 'quiet' : ''}`}
        onClick={() => record({ type: 'activity', day: now.day, done: !done })}
      >
        {done ? 'Undo' : 'Mark done'}
      </button>
      {!done && (
        <button class="button quiet" onClick={onSkip}>
          Skip today
        </button>
      )}
    </div>
  );
}

function TargetList({ targets, onOpen }: { targets: Target[]; onOpen: (target: Target) => void }) {
  return (
    <ul class="targets">
      {targets.map((target) => (
        <li key={target.exercise.id}>
          <button onClick={() => onOpen(target)}>
            <GearIcon gear={target.exercise.gear} />
            <span>
              {target.exercise.name}
              <small>
                {target.sets} sets of {formatAim(target.exercise, target.aim)}
              </small>
            </span>
            <strong>{formatWeight(target.exercise, target.weight)}</strong>
          </button>
        </li>
      ))}
    </ul>
  );
}

const SHORT = { lift: '', yoga: 'Yoga', cardio: 'Cardio', rest: 'Rest' };
export const dayLabel = (d: PlanDay) => (d.type === 'lift' ? `${d.workout}` : SHORT[d.type]);

function WeekStrip({ days, today }: { days: PlanDay[]; today: string }) {
  return (
    <ol class="strip" aria-label="The next 7 days">
      {days.map((d) => (
        <li key={d.day} class={`${d.type} ${d.status}`} aria-current={d.day === today ? 'date' : undefined}>
          <span>{formatDay(d.day, { weekday: 'short' })}</span>
          <b
            aria-label={`${d.type === 'lift' ? `Workout ${d.workout}` : SHORT[d.type]}${d.status === 'planned' ? '' : `, ${d.status}`}`}
          >
            {dayLabel(d)}
          </b>
        </li>
      ))}
    </ol>
  );
}

function PhaseNote() {
  const { state } = useApp();
  const count = state.done.length;
  const phase = phaseAfter(count);
  if (phase === 3) return <p class="phase muted">{count} workouts finished.</p>;
  const goal = PHASE_STARTS[phase === 1 ? 2 : 3];
  const left = goal - count;
  return (
    <div class="phase">
      <progress value={count} max={goal} aria-label="Workouts toward the next stage" />
      <p class="muted">
        {left} more {left === 1 ? 'workout' : 'workouts'} until{' '}
        {phase === 1 ? 'you lift on all your lifting days' : 'arm and shoulder exercises join in'}.
      </p>
    </div>
  );
}
