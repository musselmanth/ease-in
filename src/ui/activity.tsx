import { useState } from 'preact/hooks';
import { ACTIVITIES, ACTIVITY_LIST, activityName, EFFORTS } from '../plan/activities';
import { cardioPlan, cardioSteps, type CardioPlan } from '../plan/cardio';
import { BALANCE_NAME, balanceSteps, stretchSteps } from '../plan/stretches';
import type { ActivityId, Day, Effort } from '../plan/types';
import { latest, record, setTimer, showToast, useApp, type Timer } from '../store';
import { Segments, Sheet, Stepper } from './parts';
import { unlockSound } from './signals';

/** For logging anything other than lifting. */
export function LogActivity(props: {
  day: Day;
  activity?: ActivityId;
  onClose: () => void;
  onDone: (text: string) => void;
}) {
  const { state } = useApp();
  const [activity, setActivity] = useState<ActivityId>(props.activity ?? 'walk');
  const [minutes, setMinutes] = useState(ACTIVITIES[activity].minutes);
  const [effort, setEffort] = useState<Effort>(ACTIVITIES[activity].effort);
  const pick = (id: ActivityId) => {
    setActivity(id);
    setMinutes(ACTIVITIES[id].minutes);
    setEffort(ACTIVITIES[id].effort);
  };
  const heart = minutes * effort;
  return (
    <Sheet title="Add an activity" onClose={props.onClose}>
      <Segments
        legend="What did you do?"
        value={activity}
        onChange={pick}
        options={ACTIVITY_LIST.map((a) => ({ value: a.id, label: activityName(a.id, state.profile) }))}
      />
      <p class="label">For how long?</p>
      <Stepper
        label="minutes"
        value={minutes}
        text={`${minutes} min`}
        step={5}
        min={5}
        onChange={setMinutes}
      />
      <Segments legend="How hard was it?" value={effort} onChange={setEffort} options={EFFORTS} />
      <p class="muted">
        {heart ? `Adds ${heart} heart minutes.` : 'Good for you, but too gentle to add heart minutes.'}
      </p>
      <div class="actions">
        <button
          class="button"
          onClick={() => {
            record({ type: 'active', day: props.day, activity, minutes, effort });
            props.onDone('');
          }}
        >
          Add it
        </button>
      </div>
    </Sheet>
  );
}

/** Opens a guided timer. One that's paused comes first, so starting another never loses it. */
function begin(timer: Timer) {
  const open = latest().timer;
  if (!open) {
    unlockSound();
    setTimer(timer);
  } else if (open.title !== timer.title || open.day !== timer.day)
    showToast('Finish this one first', 'Or leave it, and then start the other.');
  location.hash = '#/timer';
}

export function startCardio(plan: CardioPlan, activity: ActivityId, title: string, day: Day) {
  begin({
    day,
    activity,
    title,
    steps: cardioSteps(plan),
    effort: plan.kind === 'intervals' ? 2 : 1,
    intervals: plan.kind === 'intervals' || undefined,
    elapsed: 0,
    runningSince: Date.now(),
  });
}

export function startBalance(day: Day) {
  begin({
    day,
    activity: 'stretch',
    title: 'Balance practice',
    name: BALANCE_NAME,
    steps: balanceSteps(),
    effort: 0,
    elapsed: 0,
  });
}

export function startStretch(day: Day, short = false) {
  begin({
    day,
    activity: 'stretch',
    title: 'Stretching',
    steps: stretchSteps(short),
    effort: 0,
    elapsed: 0,
  });
}

/** What to do on a day with something other than lifting. */
export function ActivityToday({ activity, onLog }: { activity: ActivityId; onLog: () => void }) {
  const { state, timer, today } = useApp();
  const name = activityName(activity, state.profile);
  if (timer)
    return (
      <div class="actions">
        <a class="button" href="#/timer">
          Continue {timer.title.toLowerCase()}
        </a>
      </div>
    );
  if (activity === 'stretch')
    return (
      <div class="actions">
        <button class="button" onClick={() => startStretch(today)}>
          Start stretching
        </button>
        <button class="button quiet" onClick={() => startStretch(today, true)}>
          Short version
        </button>
      </div>
    );
  if (!ACTIVITIES[activity].guided)
    return (
      <div class="actions">
        <button class="button" onClick={onLog}>
          I did it
        </button>
      </div>
    );
  const plan = cardioPlan(state, today, activity);
  const steady = cardioPlan(state, today, activity, true);
  const { rounds, hard, easy } = plan.interval;
  return (
    <>
      {plan.kind === 'intervals' ? (
        <p>
          <b>Intervals today, {plan.minutes} minutes.</b> {rounds} rounds of {hard}{' '}
          {hard === 1 ? 'minute' : 'minutes'} hard and {easy} easy. Once a week, this is the best thing you
          can do for your heart. The timer tells you when to switch.
        </p>
      ) : (
        <p>
          <b>{plan.minutes} minutes at a steady pace.</b> You should be able to talk, but not sing.
        </p>
      )}
      <div class="actions">
        <button class="button" onClick={() => startCardio(plan, activity, name, today)}>
          Start timer
        </button>
        <button class="button quiet" onClick={onLog}>
          I already did it
        </button>
      </div>
      {plan.kind === 'intervals' && (
        <button class="text" onClick={() => startCardio(steady, activity, name, today)}>
          Do {steady.minutes} steady minutes instead
        </button>
      )}
    </>
  );
}
