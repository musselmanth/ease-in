import { LENGTH, lerp, mix, polar, type Point } from './body';
import { Dumbbell, Mat, Seat, Stack } from './props';
import { armTo, effortFirst, FLOOR, legTo, lowerFirst, onTorso, shift, sideScene } from './scene';

export const gobletSquat = sideScene(
  'A person holds a dumbbell upright against their chest. They sit down between their knees with their chest up, then stand.',
  ['quads', 'glutes'],
  lowerFirst(['Sit down between your knees', 'Chest up, heels down', 'Push the floor away', 'Stand tall']),
  0.87,
  (p) => {
    const ankle: Point = [212, 298];
    const knee = polar(ankle, LENGTH.shin, mix(-86, -62, p));
    const hip = polar(knee, LENGTH.thigh, mix(-93, -165, p));
    const shoulder = polar(hip, LENGTH.torso, mix(-88, -62, p));
    const hand = onTorso(hip, shoulder, 26, 32);
    return {
      pose: { hip, knee, ankle, foot: 0, shoulder, hand, elbow: armTo(shoulder, hand), nod: mix(0, -20, p) },
      between: <Dumbbell at={onTorso(hip, shoulder, 38, 35)} turn={mix(92, 118, p)} />,
    };
  },
);

export const stepUp = sideScene(
  'A person holding two dumbbells puts one foot on a box, stands up on that leg, then steps back down slowly.',
  ['quads', 'glutes'],
  effortFirst([
    'Stand up through your front heel',
    'Stand tall on the box',
    'Step down slowly',
    'Same foot stays on the box',
  ]),
  0.79,
  (p) => {
    const ankle: Point = [254, 250];
    const hip = lerp([200, 142], [250, 90], p);
    const shoulder = polar(hip, LENGTH.torso, mix(-74, -87, p));
    const hand = shift(shoulder, 5, 99);
    const farAnkle: Point = [
      mix(186, 252, p * p),
      mix(298, 247, Math.min(1, p * 1.5)) - 14 * Math.sin(Math.PI * p),
    ];
    const farHand = shift(hand, 9, -3);
    return {
      pose: {
        hip,
        knee: legTo(hip, ankle),
        ankle,
        foot: 0,
        shoulder,
        hand,
        elbow: armTo(shoulder, hand),
        nod: mix(-10, 0, p),
      },
      far: { ankle: farAnkle, knee: legTo(hip, farAnkle), foot: 25 * Math.sin(Math.PI * p), hand: farHand },
      back: <path class="pad" d={`M236 265H330V${FLOOR}H236Z`} />,
      behind: <Dumbbell at={farHand} turn={0} />,
      front: <Dumbbell at={hand} turn={0} />,
    };
  },
);

export const legCurl = sideScene(
  'A person sits in a leg curl machine with a pad behind their ankles. They curl their heels down and under the seat, then let them rise slowly.',
  ['hamstrings'],
  effortFirst(['Curl your heels under you', 'Squeeze', 'Let them rise slowly', 'Legs nearly straight']),
  1,
  (p) => {
    const hip: Point = [178, 214];
    const knee: Point = [262, 214];
    const shin = mix(8, 108, p);
    const ankle = polar(knee, LENGTH.shin, shin);
    const shoulder = polar(hip, LENGTH.torso, -102);
    const hand: Point = [212, 226];
    const roller = polar(polar(knee, 68, shin), 18, shin + 90);
    return {
      pose: { hip, knee, ankle, foot: shin - 88, shoulder, hand, elbow: armTo(shoulder, hand), nod: 8 },
      far: { knee: shift(knee, 2, -5), ankle: shift(ankle, 2, -5) },
      back: (
        <>
          <Stack x={62} lift={p} />
          <Seat hip={hip} back={shoulder} />
          <path class="frame" d={`M200 ${FLOOR - 8}V244h10V${FLOOR - 8}Z`} />
        </>
      ),
      front: (
        <>
          <path class="lever" d={`M${knee.join(' ')}L${roller.map((v) => v.toFixed(1)).join(' ')}`} />
          <circle class="frame" cx={knee[0]} cy={knee[1]} r="8" />
          <circle class="pad" cx={roller[0].toFixed(1)} cy={roller[1].toFixed(1)} r="11" />
          <circle class="grip" cx={roller[0].toFixed(1)} cy={roller[1].toFixed(1)} r="4.5" />
          <rect class="pad" x="212" y="174" width="34" height="18" rx="8" />
          <rect class="grip" x="198" y="222" width="30" height="8" rx="4" />
        </>
      ),
    };
  },
);

export const gluteBridge = sideScene(
  'A person lies on their back with knees bent and feet flat. They lift their hips until their body is straight from shoulders to knees, then lower slowly.',
  ['glutes', 'hamstrings'],
  effortFirst(['Lift your hips', 'Straight line, squeeze', 'Lower slowly', 'Feet close to your hips']),
  1,
  (p) => {
    const shoulder: Point = [150, 291];
    const hip = polar(shoulder, LENGTH.torso, mix(0, -27, p));
    const ankle: Point = [316, 298];
    const hand: Point = [238, 304];
    return {
      pose: {
        hip,
        knee: legTo(hip, ankle),
        ankle,
        foot: 0,
        shoulder,
        hand,
        elbow: [198, 303],
        nod: mix(0, 27, p),
      },
      far: { hand: [240, 300], elbow: [200, 299] },
      back: <Mat from={60} to={390} />,
    };
  },
);
