import type { TimerStep } from './cardio';

export interface Stretch {
  id: string;
  name: string;
  where: string;
  how: string;
  perSide: boolean;
}

export const STRETCHES: Stretch[] = [
  {
    id: 'cat-cow',
    name: 'Cat and cow',
    where: 'Spine',
    how: 'On hands and knees, slowly round your back up, then let it sink. Breathe with it.',
    perSide: false,
  },
  {
    id: 'hip-flexor',
    name: 'Kneeling hip stretch',
    where: 'Fronts of your hips',
    how: 'Kneel on one knee, squeeze that side of your butt, and shift forward until you feel the front of your hip.',
    perSide: true,
  },
  {
    id: 'hamstring',
    name: 'Lying leg stretch',
    where: 'Backs of your thighs',
    how: 'Lie on your back and hold behind one thigh. Straighten that knee until you feel a gentle pull.',
    perSide: true,
  },
  {
    id: 'figure-four',
    name: 'Figure four',
    where: 'Glutes and hips',
    how: 'Lie on your back, cross one ankle over the other knee, and pull that thigh toward you.',
    perSide: true,
  },
  {
    id: 'quad',
    name: 'Standing thigh stretch',
    where: 'Fronts of your thighs',
    how: 'Hold a wall, pull one heel toward your seat, and keep your knees together.',
    perSide: true,
  },
  {
    id: 'calf',
    name: 'Wall calf stretch',
    where: 'Calves',
    how: 'Hands on a wall, one leg back with the heel down. Lean in until you feel your calf.',
    perSide: true,
  },
  {
    id: 'chest',
    name: 'Doorway chest stretch',
    where: 'Chest and shoulders',
    how: 'Put your forearm on a door frame, elbow at shoulder height, and turn your body gently away.',
    perSide: true,
  },
  {
    id: 'child',
    name: "Child's pose",
    where: 'Back and shoulders',
    how: 'Kneel, sit back on your heels and reach your arms forward along the floor. Breathe slowly.',
    perSide: false,
  },
];

/** Practice for staying steady, which matters more every year. Done like stretches: shown first, then timed. */
export const BALANCE: Stretch[] = [
  {
    id: 'sit-to-stand',
    name: 'Sit to stand',
    where: 'Thighs and glutes',
    how: 'Put a sturdy chair against a wall. Stand all the way up, then sit down slowly. Push off with your hands if you need to.',
    perSide: false,
  },
  {
    id: 'heel-raise',
    name: 'Rise onto your toes',
    where: 'Calves and ankles',
    how: 'Stand beside a kitchen counter with a hand on it. Rise up, pause, and lower slowly.',
    perSide: false,
  },
  {
    id: 'heel-to-toe',
    name: 'Heel to toe',
    where: 'Ankles and hips',
    how: 'Hold the counter and put one foot right in front of the other, like on a tightrope. If it feels easy, use just one finger.',
    perSide: true,
  },
  {
    id: 'one-foot',
    name: 'Stand on one foot',
    where: 'Ankles and hips',
    how: 'Hold the counter and lift one foot. Put it down whenever you need to, then lift it again. If it feels easy, use just one finger.',
    perSide: true,
  },
];
/** Everything the timer can show with a picture. */
export const GUIDED = [...STRETCHES, ...BALANCE];
export const BALANCE_NAME = 'Balance';

const HOLD = 30;
const SWITCH = 8;
/** After lifting: the spots that get tightest from sitting. */
const SHORT = ['hip-flexor', 'hamstring', 'chest', 'child'];

/** A guided routine. The full one is about 8 minutes, and the short one about 4. */
export function stretchSteps(short = false): TimerStep[] {
  return timed(STRETCHES.filter((s) => !short || SHORT.includes(s.id)));
}

/** About 4 minutes. */
export const balanceSteps = () => timed(BALANCE);

const timed = (moves: Stretch[]) =>
  moves.flatMap((s): TimerStep[] => {
    const step = { hint: s.how, effort: 'easy' as const, stretch: s.id };
    // Each new stretch is shown first, and the clock starts when they're in place.
    if (!s.perSide) return [{ ...step, label: s.name, seconds: HOLD + 10, wait: true }];
    return [
      { ...step, label: s.name, seconds: HOLD, wait: true },
      { ...step, label: 'Switch sides', hint: 'Ease out and set up the other side.', seconds: SWITCH },
      { ...step, label: `${s.name}, other side`, seconds: HOLD },
    ];
  });
