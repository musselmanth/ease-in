import { useState } from 'preact/hooks';
import { addDays, daysBetween, formatDay, weekday } from '../plan/dates';
import { planDays, type PlanDay } from '../plan/engine';
import { EXERCISES } from '../plan/exercises';
import type { Day } from '../plan/types';
import { record, useApp } from '../store';
import { formatWeight } from './parts';

export function relativeDay(day: Day, today: Day): string {
  const n = daysBetween(today, day);
  if (n === 0) return 'Today';
  if (n === 1) return 'Tomorrow';
  if (n === -1) return 'Yesterday';
  return formatDay(day, { weekday: 'long', month: 'short', day: 'numeric' });
}

const CELL = { yoga: 'Yoga', cardio: 'Cardio', rest: '' };
const NAME = { yoga: 'Yoga', cardio: 'Cardio', rest: 'Rest day' };
const title = (d: PlanDay) => (d.type === 'lift' ? `Workout ${d.workout}` : NAME[d.type]);

export function CalendarScreen() {
  const { state, today } = useApp();
  const [month, setMonth] = useState(today.slice(0, 7));
  const [selected, setSelected] = useState<Day>(today);
  const [message, setMessage] = useState('');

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

  const skip = (d: PlanDay, skipped: boolean) => {
    record({ type: 'skip', day: d.day, skipped });
    if (d.type !== 'lift' || !skipped) return setMessage('');
    // The store has already updated, but this render hasn't, so work out the new plan here.
    const skips = new Set(state.skips).add(d.day);
    const moved = planDays({ ...state, skips }, today, addDays(d.day, 21)).find(
      (x) => x.day > d.day && x.type === 'lift' && x.status === 'planned',
    );
    setMessage(moved ? `Workout ${d.workout} moved to ${relativeDay(moved.day, today)}.` : '');
  };

  const current = byDay.get(selected);
  return (
    <>
      <header class="month">
        <h1>{formatDay(first, { month: 'long', year: 'numeric' })}</h1>
        <button class="text" onClick={() => show(addDays(first, -1).slice(0, 7))} aria-label="Previous month">
          ‹
        </button>
        <button class="text" onClick={() => show(nextMonth)} aria-label="Next month">
          ›
        </button>
      </header>
      <div class="grid">
        {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((letter, i) => (
          <span key={i} class="weekday" aria-hidden="true">
            {letter}
          </span>
        ))}
        {Array.from({ length }, (_, i) => {
          const day = addDays(first, i);
          const d = byDay.get(day);
          const label = `${formatDay(day, { weekday: 'long', month: 'long', day: 'numeric' })}${d ? `, ${title(d)}${d.type === 'rest' || d.status === 'planned' ? '' : `, ${d.status}`}` : ''}`;
          return (
            <button
              key={day}
              style={i === 0 ? { gridColumnStart: lead + 1 } : undefined}
              class={d ? `${d.type} ${d.status}` : ''}
              aria-label={label}
              aria-current={day === today ? 'date' : undefined}
              aria-pressed={day === selected}
              onClick={() => {
                setSelected(day);
                setMessage('');
              }}
            >
              <span>{i + 1}</span>
              <b>{d && (d.type === 'lift' ? d.workout : CELL[d.type])}</b>
            </button>
          );
        })}
      </div>

      <section class="day-detail" aria-live="polite">
        <h2>{relativeDay(selected, today)}</h2>
        {current ? (
          <DayDetail d={current} today={today} onSkip={skip} />
        ) : (
          <p class="muted">Before your plan started.</p>
        )}
        {message && <p class="moved">{message}</p>}
      </section>
    </>
  );
}

function DayDetail({
  d,
  today,
  onSkip,
}: {
  d: PlanDay;
  today: Day;
  onSkip: (d: PlanDay, skipped: boolean) => void;
}) {
  if (d.event)
    return (
      <>
        <p>{title(d)}, done.</p>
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
  if (d.type === 'rest') return <p>Rest day.</p>;
  if (d.status === 'done') return <p>{title(d)}, done.</p>;
  if (d.day < today)
    return (
      <p>
        {title(d)}, {d.status === 'missed' ? 'not logged' : 'skipped'}.
      </p>
    );
  if (d.status === 'skipped')
    return (
      <>
        <p>{title(d)}, skipped.</p>
        <button class="button quiet" onClick={() => onSkip(d, false)}>
          Undo skip
        </button>
      </>
    );
  return (
    <>
      <p>
        {title(d)}
        {d.moved && ', moved from an earlier day'}.
      </p>
      <button class="button quiet" onClick={() => onSkip(d, true)}>
        Skip this day
      </button>
    </>
  );
}
