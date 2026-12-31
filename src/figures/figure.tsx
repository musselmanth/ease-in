import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { Showing } from './3d/show';
import type { Scene } from './scene';
import { SCENES } from './scenes';

const smooth = (t: number) => t * t * (3 - 2 * t);

export function frameAt(scene: Scene, seconds: number) {
  let t = seconds % scene.phases.reduce((sum, phase) => sum + phase.seconds, 0);
  let before = scene.phases.at(-1)!;
  for (const phase of scene.phases) {
    if (t < phase.seconds) {
      const position = phase.from + (phase.to - phase.from) * smooth(t / phase.seconds);
      // Ease between effort levels instead of flashing.
      const effort = before.effort + (phase.effort - before.effort) * Math.min(1, t / 0.35);
      return { label: phase.label, position, effort };
    }
    t -= phase.seconds;
    before = phase;
  }
  return { label: before.label, position: before.to, effort: before.effort };
}

export default function Figure(props: {
  id: string;
  muscles?: string;
  stretching?: boolean;
  /** Only the drawing, without a caption or controls. */
  bare?: boolean;
}) {
  const scene = SCENES[props.id];
  return scene ? <Animation {...props} scene={scene} /> : null;
}

/** The 3D version, once it has loaded. Null means the flat drawing shows instead. */
function use3D(id: string, scene: Scene) {
  const host = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<'loading' | 'flat' | '3d'>('loading');
  const showing = useRef<Showing | null>(null);
  useEffect(() => {
    let open = true;
    // Don't leave a blank space for long on a slow connection.
    const patience = setTimeout(() => setState((now) => (now === 'loading' ? 'flat' : now)), 1500);
    import('./3d/show')
      .then(({ show }) => show(id, scene, host.current!, (mine) => open && setState(mine ? '3d' : 'flat')))
      .then((it) => {
        if (!open) return;
        showing.current = it;
        setState('3d');
      })
      .catch((error) => {
        console.info('Showing the flat drawing', error);
        if (open) setState('flat');
      });
    return () => {
      open = false;
      clearTimeout(patience);
      showing.current?.close();
    };
  }, [id]);
  return { host, state, showing };
}

/** How far each tap of the button turns the figure. */
const QUARTER = 90;

function Animation(props: {
  id: string;
  scene: Scene;
  muscles?: string;
  stretching?: boolean;
  bare?: boolean;
}) {
  const { id, scene, muscles = '', stretching, bare } = props;
  const [playing, setPlaying] = useState(() => !matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [seconds, setSeconds] = useState(0);
  const [turn, setTurn] = useState(0);
  const { host, state, showing } = use3D(id, scene);

  useEffect(() => {
    if (!playing) return;
    let last = performance.now();
    let request = requestAnimationFrame(function tick(now) {
      // Capped, so coming back from another app doesn't jump ahead.
      const step = Math.min(now - last, 100) / 1000;
      last = now;
      setSeconds((s) => s + step);
      request = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(request);
  }, [playing]);

  const { label, position, effort } = frameAt(scene, seconds);
  useLayoutEffect(() => {
    if (state !== 'loading') showing.current?.draw(position, effort, turn);
  }, [seconds, turn, state]);

  const drag = useRef<{ x: number; from: number } | null>(null);
  const spin = () => {
    // Eased, so it's clear which way the figure went.
    const [from, start] = [turn, performance.now()];
    if (!playing) return setTurn(from + QUARTER);
    requestAnimationFrame(function tick(now) {
      const t = Math.min(1, (now - start) / 450);
      setTurn(from + QUARTER * smooth(t));
      if (t < 1) requestAnimationFrame(tick);
    });
  };

  return (
    <figure class="figure">
      <div class={`scene ${state === '3d' ? 'turns' : ''}`}>
        <div
          ref={host}
          class="stage"
          hidden={state !== '3d'}
          role="img"
          aria-label={scene.description}
          onPointerDown={(e) => {
            drag.current = { x: e.clientX, from: turn };
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            if (drag.current) setTurn(drag.current.from + (e.clientX - drag.current.x) * 0.6);
          }}
          onPointerUp={() => (drag.current = null)}
          onPointerCancel={() => (drag.current = null)}
        />
        {state === 'flat' && (
          <svg viewBox="0 0 450 335" role="img" aria-label={scene.description}>
            {scene.draw(position, effort)}
          </svg>
        )}
        {state === '3d' && !bare && (
          <button type="button" class="spin" aria-label="See it from another side" onClick={spin}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M4 12c0-2.2 3.6-4 8-4s8 1.800 8 4-3.600 4-8 4M12 16l3-3M12 16l3 3" />
            </svg>
          </button>
        )}
      </div>
      {!bare && (
        <figcaption>
          <b>{label}</b>
          <button type="button" class="text" onClick={() => setPlaying(!playing)}>
            {playing ? 'Pause' : 'Play'}
          </button>
          <span class="key">
            {stretching ? 'Stretching' : 'Working'}: {muscles.toLowerCase()}
          </span>
        </figcaption>
      )}
    </figure>
  );
}
