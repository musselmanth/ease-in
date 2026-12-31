import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { setTour, useApp } from '../store';

interface Stop {
  route: string;
  /** What to point at. A stop is skipped when it isn't on the screen, such as a button only for workout days. */
  target: string;
  title: string;
  text: string;
}

const STOPS: Stop[] = [
  {
    route: '',
    target: '.strip',
    title: 'Your next seven days',
    text: 'Your plan lays out the week. Tap any day to see what it holds.',
  },
  {
    route: '',
    target: '[data-tour="today"]',
    title: 'Today is all you need',
    text: "Open the app and this tells you what to do. On workout days, tap Start and it walks you through every set. On rest days, there's nothing you have to do.",
  },
  {
    route: '',
    target: '[data-tour="change"]',
    title: 'When life gets in the way',
    text: 'Short on time, tired or busy? Change plans shortens, moves or skips it, and the calendar sorts itself out.',
  },
  {
    route: '',
    target: '.place',
    title: 'Not at your usual gym?',
    text: "Say where you are, and you'll get exercises you can do there.",
  },
  {
    route: 'calendar',
    target: '.swipe',
    title: 'Look ahead',
    text: 'Tap a day to see its exercises, move it, or add something you did. Nothing here is fixed. It all adjusts after each workout.',
  },
  {
    route: 'workouts',
    target: '[data-tour="library"]',
    title: 'The library is for extras',
    text: "Your planned workouts are always on Today. Come here only when you feel like something else, like a quick core workout or a circuit. It won't change your plan.",
  },
  {
    route: 'progress',
    target: '[data-tour="progress"]',
    title: "See how far you've come",
    text: 'Your week, your badges, and every exercise as you get stronger.',
  },
  {
    route: 'settings',
    target: '[data-tour="replay"]',
    title: 'Make it yours',
    text: 'Change your days, equipment or reminders in Settings. You can take this tour again from here, and the small "i" buttons explain things as you go.',
  },
];

interface Box {
  top: number;
  left: number;
  width: number;
  height: number;
}

/** Points at real parts of the app, one at a time. */
export default function Tour() {
  const { tour } = useApp();
  const [box, setBox] = useState<Box | null>(null);
  const forward = useRef(true);
  const card = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState(0);
  useLayoutEffect(() => setHeight(card.current?.offsetHeight ?? 0));
  const index = tour ?? 0;
  const stop = STOPS[index]!;

  const end = () => {
    setTour(null);
    location.hash = '#/';
  };
  const go = (to: number) => {
    forward.current = to > index;
    if (to < 0) return;
    if (to >= STOPS.length) return end();
    setBox(null);
    setTour(to);
  };

  useEffect(() => {
    const want = `#/${stop.route}`;
    if (location.hash !== want && !(want === '#/' && !location.hash)) location.hash = want;
    let frame = 0;
    let tries = 0;
    let watched: Element | null = null;
    const measure = () => {
      if (!watched) return;
      const r = watched.getBoundingClientRect();
      setBox({ top: r.top, left: r.left, width: r.width, height: r.height });
    };
    const look = () => {
      const found = document.querySelector(stop.target);
      if (!found) {
        // Screens can take a moment to load. After that, it isn't here today, so move along.
        if (++tries < 90) frame = requestAnimationFrame(look);
        else go(index + (forward.current || index === 0 ? 1 : -1));
        return;
      }
      watched = found;
      // On a sideways phone, everything goes to the top, to leave room for the words underneath.
      const top = found.getBoundingClientRect().height > innerHeight * 0.45 || innerHeight < 500;
      found.scrollIntoView({ block: top ? 'start' : 'center' });
      if (top) scrollBy(0, -24);
      measure();
      card.current?.focus({ preventScroll: true });
    };
    frame = requestAnimationFrame(look);
    addEventListener('resize', measure);
    addEventListener('scroll', measure);
    return () => {
      cancelAnimationFrame(frame);
      removeEventListener('resize', measure);
      removeEventListener('scroll', measure);
    };
  }, [index]);

  useEffect(() => {
    // The page underneath is only to look at until the tour is over.
    const others = [...document.querySelectorAll<HTMLElement>('main, .tabs')];
    others.forEach((el) => (el.inert = true));
    return () => others.forEach((el) => (el.inert = false));
  }, [index, box]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && end();
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, []);

  const pad = 8;
  // The card goes on the side with more room. Anything very tall is cut off, to leave space for the words.
  const bottom = box ? box.top + box.height : 0;
  const below = !box || innerHeight - bottom >= box.top || box.height > innerHeight * 0.45;
  const visibleEnd = below ? Math.min(bottom, innerHeight * 0.55) : bottom;
  // On a small screen, the card stays fully visible even if it covers part of what it's about.
  const edge = Math.min(
    (below ? visibleEnd : innerHeight - (box?.top ?? 0)) + pad + 12,
    innerHeight - height - 12,
  );
  return (
    <div class="tour">
      {box && (
        <div
          class="tour-hole"
          style={{
            top: `${box.top - pad}px`,
            left: `${box.left - pad}px`,
            width: `${box.width + pad * 2}px`,
            height: `${visibleEnd - box.top + pad * 2}px`,
          }}
        />
      )}
      <div
        ref={card}
        class="tour-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="tour-title"
        tabIndex={-1}
        style={box ? { [below ? 'top' : 'bottom']: `${Math.max(12, edge)}px` } : { visibility: 'hidden' }}
      >
        <h2 id="tour-title">{stop.title}</h2>
        <p>{stop.text}</p>
        <div class="tour-buttons">
          <span aria-label={`Step ${index + 1} of ${STOPS.length}`}>
            {STOPS.map((_, i) => (
              <i key={i} class={i === index ? 'here' : ''} />
            ))}
          </span>
          {index < STOPS.length - 1 && (
            <button class="text" onClick={end}>
              Skip
            </button>
          )}
          <button class="button small" onClick={() => go(index + 1)}>
            {index === STOPS.length - 1 ? 'Done' : 'Next'}
          </button>
        </div>
      </div>
    </div>
  );
}
