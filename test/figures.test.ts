import { renderToString as render } from 'preact-render-to-string';
import { describe, expect, it } from 'vitest';
import { frameAt } from '../src/figures/figure';
import { SCENES } from '../src/figures/scenes';
import { STRETCHES } from '../src/plan/stretches';
import { EXERCISES, VIDEOS } from '../src/plan/exercises';

describe('animations', () => {
  it('cover every exercise', () => {
    const wanted = [...Object.keys(EXERCISES), ...STRETCHES.map((s) => `stretch-${s.id}`)];
    expect(Object.keys(SCENES).sort()).toEqual(wanted.sort());
    for (const id of Object.keys(VIDEOS)) expect(EXERCISES[id], id).toBeDefined();
  });

  it('draw without broken numbers', () => {
    for (const [id, scene] of Object.entries(SCENES))
      for (const p of [-1, -0.5, 0, 0.5, 1].filter((v) => v >= 0 || scene.phases.some((f) => f.to < 0)))
        expect(render(scene.draw(p, 1)), id).not.toMatch(/NaN|Infinity|undefined/);
  });

  it('loop without jumping', () => {
    for (const [id, scene] of Object.entries(SCENES)) {
      const total = scene.phases.reduce((sum, phase) => sum + phase.seconds, 0);
      for (let t = 0; t < total * 2; t += 1 / 60) {
        const [a, b] = [frameAt(scene, t), frameAt(scene, t + 1 / 60)];
        expect(Math.abs(a.position - b.position), `${id} at ${t}`).toBeLessThan(0.03);
      }
    }
  });
});
