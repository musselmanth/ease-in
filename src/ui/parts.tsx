import type { ComponentChildren } from 'preact';
import { lazy, Suspense } from 'preact/compat';
import { useEffect, useRef, useState } from 'preact/hooks';
import { useHold } from './gestures';
import { latest } from '../store';
import { isHelp, isPerSide, unitOf, VIDEOS, videoSearch, type Exercise, type Gear } from '../plan/exercises';
import { heaviest, placeOn, repRange, unitsOf, type Target } from '../plan/progress';
import type { Feel } from '../plan/types';

/** A picture of the equipment to look for. The yellow part is what you hold or set. */
export function GearIcon({ gear }: { gear: Gear }) {
  return (
    <svg class="gear" viewBox="0 0 40 40" aria-hidden="true">
      {gear === 'stack' && (
        <>
          <path class="metal" d="M7 4h26v3H7zM19 7h2v5h-2z" />
          {[12, 17, 22, 27, 32].map((y) => (
            <rect key={y} class="metal" x="10" y={y} width="20" height="4" rx="1" />
          ))}
          <rect class="grip" x="26" y="22.5" width="11" height="3" rx="1.5" />
        </>
      )}
      {gear === 'dumbbell' && <Dumbbell y={14} />}
      {gear === 'dumbbells' && (
        <>
          <Dumbbell y={4} />
          <Dumbbell y={22} />
        </>
      )}
      {gear === 'barbell' && (
        <>
          <rect class="grip" x="1" y="18.5" width="38" height="3" rx="1.5" />
          <path class="metal" d="M7 9h4v22H7zM29 9h4v22h-4zM3.5 13h2.5v14H3.5zM34 13h2.5v14H34z" />
        </>
      )}
      {gear === 'kettlebell' && (
        <>
          <path class="grip-line" d="M14 17C12 5 28 5 26 17" />
          <circle class="metal" cx="20" cy="25" r="11" />
        </>
      )}
      {gear === 'bar' && (
        <>
          <path class="metal" d="M5 6h4v30H5zM31 6h4v30h-4z" />
          <rect class="grip" x="3" y="7" width="34" height="4" rx="2" />
        </>
      )}
      {gear === 'band' && (
        <>
          <path class="band-line" d="M8 11C2 22 12 34 20 34S38 22 32 11" />
          <rect class="grip" x="3" y="6" width="11" height="5" rx="2.5" />
          <rect class="grip" x="26" y="6" width="11" height="5" rx="2.5" />
        </>
      )}
      {gear === 'floor' && (
        <>
          <rect class="metal" x="3" y="25" width="34" height="5" rx="2.5" />
          <circle class="grip" cx="33" cy="27.5" r="4.5" />
        </>
      )}
    </svg>
  );
}

const Dumbbell = ({ y }: { y: number }) => (
  <g transform={`translate(0 ${y})`}>
    <rect class="grip" x="12" y="5" width="16" height="3.5" rx="1" />
    <rect class="metal" x="8" y="0" width="6" height="13.5" rx="2" />
    <rect class="metal" x="26" y="0" width="6" height="13.5" rx="2" />
    <path class="metal" d="M5 3h2.5v7.5H5zM32.5 3H35v7.5h-2.5z" />
  </g>
);

export const formatWeight = (exercise: Exercise, weight: number) =>
  exercise.load.kind !== 'weight'
    ? exercise.gear === 'band'
      ? 'Your band'
      : 'Bodyweight'
    : `${weight} ${unitsOf(latest().state.profile)}${exercise.load.each ? ' each' : exercise.load.help ? ' of help' : ''}`;

export function formatAim(exercise: Exercise, aim: number) {
  return `${aim} ${unitOf(exercise)}${isPerSide(exercise) ? ' per side' : ''}`;
}

type Numbers = Pick<Target, 'exercise' | 'why' | 'lastWeight' | 'aim' | 'weight'>;

export function whyText({ exercise, why, lastWeight, aim, weight }: Numbers): string {
  const weighted = exercise.load.kind === 'weight';
  if (why === 'light') return 'Lighter on purpose today. It should feel easy the whole way.';
  if (why === 'first')
    return weighted
      ? 'First time, so this is a light guess. Try a few reps and change it if it feels wrong.'
      : 'First time. Stop early if your form slips.';
  if (exercise.load.kind !== 'weight' && aim >= exercise.load.max && why !== 'up')
    return exercise.gear === 'band'
      ? "You've reached the top. Use a thicker band, or start with this one already a little stretched."
      : exercise.load.kind === 'seconds'
        ? "You've reached the top. To make it harder, squeeze everything as tight as you can."
        : "You've reached the top. To make it harder, take 4 seconds to lower and pause for 1 at the bottom.";
  if (isHelp(exercise) && lastWeight !== undefined && weight !== lastWeight) {
    const last = `${lastWeight} ${unitsOf(latest().state.profile)}`;
    if (why === 'up') return `Down from ${last} of help last time, so you lift more yourself. You earned it.`;
    if (why === 'break') return `More help than ${last}, since it's been a while.`;
    return `More help than ${last}, so you can get at least ${repRange(exercise)[0]} good reps.`;
  }
  if (why === 'up')
    return weighted
      ? `Up from ${lastWeight} ${unitsOf(latest().state.profile)} last time. You earned it.`
      : 'A little more than last time.';
  if (why === 'down')
    return `Down from ${lastWeight} ${unitsOf(latest().state.profile)}, so you can get at least ${repRange(exercise)[0]} good reps.`;
  if (why === 'break' && !weighted) return "A little less than last time, since it's been a while.";
  if (why === 'break')
    return `A bit lighter than ${lastWeight} ${unitsOf(latest().state.profile)}, since it's been a while. Add some if it feels easy.`;
  if (weighted && weight >= heaviest(exercise, placeOn(latest().state, latest().today)))
    return `Your heaviest dumbbell, for ${aim} reps. To make it harder, take 3 seconds to lower.`;
  if (weighted && aim > repRange(exercise)[1])
    return `Same weight, ${aim} reps. The next weight up is a big jump, so a few more reps come first.`;
  return weighted ? `Same weight as last time. Aim for ${aim} reps.` : 'Same as last time.';
}

// Loaded only when an exercise is opened. The service worker keeps it for offline use.
const Figure = lazy(() => import('../figures/figure'));

function Video({ exercise }: { exercise: Exercise }) {
  const [playing, setPlaying] = useState(false);
  const video = VIDEOS[exercise.id];
  if (!video)
    return (
      <a class="button quiet" href={videoSearch(exercise)} target="_blank" rel="noopener">
        Find a video on YouTube
      </a>
    );
  // Nothing loads from YouTube until it's asked for.
  if (!playing)
    return (
      <button type="button" class="button quiet" onClick={() => setPlaying(true)}>
        Watch a real one
        <small>Short video by {video.by}, on YouTube</small>
      </button>
    );
  return (
    <>
      <iframe
        class="video"
        src={`https://www.youtube-nocookie.com/embed/${video.id}?autoplay=1&playsinline=1&rel=0`}
        title={`${exercise.name} video by ${video.by}`}
        allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
        referrerpolicy="strict-origin-when-cross-origin"
        allowFullScreen
      />
      <a href={`https://www.youtube.com/watch?v=${video.id}`} target="_blank" rel="noopener">
        Open in YouTube
      </a>
    </>
  );
}

export const Animation = ({ exercise }: { exercise: Exercise }) => (
  <Suspense fallback={<div class="figure loading" />}>
    <Figure key={exercise.id} id={exercise.id} muscles={exercise.muscles} />
  </Suspense>
);

/** How to find it and do it. `words` leaves out the animation, for where it's already showing. */
export function HowTo({ exercise, words }: { exercise: Exercise; words?: boolean }) {
  return (
    <div class="how-to">
      {!words && <Animation exercise={exercise} />}
      <Video key={exercise.id} exercise={exercise} />
      <h3>Find it</h3>
      <p>{exercise.find}</p>
      <h3>Do it</h3>
      <ol>
        {exercise.steps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
      <h3>You should feel</h3>
      <p>{exercise.feel}</p>
      <h3>Watch out</h3>
      <p>{exercise.avoid}</p>
    </div>
  );
}

export function Sheet(props: { title: string; onClose: () => void; children: ComponentChildren }) {
  const ref = useRef<HTMLDialogElement>(null);
  const drag = useRef<number | null>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  /** Dragging the top down closes the sheet. */
  const pull = {
    onPointerDown: (e: PointerEvent) => {
      if ((e.target as Element).closest('button')) return;
      drag.current = e.clientY;
      (e.currentTarget as Element).setPointerCapture(e.pointerId);
    },
    onPointerMove: (e: PointerEvent) => {
      if (drag.current === null) return;
      ref.current!.style.transform = `translateY(${Math.max(0, e.clientY - drag.current)}px)`;
    },
    onPointerUp: (e: PointerEvent) => {
      if (drag.current === null) return;
      const far = e.clientY - drag.current;
      drag.current = null;
      if (far > 90) ref.current!.close();
      else ref.current!.style.transform = '';
    },
    onPointerCancel: () => {
      drag.current = null;
      ref.current!.style.transform = '';
    },
  };
  return (
    <dialog
      ref={ref}
      class="sheet"
      aria-label={props.title}
      onClose={props.onClose}
      onClick={(event) => event.target === ref.current && ref.current?.close()}
    >
      <div class="sheet-body">
        <header {...pull}>
          <h2>{props.title}</h2>
          <button type="button" class="text" onClick={() => ref.current?.close()}>
            Close
          </button>
        </header>
        {props.children}
      </div>
    </dialog>
  );
}

/** Tap or hold to change a number, or tap the number to type it. */
export function Stepper(props: {
  label: string;
  value: number;
  text: string;
  step: number;
  min: number;
  onChange: (value: number) => void;
}) {
  const [typing, setTyping] = useState(false);
  const change = (by: number) => props.onChange(Math.max(props.min, props.value + by));
  const less = useHold(() => change(-props.step));
  const more = useHold(() => change(props.step));
  const finish = (text: string) => {
    const value = Number(text);
    if (text && value >= 0 && value < 2000) props.onChange(Math.max(props.min, Math.round(value * 10) / 10));
    setTyping(false);
  };
  return (
    <div class="stepper" role="group" aria-label={props.label}>
      <button type="button" aria-label={`Less ${props.label}`} disabled={props.value <= props.min} {...less}>
        −
      </button>
      {typing ? (
        <input
          class="typing"
          inputMode="decimal"
          enterkeyhint="done"
          aria-label={props.label}
          defaultValue={String(props.value)}
          ref={(input) => {
            if (input && document.activeElement !== input) {
              input.focus();
              input.select();
            }
          }}
          onBlur={(e) => finish(e.currentTarget.value.trim())}
          onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
        />
      ) : (
        <button
          type="button"
          class="amount"
          aria-label={`${props.text}. Tap to type.`}
          onClick={() => setTyping(true)}
        >
          <output>{props.text}</output>
        </button>
      )}
      <button type="button" aria-label={`More ${props.label}`} {...more}>
        +
      </button>
    </div>
  );
}

export const feelQuestion = (weighted: boolean) =>
  weighted ? 'How many more reps could you have done?' : 'How did that feel?';
export const feelOptions = (weighted: boolean): { value: Feel; label: string; hint: string }[] => [
  { value: 'easy', label: 'Easy', hint: weighted ? '4 or more' : 'Plenty left' },
  { value: 'good', label: 'Good', hint: weighted ? '1 to 3' : 'A little left' },
  { value: 'hard', label: 'Hard', hint: weighted ? 'None' : 'Nothing left' },
];

export function Choice<T extends string>(props: {
  legend: string;
  value: T | undefined;
  options: { value: T; label: string; hint?: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <fieldset class="choice">
      <legend>{props.legend}</legend>
      {props.options.map((option) => (
        <label key={option.value}>
          <input
            type="radio"
            name={props.legend}
            checked={props.value === option.value}
            onChange={() => props.onChange(option.value)}
          />
          <span>
            {option.label}
            {option.hint && <small>{option.hint}</small>}
          </span>
        </label>
      ))}
    </fieldset>
  );
}

/** A row of buttons for picking one short option. */
export function Segments<T extends string | number>(props: {
  legend: string;
  /** Needed when the same question is on the screen more than once. */
  name?: string;
  hint?: string;
  value: T;
  options: { value: T; label: string; hint?: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <fieldset class={`segments ${props.options.length > 3 ? 'wrap' : ''}`}>
      <legend>{props.legend}</legend>
      {props.hint && <p class="muted">{props.hint}</p>}
      <div>
        {props.options.map((option) => (
          <label key={option.value}>
            <input
              type="radio"
              name={props.name ?? props.legend}
              checked={props.value === option.value}
              onChange={() => props.onChange(option.value)}
            />
            <span>
              {option.label}
              {option.hint && <small>{option.hint}</small>}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** One line of a menu: a title, a short explanation, and an optional current value. */
export const MenuItem = (props: { label: string; hint?: string; value?: string; onClick: () => void }) => (
  <li>
    <button type="button" onClick={props.onClick}>
      <span>
        {props.label}
        {props.hint && <small>{props.hint}</small>}
      </span>
      {props.value && <span class="value">{props.value}</span>}
    </button>
  </li>
);
