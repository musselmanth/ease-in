import { FRONT, FrontBody, LENGTH, lerp, mix, pairAt, polar, type Point } from './body';
import { Bench, Grip, Mat } from './props';
import {
  armTo,
  effortFirst,
  FLOOR,
  legTo,
  lowerFirst,
  onTorso,
  shift,
  sideScene,
  Stage,
  type Phase,
  type Scene,
} from './scene';

const n = (v: number) => v.toFixed(1);
/** A loaded barbell seen from its end. The plate goes behind the body so the pose stays clear. */
export const Plates = ({ at }: { at: Point }) => (
  <g transform={`translate(${n(at[0])} ${n(at[1])})`}>
    <circle class="plate" r="40" />
    <circle class="frame" r="12" />
  </g>
);
export const Bar = ({ at }: { at: Point }) => (
  <g transform={`translate(${n(at[0])} ${n(at[1])})`}>
    <circle class="ring" r="40" />
    <circle class="grip" r="7" />
  </g>
);

/** Uprights with a safety bar at the height that would catch the weight. */
export const Rack = ({ from, to, catchAt }: { from: number; to: number; catchAt: number }) => (
  <g class="unused">
    <path class="frame" d={`M${from} 20h9V${FLOOR}h-9ZM${to} 20h9V${FLOOR}h-9Z`} />
    <rect class="frame" x={from} y={catchAt} width={to - from + 9} height="8" rx="3" />
  </g>
);

export const backSquat = sideScene(
  'A person stands in a rack with a barbell across their upper back. They sit down and back with a flat back, then stand up.',
  ['quads', 'glutes'],
  lowerFirst(['Sit down and back', 'Chest up, heels down', 'Push the floor away', 'Stand tall']),
  0.84,
  (p) => {
    const ankle: Point = [212, 298];
    const knee = polar(ankle, LENGTH.shin, mix(-86, -62, p));
    const hip = polar(knee, LENGTH.thigh, mix(-93, -165, p));
    const shoulder = polar(hip, LENGTH.torso, mix(-87, -52, p));
    const bar = onTorso(hip, shoulder, 2, -24);
    const hand = onTorso(hip, shoulder, 2, -13);
    return {
      pose: {
        hip,
        knee,
        ankle,
        foot: 0,
        shoulder,
        hand,
        elbow: onTorso(hip, shoulder, 46, -14),
        nod: mix(4, -18, p),
      },
      back: (
        <>
          <Rack from={96} to={334} catchAt={140} />
          <Plates at={bar} />
        </>
      ),
      front: <Bar at={bar} />,
    };
  },
);

export const barbellBench = sideScene(
  'A person lies on a bench in a rack holding a barbell over their chest. They lower it to the middle of their chest, then press it back up.',
  ['chest', 'triceps'],
  lowerFirst(['Lower to mid-chest', 'Touch lightly', 'Press back up', 'Arms straight, feet flat']),
  0.95,
  (p) => {
    const hip: Point = [246, 222];
    const shoulder: Point = [150, 222];
    const ankle: Point = [336, 298];
    const hand = lerp(shift(shoulder, 4, -99), shift(shoulder, 34, -29), p);
    return {
      pose: { hip, knee: legTo(hip, ankle), ankle, foot: 0, shoulder, hand, elbow: armTo(shoulder, hand) },
      far: { hand: shift(hand, 6, -2), elbow: armTo(shoulder, shift(hand, 6, -2)) },
      back: (
        <>
          <Rack from={104} to={262} catchAt={204} />
          <Plates at={hand} />
          <Bench from={72} to={274} top={243} />
        </>
      ),
      front: <Bar at={hand} />,
    };
  },
);

export const deadlift = sideScene(
  'A person stands over a barbell on the floor with a flat back. They push the floor away and stand up, keeping the bar close, then lower it back down.',
  ['hamstrings', 'glutes', 'lowerBack'],
  effortFirst([
    'Push the floor away',
    'Stand tall',
    'Hips back, then down',
    'Flat back, bar over your laces',
  ]),
  0.84,
  (p) => {
    const ankle: Point = [212, 298];
    const knee = polar(ankle, LENGTH.shin, mix(-60, -87, p));
    const hip = polar(knee, LENGTH.thigh, mix(-168, -92, p));
    const shoulder = polar(hip, LENGTH.torso, mix(-30, -88, p));
    const x = mix(240, 236, p);
    const hand: Point = [x, Math.min(272, shoulder[1] + Math.sqrt(100 ** 2 - (x - shoulder[0]) ** 2))];
    return {
      pose: { hip, knee, ankle, foot: 0, shoulder, hand, elbow: armTo(shoulder, hand), nod: mix(-14, 0, p) },
      back: <Plates at={hand} />,
      front: <Bar at={hand} />,
    };
  },
);

const hinge = (p: number) => {
  const ankle: Point = [222, 298];
  const knee = polar(ankle, LENGTH.shin, mix(-86, -83, p));
  const hip = polar(knee, LENGTH.thigh, mix(-92, -122, p));
  return { ankle, knee, hip, shoulder: polar(hip, LENGTH.torso, mix(-88, -16, p)), foot: 0 };
};

export const barbellRdl = sideScene(
  'A person stands holding a barbell. They push their hips back and lower the bar close to their legs with a flat back, then stand up.',
  ['hamstrings', 'glutes'],
  lowerFirst(['Push your hips back', 'Bar close, back flat', 'Drive your hips forward', 'Stand tall']),
  0.84,
  (p) => {
    const body = hinge(p);
    const x = body.knee[0] + mix(20, 28, p);
    const hand: Point = [x, body.shoulder[1] + Math.sqrt(100 ** 2 - (x - body.shoulder[0]) ** 2)];
    return {
      pose: { ...body, hand, elbow: armTo(body.shoulder, hand), nod: mix(0, -14, p) },
      back: <Plates at={hand} />,
      front: <Bar at={hand} />,
    };
  },
);

export const barbellRow = sideScene(
  'A person leans forward from the hips with a flat back, holding a barbell. They pull it to their stomach, then lower it slowly.',
  ['upperBack', 'biceps'],
  effortFirst([
    'Pull to your belly button',
    'Squeeze your shoulder blades',
    'Lower slowly',
    'Back stays flat',
  ]),
  0.84,
  (p) => {
    const body = hinge(0.86);
    const hand = lerp(shift(body.shoulder, -14, 98), shift(body.shoulder, -48, 44), p);
    return {
      pose: { ...body, hand, elbow: armTo(body.shoulder, hand), nod: -12 },
      back: <Plates at={hand} />,
      front: <Bar at={hand} />,
    };
  },
);

export const barbellPress = sideScene(
  'A person stands with a barbell at the front of their shoulders. They press it straight overhead, then lower it slowly.',
  ['shoulders', 'triceps'],
  effortFirst([
    'Press straight up',
    'Bar over your ears',
    'Lower to your collarbone',
    'Squeeze your butt and stomach',
  ]),
  0.72,
  (p) => {
    const ankle: Point = [212, 298];
    const hip = polar(ankle, 163, -90);
    const shoulder = polar(hip, LENGTH.torso, mix(-93, -90, p));
    const hand = lerp(shift(shoulder, 32, -10), shift(shoulder, 6, -99), p);
    return {
      pose: {
        hip,
        knee: legTo(hip, ankle),
        ankle,
        foot: 0,
        shoulder,
        hand,
        elbow: armTo(shoulder, hand),
        nod: -6 * Math.sin(Math.PI * p),
      },
      back: <Plates at={hand} />,
      front: <Bar at={hand} />,
    };
  },
);

export const hipThrust = sideScene(
  'A person sits on the floor with their upper back on a bench and a padded barbell across their hips. They lift their hips until they are level with their shoulders, then lower slowly.',
  ['glutes', 'hamstrings'],
  effortFirst([
    'Drive your hips up',
    'Squeeze, chin tucked',
    'Lower slowly',
    'Shins straight up and down at the top',
  ]),
  1,
  (p) => {
    const shoulder: Point = [136, 222];
    const hip = polar(shoulder, LENGTH.torso, mix(34, 3, p));
    const ankle: Point = [304, 298];
    const bar = shift(hip, 6, -31);
    const hand = shift(bar, -6, 2);
    return {
      pose: {
        hip,
        knee: legTo(hip, ankle),
        ankle,
        foot: 0,
        shoulder,
        hand,
        elbow: armTo(shoulder, hand),
        nod: mix(8, 30, p),
      },
      back: (
        <>
          <Bench from={62} to={150} top={244} />
          <Plates at={bar} />
        </>
      ),
      front: <Bar at={bar} />,
    };
  },
);

/* ---- Other equipment ---- */

export const pullUp = sideScene(
  'A person hangs from a bar with straight arms. They pull themselves up until their chin is over the bar, then lower slowly.',
  ['upperBack', 'biceps'],
  effortFirst(['Pull your elbows down', 'Chin over the bar', 'Lower all the way', 'Hang with straight arms']),
  0.8,
  (p) => {
    const hand: Point = [226, -22];
    const shoulder = lerp([204, 74], [196, 12], p);
    const hip = polar(shoulder, LENGTH.torso, mix(88, 80, p));
    const knee = polar(hip, LENGTH.thigh, mix(84, 74, p));
    const ankle = polar(knee, LENGTH.shin, 158);
    return {
      pose: {
        hip,
        knee,
        ankle,
        foot: 80,
        shoulder,
        hand,
        elbow: armTo(shoulder, hand),
        nod: mix(-6, -14, p),
      },
      back: <path class="frame unused" d={`M330 -28h9V${FLOOR}h-9ZM226 -26h110v8h-110Z`} />,
      front: <Grip at={hand} />,
    };
  },
);

export const kettlebellSwing = sideScene(
  'A person swings a weight back between their legs with a flat back, then snaps their hips forward so it floats up to chest height.',
  ['glutes', 'hamstrings'],
  effortFirst(['Snap your hips forward', 'Stand tall, arms relaxed', 'Let it fall, hips back', 'Flat back']),
  0.84,
  (p) => {
    const ankle: Point = [205, 298];
    const knee = polar(ankle, LENGTH.shin, mix(-80, -87, p));
    const hip = polar(knee, LENGTH.thigh, mix(-122, -93, p));
    const shoulder = polar(hip, LENGTH.torso, mix(-26, -89, p));
    const angle = mix(122, 6, p);
    const hand = polar(shoulder, 98, angle);
    const bell = polar(hand, 20, angle);
    return {
      pose: { hip, knee, ankle, foot: 0, shoulder, hand, elbow: armTo(shoulder, hand), nod: mix(-12, 0, p) },
      behind: (
        <g transform={`translate(${n(bell[0])} ${n(bell[1])})`}>
          <circle class="plate" r="17" />
        </g>
      ),
      front: <Grip at={hand} />,
    };
  },
);

/* ---- Moves for circuits ---- */

/** One side, then the other, at an easy pace to follow. */
const sides = (label: string, other: string): Phase[] => [
  { label, seconds: 0.95, from: 0, to: 1, effort: 1 },
  { label, seconds: 0.95, from: 1, to: 0, effort: 0.7 },
  { label: other, seconds: 0.95, from: 0, to: -1, effort: 1 },
  { label: other, seconds: 0.95, from: -1, to: 0, effort: 0.7 },
];

export const mountainClimber = sideScene(
  'A person holds the top of a push-up and brings one knee toward their chest, then the other.',
  ['abs', 'shoulders'],
  sides('One knee to your chest', 'Now the other'),
  1,
  (p) => {
    const shoulder: Point = [316, 208];
    const hip: Point = [224, 214];
    const hand: Point = [322, 306];
    const leg = (reach: number, dx: number) => {
      const ankle = lerp([82 + dx, 288], [236 + dx, 276], reach);
      return { ankle, knee: legTo(hip, ankle), foot: mix(62, 40, reach) };
    };
    return {
      pose: { hip, shoulder, hand, elbow: armTo(shoulder, hand), nod: -14, ...leg(Math.max(0, p), 0) },
      far: { ...leg(Math.max(0, -p), 8) },
      back: <Mat from={40} to={400} />,
    };
  },
);

export const highKnees = sideScene(
  'A person marches in place, lifting one knee to hip height and then the other, with their arms swinging.',
  ['quads', 'abs'],
  sides('Knee to hip height', 'Now the other'),
  0.86,
  (p) => {
    const hip: Point = [215, 136];
    const shoulder = polar(hip, LENGTH.torso, -87);
    const leg = (reach: number, dx: number) => {
      const knee = polar(shift(hip, dx, 0), LENGTH.thigh, mix(89, 4, reach));
      return { knee, ankle: polar(knee, LENGTH.shin, mix(91, 96, reach)), foot: mix(0, 14, reach) };
    };
    const arm = (swing: number, dx: number) => {
      const elbow = polar(shift(shoulder, dx, 0), LENGTH.upperArm, 90 - swing * 38);
      return { elbow, hand: polar(elbow, LENGTH.forearm, 0 - swing * 38) };
    };
    return {
      pose: { hip, shoulder, ...leg(Math.max(0, p), 0), ...arm(-p, 0) },
      far: { ...leg(Math.max(0, -p), 7), ...arm(p, 7) },
    };
  },
);

export const wallSit = sideScene(
  'A person sits against a wall with no chair, knees at a right angle and back flat, and holds still.',
  ['quads', 'glutes'],
  ['Back flat on the wall', 'Keep breathing', 'Push through your heels', 'Hold still'].map((label, i) => ({
    label,
    seconds: 2.4,
    from: i % 2,
    to: (i + 1) % 2,
    effort: i % 2 ? 1 : 0.8,
  })),
  0.96,
  (p) => {
    const hip: Point = [176, 222 + p * 1.5];
    const shoulder = polar(hip, LENGTH.torso, -90);
    const ankle: Point = [256, 298];
    const hand = shift(hip, 34, -18);
    return {
      pose: { hip, knee: legTo(hip, ankle), ankle, foot: 0, shoulder, hand, elbow: armTo(shoulder, hand) },
      back: <path class="pad" d={`M138 30h13V${FLOOR}h-13Z`} />,
    };
  },
);

export const jumpingJack: Scene = {
  description:
    'A person facing you jumps their feet out while raising their arms overhead, then jumps back together.',
  muscles: ['shoulders'],
  phases: [
    { label: 'Feet out, arms up', seconds: 0.95, from: 0, to: 1, effort: 1 },
    { label: 'Back together', seconds: 0.95, from: 1, to: 0, effort: 0.7 },
  ],
  draw(p, effort) {
    const hop = -10 * Math.sin(Math.PI * p);
    const neck: Point = [225, 46 + hop];
    const hip: Point = [225, 146 + hop + p * 8];
    const shoulders = pairAt(neck, hip, FRONT.shoulderDown, FRONT.shoulder);
    const angle = mix(12, 158, p);
    const out = [1, -1] as const;
    const limb = (i: 0 | 1) => {
      const elbow = polar(shoulders[i], LENGTH.upperArm, 90 + angle * out[i]);
      return { elbow, hand: polar(elbow, LENGTH.forearm, 90 + (angle + 8) * out[i]) };
    };
    const [a, b] = [limb(0), limb(1)];
    const wide = mix(20, 78, p);
    const pose = {
      neck,
      hip,
      elbows: [a.elbow, b.elbow] as [Point, Point],
      hands: [a.hand, b.hand] as [Point, Point],
      knees: [
        [225 - mix(17, 46, p), 222 + hop],
        [225 + mix(17, 46, p), 222 + hop],
      ] as [Point, Point],
      ankles: [
        [225 - wide, 296 + hop],
        [225 + wide, 296 + hop],
      ] as [Point, Point],
    };
    return (
      <Stage scale={0.76}>
        <FrontBody pose={pose} muscles={['shoulders']} effort={effort} />
      </Stage>
    );
  },
};
