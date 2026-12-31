import { FRONT, FrontBody, LENGTH, lerp, mix, pairAt, polar, type Point } from './body';
import { Bench, Boom, Cable, Dumbbell, Grip, Line, Seat, Stack } from './props';
import { armTo, effortFirst, legTo, lowerFirst, shift, sideScene, Stage, type Scene } from './scene';

const lever = (pivot: Point, hand: Point) => (
  <path class="lever" d={`M${pivot.join(' ')}L${hand.map((v) => v.toFixed(1)).join(' ')}`} />
);

export const chestPress = sideScene(
  'A person sits in a chest press machine with their back flat on the pad. They press the handles forward until their arms are nearly straight, then come back slowly.',
  ['chest', 'triceps'],
  effortFirst(['Press forward', 'Arms nearly straight', 'Come back slowly', 'Hands by your chest']),
  1,
  (p) => {
    const hip: Point = [178, 226];
    const ankle: Point = [264, 298];
    const shoulder = polar(hip, LENGTH.torso, -95);
    const hand = lerp(shift(shoulder, 40, 20), shift(shoulder, 99, 14), p);
    const pivot: Point = [218, 40];
    return {
      pose: { hip, knee: legTo(hip, ankle), ankle, foot: 0, shoulder, hand, elbow: armTo(shoulder, hand) },
      back: (
        <>
          <Stack x={62} lift={p} top={36} />
          <Boom from={62} to={222} y={40} />
          <Seat hip={hip} back={shoulder} />
          {lever(shift(pivot, 7, 0), shift(hand, 7, -3))}
        </>
      ),
      between: lever(pivot, hand),
      front: <Grip at={hand} />,
    };
  },
);

export const benchPress = sideScene(
  'A person lies on a flat bench holding two dumbbells above their chest. They lower them beside their chest, then press back up.',
  ['chest', 'triceps'],
  lowerFirst([
    'Lower beside your chest',
    'Elbows just below the bench',
    'Press back up',
    'Arms straight, feet flat',
  ]),
  1,
  (p) => {
    const hip: Point = [246, 222];
    const shoulder: Point = [150, 222];
    const ankle: Point = [336, 298];
    const hand = lerp(shift(shoulder, 5, -99), shift(shoulder, 34, -28), p);
    const farHand = shift(hand, 9, -4);
    return {
      pose: { hip, knee: legTo(hip, ankle), ankle, foot: 0, shoulder, hand, elbow: armTo(shoulder, hand) },
      far: { hand: farHand, elbow: armTo(shoulder, farHand) },
      back: <Bench from={72} to={274} top={243} />,
      behind: <Dumbbell at={farHand} />,
      front: <Dumbbell at={hand} />,
    };
  },
);

export const inclinePushUp = sideScene(
  'A person has their hands on the edge of a sturdy box with their body in a straight line. They lower their chest toward the edge, then push away.',
  ['chest', 'triceps'],
  lowerFirst(['Lower your chest to the edge', 'Body in one straight line', 'Push away', 'Arms straight']),
  1,
  (p) => {
    const toe: Point = [96, 304];
    const tilt = mix(-36, -20.5, p);
    const ankle = polar(toe, 28, tilt - 50);
    const knee = polar(ankle, LENGTH.shin, tilt);
    const hip = polar(ankle, LENGTH.shin + LENGTH.thigh, tilt);
    const shoulder = polar(hip, LENGTH.torso, tilt);
    const hand: Point = [328, 231];
    return {
      pose: { hip, knee, ankle, foot: tilt + 88, shoulder, hand, elbow: armTo(shoulder, hand) },
      far: { hand: shift(hand, 8, -1), elbow: armTo(shoulder, shift(hand, 8, -1)) },
      back: <path class="pad" d="M308 238H410V313H308Z" />,
      front: (
        <Line from={polar(ankle, 30, tilt - 90)} to={polar(shoulder, 30, tilt - 90)} show={0.4 + p * 0.6} />
      ),
    };
  },
);

const pressPose = (p: number, handsAt: Point) => {
  const hip: Point = [196, 226];
  const ankle: Point = [280, 298];
  const shoulder = polar(hip, LENGTH.torso, -93);
  const hand = lerp(shift(shoulder, ...handsAt), shift(shoulder, 5, -99), p);
  return { hip, knee: legTo(hip, ankle), ankle, foot: 0, shoulder, hand, elbow: armTo(shoulder, hand) };
};

export const dumbbellShoulderPress = sideScene(
  'A person sits on an upright bench with two dumbbells at ear height. They press them overhead, then lower them slowly.',
  ['shoulders', 'triceps'],
  effortFirst(['Press straight up', 'Arms nearly straight', 'Lower slowly', 'Dumbbells at ear height']),
  0.97,
  (p) => {
    const pose = pressPose(p, [34, -30]);
    const farHand = shift(pose.hand, 8, -3);
    return {
      pose,
      back: <Seat hip={pose.hip} back={pose.shoulder} />,
      behind: <Dumbbell at={farHand} />,
      front: <Dumbbell at={pose.hand} />,
    };
  },
);

export const machineShoulderPress = sideScene(
  'A person sits in a shoulder press machine with handles beside their shoulders. They press the handles overhead, then lower them slowly.',
  ['shoulders', 'triceps'],
  effortFirst(['Press up', 'Arms nearly straight', 'Lower slowly', 'Handles at ear height']),
  0.97,
  (p) => {
    const pose = pressPose(p, [36, -30]);
    const pivot: Point = [96, 120];
    return {
      pose,
      back: (
        <>
          <Stack x={62} lift={p} top={70} />
          <Boom from={62} to={104} y={120} />
          {lever(pivot, shift(pose.hand, 7, -3))}
          <Seat hip={pose.hip} back={pose.shoulder} />
        </>
      ),
      front: (
        <>
          <Grip at={pose.hand} />
        </>
      ),
    };
  },
);

export const kneelingPress = sideScene(
  'A person kneels on one knee with a dumbbell at the shoulder on that side. They press it straight up, then lower it slowly.',
  ['shoulders', 'abs'],
  effortFirst([
    'Press straight up',
    "Stomach tight, don't lean",
    'Lower slowly',
    'Dumbbell at your shoulder',
  ]),
  0.95,
  (p) => {
    const knee: Point = [186, 299];
    const hip = polar(knee, LENGTH.thigh, -88);
    const shoulder = polar(hip, LENGTH.torso, -89);
    const hand = lerp(shift(shoulder, 34, -20), shift(shoulder, 5, -99), p);
    const farAnkle: Point = [272, 298];
    const farHand = shift(hip, 22, -8);
    return {
      pose: { hip, knee, ankle: [106, 301], foot: 178, shoulder, hand, elbow: armTo(shoulder, hand) },
      far: {
        knee: legTo(hip, farAnkle),
        ankle: farAnkle,
        foot: 0,
        hand: farHand,
        elbow: armTo(shoulder, farHand),
      },
      back: <path class="mat" d="M80 312H230V318H80Z" />,
      front: <Dumbbell at={hand} />,
    };
  },
);

const ELBOW_IN = 53;

export const pushdown = sideScene(
  'A person stands at a high cable with their elbows tucked at their sides. They push the handle down until their arms are straight, then let it rise slowly.',
  ['triceps'],
  effortFirst(['Push down', 'Arms straight, squeeze', 'Let it rise slowly', 'Elbows stay at your sides']),
  0.85,
  (p) => {
    const ankle: Point = [180, 298];
    const hip = polar(ankle, 162, -90);
    const shoulder = polar(hip, LENGTH.torso, -84);
    const elbow = shift(shoulder, 0, ELBOW_IN);
    const hand = polar(elbow, LENGTH.forearm, mix(-38, 78, p));
    const pulley: Point = [262, -20];
    return {
      pose: { hip, knee: legTo(hip, ankle), ankle, foot: 0, shoulder, elbow, hand, nod: 6 },
      back: (
        <>
          <Stack x={350} lift={p} top={-36} />
          <Boom from={258} to={350} y={-31} />
          <Cable from={pulley} to={hand} />
        </>
      ),
      front: <Grip at={hand} />,
    };
  },
);

export const overheadExtension = sideScene(
  'A person sits tall holding one dumbbell overhead with both hands. They bend their elbows to lower it behind their head, then straighten their arms.',
  ['triceps'],
  lowerFirst(['Lower it behind your head', 'Elbows point up', 'Straighten your arms', 'Sit tall']),
  0.9,
  (p) => {
    const hip: Point = [212, 226];
    const ankle: Point = [296, 298];
    const shoulder = polar(hip, LENGTH.torso, -90);
    const elbow = polar(shoulder, LENGTH.upperArm, mix(-88, -78, p));
    const forearm = mix(-92, -222, p);
    const hand = polar(elbow, LENGTH.forearm, forearm);
    return {
      pose: { hip, knee: legTo(hip, ankle), ankle, foot: 0, shoulder, elbow, hand },
      back: <Bench from={150} to={290} top={248} />,
      behind: <Dumbbell at={polar(hand, 16, mix(-92, -250, p))} turn={mix(-92, -250, p)} />,
    };
  },
);

/** Arms out to the sides, seen from the front. `degrees` is how far each arm is from hanging down. */
function standingFront(degrees: [number, number]) {
  const neck: Point = [225, 32];
  const hip: Point = [225, 134];
  const shoulders = pairAt(neck, hip, FRONT.shoulderDown, FRONT.shoulder);
  // Pairs are listed screen left, then screen right, for a person facing the viewer.
  const out = [1, -1] as const;
  const elbow = (i: 0 | 1) => polar(shoulders[i], LENGTH.upperArm, 90 + degrees[i] * out[i]);
  const elbows: [Point, Point] = [elbow(0), elbow(1)];
  const hand = (i: 0 | 1) => polar(elbows[i], LENGTH.forearm, 90 + (degrees[i] - 8) * out[i]);
  return {
    neck,
    hip,
    elbows,
    hands: [hand(0), hand(1)] as [Point, Point],
    knees: [
      [207, 216],
      [243, 216],
    ] as [Point, Point],
    ankles: [
      [203, 296],
      [247, 296],
    ] as [Point, Point],
  };
}

export const lateralRaise: Scene = {
  description:
    'A person stands facing you with a light dumbbell in each hand. They raise their arms out to the sides to shoulder height, then lower slowly.',
  muscles: ['shoulders'],
  phases: effortFirst([
    'Raise out to the sides',
    'Stop at shoulder height',
    'Lower slowly',
    'Elbows slightly bent',
  ]),
  draw(p, effort) {
    const angle = mix(14, 88, p);
    const pose = standingFront([angle, angle]);
    return (
      <Stage scale={0.86}>
        <FrontBody pose={pose} muscles={['shoulders']} effort={effort} />
        <Dumbbell at={pose.hands[0]} />
        <Dumbbell at={pose.hands[1]} />
      </Stage>
    );
  },
};

export const cableLateralRaise: Scene = {
  description:
    'A person stands side-on to a low cable, facing you, and holds the handle in the hand farther from the machine. They raise that arm out to the side to shoulder height, then lower slowly.',
  muscles: ['shoulders'],
  phases: effortFirst([
    'Raise out to the side',
    'Stop at shoulder height',
    'Lower slowly',
    'Use the arm farther away',
  ]),
  draw(p, effort) {
    const pose = standingFront([10, mix(12, 88, p)]);
    return (
      <Stage scale={0.86}>
        <Stack x={70} lift={p} top={20} />
        <FrontBody pose={pose} muscles={['shoulders']} effort={effort} arm={1} />
        <Cable from={[112, 296]} to={pose.hands[1]} />
        <Grip at={pose.hands[1]} />
      </Stage>
    );
  },
};
