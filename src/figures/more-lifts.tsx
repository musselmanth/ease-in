import { FrontBody, LENGTH, lerp, mix, polar, type Point, type Pose } from './body';
import { Boom, Cable, Dumbbell, Grip, Line, Mat, Seat, Stack } from './props';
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
  type Scene,
} from './scene';

const text = (p: Point) => p.map((v) => v.toFixed(1)).join(' ');

/* ---- Legs ---- */

export const squat = sideScene(
  'A person sits back and down with their arms reaching forward and their heels flat, then stands.',
  ['quads', 'glutes'],
  lowerFirst(['Sit back and down', 'Heels flat, chest up', 'Push the floor away', 'Stand tall']),
  0.87,
  (p) => {
    const ankle: Point = [205, 298];
    const knee = polar(ankle, LENGTH.shin, mix(-86, -62, p));
    const hip = polar(knee, LENGTH.thigh, mix(-93, -165, p));
    const shoulder = polar(hip, LENGTH.torso, mix(-88, -58, p));
    const hand = polar(shoulder, 100, mix(84, 4, p));
    return {
      pose: { hip, knee, ankle, foot: 0, shoulder, hand, elbow: armTo(shoulder, hand), nod: mix(0, -22, p) },
    };
  },
);

const splitSquatPose = (p: number) => {
  const hip: Point = [205, mix(146, 214, p)];
  const ankle: Point = [272, 298];
  const farAnkle: Point = [118, 282];
  const shoulder = polar(hip, LENGTH.torso, -85);
  return {
    hip,
    shoulder,
    ankle,
    knee: legTo(hip, ankle),
    foot: 0,
    back: { ankle: farAnkle, knee: legTo(hip, farAnkle), foot: 58 },
  };
};
const SPLIT = lowerFirst([
  'Straight down',
  'Back knee just above the floor',
  'Push through your front heel',
  'Stay in place',
]);

export const splitSquat = sideScene(
  'A person stands in a long stride. They lower straight down until their back knee is just above the floor, then push back up.',
  ['quads', 'glutes'],
  SPLIT,
  0.87,
  (p) => {
    const { back, ...body } = splitSquatPose(p);
    const hand = shift(body.hip, 20, -14);
    return { pose: { ...body, hand, elbow: armTo(body.shoulder, hand) }, far: back };
  },
);

export const dumbbellSplitSquat = sideScene(
  'A person in a long stride holds a dumbbell at each side. They lower straight down until their back knee is just above the floor, then push back up.',
  ['quads', 'glutes'],
  SPLIT,
  0.87,
  (p) => {
    const { back, ...body } = splitSquatPose(p);
    const hand = shift(body.shoulder, 0, 100);
    const farHand = shift(hand, 9, -3);
    return {
      pose: { ...body, hand, elbow: armTo(body.shoulder, hand) },
      far: { ...back, hand: farHand },
      behind: <Dumbbell at={farHand} turn={0} />,
      front: <Dumbbell at={hand} turn={0} />,
    };
  },
);

export const legExtension = sideScene(
  'A person sits in a leg extension machine with a pad on their shins. They straighten their legs, pause, then lower slowly.',
  ['quads'],
  effortFirst(['Straighten your legs', 'Pause and squeeze', 'Lower slowly', 'Pad just above your ankles']),
  1,
  (p) => {
    const hip: Point = [178, 214];
    const knee: Point = [262, 214];
    const shin = mix(98, 6, p);
    const ankle = polar(knee, LENGTH.shin, shin);
    const shoulder = polar(hip, LENGTH.torso, -102);
    const hand: Point = [212, 226];
    const roller = polar(polar(knee, 64, shin), 20, shin - 90);
    return {
      pose: { hip, knee, ankle, foot: shin - 92, shoulder, hand, elbow: armTo(shoulder, hand), nod: 8 },
      far: { knee: shift(knee, 2, -5), ankle: shift(ankle, 4, -4) },
      back: (
        <>
          <Stack x={62} lift={p} />
          <Seat hip={hip} back={shoulder} />
        </>
      ),
      front: (
        <>
          <path class="lever" d={`M${text(knee)}L${text(roller)}`} />
          <circle class="frame" cx={knee[0]} cy={knee[1]} r="8" />
          <circle class="pad" cx={roller[0].toFixed(1)} cy={roller[1].toFixed(1)} r="11" />
          <circle class="grip" cx={roller[0].toFixed(1)} cy={roller[1].toFixed(1)} r="4.5" />
          <rect class="grip" x="198" y="222" width="30" height="8" rx="4" />
        </>
      ),
    };
  },
);

export const oneLegDeadlift = sideScene(
  'A person stands on one leg holding two dumbbells. They tip forward from the hips with a flat back while their other leg floats behind, then stand tall.',
  ['hamstrings', 'glutes'],
  lowerFirst(['Push your hips back', 'Back flat, hips level', 'Squeeze your glute to stand', 'Stand tall']),
  0.87,
  (p) => {
    const ankle: Point = [232, 298];
    const knee = polar(ankle, LENGTH.shin, mix(-86, -83, p));
    const hip = polar(knee, LENGTH.thigh, mix(-92, -112, p));
    const shoulder = polar(hip, LENGTH.torso, mix(-88, -14, p));
    const handX = mix(knee[0] + 20, shoulder[0] - 26, p);
    const hand: Point = [handX, shoulder[1] + Math.sqrt(Math.max(0, 100 ** 2 - (handX - shoulder[0]) ** 2))];
    const farKnee = polar(hip, LENGTH.thigh, mix(92, 160, p));
    const farHand = shift(hand, 10, -3);
    return {
      pose: { hip, knee, ankle, foot: 0, shoulder, hand, elbow: armTo(shoulder, hand), nod: mix(0, -14, p) },
      far: {
        knee: farKnee,
        ankle: polar(farKnee, LENGTH.shin, mix(100, 168, p)),
        foot: mix(10, 80, p),
        hand: farHand,
      },
      behind: <Dumbbell at={farHand} />,
      front: (
        <>
          <Dumbbell at={hand} />
          <Line
            from={polar(hip, 30, mix(-88, -14, p) - 90)}
            to={polar(shoulder, 30, mix(-88, -14, p) - 90)}
            show={p}
          />
        </>
      ),
    };
  },
);

export const backExtension = sideScene(
  'A person leans on an angled bench with their ankles held. They bend forward at the hips with a flat back, then come up until their body is straight.',
  ['hamstrings', 'glutes', 'lowerBack'],
  lowerFirst([
    'Bend at your hips',
    'Back stays flat',
    'Squeeze your glutes to rise',
    'Stop when you are straight',
  ]),
  1,
  (p) => {
    const tilt = -42;
    const ankle: Point = [112, 280];
    const knee = polar(ankle, LENGTH.shin, tilt);
    const hip = polar(knee, LENGTH.thigh, tilt);
    const shoulder = polar(hip, LENGTH.torso, mix(tilt, 38, p));
    const pad = polar(polar(hip, -44, tilt), 31, tilt + 90);
    return {
      pose: {
        hip,
        knee,
        ankle,
        foot: tilt + 90,
        shoulder,
        elbow: onTorso(hip, shoulder, 48, 26),
        hand: onTorso(hip, shoulder, 14, 26),
      },
      far: { elbow: onTorso(hip, shoulder, 44, 30), hand: onTorso(hip, shoulder, 12, 30) },
      back: (
        <>
          <path class="lever" d={`M70 306H330M${text(pad)}L262 306M${text(polar(ankle, 30, 48))}L190 306`} />
          <path class="pad-line" d={`M${text(polar(pad, -24, tilt))}L${text(polar(pad, 22, tilt))}`} />
        </>
      ),
      front: (
        <circle
          class="pad"
          cx={polar(ankle, 20, tilt - 90)[0]}
          cy={polar(ankle, 20, tilt - 90)[1] - 6}
          r="10"
        />
      ),
    };
  },
);

export const oneLegBridge = sideScene(
  'A person lies on their back with one foot flat and the other leg lifted. They push through that heel to lift their hips, then lower slowly.',
  ['glutes', 'hamstrings'],
  effortFirst(['Push through your heel', 'Hips level, squeeze', 'Lower slowly', 'Other leg stays up']),
  1,
  (p) => {
    const shoulder: Point = [150, 291];
    const hip = polar(shoulder, LENGTH.torso, mix(0, -27, p));
    const ankle: Point = [316, 298];
    const farKnee = polar(hip, LENGTH.thigh, mix(-52, -44, p));
    return {
      pose: {
        hip,
        knee: legTo(hip, ankle),
        ankle,
        foot: 0,
        shoulder,
        hand: [238, 304],
        elbow: [198, 303],
        nod: mix(0, 27, p),
      },
      far: {
        knee: farKnee,
        ankle: polar(farKnee, LENGTH.shin, -40),
        foot: -125,
        hand: [240, 300],
        elbow: [200, 299],
      },
      back: <Mat from={60} to={390} />,
    };
  },
);

/** Standing with the ball of the foot on a step, heels sinking and rising. */
const onStep = (p: number, x = 214) => {
  const foot = mix(-16, 34, p);
  const r = (foot * Math.PI) / 180;
  const ball: Point = [x + 24, 280];
  const ankle: Point = [
    ball[0] - (22 * Math.cos(r) - 9 * Math.sin(r)),
    ball[1] - (22 * Math.sin(r) + 9 * Math.cos(r)),
  ];
  const hip = polar(ankle, 163, -90);
  const shoulder = polar(hip, LENGTH.torso, -89);
  return { hip, knee: legTo(hip, ankle), ankle, foot, shoulder };
};
const Step = ({ x = 214 }: { x?: number }) => (
  <path class="pad" d={`M${x + 12} 284H${x + 110}V${FLOOR}H${x + 12}Z`} />
);
const CALF = effortFirst([
  'Rise as high as you can',
  'Pause at the top',
  'Lower slowly',
  'Heels low, feel the stretch',
]);

export const machineCalfRaise = sideScene(
  'A person stands with the balls of their feet on a step and pads on their shoulders. They rise onto their toes, pause, then let their heels sink.',
  ['calves'],
  CALF,
  0.8,
  (p) => {
    const body = onStep(p);
    const pad = shift(body.shoulder, -6, -26);
    const hand = shift(body.shoulder, 32, -14);
    return {
      pose: { ...body, hand, elbow: armTo(body.shoulder, hand) },
      back: (
        <>
          <Stack x={62} lift={p * 0.7} top={-20} />
          <Boom from={62} to={92} y={10} />
          <path class="lever" d={`M92 10L${text(pad)}`} />
          <Step />
        </>
      ),
      front: (
        <>
          <rect
            class="pad"
            x={(pad[0] - 16).toFixed(1)}
            y={(pad[1] - 8).toFixed(1)}
            width="40"
            height="16"
            rx="8"
          />
          <Grip at={hand} />
        </>
      ),
    };
  },
);

export const dumbbellCalfRaise = sideScene(
  'A person holds dumbbells with the balls of their feet on a low step. They rise onto their toes, pause, then let their heels sink.',
  ['calves'],
  CALF,
  0.82,
  (p) => {
    const body = onStep(p);
    const hand = shift(body.shoulder, 2, 100);
    const farHand = shift(hand, 9, -3);
    return {
      pose: { ...body, hand, elbow: armTo(body.shoulder, hand) },
      far: { hand: farHand },
      back: <Step />,
      behind: <Dumbbell at={farHand} turn={0} />,
      front: <Dumbbell at={hand} turn={0} />,
    };
  },
);

export const oneLegCalfRaise = sideScene(
  'A person stands on one foot on a step, touching a wall for balance. They rise onto their toes, pause, then let their heel sink.',
  ['calves'],
  CALF,
  0.82,
  (p) => {
    const body = onStep(p, 200);
    const hand: Point = [312, body.shoulder[1] + 34];
    const farKnee = shift(body.hip, 14, 82);
    return {
      pose: { ...body, hand, elbow: armTo(body.shoulder, hand) },
      far: { knee: farKnee, ankle: polar(farKnee, LENGTH.shin, 150), foot: 62 },
      back: (
        <>
          <path class="frame" d={`M320-60H332V${FLOOR}H320Z`} />
          <Step x={200} />
        </>
      ),
    };
  },
);

/* ---- Pushing ---- */

export const inclinePress = sideScene(
  'A person leans back on a bench set to a low incline, with two dumbbells above their upper chest. They lower them, then press back up.',
  ['chest', 'shoulders'],
  lowerFirst([
    'Lower beside your upper chest',
    'Elbows just below the bench',
    'Press straight up',
    'Arms straight, feet flat',
  ]),
  1,
  (p) => {
    const hip: Point = [240, 232];
    const tilt = -148;
    const shoulder = polar(hip, LENGTH.torso, tilt);
    const ankle: Point = [330, 298];
    const hand = lerp(shift(shoulder, 6, -99), shift(shoulder, 36, -28), p);
    const farHand = shift(hand, 9, -4);
    return {
      pose: { hip, knee: legTo(hip, ankle), ankle, foot: 0, shoulder, hand, elbow: armTo(shoulder, hand) },
      far: { hand: farHand, elbow: armTo(shoulder, farHand) },
      back: (
        <>
          <path class="lever" d={`M130 306H300M210 306V262M${text(polar(shoulder, 34, 122))}L176 306`} />
          <path
            class="pad-line"
            d={`M${text(polar(polar(hip, 14, tilt), 31, 122))}L${text(polar(polar(shoulder, 46, tilt), 31, 122))}`}
          />
          <rect class="pad" x="214" y="254" width="72" height="14" rx="6" />
        </>
      ),
      behind: <Dumbbell at={farHand} />,
      front: <Dumbbell at={hand} />,
    };
  },
);

export const floorPress = sideScene(
  'A person lies on the floor with knees bent and two dumbbells above their chest. They lower until their upper arms touch the floor, pause, then press back up.',
  ['chest', 'triceps'],
  lowerFirst(['Lower until your arms touch', 'Pause on the floor', 'Press back up', 'Arms straight']),
  1,
  (p) => {
    const hip: Point = [246, 291];
    const shoulder: Point = [150, 291];
    const ankle: Point = [330, 298];
    const hand = lerp(shift(shoulder, 5, -99), shift(shoulder, 42, -44), p);
    const farHand = shift(hand, 9, -4);
    return {
      pose: { hip, knee: legTo(hip, ankle), ankle, foot: 0, shoulder, hand, elbow: armTo(shoulder, hand) },
      far: { hand: farHand, elbow: armTo(shoulder, farHand) },
      back: <Mat from={60} to={390} />,
      behind: <Dumbbell at={farHand} />,
      front: <Dumbbell at={hand} />,
    };
  },
);

const pushUpScene = (
  description: string,
  labels: Parameters<typeof lowerFirst>[0],
  muscles: ('chest' | 'triceps')[],
) =>
  sideScene(description, muscles, lowerFirst(labels), 1, (p) => {
    const tilt = mix(-21, -6.5, p);
    const ankle = polar([82, 304], 28, tilt - 60);
    const knee = polar(ankle, LENGTH.shin, tilt);
    const hip = polar(ankle, LENGTH.shin + LENGTH.thigh, tilt);
    const shoulder = polar(hip, LENGTH.torso, tilt);
    const hand: Point = [328, 303];
    return {
      pose: { hip, knee, ankle, foot: tilt + 84, shoulder, hand, elbow: armTo(shoulder, hand), nod: -6 },
      far: { hand: shift(hand, 7, -2), elbow: armTo(shoulder, shift(hand, 7, -2)) },
      front: (
        <Line from={polar(ankle, 30, tilt - 90)} to={polar(shoulder, 30, tilt - 90)} show={0.4 + p * 0.6} />
      ),
    };
  });

export const pushUp = pushUpScene(
  'A person in a straight line from head to heels lowers their chest almost to the floor, then pushes away.',
  ['Lower as one straight line', 'Chest just above the floor', 'Push the floor away', 'Arms straight'],
  ['chest', 'triceps'],
);
export const closePushUp = pushUpScene(
  'A person with hands under their shoulders lowers with elbows brushing their sides, then pushes the floor away.',
  [
    'Elbows brush your sides',
    'Stay in one straight line',
    'Push the floor away',
    'Hands under your shoulders',
  ],
  ['triceps', 'chest'],
);

export const pikePushUp = sideScene(
  'A person makes an upside-down V with their hips high. They bend their elbows to lower their head toward the floor, then push back up.',
  ['shoulders', 'triceps'],
  lowerFirst(['Lower your head to the floor', 'Hips stay high', 'Push back up', 'Look at your feet']),
  1,
  (p) => {
    const hand: Point = [334, 303];
    const shoulder = lerp([296, 210], [316, 248], p);
    const hip = polar(shoulder, LENGTH.torso, mix(-136, -132, p));
    const ankle: Point = [132, 284];
    return {
      pose: {
        hip,
        knee: legTo(hip, ankle),
        ankle,
        foot: 40,
        shoulder,
        hand,
        elbow: armTo(shoulder, hand),
        nod: 14,
      },
      far: { hand: shift(hand, 7, -2), elbow: armTo(shoulder, shift(hand, 7, -2)) },
    };
  },
);

export const chestFly: Scene = {
  description:
    'A person sits facing you with arms out to the sides, holding two handles. They bring their hands together in front of their chest, then open slowly.',
  muscles: ['chest'],
  phases: effortFirst([
    'Bring your hands together',
    'Squeeze your chest',
    'Open slowly',
    'Light stretch, elbows soft',
  ]),
  draw(p, effort) {
    const open = (side: 1 | -1): [Point, Point] => {
      const elbow = lerp([225 + side * 84, 92], [225 + side * 46, 120], p);
      return [elbow, lerp([225 + side * 124, 84], [225 + side * 9, 112], p)];
    };
    const [left, right] = [open(-1), open(1)];
    return (
      <Stage>
        <path class="lever" d={`M100 306H350M225 306V200M${text(left[1])}L108 24H342L${text(right[1])}`} />
        <path class="pad-line" d="M208 70V190M242 70V190" />
        <rect class="pad" x="180" y="196" width="90" height="16" rx="7" />
        <FrontBody
          pose={{
            neck: [225, 74],
            hip: [225, 176],
            elbows: [left[0], right[0]],
            hands: [left[1], right[1]],
            knees: [
              [192, 208],
              [258, 208],
            ],
            ankles: [
              [190, 294],
              [260, 294],
            ],
          }}
          muscles={['chest']}
          effort={effort}
        />
        <Grip at={left[1]} />
        <Grip at={right[1]} />
      </Stage>
    );
  },
};

/* ---- Pulling and arms ---- */

export const tableRow = sideScene(
  'A person hangs under a solid table, holding its edge with knees bent and body straight. They pull their chest toward the table, then lower slowly.',
  ['upperBack', 'biceps'],
  effortFirst([
    'Pull your chest up',
    'Squeeze your shoulder blades',
    'Lower slowly',
    'Arms and body straight',
  ]),
  1,
  (p) => {
    const shoulder: Point = [152, mix(256, 206, p)];
    const hand: Point = [160, 158];
    const ankle: Point = [330, 298];
    const hip = polar(shoulder, LENGTH.torso, mix(4, 14, p));
    return {
      pose: { hip, knee: legTo(hip, ankle), ankle, foot: 0, shoulder, hand, elbow: armTo(shoulder, hand) },
      back: <path class="frame" d={`M60 150H74V${FLOOR}H60ZM392 150H406V${FLOOR}H392Z`} />,
      front: (
        <>
          <rect class="pad" x="40" y="138" width="386" height="14" rx="4" />
          <rect class="grip" x="146" y="138" width="30" height="14" rx="4" />
        </>
      ),
    };
  },
);

export const facePull = sideScene(
  'A person stands facing a cable at head height. They pull the rope toward their face with elbows high, then let it out slowly.',
  ['shoulders', 'upperBack'],
  effortFirst([
    'Pull toward your face',
    'Hands by your ears, elbows high',
    'Let it out slowly',
    'Arms straight',
  ]),
  0.85,
  (p) => {
    const ankle: Point = [160, 298];
    const hip = polar(ankle, 162, -90);
    const shoulder = polar(hip, LENGTH.torso, -91);
    const hand = lerp(shift(shoulder, 98, -16), shift(shoulder, 26, -36), p);
    const pulley: Point = [316, 14];
    return {
      pose: {
        hip,
        knee: legTo(hip, ankle),
        ankle,
        foot: 0,
        shoulder,
        hand,
        elbow: armTo(shoulder, hand, -1),
      },
      back: (
        <>
          <Stack x={378} lift={p} top={-36} />
          <Boom from={316} to={378} y={14} />
          <Cable from={pulley} to={hand} />
        </>
      ),
      front: <Grip at={hand} />,
    };
  },
);

export const reverseFly = sideScene(
  'A person leans forward from the hips with a flat back and light dumbbells hanging. They raise their arms out to the sides, level with their back, then lower slowly.',
  ['shoulders', 'upperBack'],
  effortFirst(['Raise out to the sides', 'Level with your back', 'Lower slowly', 'Arms hang, back flat']),
  0.95,
  (p) => {
    const ankle: Point = [208, 298];
    const knee = polar(ankle, LENGTH.shin, -84);
    const hip = polar(knee, LENGTH.thigh, -120);
    const shoulder = polar(hip, LENGTH.torso, -20);
    // The arms swing out toward and away from the viewer, so they look shorter as they rise.
    const swing = (p * 82 * Math.PI) / 180;
    const reach = (length: number): Point => shift(shoulder, 3 - 12 * p, length * Math.cos(swing) - 14 * p);
    const farReach = (length: number): Point =>
      shift(shoulder, 12 + 8 * p, length * Math.cos(swing) - 34 * p);
    return {
      pose: { hip, knee, ankle, foot: 0, shoulder, hand: reach(100), elbow: reach(53), nod: -12 },
      far: { hand: farReach(100), elbow: farReach(53) },
      behind: <Dumbbell at={farReach(100)} turn={-20} />,
      front: (
        <>
          <Dumbbell at={reach(100)} turn={-20} />
          <Line from={polar(hip, 32, -110)} to={polar(shoulder, 32, -110)} show={0.6} />
        </>
      ),
    };
  },
);

export const proneW = sideScene(
  'A person lies face down with elbows bent and hands beside their head. They squeeze their shoulder blades and lift their arms and chest slightly, hold, then lower.',
  ['upperBack', 'shoulders'],
  effortFirst([
    'Lift your arms and chest',
    'Squeeze your shoulder blades',
    'Lower slowly',
    'Look at the floor',
  ]),
  1,
  (p) => {
    const hip: Point = [212, 291];
    const shoulder = polar(hip, LENGTH.torso, mix(0, -9, p));
    const elbow = shift(shoulder, -34, mix(8, -16, p));
    const hand = shift(shoulder, 12, mix(12, -14, p));
    const pose: Pose = {
      hip,
      knee: [128, 294],
      ankle: [49, 297],
      foot: 178,
      shoulder,
      elbow,
      hand,
      nod: mix(4, 8, p),
    };
    return {
      pose,
      far: { elbow: shift(elbow, 4, -5), hand: shift(hand, 4, -5) },
      back: <Mat from={20} to={410} />,
    };
  },
);

export const hammerCurl = sideScene(
  'A person stands with a dumbbell in each hand, palms facing in. They curl them up with thumbs on top, then lower slowly.',
  ['biceps'],
  effortFirst(['Curl up, thumbs on top', 'Elbows stay by your ribs', 'Lower slowly', 'Arms straight']),
  0.87,
  (p) => {
    const ankle: Point = [215, 298];
    const hip = polar(ankle, 162, -90);
    const shoulder = polar(hip, LENGTH.torso, -89);
    const elbow = shift(shoulder, 0, 53);
    const forearm = mix(80, -52, p);
    const hand = polar(elbow, LENGTH.forearm, forearm);
    return {
      pose: { hip, knee: legTo(hip, ankle), ankle, foot: 0, shoulder, elbow, hand },
      behind: <Dumbbell at={shift(hand, 7, -3)} turn={forearm + 90} />,
      front: <Dumbbell at={hand} turn={forearm + 90} />,
    };
  },
);
