import { workoutName, workoutShort } from '../plan/styles';
import { useEffect, useState } from 'preact/hooks';
import { ACTIVITIES, activityName } from '../plan/activities';
import { heartGoal, weekHeartMinutes } from '../plan/cardio';
import { coachNote } from '../plan/coach';
import { addDays, formatDay, weekday } from '../plan/dates';
import { planDays, weekStart, type PlanDay } from '../plan/engine';
import {
  cardioFor,
  differences,
  placeOn,
  unitsOf,
  workoutMinutes,
  workoutTargets,
  type Difference,
  type Target,
} from '../plan/progress';
import type { Profile } from '../plan/types';
import { isHelp } from '../plan/exercises';
import { fromPounds } from '../plan/units';
import { streak, weekSummary } from '../plan/rewards';
import { record, setSettings, setTour, useApp } from '../store';
import { ActivityToday, LogActivity, startBalance, startStretch } from './activity';
import { ChangePlans, endBreak, inText } from './change-plans';
import { Info } from './info';
import { InstallCard } from './install';
import { formatAim, formatWeight, GearIcon, HowTo, Sheet, whyText } from './parts';
import { PlacePicker } from './place';
import { saveSession, startSession } from './session';

export function TodayScreen() {
  const { state, session, timer, today } = useApp();
  const [open, setOpen] = useState<Target | null>(null);
  const [changing, setChanging] = useState(false);
  // The home screen icon's "Add activity" shortcut opens straight to it.
  const [logging, setLogging] = useState(() => location.hash === '#/add');
  const [message, setMessage] = useState('');

  const profile = state.profile!;
  const days = planDays(state, today, addDays(today, 60));
  const index = days.findIndex((d) => d.day === today);
  const now = days[index]!;
  const nextLift = days.slice(index + 1).find((d) => d.type === 'lift' && d.status === 'planned');
  const liftToday = now.type === 'lift' && now.status === 'planned';
  const shown = liftToday ? now : nextLift;
  const targets = shown ? workoutTargets(shown.workout!, shown.phase, state, shown.day) : [];
  const different = shown && differences(targets, shown.workout!, state, shown.day);
  const cardio = shown && cardioFor(shown.workout!, shown.phase, placeOn(state, shown.day));
  const minutes = cardio ? workoutMinutes(targets, cardio.minutes) : 0;
  const lifted = now.type === 'lift' && now.status === 'done';
  const activity = now.type !== 'lift' && now.type !== 'rest' ? now.type : null;
  const extras = [
    ...state.done.filter((e) => e.extra && e.day === today).map((e) => e.extra!),
    ...state.active.filter((e) => e.name && e.day === today).map((e) => e.name!),
  ];
  const note = session ? null : coachNote(state, now, today);
  const start = () => startSession(shown!.workout!, shown!.phase, state, today);
  useEffect(() => {
    if (logging && location.hash === '#/add') history.replaceState(null, '', '#/');
  }, []);
  const finish = (text: string) => {
    setChanging(false);
    setLogging(false);
    setMessage(text);
  };

  return (
    <>
      {profile.name && (
        <p class="hello">
          {greeting(new Date().getHours())}, {profile.name}
        </p>
      )}
      <WeekStrip days={days.slice(index, index + 7)} today={today} profile={profile} />

      {timer && (
        <a class="resume-bar" href="#/timer">
          <span>
            {timer.day === today
              ? `${timer.title} ${timer.runningSince ? 'in progress' : 'paused'}`
              : `Your ${timer.title.toLowerCase()} isn't saved yet`}
          </span>
          <b>{timer.day === today ? 'Continue' : 'Finish up'}</b>
        </a>
      )}

      {!session && <Recap />}

      {session ? (
        <section>
          <h1>{session.extra ?? workoutName(session.workout)} in progress</h1>
          {session.day !== today && <p>You started it {inText(session.day, today)}.</p>}
          <div class="actions">
            {session.day === today ? (
              <a class="button" href="#/workout">
                Continue workout
              </a>
            ) : (
              <>
                <button class="button" onClick={() => saveSession(session, 0)}>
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
          <div data-tour="today">
            <Heading
              now={now}
              minutes={minutes}
              profile={profile}
              back={now.pausedFrom && inText(addDays(state.pauses.get(now.pausedFrom)!, 1), today)}
            />
            {message && (
              <p class="moved" role="status">
                {message}
              </p>
            )}
            {note && (
              <div class="coach">
                <p>{note.text}</p>
                {note.changeWeek && (
                  <button class="text" onClick={() => (location.hash = '#/settings/week')}>
                    Change your days
                  </button>
                )}
                {note.balance && (
                  <button class="text" onClick={() => startBalance(today)}>
                    Start balance practice
                  </button>
                )}
                {note.offer && (
                  <button
                    class="text"
                    onClick={() => startSession(now.workout!, now.phase, state, today, note.offer)}
                  >
                    {note.offer === 'light' ? 'Go lighter today' : 'Start the short version'}
                  </button>
                )}
              </div>
            )}
            {activity && now.status === 'planned' && (
              <ActivityToday activity={activity} onLog={() => setLogging(true)} />
            )}
            <Actions
              now={now}
              today={today}
              onStart={start}
              onChange={() => setChanging(true)}
              onUndo={() => {
                record({ type: 'skip', day: today, skipped: false });
                setMessage('');
              }}
            />
            {lifted && (
              <button class="button quiet" onClick={() => startStretch(today, true)}>
                Stretch for 4 minutes
              </button>
            )}
          </div>
        </>
      )}

      {liftToday && !session && cardio && (
        <section>
          <PlacePicker />
          <Changed different={different} first={!state.done.length} />
          <TargetList targets={targets} different={different} onOpen={setOpen} />
          {cardio.minutes > 0 && (
            <p class="muted">
              Then {cardio.minutes} minutes of cardio. {cardio.how}
            </p>
          )}
          <PlanLink d={shown!} from="today" />
        </section>
      )}

      {!liftToday && !session && now.status !== 'paused' && (
        <a class="extra-link" href="#/workouts">
          <span>
            {extras.length ? `Also done: ${extras.join(', ')}` : 'Want to do something extra?'}
            <small>
              {extras.length
                ? "It's in your calendar. There's more in the library whenever you want it."
                : 'Pick a short workout or a circuit from the library. Your plan stays the same.'}
            </small>
          </span>
        </a>
      )}
      <InstallCard />
      <Offer />
      {now.status !== 'paused' && <HeartRow onAdd={() => setLogging(true)} />}

      {!liftToday && shown && cardio && !session && now.status !== 'paused' && (
        <section>
          <h2>
            Next: {workoutName(shown.workout!)}, {inText(shown.day, today)}
          </h2>
          <p class="muted">About {minutes} minutes. Tap an exercise to see how it's done before you go.</p>
          <PlacePicker />
          <Changed different={different} first={!state.done.length} />
          <TargetList targets={targets} different={different} onOpen={setOpen} />
          <PlanLink d={shown} from="today" />
          {!lifted && (
            <button class="button quiet" onClick={start}>
              Do this workout today
            </button>
          )}
        </section>
      )}

      {logging && (
        <LogActivity
          day={today}
          activity={activity ?? undefined}
          onClose={() => setLogging(false)}
          onDone={finish}
        />
      )}
      {changing && <ChangePlans d={now} onClose={() => setChanging(false)} onDone={finish} />}
      {open && <TargetSheet target={open} onClose={() => setOpen(null)} />}
    </>
  );
}

const greeting = (hour: number) =>
  hour >= 4 && hour < 12 ? 'Good morning' : hour >= 12 && hour < 17 ? 'Good afternoon' : 'Good evening';

function Heading(props: { now: PlanDay; minutes: number; profile: Profile; back?: string }) {
  const { now, minutes, profile, back } = props;
  const say = (title: string, text: string) => (
    <>
      <h1>{title}</h1>
      <p>{text}</p>
    </>
  );
  if (now.status === 'paused')
    return say(
      'On a break',
      `Your plan picks up again ${back}. After a long break, weights start a little lighter.`,
    );
  if (now.type === 'lift') {
    if (now.status === 'done')
      return say(
        `${workoutName(now.workout!)} done`,
        "That's your lifting for today. Eat well, sleep well, and let it work.",
      );
    if (now.status === 'skipped') return say('Not today', 'No problem. Your calendar has been rearranged.');
    const lead = now.moved ? 'Moved from another day. ' : profile.perWeek ? 'Ready whenever you are. ' : '';
    return say(
      workoutName(now.workout!),
      `${lead}About ${minutes} minutes. Tap an exercise to see how it's done.`,
    );
  }
  if (now.type === 'rest')
    return say('Rest day', 'Nothing you have to do today. This is when your muscles recover and grow.');
  const name = activityName(now.type, profile);
  if (now.status === 'done') return say(`${name} done`, 'Nice. That all adds up.');
  if (now.status === 'skipped') return say(`${name} skipped`, 'No problem. Tomorrow is a new day.');
  return say(name, ACTIVITIES[now.type].note);
}

function Actions(props: {
  now: PlanDay;
  today: string;
  onStart: () => void;
  onChange: () => void;
  onUndo: () => void;
}) {
  const { now, today, onStart, onChange, onUndo } = props;
  if (now.status === 'paused')
    return (
      <div class="actions">
        <button class="button" onClick={() => endBreak(now.pausedFrom!, today)}>
          I'm back
        </button>
        <button class="button quiet" onClick={onChange}>
          I need longer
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
  if (now.status === 'done') return null;
  if (now.type === 'lift')
    return (
      <div class="actions">
        <button class="button" onClick={onStart}>
          Start workout
        </button>
        <button class="button quiet" data-tour="change" onClick={onChange}>
          Change plans
        </button>
      </div>
    );
  return (
    <button class="text" data-tour="change" onClick={onChange}>
      Change plans
    </button>
  );
}

/** Last week in a few numbers, shown at the start of a new one until it's closed. */
function Recap() {
  const { state, settings, today } = useApp();
  const last = addDays(weekStart(today), -7);
  const week = weekSummary(state, last);
  // By the middle of the week, it's old news.
  if (weekday(today) > 2 || settings.recapSeen === last || (!week.workouts && !week.activities)) return null;
  const weeks = streak(state, today);
  const units = unitsOf(state.profile);
  const count = (n: number, one: string, many = `${one}s`) =>
    `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`;
  const lines = [
    week.workouts && count(week.workouts, 'workout'),
    week.activities && count(week.activities, 'activity', 'activities'),
    week.heart && count(week.heart, 'heart minute'),
    week.bests && count(week.bests, 'personal best'),
    week.pounds && `${Math.round(fromPounds(week.pounds, units)).toLocaleString('en-US')} ${units} lifted`,
  ].filter(Boolean);
  return (
    <section class="recap">
      <h2>{weeks > 1 ? `${weeks} weeks in a row` : 'Your last week'}</h2>
      <p>Last week: {lines.join(', ')}.</p>
      <button class="text" onClick={() => setSettings({ ...settings, recapSeen: last })}>
        On to the next one
      </button>
    </section>
  );
}

/** One gentle suggestion at a time, once it's worth something, and never again after an answer. */
function Offer() {
  const { state, settings, account, session } = useApp();
  if (session) return null;
  if (!settings.toured)
    return (
      <aside class="offer">
        <b>Take a quick look around</b>
        <p>A short tour of what everything is for. You can replay it from Settings.</p>
        <div class="row">
          <button class="button small" onClick={() => setTour(0)}>
            Show me
          </button>
          <button class="text" onClick={() => setSettings({ ...settings, toured: true })}>
            Not now
          </button>
        </div>
      </aside>
    );
  if (!state.profile!.name && !settings.askedName) return <AskName />;
  if (!state.done.length) return null;
  const canNotify = 'Notification' in window && Notification.permission === 'default';
  const offer =
    !settings.askedNotify && canNotify
      ? {
          title: 'Want a reminder next time?',
          text: "A heads-up on workout days, with what's planned.",
          go: '#/settings/reminders',
          seen: { askedNotify: true },
        }
      : !settings.askedSave && !account?.kept && state.done.length >= 3
        ? {
            title: 'Keep your progress safe',
            text: `You have ${state.done.length} workouts now. Save them with a fingerprint, and they'll be there on your next phone too.`,
            go: '#/settings/saved',
            seen: { askedSave: true },
          }
        : null;
  if (!offer) return null;
  const answer = () => setSettings({ ...settings, ...offer.seen });
  return (
    <aside class="offer">
      <b>{offer.title}</b>
      <p>{offer.text}</p>
      <div class="row">
        <a class="button small" href={offer.go} onClick={answer}>
          Set it up
        </a>
        <button class="text" onClick={answer}>
          Not now
        </button>
      </div>
    </aside>
  );
}

/** For plans made before the app asked for a name. */
function AskName() {
  const { state, settings, today } = useApp();
  const [name, setName] = useState('');
  return (
    <form
      class="offer"
      onSubmit={(e) => {
        e.preventDefault();
        if (name.trim())
          record({ type: 'profile', day: today, profile: { ...state.profile!, name: name.trim() } });
      }}
    >
      <label class="field">
        What's your first name?
        <input
          autocomplete="given-name"
          autocapitalize="words"
          maxLength={30}
          value={name}
          onInput={(e) => setName(e.currentTarget.value)}
        />
      </label>
      <p>Just so the app can say hello. You can change it in Settings.</p>
      <div class="row">
        <button class="button small" disabled={!name.trim()}>
          Save
        </button>
        <button type="button" class="text" onClick={() => setSettings({ ...settings, askedName: true })}>
          Skip
        </button>
      </div>
    </form>
  );
}

/** This week's heart minutes, and the way to add more. */
function HeartRow({ onAdd }: { onAdd: () => void }) {
  const { state, today } = useApp();
  const goal = heartGoal(state, today);
  const done = weekHeartMinutes(state, today);
  return (
    <section class="heart">
      <div class="heart-text">
        <b>
          {done} of {goal}
        </b>{' '}
        {done >= goal ? 'done!' : 'this week'}
        <br />
        <span class="together">
          heart minutes
          <Info about="heart" />
        </span>
      </div>
      <button class="button quiet small" onClick={onAdd}>
        Add activity
      </button>
      <progress value={Math.min(done, goal)} max={goal} aria-label="Heart minutes this week" />
    </section>
  );
}

/** One planned exercise up close. A guess has no reason to give for its numbers yet. */
export function TargetSheet(props: { target: Target; guess?: boolean; onClose: () => void }) {
  const { target, guess, onClose } = props;
  return (
    <Sheet title={target.exercise.name} onClose={onClose}>
      <p class="big-weight">{formatWeight(target.exercise, target.weight)}</p>
      <p>
        {target.sets} sets of {formatAim(target.exercise, target.aim)}.{' '}
        {guess ? 'This may change before then.' : whyText(target)}
      </p>
      <HowTo exercise={target.exercise} />
    </Sheet>
  );
}

/** Where to see how the plan changes over time, and to change it. */
export const PlanLink = ({ d, from = '' }: { d: PlanDay; from?: 'today' | '' }) => (
  <a class="extra-link" href={`#/routine/${d.workout}/${d.day}${from && `/${from}`}`}>
    <span>
      Change an exercise
      <small>And see how your plan changes over time</small>
    </span>
  </a>
);

/** What's different since the last workout like this one, in a sentence. */
export function Changed({ different, first }: { different?: Map<string, Difference>; first?: boolean }) {
  if (first)
    return (
      <p class="changed">These are starting points. After every workout, your plan adjusts to how it went.</p>
    );
  const count = (...kinds: Difference[]) =>
    [...(different?.values() ?? [])].filter((d) => kinds.includes(d)).length;
  const [fresh, up, down, more] = [count('new', 'back'), count('up'), count('down'), count('more')];
  const weights = (n: number) => (n === 1 ? '1 weight goes' : `${n} weights go`);
  const parts = [
    up && `${weights(up)} up`,
    down && `${up ? `${down} ${down === 1 ? 'goes' : 'go'}` : weights(down)} down`,
    more && `${more} ${more === 1 ? 'exercise asks' : 'exercises ask'} for a little more`,
    fresh && `${fresh} ${fresh === 1 ? 'exercise is' : 'exercises are'} different`,
  ].filter(Boolean);
  return parts.length ? <p class="changed">Since last time, {listed(parts as string[])}.</p> : null;
}
const listed = (parts: string[]) =>
  parts.length < 2 ? parts[0] : `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}`;

export function TargetList(props: {
  targets: Target[];
  different?: Map<string, Difference>;
  onOpen: (target: Target) => void;
}) {
  const { state } = useApp();
  return (
    <ul class="targets">
      {props.targets.map((target) => {
        const { exercise, sets, aim, weight, lastWeight, lastAim } = target;
        const change = props.different?.get(exercise.id);
        const by = weight - (lastWeight ?? weight);
        const help = isHelp(exercise);
        return (
          <li key={exercise.id}>
            <button onClick={() => props.onOpen(target)}>
              <GearIcon gear={exercise.gear} />
              <span>
                {exercise.name}
                <small>
                  {change === 'new' && <b class="fresh">New. </b>}
                  {change === 'back' && <b class="fresh">Back again. </b>}
                  {sets} sets of {formatAim(exercise, aim)}
                  {change === 'more' && !help && <b class="fresh">, up from {lastAim}</b>}
                </small>
              </span>
              {exercise.load.kind === 'weight' && (
                <strong>
                  {formatWeight(exercise, weight)}
                  {help && !!by && (
                    <small class={by < 0 ? 'up' : ''}>
                      {Math.abs(by)} {unitsOf(state.profile)} {by < 0 ? 'less' : 'more'}
                    </small>
                  )}
                  {!help && (change === 'up' || change === 'down') && (
                    <small class={change}>
                      {change} {Math.round(Math.abs(by) * 10) / 10} {unitsOf(state.profile)}
                    </small>
                  )}
                </strong>
              )}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/** Short enough for a narrow calendar cell. */
export function dayLabel(d: PlanDay, profile: Profile): string {
  if (d.status === 'paused') return 'Break';
  if (d.type === 'lift') return workoutShort(d.workout!);
  if (d.type === 'rest') return 'Rest';
  if (d.type === 'stretch') return 'Stretch';
  const name = activityName(d.type, profile);
  return name.length > 7 ? ACTIVITIES[d.type].name : name;
}

function WeekStrip({ days, today, profile }: { days: PlanDay[]; today: string; profile: Profile }) {
  return (
    <ol class="strip" aria-label="The next 7 days">
      {days.map((d) => (
        <li
          key={d.day}
          class={`${d.type === 'lift' || d.type === 'rest' ? d.type : 'other'} ${d.workout ? 'named' : ''} ${d.status}`}
          aria-current={d.day === today ? 'date' : undefined}
        >
          <a href={`#/calendar/${d.day}`}>
            <span>{d.day === today ? 'Today' : formatDay(d.day, { weekday: 'short' })}</span>
            <b
              aria-label={`${d.type === 'lift' ? workoutName(d.workout!) : dayLabel(d, profile)}${d.status === 'planned' ? '' : `, ${d.status}`}`}
            >
              {dayLabel(d, profile)}
            </b>
          </a>
        </li>
      ))}
    </ol>
  );
}
