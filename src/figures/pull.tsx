import { LENGTH, lerp, mix, polar, type Point } from './body';
import { Bench, Boom, Cable, Dumbbell, Grip, Seat, Stack } from './props';
import { armTo, effortFirst, FLOOR, legTo, shift, sideScene } from './scene';

export const cableRow = sideScene(
  'A person sits on a long bench facing a low cable with their feet on a platform. They pull the handle to their stomach, then let it out slowly.',
  ['upperBack', 'biceps'],
  effortFirst([
    'Pull to your stomach',
    'Squeeze your shoulder blades',
    'Let it out slowly',
    'Sit tall, arms straight',
  ]),
  1,
  (p) => {
    const hip: Point = [130, 236];
    const ankle: Point = [282, 246];
    const shoulder = polar(hip, LENGTH.torso, mix(-82, -92, p));
    const hand = lerp(shift(shoulder, 94, 36), shift(shoulder, 46, 62), p);
    const pulley: Point = [326, 200];
    return {
      pose: { hip, knee: legTo(hip, ankle), ankle, foot: -75, shoulder, hand, elbow: armTo(shoulder, hand) },
      far: { ankle: shift(ankle, 0, -8), knee: shift(legTo(hip, ankle), 2, -7) },
      back: (
        <>
          <Stack x={384} lift={p} />
          <Boom from={326} to={384} y={200} />
          <Bench from={84} to={250} top={258} />
          <path class="frame" d={`M250 ${FLOOR}V300H300L312 220H322L312 ${FLOOR}Z`} />
        </>
      ),
      between: <Cable from={pulley} to={hand} />,
      front: <Grip at={hand} />,
    };
  },
);

export const dumbbellRow = sideScene(
  'A person has one hand and one knee on a bench with their back flat like a table. They pull a dumbbell up toward their hip, then lower it slowly.',
  ['upperBack', 'biceps'],
  effortFirst(['Pull your elbow to your hip', 'Back stays flat', 'Lower slowly', 'Arm hangs straight']),
  1,
  (p) => {
    const hip: Point = [178, 152];
    const shoulder = polar(hip, LENGTH.torso, -4);
    const ankle: Point = [158, 298];
    const hand = lerp(shift(shoulder, 0, 100), shift(shoulder, -40, 44), p);
    const farHand: Point = [292, 236];
    return {
      pose: {
        hip,
        knee: legTo(hip, ankle),
        ankle,
        foot: 0,
        shoulder,
        hand,
        elbow: armTo(shoulder, hand),
        nod: -8,
      },
      far: { knee: [194, 228], ankle: [116, 230], foot: 178, hand: farHand, elbow: armTo(shoulder, farHand) },
      behind: <Bench from={92} to={330} top={242} />,
      front: <Dumbbell at={hand} turn={0} />,
    };
  },
);

export const rowMachine = sideScene(
  'A person sits with their chest against a pad and pulls two handles back, squeezing their shoulder blades together, then lets them go forward slowly.',
  ['upperBack', 'biceps'],
  effortFirst([
    'Pull your elbows back',
    'Squeeze your shoulder blades',
    'Let go forward slowly',
    'Chest stays on the pad',
  ]),
  1,
  (p) => {
    const hip: Point = [156, 226];
    const ankle: Point = [236, 298];
    const shoulder = polar(hip, LENGTH.torso, -88);
    const hand = lerp(shift(shoulder, 96, 28), shift(shoulder, 42, 38), p);
    const pulley: Point = [330, 160];
    return {
      pose: { hip, knee: legTo(hip, ankle), ankle, foot: 0, shoulder, hand, elbow: armTo(shoulder, hand) },
      back: (
        <>
          <Stack x={384} lift={p} />
          <Boom from={330} to={384} y={160} />
          <Seat hip={hip} />
          <path class="frame" d={`M186 196H296V206H186ZM286 200H296V${FLOOR}H286Z`} />
          <Cable from={pulley} to={shift(hand, 7, -3)} />
        </>
      ),
      behind: <rect class="pad" x={shoulder[0] + 23} y={shoulder[1] + 8} width="15" height="66" rx="7" />,
      between: <Cable from={pulley} to={hand} />,
      front: <Grip at={hand} />,
    };
  },
);

export const pulldown = sideScene(
  'A person sits with their thighs under pads, holding a long bar overhead. They pull the bar to their upper chest, then let it rise slowly.',
  ['upperBack', 'biceps'],
  effortFirst(['Pull to your upper chest', 'Elbows down, chest up', 'Let it rise slowly', 'Arms straight']),
  0.95,
  (p) => {
    const hip: Point = [176, 226];
    const ankle: Point = [256, 298];
    const shoulder = polar(hip, LENGTH.torso, mix(-92, -101, p));
    const hand = lerp(shift(shoulder, 32, -94), shift(shoulder, 41, 6), p);
    const pulley: Point = [206, 6];
    return {
      pose: {
        hip,
        knee: legTo(hip, ankle),
        ankle,
        foot: 0,
        shoulder,
        hand,
        elbow: armTo(shoulder, hand),
        nod: mix(-4, 2, p),
      },
      back: (
        <>
          <Stack x={362} lift={p} top={-8} />
          <Boom from={200} to={362} y={-3} />
          <Seat hip={hip} />
          <path class="frame" d={`M236 182H334V192H236Z`} />
          <Cable from={pulley} to={hand} />
        </>
      ),
      front: (
        <>
          <rect class="pad" x="218" y="178" width="36" height="18" rx="8" />
          <Grip at={hand} />
        </>
      ),
    };
  },
);

export const straightArmPulldown = sideScene(
  'A person stands facing a high cable, leaning forward slightly. With arms almost straight, they sweep the bar down to their thighs, then let it rise slowly.',
  ['upperBack'],
  effortFirst([
    'Sweep down to your thighs',
    'Arms almost straight',
    'Let it rise slowly',
    'Hands at shoulder height',
  ]),
  0.85,
  (p) => {
    const ankle: Point = [152, 298];
    const knee = polar(ankle, LENGTH.shin, -82);
    const hip = polar(knee, LENGTH.thigh, -102);
    const shoulder = polar(hip, LENGTH.torso, -68);
    const hand = polar(shoulder, 100, mix(-8, 80, p));
    const pulley: Point = [318, -20];
    return {
      pose: { hip, knee, ankle, foot: 0, shoulder, hand, elbow: armTo(shoulder, hand), nod: -8 },
      back: (
        <>
          <Stack x={392} lift={p} top={-36} />
          <Boom from={314} to={392} y={-31} />
          <Cable from={pulley} to={hand} />
        </>
      ),
      front: <Grip at={hand} />,
    };
  },
);

const curl = (p: number, x: number) => {
  const ankle: Point = [x, 298];
  const hip = polar(ankle, 162, -90);
  const shoulder = polar(hip, LENGTH.torso, -89);
  const elbow = shift(shoulder, 0, 53);
  const hand = polar(elbow, LENGTH.forearm, mix(80, -52, p));
  return { hip, knee: legTo(hip, ankle), ankle, foot: 0, shoulder, elbow, hand };
};

export const dumbbellCurl = sideScene(
  'A person stands with a dumbbell in each hand, palms forward. They curl them up without moving their elbows, then lower slowly.',
  ['biceps'],
  effortFirst(['Curl up', 'Elbows stay by your ribs', 'Lower slowly', 'Arms straight']),
  0.87,
  (p) => {
    const pose = curl(p, 215);
    return {
      pose,
      behind: <Dumbbell at={shift(pose.hand, 7, -3)} />,
      front: <Dumbbell at={pose.hand} />,
    };
  },
);

export const cableCurl = sideScene(
  'A person stands facing a low cable holding a short bar, palms up. They curl it up without moving their elbows, then lower slowly.',
  ['biceps'],
  effortFirst(['Curl up', 'Elbows stay by your ribs', 'Lower slowly', 'Arms straight']),
  0.87,
  (p) => {
    const pose = curl(p, 180);
    return {
      pose,
      back: (
        <>
          <Stack x={362} lift={p} top={20} />
          <Cable from={[300, 298]} to={pose.hand} />
          <Boom from={300} to={362} y={302} />
        </>
      ),
      front: <Grip at={pose.hand} />,
    };
  },
);
