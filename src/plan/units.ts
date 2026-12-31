import type { Exercise } from './exercises';
import type { Units } from './types';

const LB_PER_KG = 2.20462;
/** Steps that real equipment comes in, for each pound step. */
const KG_STEPS: Record<number, number> = { 2.5: 1, 5: 2.5, 10: 5 };

/** The smallest change in weight for an exercise. */
export const stepOf = (exercise: Exercise, units: Units): number =>
  exercise.load.kind !== 'weight' ? 1 : units === 'kg' ? KG_STEPS[exercise.load.step]! : exercise.load.step;

/** The lightest an exercise can be. A standard barbell weighs 45 pounds or 20 kilograms with nothing on it. */
export const lightest = (exercise: Exercise, units: Units): number =>
  exercise.load.kind === 'weight' && exercise.load.bar ? (units === 'kg' ? 20 : 45) : stepOf(exercise, units);

const PLATES = { lb: [45, 35, 25, 10, 5, 2.5], kg: [25, 20, 15, 10, 5, 2.5, 1.25] };
/** The plates for each side of a barbell, biggest first. */
export function platesFor(weight: number, units: Units): number[] {
  let left = (weight - (units === 'kg' ? 20 : 45)) / 2;
  const plates: number[] = [];
  for (const plate of PLATES[units])
    while (left >= plate) {
      plates.push(plate);
      left -= plate;
    }
  return plates;
}

/** Turns a weight from one unit to the other, landing on a real step. */
export function convert(weight: number, from: Units, to: Units, exercise: Exercise): number {
  if (from === to || !weight) return weight;
  const exact = to === 'kg' ? weight / LB_PER_KG : weight * LB_PER_KG;
  const step = stepOf(exercise, to);
  return Math.max(lightest(exercise, to), Math.round(exact / step) * step);
}

export const toPounds = (weight: number, units: Units) => (units === 'kg' ? weight * LB_PER_KG : weight);
export const fromPounds = (pounds: number, units: Units) => (units === 'kg' ? pounds / LB_PER_KG : pounds);
