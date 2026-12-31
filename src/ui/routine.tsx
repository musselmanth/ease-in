import { useState } from 'preact/hooks';
import { addDays } from '../plan/dates';
import { phaseAfter, planCount, planDays, stageCount } from '../plan/engine';
import { EXERCISES } from '../plan/exercises';
import { fits } from '../plan/program';
import { LEAVE_OUT, placeOf, slotsFor, workoutTargets } from '../plan/progress';
import { rotationFor, workoutName } from '../plan/styles';
import type { Day, WorkoutId } from '../plan/types';
import { record, useApp } from '../store';
import { formatAim, formatWeight, GearIcon, HowTo, Segments, Sheet, whyText } from './parts';

/**
 * Every workout in the plan, and the place to change any exercise in it. Opened from a day in the calendar,
 * it shows the workouts as they'll be by then, because later ones have more in them.
 */
export function RoutineScreen({ opened, day }: { opened?: string; day?: Day }) {
  const { state, today } = useApp();
  const ahead = day && day > today && day < addDays(today, 400) ? planDays(state, today, day).at(-1) : null;
  const phase = ahead?.phase ?? phaseAfter(stageCount(state, planCount(state)));
  const workouts = rotationFor(state.profile!, phase);
  const [workout, setWorkout] = useState<WorkoutId>(workouts.find((id) => id === opened) ?? workouts[0]!);
  const [open, setOpen] = useState<string | null>(null);

  const targets = workoutTargets(workout, phase, state, today);
  const slots = slotsFor(workout, phase, state.profile!);
  const left = slots.filter((s) => state.prefers.get(s.id) === LEAVE_OUT);
  const target = targets.find((t) => t.slot === open);
  const slot = slots.find((s) => s.id === open);
  const set = (id: string, exercise: string | null) =>
    record({ type: 'prefer', day: today, slot: id, exercise });

  return (
    <main class="routine">
      <a class="back" href={day ? `#/calendar/${day}` : '#/settings'}>
        {day ? 'Back to the calendar' : 'Back to settings'}
      </a>
      <h1>Your workouts</h1>
      <Segments
        legend="Show"
        value={workout}
        onChange={setWorkout}
        options={workouts.map((value) => ({ value, label: workoutName(value) }))}
      />
      <p class="muted">Tap an exercise to see it, change it for good, or leave it out.</p>
      <ul class="targets">
        {targets.map((t) => (
          <li key={t.slot}>
            <button onClick={() => setOpen(t.slot)}>
              <GearIcon gear={t.exercise.gear} />
              <span>
                {t.exercise.name}
                <small>{t.exercise.muscles}</small>
              </span>
              {state.prefers.get(t.slot) === t.exercise.id && <strong class="picked">Your pick</strong>}
            </button>
          </li>
        ))}
      </ul>
      {left.length > 0 && (
        <>
          <h2>Left out</h2>
          <ul class="results">
            {left.map((s) => (
              <li key={s.id}>
                <span>{EXERCISES[s.options.find((id) => fits(id, placeOf(state.profile!)))!]!.name}</span>
                <button class="text" onClick={() => set(s.id, null)}>
                  Put it back
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      {!state.profile!.steady && (
        <p class="muted">
          The main exercises stay, so you can see yourself get stronger. Some of the smaller ones change every
          month or two.
        </p>
      )}
      {phase === 1 && (
        <p class="muted">The rest of your workouts join in after the first four, once you know the basics.</p>
      )}

      {target && slot && (
        <Sheet title={target.exercise.name} onClose={() => setOpen(null)}>
          <p class="big-weight">{formatWeight(target.exercise, target.weight)}</p>
          <p>
            {target.sets} sets of {formatAim(target.exercise, target.aim)}. {whyText(target)}
          </p>
          <details>
            <summary>Change this exercise</summary>
            <ul class="targets">
              {target.options
                .filter((id) => id !== target.exercise.id && !targets.some((t) => t.exercise.id === id))
                .map((id) => (
                  <li key={id}>
                    <button
                      onClick={() => {
                        set(slot.id, id);
                        setOpen(null);
                      }}
                    >
                      <GearIcon gear={EXERCISES[id]!.gear} />
                      <span>
                        {EXERCISES[id]!.name}
                        <small>{EXERCISES[id]!.muscles}</small>
                      </span>
                    </button>
                  </li>
                ))}
            </ul>
            <div class="row">
              {state.prefers.has(slot.id) && (
                <button
                  class="text"
                  onClick={() => {
                    set(slot.id, null);
                    setOpen(null);
                  }}
                >
                  Use the plan's choice
                </button>
              )}
              <button
                class="text danger"
                onClick={() => {
                  set(slot.id, LEAVE_OUT);
                  setOpen(null);
                }}
              >
                Leave this out
              </button>
            </div>
          </details>
          <HowTo exercise={target.exercise} />
        </Sheet>
      )}
    </main>
  );
}
