import { useState } from 'preact/hooks';
import { heartGoal, weekHeartMinutes } from '../plan/cardio';
import { addDays, formatDay } from '../plan/dates';
import { planDays, weekStart, type State } from '../plan/engine';
import { EXERCISES, isHelp, unitOf } from '../plan/exercises';
import { countSets, MUSCLES, type MuscleGroup } from '../plan/program';
import { unitsOf, workoutTargets } from '../plan/progress';
import { asHeavyAs, badges, streak, totalLifted, type BadgeState } from '../plan/rewards';
import type { Day } from '../plan/types';
import { toPounds } from '../plan/units';
import { latest, useApp } from '../store';
import { Info, Titled } from './info';
import { Plate } from './celebrate';
import { formatWeight, Sheet } from './parts';

interface Point {
  day: Day;
  value: number;
}

/** Each exercise's working weight (or reps) over time. */
function histories(state: State) {
  const map = new Map<string, Point[]>();
  for (const event of state.done) {
    if (event.light) continue;
    for (const r of event.results) {
      if (!r.sets.length || !EXERCISES[r.exercise]) continue;
      const weighted = EXERCISES[r.exercise]!.load.kind === 'weight';
      const points = map.get(r.exercise) ?? [];
      points.push({ day: event.day, value: weighted ? r.weight : Math.max(...r.sets) });
      map.set(r.exercise, points);
    }
  }
  return [...map].sort((a, b) => b[1].length - a[1].length);
}

const unit = (id: string) => {
  const { load } = EXERCISES[id]!;
  return load.kind === 'weight'
    ? unitsOf(latest().state.profile)
    : load.kind === 'seconds'
      ? 'sec'
      : unitOf(EXERCISES[id]!);
};

/** Enough to see without scrolling forever. The ones done most come first. */
const SHOWN = 8;

export function ProgressScreen() {
  const { state, today } = useApp();
  const [open, setOpen] = useState<string | null>(null);
  const [everything, setAll] = useState(false);
  const start = weekStart(today);
  const week = planDays(state, today, addDays(start, 6)).filter((d) => d.day >= start);
  const lifts = week.filter((d) => d.type === 'lift' && (d.status === 'done' || d.status === 'planned'));
  const liftsDone = lifts.filter((d) => d.status === 'done').length;
  const goal = heartGoal(state, today);
  const heart = weekHeartMinutes(state, today);
  const weeks = streak(state, today);
  const all = badges(state);
  const units = unitsOf(state.profile);
  const lifted = state.done.reduce((sum, e) => sum + totalLifted(e.results), 0);
  const heavy = asHeavyAs(toPounds(lifted, units));

  const done = countSets(
    state.done
      .filter((e) => e.day >= start && e.day <= addDays(start, 6))
      .flatMap((e) => e.results.map((r) => ({ exercise: r.exercise, sets: r.sets.length }))),
  );
  const coming = countSets(
    lifts
      .filter((d) => d.status === 'planned')
      .flatMap((d) =>
        workoutTargets(d.workout!, d.phase, state, d.day).map((t) => ({
          exercise: t.exercise.id,
          sets: t.sets,
        })),
      ),
  );
  // Someone who only walks, runs or stretches doesn't need a wall of empty muscle bars.
  const lifter = lifts.length > 0 || state.done.length > 0 || !!state.profile!.perWeek;
  const activeDays = new Set(state.active.filter((e) => e.day >= start && e.day <= today).map((e) => e.day));
  const muscles = Object.keys(MUSCLES) as MuscleGroup[];
  const most = Math.max(10, ...muscles.map((m) => done[m] + coming[m]));
  const exercises = histories(state);

  return (
    <>
      <h1>Progress</h1>
      <dl class="stats" data-tour="progress">
        <div>
          <dt>{lifter ? 'Workouts this week' : 'Active days this week'}</dt>
          <dd>{lifter ? `${liftsDone} of ${Math.max(liftsDone, lifts.length)}` : activeDays.size}</dd>
        </div>
        <div>
          <dt>Heart minutes</dt>
          <dd>
            {heart} of {goal}
          </dd>
        </div>
        <div>
          <dt>
            {weeks ? (
              <>
                {weeks === 1 ? 'Week' : 'Weeks'} in a{' '}
                <span class="together">
                  row
                  <Info about="streak" />
                </span>
              </>
            ) : (
              `${lifter ? 'Workouts' : 'Activities'} in all`
            )}
          </dt>
          <dd>{weeks || (lifter ? state.done : state.active).length}</dd>
        </div>
      </dl>

      {lifted > 0 && (
        <p class="lifted">
          You've lifted{' '}
          <b>
            {Math.round(lifted).toLocaleString('en-US')} {units}
          </b>{' '}
          in total{heavy ? `, more than ${heavy}` : ''}.
        </p>
      )}

      <Shelf all={all} lifter={lifter} />

      {lifter && (
        <>
          <Titled about="muscles">
            <h2>Muscles this week</h2>
          </Titled>
          <p class="muted">Hard sets for each muscle. Solid is done and pale is still planned.</p>
          <ul class="bars">
            {muscles.map((m) => {
              const [a, b] = [done[m], coming[m]];
              return (
                <li key={m} aria-label={`${MUSCLES[m]}: ${a} sets done, ${b} planned`}>
                  <span>{MUSCLES[m]}</span>
                  <div aria-hidden="true">
                    {a > 0 && <i style={{ width: `${(a / most) * 100}%` }} />}
                    {b > 0 && <i class="planned" style={{ width: `${(b / most) * 100}%` }} />}
                  </div>
                  <b aria-hidden="true">{+(a + b).toFixed(1)}</b>
                </li>
              );
            })}
          </ul>

          <Titled about="stronger">
            <h2>Getting stronger</h2>
          </Titled>
          {exercises.length === 0 ? (
            <p class="muted">Finish a workout, and every exercise shows up here with how far you've come.</p>
          ) : (
            <ul class="targets strength">
              {(everything ? exercises : exercises.slice(0, SHOWN)).map(([id, points]) => {
                const [from, to] = [points[0]!.value, points.at(-1)!.value];
                const { name } = EXERCISES[id]!;
                return (
                  <li key={id}>
                    <button onClick={() => setOpen(id)}>
                      <span>
                        {name}
                        <small>
                          {points.length === 1
                            ? 'Done once'
                            : isHelp(EXERCISES[id]!) && to < from
                              ? `${+(from - to).toFixed(1)} ${unit(id)} less help since you started`
                              : to > from && !isHelp(EXERCISES[id]!)
                                ? `Up ${+(to - from).toFixed(1)} ${unit(id)} since you started`
                                : `${points.length} times`}
                        </small>
                      </span>
                      {points.length > 1 && <Spark points={points} />}
                      <strong>
                        {EXERCISES[id]!.load.kind === 'weight'
                          ? formatWeight(EXERCISES[id]!, to)
                          : `${to} ${unit(id)}`}
                      </strong>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          {exercises.length > SHOWN && (
            <button class="text" onClick={() => setAll(!everything)}>
              {everything ? 'Show fewer' : `See all ${exercises.length} exercises`}
            </button>
          )}
        </>
      )}
      {open && (
        <History id={open} points={exercises.find(([id]) => id === open)![1]} onClose={() => setOpen(null)} />
      )}
    </>
  );
}

/** Badges earned so far, and the closest one still to come. */
function Shelf({ all, lifter }: { all: BadgeState[]; lifter: boolean }) {
  const [open, setOpen] = useState<BadgeState | null>(null);
  const [showAll, setShowAll] = useState(false);
  const earned = all.filter((b) => b.earned);
  const closeness = (b: BadgeState) => b.value / b.goal + (!lifter && b.group === 'heart' ? 0.01 : 0);
  const next = all.filter((b) => !b.earned).sort((a, b) => closeness(b) - closeness(a));
  const list = showAll ? [...earned, ...next] : [...earned.slice(-5), ...next].slice(0, 6);
  return (
    <section>
      <Titled about="badges">
        <h2>Badges</h2>
      </Titled>
      <p class="muted">
        {earned.length
          ? `${earned.length} of ${all.length} earned.`
          : `Your first one is one ${lifter ? 'workout' : 'activity'} away.`}
      </p>
      <ul class="shelf">
        {list.map((b) => (
          <li key={b.id}>
            <button onClick={() => setOpen(b)}>
              <Plate badge={b} earned={b.earned} />
              <span>{b.name}</span>
              {!b.earned && <span class="hidden">Not earned yet</span>}
            </button>
          </li>
        ))}
      </ul>
      <button class="text" onClick={() => setShowAll(!showAll)}>
        {showAll ? 'Show fewer' : 'See all badges'}
      </button>
      {open && (
        <Sheet title={open.name} onClose={() => setOpen(null)}>
          <div class="badge-detail">
            <Plate badge={open} earned={open.earned} />
            <p>{open.earned ? open.praise : `${open.how}.`}</p>
            {open.earned ? (
              <p class="muted">{open.how}.</p>
            ) : (
              open.goal > 1 && (
                <>
                  <progress value={open.value} max={open.goal} aria-label="How close you are" />
                  <p class="muted">
                    {Math.floor(open.value).toLocaleString('en-US')} of {open.goal.toLocaleString('en-US')}
                  </p>
                </>
              )
            )}
          </div>
        </Sheet>
      )}
    </section>
  );
}

function path(points: Point[], width: number, height: number) {
  const values = points.map((p) => p.value);
  const [low, high] = [Math.min(...values), Math.max(...values)];
  return points.map((p, i): [number, number] => [
    points.length === 1 ? width / 2 : (i / (points.length - 1)) * width,
    high === low ? height / 2 : height - ((p.value - low) / (high - low)) * height,
  ]);
}

function Spark({ points }: { points: Point[] }) {
  const line = path(points.slice(-12), 56, 20);
  const [x, y] = line.at(-1)!;
  return (
    <svg class="spark" viewBox="-4 -4 64 28" aria-hidden="true">
      <polyline points={line.map((p) => p.join(',')).join(' ')} />
      <circle cx={x} cy={y} r="3.5" />
    </svg>
  );
}

const short = (day: Day) => formatDay(day, { month: 'short', day: 'numeric' });

/** Workouts in a row at the same weight become one line, so a year of history stays readable. */
function steps(points: Point[]) {
  const out: { from: Day; to: Day; times: number; value: number }[] = [];
  for (const { day, value } of points) {
    const last = out.at(-1);
    if (last?.value === value) {
      last.to = day;
      last.times++;
    } else out.push({ from: day, to: day, times: 1, value });
  }
  return out;
}

function History({ id, points, onClose }: { id: string; points: Point[]; onClose: () => void }) {
  const [picked, setPicked] = useState(points.length - 1);
  const [width, height] = [320, 130];
  const line = path(points, width, height);
  const point = points[picked]!;
  const [x, y] = line[picked]!;
  const pick = (event: PointerEvent) => {
    const box = (event.currentTarget as SVGElement).getBoundingClientRect();
    const at = ((event.clientX - box.left) / box.width) * (width + 24) - 12;
    setPicked(
      line.reduce((best, p, i) => (Math.abs(p[0] - at) < Math.abs(line[best]![0] - at) ? i : best), 0),
    );
  };
  const show = (p: Point) => `${p.value} ${unit(id)}`;
  return (
    <Sheet title={EXERCISES[id]!.name} onClose={onClose}>
      <p class="big-weight">{show(point)}</p>
      <p class="muted">{formatDay(point.day, { weekday: 'long', month: 'long', day: 'numeric' })}</p>
      {points.length > 1 && (
        <svg
          class="history"
          viewBox={`-12 -12 ${width + 24} ${height + 24}`}
          role="img"
          aria-label={`From ${show(points[0]!)} to ${show(points.at(-1)!)} over ${points.length} workouts`}
          onPointerDown={pick}
          onPointerMove={pick}
        >
          <line class="base" x1="0" x2={width} y1={height + 8} y2={height + 8} />
          <line class="cross" x1={x} x2={x} y1="-8" y2={height + 8} />
          <polyline points={line.map((p) => p.join(',')).join(' ')} />
          <circle cx={x} cy={y} r="6" />
        </svg>
      )}
      <ul class="results">
        {steps(points)
          .map(({ from, to, times, value }) => (
            <li key={from}>
              <span>
                {short(from)}
                {to !== from && ` to ${short(to)}`}
                {times > 1 && <small>{times} times</small>}
              </span>
              <span>{show({ day: from, value })}</span>
            </li>
          ))
          .reverse()}
      </ul>
    </Sheet>
  );
}
