import { describe, expect, it } from 'vitest';
import { frameAt } from '../src/figures/figure';
import { SCENES } from '../src/figures/scenes';
import { EXERCISES, VIDEOS } from '../src/plan/exercises';

describe('animations', () => {
  it('belong to real exercises, and so do videos', () => {
    for (const id of [...Object.keys(SCENES), ...Object.keys(VIDEOS)])
      expect(EXERCISES[id], id).toBeDefined();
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
