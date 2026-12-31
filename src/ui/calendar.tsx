import { workoutName } from '../plan/styles';
import { useState } from 'preact/hooks';
import { addDays, daysBetween, formatDay, weekday } from '../plan/dates';
import { activityName, EFFORTS } from '../plan/activities';
import { planDays, type PlanDay, type State } from '../plan/engine';
import { workoutTargets } from '../plan/progress';
import { EXERCISES } from '../plan/exercises';
import type { Day, Profile } from '../plan/types';
import { record, useApp } from '../store';
import { LogActivity } from './activity';
import { ChangePlans, endBreak, relativeDay } from './change-plans';
import { useSwipe } from './gestures';
import { formatWeight } from './parts';
import { dayLabel } from './today';

const title = (d: PlanDay, profile: Profile) =>
  d.status === 'paused'
    ? 'On a break'
    : d.type === 'lift'
      ? workoutName(d.workout!)
      : d.type === 'rest'
        ? 'Rest day'
        : activityName(d.type, profile);

export function CalendarScreen({ day: opened }: { day?: Day }) {
  const { state, today } = useApp();
  const profile = state.profile!;
  const extra = new Set([...state.active, ...state.done.filter((e) => e.extra)].map((e) => e.day));
  const [month, setMonth] = useState((opened ?? today).slice(0, 7));
  const [selected, setSelected] = useState<Day>(opened ?? today);
  const [message, setMessage] = useState('');
  const [changing, setChanging] = useState(false);
  const [came, setCame] = useState<1 | -1 | 0>(0);
  const [logging, setLogging] = useState(false);

  const first = `${month}-01`;
  const lead = weekday(first);
  const nextMonth = addDays(first, 32).slice(0, 7);
  const length = daysBetween(first, `${nextMonth}-01`);
  const end = addDays(first, length - 1);
  const until = end > addDays(today, 60) ? end : addDays(today, 60);
  const plan = planDays(state, today, until);
  const byDay = new Map(plan.map((d) => [d.day, d]));
  const show = (to: string) => {
    setMonth(to);
    setSelected(today.startsWith(to) ? today : `${to}-01`);
    setMessage('');
  };

  const previous = () => show(addDays(first, -1).slice(0, 7));
  const swipe = useSwipe<HTMLDivElement>((direction) => {
    setCame(direction);
    if (direction === 1) show(nextMonth);
    else previous();
  });
  const current = byDay.get(selected);
  return (
    <>
      <header class="month">
        <h1 aria-live="polite">{formatDay(first, { month: 'long', year: 'numeric' })}</h1>
        {!today.startsWith(month) && (
          <button class="text now" onClick={() => show(today.slice(0, 7))}>
            Today
          </button>
        )}
        <button class="text" onClick={previous} aria-label="Previous month">
          ‹
        </button>
        <button class="text" onClick={() => show(nextMonth)} aria-label="Next month">
          ›
        </button>
      </header>
      <div class="swipe" ref={swipe}>
        <div key={month} class={`grid ${came === 1 ? 'from-right' : came === -1 ? 'from-left' : ''}`}>
          {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((letter, i) => (
            <span key={i} class="weekday" aria-hidden="true">
              {letter}
            </span>
          ))}
          {Array.from({ length }, (_, i) => {
            const day = addDays(first, i);
            const d = byDay.get(day);
            const label = `${formatDay(day, { weekday: 'long', month: 'long', day: 'numeric' })}${d ? `, ${title(d, profile)}${d.type === 'rest' || d.status === 'planned' ? '' : `, ${d.status}`}` : ''}`;
            return (
              <button
                key={day}
                style={i === 0 ? { gridColumnStart: lead + 1 } : undefined}
                class={
                  d
                    ? `${d.type === 'lift' || d.type === 'rest' ? d.type : 'other'} ${d.workout && d.workout.length > 1 ? 'named' : ''} ${d.type === 'rest' && d.status !== 'paused' && extra.has(day) ? 'other done' : d.status}`
                    : ''
                }
                aria-label={label}
                aria-current={day === today ? 'date' : undefined}
                aria-pressed={day === selected}
                onClick={() => {
                  setSelected(day);
                  setMessage('');
                }}
              >
                <span>{i + 1}</span>
                <b>
                  {d && d.type !== 'rest'
                    ? dayLabel(d, profile)
                    : d?.status === 'paused'
                      ? 'Break'
                      : extra.has(day)
                        ? 'Active'
                        : ''}
                </b>
              </button>
            );
          })}
        </div>
      </div>

      <section class="day-detail" aria-live="polite">
        <h2>{relativeDay(selected, today)}</h2>
        {current ? (
          <DayDetail
            d={current}
            today={today}
            onChange={() => setChanging(true)}
            onUndo={() => {
              record({ type: 'skip', day: current.day, skipped: false });
              setMessage('');
            }}
          />
        ) : (
          <p class="muted">Before your plan started.</p>
        )}
        {message && <p class="moved">{message}</p>}
        <DayActivities day={selected} />
        {selected <= today && (
          <button class="text" onClick={() => setLogging(true)}>
            Add an activity
          </button>
        )}
      </section>
      {logging && (
        <LogActivity
          day={selected}
          onClose={() => setLogging(false)}
          onDone={(text) => {
            setLogging(false);
            setMessage(text);
          }}
        />
      )}
      {changing && current && (
        <ChangePlans
          d={current}
          onClose={() => setChanging(false)}
          onDone={(text) => {
            setChanging(false);
            setMessage(text);
          }}
        />
      )}
    </>
  );
}

/** Everything besides lifting that was logged on a day. */
function DayActivities({ day }: { day: Day }) {
  const { state } = useApp();
  const list = state.active.filter((e) => e.day === day);
  const extras = state.done.filter((e) => e.extra && e.day === day);
  if (!list.length && !extras.length) return null;
  return (
    <ul class="results">
      {extras.map((e) => (
        <li key={e.id}>
          <span>
            {e.extra}
            <small>{e.results.map((r) => EXERCISES[r.exercise]?.name).join(', ')}</small>
          </span>
          <button class="text danger" onClick={() => record({ type: 'delete', day, target: e.id })}>
            Delete
          </button>
        </li>
      ))}
      {list.map((e) => (
        <li key={e.id}>
          <span>
            {e.name ?? activityName(e.activity, state.profile)}
            <small>
              {e.minutes} min, {e.intervals ? 'intervals' : EFFORTS[e.effort]!.label.toLowerCase()}
            </small>
          </span>
          <button class="text danger" onClick={() => record({ type: 'delete', day, target: e.id })}>
            Delete
          </button>
        </li>
      ))}
    </ul>
  );
}

function DayDetail(props: { d: PlanDay; today: Day; onChange: () => void; onUndo: () => void }) {
  const { d, today, onChange, onUndo } = props;

  const { state } = useApp();
  const profile = state.profile!;
  if (d.event)
    return (
      <>
        <p>{title(d, profile)}, done.</p>
        <ul class="results">
          {d.event.results.map((r) => {
            const exercise = EXERCISES[r.exercise];
            return (
              exercise && (
                <li key={r.exercise}>
                  <span>{exercise.name}</span>
                  <span>
                    {exercise.load.kind === 'weight' && `${formatWeight(exercise, r.weight)}: `}
                    {r.sets.join(', ')}
                    {exercise.load.kind === 'seconds' && ' sec'}
                  </span>
                </li>
              )
            );
          })}
        </ul>
        <button
          class="text danger"
          onClick={() =>
            confirm(
              'Delete this workout? Your weights and calendar will go back to how they were before it.',
            ) && record({ type: 'delete', day: d.day, target: d.event!.id })
          }
        >
          Delete this workout
        </button>
      </>
    );
  if (d.status === 'paused')
    return (
      <>
        <p>On a break.</p>
        {state.pauses.get(d.pausedFrom!)! >= today && (
          <button class="button quiet" onClick={() => endBreak(d.pausedFrom!, today)}>
            {d.pausedFrom! > today ? 'Cancel this break' : 'End this break'}
          </button>
        )}
      </>
    );
  if (d.day < today)
    return (
      <>
        <p>
          {title(d, profile)}
          {d.type === 'rest'
            ? ''
            : { done: ', done', missed: ', not logged', skipped: ', skipped', planned: '' }[d.status]}
          .
        </p>
        <button class="button quiet" onClick={() => logPast(d, state)}>
          I did {workoutName(d.next!)} this day
        </button>
      </>
    );
  if (d.status === 'done') return <p>{title(d, profile)}, done.</p>;
  if (d.status === 'skipped')
    return (
      <>
        <p>
          {title(d, profile)}, {d.movedTo ? `moved to ${relativeDay(d.movedTo, today)}` : 'skipped'}.
        </p>
        <button class="button quiet" onClick={onUndo}>
          {d.movedTo ? 'Move it back' : 'Undo skip'}
        </button>
      </>
    );
  return (
    <>
      <p>
        {title(d, profile)}
        {d.moved && ', moved from another day'}.
      </p>
      <button class="button quiet" onClick={onChange}>
        Change plans
      </button>
    </>
  );
}

/** Logs a workout that was done but not tracked, as if it went exactly to plan. */
function logPast(d: PlanDay, state: State) {
  const results = workoutTargets(d.next, d.phase, state, d.day).map((t) => ({
    exercise: t.exercise.id,
    weight: t.weight,
    aim: t.aim,
    plannedSets: t.sets,
    sets: Array<number>(t.sets).fill(t.aim),
    feel: 'good' as const,
  }));
  record({ type: 'done', day: d.day, workout: d.next, results, cardio: false });
}
