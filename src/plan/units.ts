import type { Exercise } from './exercises';
import type { Units } from './types';

const LB_PER_KG = 2.20462;
/** Steps that real equipment comes in, for each pound step. */
const KG_STEPS: Record<number, number> = { 2.5: 1, 5: 2.5, 10: 5 };

/** The smallest change in weight for an exercise. */
export const stepOf = (exercise: Exercise, units: Units): number =>
  exercise.load.kind !== 'weight' ? 1 : units === 'kg' ? KG_STEPS[exercise.load.step]! : exercise.load.step;

/** Turns a weight from one unit to the other, landing on a real step. */
export function convert(weight: number, from: Units, to: Units, exercise: Exercise): number {
  if (from === to || !weight) return weight;
  const exact = to === 'kg' ? weight / LB_PER_KG : weight * LB_PER_KG;
  const step = stepOf(exercise, to);
  return Math.max(step, Math.round(exact / step) * step);
}

export const toPounds = (weight: number, units: Units) => (units === 'kg' ? weight * LB_PER_KG : weight);
export const fromPounds = (pounds: number, units: Units) => (units === 'kg' ? pounds / LB_PER_KG : pounds);
