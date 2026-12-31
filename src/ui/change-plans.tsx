import { workoutName } from '../plan/styles';
import { useState } from 'preact/hooks';
import { addDays, daysBetween, formatDay, weekday } from '../plan/dates';
import {
  liftDays,
  moveOptions,
  phaseAfter,
  planCount,
  stageCount,
  planDays,
  weekStart,
  type PlanDay,
} from '../plan/engine';
import {
  cardioFor,
  pairedMinutes,
  pairUp,
  placeOn,
  workoutMinutes,
  workoutTargets,
  type Version,
} from '../plan/progress';
import type { Day, DayType } from '../plan/types';
import { latest, record, useApp } from '../store';
import { MenuItem, Segments, Sheet } from './parts';
import { weekProblem, WeekPicker } from './profile-form';
import { startSession } from './session';

export function relativeDay(day: Day, today: Day): string {
  const n = daysBetween(today, day);
  if (n === 0) return 'Today';
  if (n === 1) return 'Tomorrow';
  if (n === -1) return 'Yesterday';
  return formatDay(day, { weekday: 'long', month: 'short', day: 'numeric' });
}
/** For the middle of a sentence. */
export const inText = (day: Day, today: Day) =>
  relativeDay(day, today).replace(/^(Today|Tomorrow|Yesterday)$/, (w) => w.toLowerCase());

/** Ends a break as of today, or cancels one that hasn't started. */
export const endBreak = (from: Day, today: Day) =>
  record({ type: 'pause', day: from, until: from < today ? addDays(today, -1) : null });

type View = 'menu' | 'move' | 'week' | 'break';
const TITLES: Record<View, string> = {
  menu: 'Change plans',
  move: 'Move to another day',
  week: 'This week is different',
  break: 'Take a break',
};

/** Everything that can change about one day, in one place. */
export function ChangePlans(props: { d: PlanDay; onClose: () => void; onDone: (message: string) => void }) {
  const { d, onDone } = props;
  const { state, today } = useApp();
  const [view, setView] = useState<View>(d.status === 'paused' ? 'break' : 'menu');
  const flexible = !!state.profile!.perWeek;
  const isToday = d.day === today;
  const lift = d.type === 'lift';

  const skip = () => {
    record({ type: 'skip', day: d.day, skipped: true });
    const next = planDays(latest().state, today, addDays(d.day, 21)).find(
      (x) => x.day > d.day && x.type === 'lift' && x.status === 'planned',
    );
    onDone(lift && next ? `${workoutName(d.workout!)} moved to ${inText(next.day, today)}.` : '');
  };
  const start = (version: Version) => startSession(d.workout!, d.phase, state, today, version);
  const minutes = (version: Version) =>
    workoutMinutes(workoutTargets(d.workout!, d.phase, state, today, version), 0);

  return (
    <Sheet title={d.pausedFrom ? 'Change your break' : TITLES[view]} onClose={props.onClose}>
      {view === 'menu' && (
        <ul class="menu">
          {lift && isToday && (
            <>
              <MenuItem
                label="I'm short on time"
                hint={`Just the big lifts, about ${minutes('short')} minutes`}
                onClick={() => start('short')}
              />
              <MenuItem
                label="Go back and forth"
                hint={`The whole workout in about ${pairedMinutes(
                  pairUp(workoutTargets(d.workout!, d.phase, state, today)),
                  cardioFor(d.workout!, d.phase, placeOn(state, today)).minutes,
                )} minutes. One exercise rests while you do another.`}
                onClick={() => startSession(d.workout!, d.phase, state, today, 'full', true)}
              />
              <MenuItem
                label="Go lighter today"
                hint="For when you're tired or sore. It won't set you back."
                onClick={() => start('light')}
              />
            </>
          )}
          {lift && (
            <MenuItem
              label="Move to another day"
              hint="Pick from the days that fit"
              onClick={() => setView('move')}
            />
          )}
          {d.type !== 'rest' && (
            <MenuItem
              label={isToday ? 'Skip today' : 'Skip this day'}
              hint={lift ? 'The plan finds the next good day' : 'Nothing else changes'}
              onClick={skip}
            />
          )}
          {!flexible && (
            <MenuItem
              label={
                weekStart(d.day) === weekStart(today) ? 'This week is different' : 'That week is different'
              }
              hint="Change the days just once"
              onClick={() => setView('week')}
            />
          )}
          <MenuItem
            label="Take a break"
            hint="For travel, illness or anything else"
            onClick={() => setView('break')}
          />
        </ul>
      )}
      {view === 'move' && <Move d={d} onDone={onDone} />}
      {view === 'week' && <Week d={d} onDone={onDone} />}
      {view === 'break' && (
        <Break
          from={d.pausedFrom ?? d.day}
          until={d.pausedFrom && state.pauses.get(d.pausedFrom)}
          onDone={onDone}
        />
      )}
    </Sheet>
  );
}

function Move({ d, onDone }: { d: PlanDay; onDone: (message: string) => void }) {
  const { state, today } = useApp();
  const options = moveOptions(state, today, d);
  if (!options.length)
    return <p>No other day fits right now. You can skip it instead, and the plan finds the next good day.</p>;
  return (
    <>
      <p>These days fit the rest of your plan.</p>
      <ul class="menu">
        {options.map((to) => (
          <li key={to}>
            <button
              type="button"
              onClick={() => {
                record({ type: 'move', day: d.day, to });
                onDone(`${workoutName(d.workout!)} moved to ${inText(to, today)}.`);
              }}
            >
              {relativeDay(to, today)}
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

function Week({ d, onDone }: { d: PlanDay; onDone: (message: string) => void }) {
  const { state, today } = useApp();
  const start = weekStart(d.day);
  const from = start > today ? start : today;
  const special = state.weeks.get(start);
  const [week, setWeek] = useState<DayType[]>(() => {
    if (special) return special.week;
    // Start from what's really planned, which early on is fewer lifting days than the usual week lists.
    const usual = state.profile!.week;
    const lifting = liftDays(usual, phaseAfter(stageCount(state, planCount(state))));
    return usual.map((type, i) => (type === 'lift' && !lifting.includes(i) ? 'rest' : type));
  });
  const [problem, setProblem] = useState<string | null>(null);
  const save = () => {
    const issue = week.includes('lift') ? weekProblem({ ...state.profile!, week, perWeek: undefined }) : null;
    if (issue) return setProblem(issue);
    record({ type: 'week', day: from, start, week });
    onDone('Changed for this week only. After that, your usual week is back.');
  };
  return (
    <>
      <p>Week of {formatDay(start, { month: 'long', day: 'numeric' })}. Your usual week stays the same.</p>
      <WeekPicker
        week={week}
        first={weekday(from)}
        onChange={(next) => {
          setWeek(next);
          setProblem(null);
        }}
      />
      {problem && (
        <p class="problem" role="alert">
          {problem}
        </p>
      )}
      <div class="actions">
        <button class="button" onClick={save}>
          Save this week
        </button>
        {special && (
          <button
            class="button quiet"
            onClick={() => {
              record({ type: 'week', day: from, start, week: null });
              onDone('Back to your usual week.');
            }}
          >
            Use my usual week
          </button>
        )}
      </div>
    </>
  );
}

const LENGTHS = [
  { value: '3', label: 'A few days' },
  { value: '7', label: 'A week' },
  { value: '14', label: 'Two weeks' },
  { value: 'pick', label: 'Pick a day' },
];

/** Starts a break, or changes when the one under way ends. */
function Break({ from, until, onDone }: { from: Day; until?: Day; onDone: (message: string) => void }) {
  const { today } = useApp();
  const first = until && from < today ? today : from;
  const [length, setLength] = useState(until ? '3' : '7');
  const [picked, setPicked] = useState(until ? addDays(until, 1) : addDays(first, 7));
  const back = length === 'pick' ? picked : addDays(first, Number(length));
  const valid = back > first;
  return (
    <>
      <p>
        {until ? 'Take the time you need.' : `Starting ${inText(from, today)}, your plan waits for you.`} You
        won't lose your place, and if you're away more than 10 days, weights start a little lighter.
      </p>
      <Segments
        legend={until ? 'How much longer?' : 'For how long?'}
        hint="A guess is fine. You can change it any time."
        value={length}
        options={LENGTHS}
        onChange={setLength}
      />
      {length === 'pick' ? (
        <label class="field">
          First day back
          <input
            type="date"
            value={picked}
            min={addDays(first, 1)}
            onInput={(e) => setPicked(e.currentTarget.value)}
          />
        </label>
      ) : (
        <p>You're back {inText(back, today)}.</p>
      )}
      <p class="muted">
        If you're sick, rest until any fever has been gone for at least a day. If your chest hurts or it's
        hard to breathe, get medical help.
      </p>
      <div class="actions">
        <button
          class="button"
          disabled={!valid}
          onClick={() => {
            record({ type: 'pause', day: from, until: addDays(back, -1) });
            onDone(from <= today ? '' : `Break set. You're back ${inText(back, today)}.`);
          }}
        >
          {until ? 'Change my break' : 'Start break'}
        </button>
      </div>
    </>
  );
}
