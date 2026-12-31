import { workoutName, workoutText } from '../plan/styles';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { addDays, daysBetween, formatDay, weekday } from '../plan/dates';
import { activityName, EFFORTS } from '../plan/activities';
import { planDays, type PlanDay, type State } from '../plan/engine';
import {
  asPlanned,
  lookAhead,
  placeOf,
  placeOn,
  unitsOf,
  workoutMinutes,
  workoutTargets,
  type Target,
  type Upcoming,
} from '../plan/progress';
import { EXERCISES } from '../plan/exercises';
import { lightest, stepOf } from '../plan/units';
import type { Day, DoneEvent, Profile, Result } from '../plan/types';
import { record, remove, showToast, useApp } from '../store';
import { LogActivity } from './activity';
import { ChangePlans, endBreak, relativeDay } from './change-plans';
import { useSwipe } from './gestures';
import { feelOptions, feelQuestion, formatWeight, Segments, Sheet, Stepper } from './parts';
import { PLACE_LABEL } from './profile-form';
import { Changed, dayLabel, PlanLink, TargetList, TargetSheet } from './today';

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

  // Coming from a day on Today, that day matters more than the month above it.
  const detail = useRef<HTMLElement>(null);
  useEffect(() => {
    if (opened) requestAnimationFrame(() => detail.current?.scrollIntoView());
  }, []);

  const first = `${month}-01`;
  const lead = weekday(first);
  const nextMonth = addDays(first, 32).slice(0, 7);
  const length = daysBetween(first, `${nextMonth}-01`);
  const end = addDays(first, length - 1);
  const until = end > addDays(today, 60) ? end : addDays(today, 60);
  const plan = useMemo(() => planDays(state, today, until), [state, today, until]);
  const ahead = useMemo(() => lookAhead(plan, state), [plan]);
  const turns = new Set(ahead.filter((a) => a.turn).map((a) => a.day));
  const turnShown = [...turns].some((day) => day.startsWith(month));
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
            // Something done on a day that otherwise went by still shows up.
            const active =
              extra.has(day) && !!d && (d.type === 'rest' ? d.status !== 'paused' : d.status === 'missed');
            const label = `${formatDay(day, { weekday: 'long', month: 'long', day: 'numeric' })}${d ? `, ${title(d, profile)}${d.type === 'rest' || d.status === 'planned' || d.status === 'missed' ? '' : `, ${d.status}`}` : ''}${active ? ', active' : ''}${turns.has(day) ? ', some exercises change' : ''}`;
            return (
              <button
                key={day}
                style={i === 0 ? { gridColumnStart: lead + 1 } : undefined}
                class={
                  d
                    ? active
                      ? 'other done'
                      : `${d.type === 'lift' || d.type === 'rest' ? d.type : 'other'} ${d.workout ? 'named' : ''} ${turns.has(day) ? 'turn' : ''} ${d.status}`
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
                  {d && d.type !== 'rest' && d.status !== 'missed'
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

      {turnShown && (
        <p class="legend">
          <i /> Some exercises change
        </p>
      )}

      <section class="day-detail" aria-live="polite" ref={detail}>
        <h2>{relativeDay(selected, today)}</h2>
        {current ? (
          <DayDetail
            d={current}
            ahead={ahead.find((a) => a.day === selected)}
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
        <li key={e.id} class="extra">
          <span>
            {e.extra}
            <small>{e.results.map((r) => EXERCISES[r.exercise]?.name).join(', ')}</small>
          </span>
          <div>
            <FixWorkout event={e} />
            <button class="text danger" onClick={() => remove(day, e.id)}>
              Delete
            </button>
          </div>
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
          <button class="text danger" onClick={() => remove(day, e.id)}>
            Delete
          </button>
        </li>
      ))}
    </ul>
  );
}

/** More than anyone does of one exercise, so a stuck finger can't add a hundred. */
const MOST_SETS = 10;

/** Corrects the numbers in a finished workout, for when a tap went wrong. */
function FixWorkout({ event }: { event: DoneEvent }) {
  const { state, today } = useApp();
  const [open, setOpen] = useState(false);
  const [results, setResults] = useState<Result[]>([]);
  const [day, setDay] = useState(event.day);
  const start = state.profiles[0]!.day;
  const taken = !event.extra && state.done.some((e) => e.id !== event.id && !e.extra && e.day === day);
  const possible = day >= start && day <= today;
  const units = unitsOf(state.profile);
  const change = (i: number, part: Partial<Result>) =>
    setResults(results.with(i, { ...results[i]!, ...part }));
  return (
    <>
      <button
        class="text"
        onClick={() => {
          setResults(event.results);
          setDay(event.day);
          setOpen(true);
        }}
      >
        Fix a mistake
      </button>
      {open && (
        <Sheet title="Fix a mistake" onClose={() => setOpen(false)}>
          <p>Your next weights are worked out again from the corrected numbers.</p>
          <label class="field">
            Which day was it?
            <input
              type="date"
              value={day}
              min={start}
              max={today}
              onInput={(e) => setDay(e.currentTarget.value)}
            />
          </label>
          {(taken || !possible) && (
            <p class="problem" role="alert">
              {taken
                ? 'There is already a workout on that day. Pick another one.'
                : 'Pick a day between the start of your plan and today.'}
            </p>
          )}
          {results.map((r, i) => {
            const exercise = EXERCISES[r.exercise];
            if (!exercise) return null;
            const { kind } = exercise.load;
            return (
              <section key={r.exercise} class="fix">
                <h3>{exercise.name}</h3>
                {kind === 'weight' && (
                  <Stepper
                    label={`weight for ${exercise.name}`}
                    value={r.weight}
                    text={formatWeight(exercise, r.weight)}
                    step={stepOf(exercise, units)}
                    min={lightest(exercise, units)}
                    onChange={(weight) => change(i, { weight })}
                  />
                )}
                {r.sets.map((reps, n) => (
                  <Stepper
                    key={n}
                    label={`set ${n + 1} of ${exercise.name}`}
                    value={reps}
                    text={`Set ${n + 1}: ${reps} ${kind === 'seconds' ? 'sec' : 'reps'}`}
                    step={kind === 'seconds' ? 5 : 1}
                    min={0}
                    onChange={(value) => change(i, { sets: r.sets.with(n, value) })}
                  />
                ))}
                {r.sets.length < MOST_SETS && (
                  <button
                    class="text"
                    aria-label={`Add a set of ${exercise.name}`}
                    onClick={() => change(i, { sets: [...r.sets, r.sets.at(-1) || r.aim] })}
                  >
                    Add a set
                  </button>
                )}
                {!event.light && (
                  <Segments
                    legend={feelQuestion(kind === 'weight')}
                    name={r.exercise}
                    value={r.feel}
                    options={feelOptions(kind === 'weight')}
                    onChange={(feel) => change(i, { feel })}
                  />
                )}
              </section>
            );
          })}
          <div class="actions dock">
            <button
              class="button"
              disabled={taken || !possible}
              onClick={() => {
                // A set changed to 0 never happened.
                const fixed = results
                  .map((r) => ({ ...r, sets: r.sets.filter((n) => n > 0) }))
                  .filter((r) => r.sets.length);
                record({
                  type: 'fix',
                  day: today,
                  target: event.id,
                  results: fixed,
                  ...(day !== event.day && { moved: day }),
                });
                setOpen(false);
                showToast('Fixed', 'Your next weights are up to date.');
              }}
            >
              Save changes
            </button>
          </div>
        </Sheet>
      )}
    </>
  );
}

function DayDetail(props: {
  d: PlanDay;
  ahead?: Upcoming;
  today: Day;
  onChange: () => void;
  onUndo: () => void;
}) {
  const { d, ahead, today, onChange, onUndo } = props;

  const { state } = useApp();
  const profile = state.profile!;
  const { place } = placeOn(state, d.day);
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
        <FixWorkout event={d.event} />
        <button
          class="text danger"
          onClick={() =>
            confirm(
              'Delete this workout? Your weights and calendar will go back to how they were before it.',
            ) && remove(d.day, d.event!.id)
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
          <div class="actions">
            <button class="button quiet" onClick={() => endBreak(d.pausedFrom!, today)}>
              {d.pausedFrom! > today ? 'Cancel this break' : 'End this break'}
            </button>
            <button class="button quiet" onClick={onChange}>
              Change it
            </button>
          </div>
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
            : { done: ', done', missed: ' was planned', skipped: ', skipped', planned: '' }[d.status]}
          .
        </p>
        <button class="button quiet" onClick={() => logPast(d, state)}>
          I did a {workoutText(d.next!)} this day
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
  const lift = d.type === 'lift';
  return (
    <>
      <div class="day-head">
        <p>
          {title(d, profile)}
          {d.moved && ', moved from another day'}.
          {lift && place !== placeOf(profile) && ` ${PLACE_LABEL[place]} that day.`}
        </p>
        <button class={lift ? 'text' : 'button quiet'} onClick={onChange}>
          Change plans
        </button>
      </div>
      {ahead && <Preview key={d.day} d={d} ahead={ahead} />}
    </>
  );
}

/** The exercises in a workout that's still to come. */
function Preview({ d, ahead }: { d: PlanDay; ahead: Upcoming }) {
  const { state } = useApp();
  const [open, setOpen] = useState<Target | null>(null);
  const { targets, cardio, guess, different, turn } = ahead;
  return (
    <>
      <p class="muted">
        About {workoutMinutes(targets, cardio.minutes)} minutes.{' '}
        {guess && 'This is the plan for now. It adjusts after each workout you do before then.'}
      </p>
      {turn?.kind === 'more' ? (
        <p class="changed">Your full plan starts here, with a few more exercises.</p>
      ) : (
        <Changed different={different} first={!guess && !state.done.length} />
      )}
      <TargetList targets={targets} different={different} onOpen={setOpen} />
      {cardio.minutes > 0 && <p class="muted">Then {cardio.minutes} minutes of cardio.</p>}
      <PlanLink d={d} />
      {open && <TargetSheet target={open} guess={guess} onClose={() => setOpen(null)} />}
    </>
  );
}

/** Logs a workout that was done but not tracked, as if it went exactly to plan. */
function logPast(d: PlanDay, state: State) {
  const results = asPlanned(workoutTargets(d.next, d.phase, state, d.day));
  record({ type: 'done', day: d.day, workout: d.next, results, cardio: false });
}
