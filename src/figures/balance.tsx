import { LENGTH, mix, polar, type Point } from './body';
import { armTo, FLOOR, legTo, shift, sideScene, type Phase } from './scene';

/** Something steady at hip height to rest a hand on, behind the person. */
const COUNTER = 142;
const Counter = () => (
  <>
    <path class="frame" d={`M84 ${COUNTER}H96V${FLOOR}H84ZM374 ${COUNTER}H386V${FLOOR}H374Z`} />
    <rect class="frame" x="62" y={COUNTER - 6} width="346" height="12" rx="4" />
  </>
);
const onCounter = (x: number): Point => [x, COUNTER - 12];

const hold = (label: string, steady: string): Phase[] => [
  { label, seconds: 1.8, from: 0, to: 1, effort: 0.8 },
  { label: steady, seconds: 4, from: 1, to: 1, effort: 0.9 },
  { label: 'Back to both feet', seconds: 1.6, from: 1, to: 0, effort: 0.4 },
  { label: 'Stand tall', seconds: 0.8, from: 0, to: 0, effort: 0.3 },
];

export const sitToStand = sideScene(
  'A person sits on a chair, leans forward, stands all the way up, then sits back down slowly.',
  ['quads', 'glutes'],
  [
    { label: 'Lean forward and stand up', seconds: 1.8, from: 0, to: 1, effort: 1 },
    { label: 'Stand tall', seconds: 1, from: 1, to: 1, effort: 0.4 },
    { label: 'Sit down slowly', seconds: 2.8, from: 1, to: 0, effort: 0.8 },
    { label: 'Feet flat', seconds: 0.8, from: 0, to: 0, effort: 0.3 },
  ],
  0.87,
  (p) => {
    const ankle: Point = [242, 298];
    // The weight goes over the feet first, and up second.
    const hip: Point = [mix(168, 236, Math.min(1, p * 1.25)), mix(217, 137, p ** 1.3)];
    const shoulder = polar(hip, LENGTH.torso, -88 + 38 * Math.sin(Math.PI * Math.min(1, p * 1.1 + 0.02)));
    const hand = shift(shoulder, mix(70, 8, p ** 2), mix(58, 98, p ** 2));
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
          <path class="frame" d={`M126 140H135V${FLOOR}H126ZM198 248H207V${FLOOR}H198Z`} />
          <rect class="pad" x="124" y="239" width="90" height="12" rx="5" />
          <rect class="pad" x="122" y="138" width="13" height="62" rx="6" />
        </>
      ),
    };
  },
);

export const heelRaise = sideScene(
  'A person stands with a hand on a counter, rises onto their toes, pauses, then lowers their heels.',
  ['calves'],
  [
    { label: 'Rise onto your toes', seconds: 1.6, from: 0, to: 1, effort: 1 },
    { label: 'Pause at the top', seconds: 1.4, from: 1, to: 1, effort: 1 },
    { label: 'Lower slowly', seconds: 2.4, from: 1, to: 0, effort: 0.7 },
    { label: 'Heels down', seconds: 0.6, from: 0, to: 0, effort: 0.3 },
  ],
  0.87,
  (p) => {
    const ankle: Point = [mix(218, 226, p), mix(298, 281, p)];
    const hip = polar(ankle, 162, mix(-91, -89, p));
    const shoulder = polar(hip, LENGTH.torso, -89);
    const farHand = onCounter(hip[0] + 40);
    const hand = shift(shoulder, 5, 100);
    return {
      pose: {
        hip,
        knee: legTo(hip, ankle),
        ankle,
        foot: 38 * p,
        shoulder,
        hand,
        elbow: armTo(shoulder, hand),
      },
      far: { hand: farHand, elbow: armTo(shoulder, farHand) },
      back: <Counter />,
    };
  },
);

export const heelToToe = sideScene(
  'A person stands with a hand on a counter and puts one foot right in front of the other, heel to toe.',
  ['calves', 'glutes'],
  hold('Bring your heel to your toes', 'Hold still, look ahead'),
  0.87,
  (p) => {
    const farAnkle: Point = [204, 298];
    const ankle: Point = [mix(211, 256, p), 298 - 24 * Math.sin(Math.PI * p)];
    const hip: Point = [mix(208, 229, p), 138];
    const shoulder = polar(hip, LENGTH.torso, -89);
    const farHand = onCounter(hip[0] + 40);
    const hand = shift(shoulder, 5, 100);
    return {
      pose: { hip, knee: legTo(hip, ankle), ankle, foot: 0, shoulder, hand, elbow: armTo(shoulder, hand) },
      far: {
        ankle: farAnkle,
        knee: legTo(hip, farAnkle),
        foot: 0,
        hand: farHand,
        elbow: armTo(shoulder, farHand),
      },
      back: <Counter />,
    };
  },
);

export const oneFoot = sideScene(
  'A person stands with a hand on a counter, lifts one foot off the floor, holds, then puts it back down.',
  ['glutes'],
  hold('Lift one foot', 'Hold still, look ahead'),
  0.87,
  (p) => {
    const farAnkle: Point = [222, 298];
    const hip = polar(farAnkle, 161, -90);
    const shoulder = polar(hip, LENGTH.torso, -89);
    const knee = polar(hip, LENGTH.thigh, mix(86, 38, p));
    const shin = mix(96, 104, p);
    const farHand = onCounter(hip[0] + 40);
    const hand = shift(shoulder, 5, 100);
    return {
      pose: {
        hip,
        knee,
        ankle: polar(knee, LENGTH.shin, shin),
        foot: mix(0, 14, p),
        shoulder,
        hand,
        elbow: armTo(shoulder, hand),
      },
      far: {
        ankle: farAnkle,
        knee: legTo(hip, farAnkle),
        foot: 0,
        hand: farHand,
        elbow: armTo(shoulder, farHand),
      },
      back: <Counter />,
    };
  },
);
