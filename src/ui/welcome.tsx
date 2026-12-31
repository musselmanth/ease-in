import { lazy, Suspense } from 'preact/compat';
import { useEffect, useState } from 'preact/hooks';
import { Mark } from './brand';

const SignIn = lazy(() => import('./account').then((m) => ({ default: m.SignIn })));
const Figure = lazy(() => import('../figures/figure'));

/** A gym machine, something for home, and a stretch, to show the range. */
const SHOW = ['leg-press', 'push-up', 'goblet-squat', 'stretch-hip-flexor'];

export function WelcomeScreen({ onStart }: { onStart: () => void }) {
  const [index, setIndex] = useState(0);
  const [returning, setReturning] = useState(false);
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = setInterval(() => setIndex((i) => (i + 1) % SHOW.length), 5600);
    return () => clearInterval(timer);
  }, []);
  return (
    <main class="welcome">
      <div class="welcome-show" aria-hidden="true">
        <Suspense fallback={<div class="figure loading" />}>
          <Figure key={SHOW[index]} id={SHOW[index]!} bare />
        </Suspense>
      </div>
      <section>
        <p class="wordmark">
          <Mark class="rising" /> Ease In
        </p>
        <h1>A workout plan that fits your life</h1>
        <p>
          See what to do, how to do it, and how much to lift. When your week changes, the plan changes with
          it.
        </p>
        <button class="button bright" onClick={onStart}>
          Build my plan
        </button>
        <p class="fine">Takes about a minute. No account needed.</p>
        <button class="text" onClick={() => setReturning(true)}>
          I already have a plan
        </button>
      </section>
      {returning && (
        <Suspense fallback={null}>
          <SignIn onClose={() => setReturning(false)} />
        </Suspense>
      )}
    </main>
  );
}
