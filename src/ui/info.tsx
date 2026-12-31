import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import { Sheet } from './parts';

/** What each feature is and when to use it. Kept in one place so the wording stays consistent. */
const TOPICS = {
  library: {
    title: 'The library',
    text: [
      'You never have to come here. Your plan picks your workouts and puts them on Today.',
      "The library is for when you want something different. Do a quick core workout on a rest day, a circuit when you're short on time, or a workout of your own.",
      "Anything you do here counts toward your progress, but it doesn't change your plan. Your next planned workout is still the same one.",
    ],
  },
  circuits: {
    title: 'Circuits',
    text: [
      'A circuit is a list of moves you do one after another with short rests. A timer tells you when to switch and shows each move.',
      "It gets your heart going more than regular lifting, so it adds heart minutes. It's a good pick when you have 7 to 20 minutes.",
    ],
  },
  own: {
    title: 'Your own workouts',
    text: [
      'Put together any exercises you like and save them under a name. The app still picks the weights and keeps track of them.',
      'To change an exercise in your regular plan instead, tap its day in the calendar, then Change an exercise.',
    ],
  },
  heart: {
    title: 'Heart minutes',
    text: [
      'Lifting builds muscle. Heart minutes keep your heart and lungs in shape. Anything that gets you breathing harder counts: a brisk walk, a bike ride, a class, or the cardio after a workout.',
      'If you can talk but not sing, each minute counts once. If you can only say a few words, each minute counts twice.',
      'Health guidelines suggest 150 a week. Yours starts at 60 and builds as you go, so your body has time to get used to it. After time away, it eases off.',
    ],
  },
  streak: {
    title: 'Weeks in a row',
    text: [
      'A week counts when you do at least one workout or activity. One is enough.',
      "This week can't break it until it's over, and a break you planned doesn't break it at all.",
    ],
  },
  muscles: {
    title: 'Muscles this week',
    text: [
      'A set is one round of an exercise, like 10 leg presses in a row. This shows how many hard sets each muscle gets this week.',
      'A muscle that only helps counts as half. Your triceps help in a chest press, for example.',
      'Your glutes are your butt. Hamstrings are the backs of your thighs. Biceps and triceps are the fronts and backs of your upper arms. Core is your whole middle.',
      "You don't have to manage this. Your plan spreads the work out for you. Around 10 is plenty.",
    ],
  },
  stronger: {
    title: 'Getting stronger',
    text: [
      'Every exercise you have done, with the weight or reps you are up to now. Tap one to see each time you did it.',
      'It will not go up every time. That is normal, especially after a bad night of sleep.',
    ],
  },
  badges: {
    title: 'Badges',
    text: [
      'Badges are for showing up, getting stronger, looking after your heart, and resting when you need it. Tap one to see what it takes.',
      'Once you earn one, you keep it.',
    ],
  },
  effort: {
    title: 'How hard was it?',
    text: [
      'Guess how many more reps you could have done with good form after your last set. This is how the app picks your next weight.',
      'Aim for Good, which means stopping with 1 to 3 left. You get nearly all the benefit without wearing yourself out.',
      'Easy moves you up sooner. Hard keeps the weight where it is until it feels better.',
    ],
  },
  pairs: {
    title: 'Back and forth',
    text: [
      'You do a set of one exercise, then a set of the other, then rest. One set of muscles rests while the other works, so the workout is shorter.',
      'If someone takes the other machine, tap Skip exercise and come back with the Back button.',
    ],
  },
  bar: {
    title: 'Loading the bar',
    text: [
      'The weight shown is everything together: the bar plus the plates on both sides. Put the plates listed here on each side.',
      'A standard bar is 45 lb or 20 kg. Some gyms also have lighter ones, often with the weight stamped on the end.',
    ],
  },
} as const;

export type Topic = keyof typeof TOPICS;

/** A small "i" that explains something in a pop-up. */
export function Info({ about }: { about: Topic }) {
  const [open, setOpen] = useState(false);
  const { title, text } = TOPICS[about];
  return (
    <>
      <button type="button" class="info" aria-label={`About: ${title}`} onClick={() => setOpen(true)}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="12" cy="12" r="9.5" />
          <path d="M12 11v5.5M12 7.5v.1" />
        </svg>
      </button>
      {open && (
        <Sheet title={title} onClose={() => setOpen(false)}>
          {text.map((line) => (
            <p key={line}>{line}</p>
          ))}
          <div class="actions">
            <button type="button" class="button" onClick={() => setOpen(false)}>
              Got it
            </button>
          </div>
        </Sheet>
      )}
    </>
  );
}

/** A heading with its explanation beside it. */
export const Titled = ({ about, children }: { about: Topic; children: ComponentChildren }) => (
  <div class="titled">
    {children}
    <Info about={about} />
  </div>
);
