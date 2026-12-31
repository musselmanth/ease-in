import { useEffect, useState } from 'preact/hooks';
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

function Animation(props: { scene: Scene; muscles?: string; stretching?: boolean; bare?: boolean }) {
  const { scene, muscles = '', stretching, bare } = props;
  const [playing, setPlaying] = useState(() => !matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [seconds, setSeconds] = useState(0);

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
  return (
    <figure class="figure">
      <svg viewBox="0 0 450 335" role="img" aria-label={scene.description}>
        {scene.draw(position, effort)}
      </svg>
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
