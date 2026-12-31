import { useState } from 'preact/hooks';
import { cardioPlan, cardioSteps } from '../plan/cardio';
import { stageCount, phaseAfter, planCount } from '../plan/engine';
import { EXERCISES } from '../plan/exercises';
import {
  CIRCUITS,
  circuitMinutes,
  circuitSteps,
  customSlots,
  LIBRARY,
  libraryMinutes,
  libraryTargets,
  type Circuit,
} from '../plan/library';
import { similar } from '../plan/program';
import { placeOn, targetsFor, type Target } from '../plan/progress';
import { rotationFor, workoutName } from '../plan/styles';
import { record, setTimer, showToast, useApp } from '../store';
import { startCardio, startStretch } from './activity';
import { GearIcon, HowTo, MenuItem, Sheet, Stepper } from './parts';
import { ExerciseList } from './exercise-list';
import { PlacePicker } from './place';
import { unlockSound } from './signals';
import { TargetList } from './today';
import { startExtra } from './workout';

/** Everything someone can do besides today's plan. */
export function WorkoutsScreen() {
  const { state, today, session, timer } = useApp();
  const [open, setOpen] = useState<{ name: string; about: string; targets: Target[] } | null>(null);
  const [circuit, setCircuit] = useState<Circuit | null>(null);
  const [looking, setLooking] = useState<Target | null>(null);
  const { place } = placeOn(state, today);
  const phase = phaseAfter(stageCount(state, planCount(state)));
  const cardio = cardioPlan(state, today, 'cardio');
  const busy = session || timer;
  const start = () => {
    if (busy) {
      setOpen(null);
      setCircuit(null);
      showToast('Finish what you started first', 'Your workout or timer is waiting on Today.');
      return false;
    }
    return true;
  };
  return (
    <>
      <h1>Workouts</h1>
      <PlacePicker />

      <h2>Your plan</h2>
      <ul class="menu">
        <MenuItem
          label="See and change your plan"
          hint={rotationFor(state.profile!, phase).map(workoutName).join(', ')}
          onClick={() => (location.hash = '#/routine')}
        />
      </ul>

      <h2>Your own workouts</h2>
      {state.templates.size > 0 && (
        <ul class="menu">
          {[...state.templates].map(([id, t]) => {
            const targets = targetsFor(
              customSlots(t.items, (e) => similar(e, place)),
              state,
              today,
            );
            return (
              <MenuItem
                key={id}
                label={t.name}
                hint={targets.map((x) => x.exercise.name).join(', ')}
                value={`${libraryMinutes(targets)} min`}
                onClick={() => setOpen({ name: t.name, about: 'You made this one.', targets })}
              />
            );
          })}
        </ul>
      )}
      <div class="row">
        <a class="button quiet" href="#/build">
          Make a workout
        </a>
        {state.templates.size > 0 && (
          <a class="back" href="#/build/edit">
            Edit yours
          </a>
        )}
      </div>

      <h2>Do something else</h2>
      <p class="muted">These count toward your progress, and your plan stays where it is.</p>
      <ul class="menu">
        {LIBRARY.map((item) => {
          const targets = libraryTargets(item, state, today);
          return (
            targets && (
              <MenuItem
                key={item.id}
                label={item.name}
                hint={item.about}
                value={`${libraryMinutes(targets)} min`}
                onClick={() => setOpen({ name: item.name, about: item.about, targets })}
              />
            )
          );
        })}
      </ul>

      <h2>Circuits</h2>
      <p class="muted">Follow the timer from move to move. Good for your heart when you're short on time.</p>
      <ul class="menu">
        {CIRCUITS.filter((c) => c.needs === 'none' || place !== 'none').map((c) => (
          <MenuItem
            key={c.id}
            label={c.name}
            hint={c.about}
            value={`${circuitMinutes(c)} min`}
            onClick={() => setCircuit(c)}
          />
        ))}
      </ul>

      <h2>Cardio and stretching</h2>
      <ul class="menu">
        <MenuItem
          label={cardio.kind === 'intervals' ? 'Intervals' : 'Steady cardio'}
          hint="Any machine, or outside"
          value={`${Math.round(cardioSteps(cardio).reduce((sum, s) => sum + s.seconds, 0) / 60)} min`}
          onClick={() =>
            start() &&
            startCardio(cardio, 'cardio', cardio.kind === 'intervals' ? 'Intervals' : 'Steady cardio', today)
          }
        />
        <MenuItem
          label="Full stretch"
          hint="Head to toe, with pictures"
          value="8 min"
          onClick={() => start() && startStretch(today)}
        />
        <MenuItem
          label="Quick stretch"
          hint="The four spots that get tightest"
          value="4 min"
          onClick={() => start() && startStretch(today, true)}
        />
      </ul>

      <h2>Every exercise</h2>
      <p class="muted">All {Object.keys(EXERCISES).length}, with animations and step-by-step instructions.</p>
      <a class="button quiet" href="#/exercises">
        Browse exercises
      </a>

      {open && !looking && (
        <Sheet title={open.name} onClose={() => setOpen(null)}>
          <p>
            {open.about}
            {open.about.endsWith('.') ? '' : '.'} About {libraryMinutes(open.targets)} minutes with a warm-up.
          </p>
          <TargetList targets={open.targets} onOpen={setLooking} />
          <div class="actions dock">
            <button class="button" onClick={() => start() && startExtra(open.name, open.targets, today)}>
              Start
            </button>
          </div>
        </Sheet>
      )}
      {looking && (
        <Sheet title={looking.exercise.name} onClose={() => setLooking(null)}>
          <HowTo exercise={looking.exercise} />
        </Sheet>
      )}
      {circuit && (
        <Sheet title={circuit.name} onClose={() => setCircuit(null)}>
          <p>
            {circuit.work} seconds of work, {circuit.rest} seconds of rest
            {circuit.rounds > 1 ? `, ${circuit.rounds} times around` : ''}. Go at your own pace, and take
            extra rest whenever you need it.
          </p>
          <ul class="targets">
            {circuit.moves.map((id) => (
              <li key={id}>
                <button onClick={() => setLooking({ exercise: EXERCISES[id]! } as Target)}>
                  <GearIcon gear={EXERCISES[id]!.gear} />
                  <span>
                    {EXERCISES[id]!.name}
                    <small>{EXERCISES[id]!.muscles}</small>
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <div class="actions dock">
            <button
              class="button"
              onClick={() => {
                if (!start()) return;
                unlockSound();
                setTimer({
                  day: today,
                  activity: 'cardio',
                  title: circuit.name,
                  name: circuit.name,
                  steps: circuitSteps(circuit),
                  effort: 1,
                  elapsed: 0,
                  runningSince: Date.now(),
                });
                location.hash = '#/timer';
              }}
            >
              Start
            </button>
          </div>
        </Sheet>
      )}
    </>
  );
}

export function ExercisesScreen() {
  const [open, setOpen] = useState<string | null>(null);
  return (
    <main class="arrive">
      <a class="back" href="#/workouts">
        Back to workouts
      </a>
      <h1>Every exercise</h1>
      <ExerciseList onPick={setOpen} />
      {open && (
        <Sheet title={EXERCISES[open]!.name} onClose={() => setOpen(null)}>
          <HowTo exercise={EXERCISES[open]!} />
        </Sheet>
      )}
    </main>
  );
}

/** Puts together a workout from any exercises. */
export function BuildScreen({ id }: { id?: string }) {
  const { state, today } = useApp();
  const saved = id ? state.templates.get(id) : undefined;
  const [name, setName] = useState(saved?.name ?? '');
  const [items, setItems] = useState(saved?.items ?? []);
  const [adding, setAdding] = useState(false);
  const [problem, setProblem] = useState('');
  if (id === 'edit')
    return (
      <main>
        <a class="back" href="#/workouts">
          Back to workouts
        </a>
        <h1>Edit yours</h1>
        <ul class="menu">
          {[...state.templates].map(([key, t]) => (
            <MenuItem key={key} label={t.name} onClick={() => (location.hash = `#/build/${key}`)} />
          ))}
        </ul>
      </main>
    );
  const move = (from: number, to: number) => {
    const next = [...items];
    next.splice(to, 0, ...next.splice(from, 1));
    setItems(next);
  };
  const save = () => {
    if (!items.length) return setProblem('Add at least one exercise.');
    const title = name.trim() || 'My workout';
    record({ type: 'template', day: today, template: id ?? crypto.randomUUID(), name: title, items });
    location.hash = '#/workouts';
    showToast(`${title} saved`, 'Find it under Your own workouts.');
  };
  return (
    <main class="build">
      <a class="back" href="#/workouts">
        Back to workouts
      </a>
      <h1>{saved ? 'Edit workout' : 'Make a workout'}</h1>
      <label class="field">
        Name
        <input
          maxLength={30}
          placeholder="Saturday special"
          value={name}
          onInput={(e) => setName(e.currentTarget.value)}
        />
      </label>
      <h2>Exercises</h2>
      {!items.length && <p class="muted">Big lifts first and core last usually works best.</p>}
      <ol class="build-list">
        {items.map((item, i) => (
          <li key={item.exercise}>
            <div class="row">
              <b>{EXERCISES[item.exercise]?.name}</b>
              <button class="text" disabled={i === 0} onClick={() => move(i, i - 1)}>
                Move up
              </button>
              <button class="text danger" onClick={() => setItems(items.filter((_, j) => j !== i))}>
                Remove
              </button>
            </div>
            <Stepper
              label="sets"
              value={item.sets}
              text={`${item.sets} ${item.sets === 1 ? 'set' : 'sets'}`}
              step={1}
              min={1}
              onChange={(sets) => setItems(items.with(i, { ...item, sets: Math.min(8, sets) }))}
            />
          </li>
        ))}
      </ol>
      <button class="button quiet" onClick={() => setAdding(true)}>
        Add an exercise
      </button>
      {problem && !items.length && (
        <p class="problem" role="alert">
          {problem}
        </p>
      )}
      <div class="actions dock">
        <button class="button" onClick={save}>
          Save workout
        </button>
        {saved && (
          <button
            class="button quiet danger"
            onClick={() => {
              if (!confirm(`Delete ${saved.name}? Workouts you did with it are kept.`)) return;
              record({ type: 'template', day: today, template: id!, name: '', items: [] });
              location.hash = '#/workouts';
            }}
          >
            Delete
          </button>
        )}
      </div>
      {adding && (
        <Sheet title="Add exercises" onClose={() => setAdding(false)}>
          <ExerciseList
            picked={items.map((i) => i.exercise)}
            onPick={(exercise) =>
              setItems(
                items.some((i) => i.exercise === exercise)
                  ? items.filter((i) => i.exercise !== exercise)
                  : [...items, { exercise, sets: 3 }],
              )
            }
          />
        </Sheet>
      )}
    </main>
  );
}
