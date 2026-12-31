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

const HOLD = 30;
const SWITCH = 8;
/** After lifting: the spots that get tightest from sitting. */
const SHORT = ['hip-flexor', 'hamstring', 'chest', 'child'];

/** A guided routine. The full one is about 8 minutes, and the short one about 4. */
export function stretchSteps(short = false): TimerStep[] {
  return STRETCHES.filter((s) => !short || SHORT.includes(s.id)).flatMap((s): TimerStep[] => {
    const step = { hint: s.how, effort: 'easy' as const, stretch: s.id };
    // Each new stretch is shown first, and the clock starts when they're in place.
    if (!s.perSide) return [{ ...step, label: s.name, seconds: HOLD + 10, wait: true }];
    return [
      { ...step, label: s.name, seconds: HOLD, wait: true },
      { ...step, label: 'Switch sides', hint: 'Ease out and set up the other side.', seconds: SWITCH },
      { ...step, label: `${s.name}, other side`, seconds: HOLD },
    ];
  });
}
