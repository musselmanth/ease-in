import { useState } from 'preact/hooks';
import { addDays, formatDay } from '../plan/dates';
import { liftDays, PHASE_STARTS, phaseAfter, planDays, type PlanDay } from '../plan/engine';
import { cardioFor, workoutMinutes, workoutTargets, type Target } from '../plan/progress';
import { record, useApp } from '../store';
import { ChangePlans, endBreak, relativeDay } from './change-plans';
import { formatAim, formatWeight, GearIcon, HowTo, Sheet, whyText } from './parts';
import { saveSession, startSession } from './workout';

const TITLES = { yoga: 'Yoga', cardio: 'Cardio', rest: 'Rest day' };

export function TodayScreen() {
  const { state, session, today } = useApp();
  const [open, setOpen] = useState<Target | null>(null);
  const [changing, setChanging] = useState(false);
  const [message, setMessage] = useState('');

  const days = planDays(state, today, addDays(today, 60));
  const index = days.findIndex((d) => d.day === today);
  const now = days[index]!;
  const nextLift = days.slice(index + 1).find((d) => d.type === 'lift' && d.status === 'planned');
  const shown = now.type === 'lift' && now.status === 'planned' ? now : nextLift;
  const targets = shown ? workoutTargets(shown.workout!, shown.phase, state, shown.day) : [];
  const cardio = shown && cardioFor(shown.workout!, shown.phase);
  const isToday = shown?.day === today;
  const lifted = now.type === 'lift' && now.status === 'done';

  const start = () => startSession(shown!.workout!, shown!.phase, state, today);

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
          <Heading
            now={now}
            minutes={cardio ? workoutMinutes(targets, cardio.minutes) : 0}
            flexible={!!state.profile!.perWeek}
            back={now.pausedFrom && relativeDay(addDays(state.pauses.get(now.pausedFrom)!, 1), today)}
          />
          {message && (
            <p class="moved" role="status">
              {message}
            </p>
          )}
          <NowActions
            now={now}
            today={today}
            onStart={start}
            onChange={() => setChanging(true)}
            onUndo={() => {
              record({ type: 'skip', day: today, skipped: false });
              setMessage('');
            }}
          />
        </>
      )}

      {shown && cardio && !session && now.status !== 'paused' && (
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

      {changing && (
        <ChangePlans
          d={now}
          onClose={() => setChanging(false)}
          onDone={(text) => {
            setChanging(false);
            setMessage(text);
          }}
        />
      )}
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

function Heading(props: { now: PlanDay; minutes: number; flexible: boolean; back?: string }) {
  const { now, minutes, flexible, back } = props;
  if (now.status === 'paused')
    return (
      <>
        <h1>On a break</h1>
        <p>
          Your plan picks up again {back?.replace('Tomorrow', 'tomorrow')}. After a long break, weights start
          a little lighter.
        </p>
      </>
    );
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
        <h1>Not today</h1>
        <p>No problem. Your calendar has been rearranged.</p>
      </>
    );
  return (
    <>
      <h1>Workout {now.workout}</h1>
      <p>
        {now.moved ? 'Moved from another day. ' : flexible ? 'Ready whenever you are. ' : ''}About {minutes}{' '}
        minutes, starting with a 5 minute warm-up. Tap an exercise to see how it's done.
      </p>
    </>
  );
}

function NowActions(props: {
  now: PlanDay;
  today: string;
  onStart: () => void;
  onChange: () => void;
  onUndo: () => void;
}) {
  const { now, today, onStart, onChange, onUndo } = props;
  const change = (
    <button class="button quiet" onClick={onChange}>
      Change plans
    </button>
  );
  if (now.status === 'paused')
    return (
      <div class="actions">
        <button class="button" onClick={() => endBreak(now.pausedFrom!, today)}>
          I'm back
        </button>
      </div>
    );
  if (now.status === 'skipped')
    return (
      <div class="actions">
        <button class="button quiet" onClick={onUndo}>
          {now.movedTo ? 'Move it back to today' : 'Undo skip'}
        </button>
      </div>
    );
  if (now.type === 'lift' && now.status === 'done') return null;
  if (now.type === 'rest') return <div class="actions">{change}</div>;
  if (now.type === 'lift')
    return (
      <div class="actions">
        <button class="button" onClick={onStart}>
          Start workout
        </button>
        {change}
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
      {!done && change}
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
export const dayLabel = (d: PlanDay) =>
  d.status === 'paused' ? 'Break' : d.type === 'lift' ? `${d.workout}` : SHORT[d.type];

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
  const { perWeek, week } = state.profile!;
  const more = (perWeek ?? liftDays(week, 2).length) > 2;
  return (
    <div class="phase">
      <progress value={count} max={goal} aria-label="Workouts toward the next stage" />
      <p class="muted">
        {left} more {left === 1 ? 'workout' : 'workouts'} until{' '}
        {phase === 2
          ? 'arm and shoulder exercises join in'
          : more
            ? 'you go to three days a week'
            : 'some exercises get a third set'}
        .
      </p>
    </div>
  );
}
