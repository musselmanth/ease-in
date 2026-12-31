import { LENGTH, mix, polar, type Point } from './body';
import { Mat } from './props';
import { armTo, FLOOR, legTo, shift, sideScene, type Phase } from './scene';

const ease = (label: string, hold: string): Phase[] => [
  { label, seconds: 2.5, from: 0, to: 1, effort: 0.7 },
  { label: hold, seconds: 2.5, from: 1, to: 0.93, effort: 0.8 },
  { label: 'Breathe slowly', seconds: 2.5, from: 0.93, to: 1, effort: 0.8 },
  { label: 'Ease out', seconds: 1.5, from: 1, to: 0, effort: 0.3 },
];
const wall = <path class="frame" d={`M350-60H362V${FLOOR}H350Z`} />;

export const catCow = sideScene(
  'On hands and knees, a person slowly rounds their back up, then lets it sink.',
  ['upperBack', 'lowerBack'],
  [
    { label: 'Round your back up, breathe out', seconds: 3, from: 0, to: 1, effort: 0.9 },
    { label: 'Let it sink, breathe in', seconds: 3, from: 1, to: -1, effort: 0.6 },
    { label: 'Back to flat', seconds: 1.5, from: -1, to: 0, effort: 0.6 },
  ],
  1,
  (p) => {
    const hip: Point = [190, 217];
    const shoulder = polar(hip, LENGTH.torso, -3);
    const hand = shift(shoulder, 3, 92);
    return {
      pose: {
        hip,
        knee: [190, 300],
        ankle: [110, 301],
        foot: 178,
        shoulder,
        elbow: shift(shoulder, 1, 48),
        hand,
        nod: p * 26,
        round: p * 18,
      },
      back: <Mat from={60} to={390} />,
    };
  },
);

export const hipFlexor = sideScene(
  'A person kneels on one knee and shifts their hips forward to stretch the front of the back hip.',
  ['quads'],
  ease('Squeeze that glute, shift forward', 'Hold, chest tall'),
  0.95,
  (p) => {
    const knee: Point = [166, 299];
    const hip = polar(knee, LENGTH.thigh, mix(-86, -62, p));
    const shoulder = polar(hip, LENGTH.torso, -91);
    const farAnkle: Point = [282, 298];
    const farKnee = legTo(hip, farAnkle);
    const hand = shift(farKnee, -4, -16);
    return {
      pose: { hip, knee, ankle: [86, 301], foot: 178, shoulder, hand, elbow: armTo(shoulder, hand) },
      far: { knee: farKnee, ankle: farAnkle, foot: 0, hand: shift(hand, 7, -2) },
      back: <Mat from={60} to={236} />,
    };
  },
);

export const lyingHamstring = sideScene(
  'A person lies on their back, holds behind one thigh, and straightens that knee toward the ceiling.',
  ['hamstrings'],
  ease('Straighten your knee', 'A gentle pull, not pain'),
  1,
  (p) => {
    const hip: Point = [236, 291];
    const shoulder: Point = [140, 291];
    const knee = polar(hip, LENGTH.thigh, -96);
    const shin = mix(-10, -84, p);
    const hand = polar(hip, 52, -108);
    const farAnkle: Point = [320, 298];
    return {
      pose: {
        hip,
        knee,
        ankle: polar(knee, LENGTH.shin, shin),
        foot: shin - 78,
        shoulder,
        hand,
        elbow: armTo(shoulder, hand),
      },
      far: { knee: legTo(hip, farAnkle), ankle: farAnkle, foot: 0, hand: shift(hand, 6, -3) },
      back: <Mat from={50} to={390} />,
    };
  },
);

export const figureFour = sideScene(
  'A person lies on their back with one ankle crossed over the other knee and pulls that thigh toward them.',
  ['glutes'],
  ease('Pull the thigh toward you', 'Hold and relax your hips'),
  1,
  (p) => {
    const hip: Point = [236, 291];
    const shoulder: Point = [140, 291];
    const farHip = shift(hip, 6, -3);
    const farKnee = polar(farHip, LENGTH.thigh, mix(-76, -108, p));
    const ankle = polar(farHip, LENGTH.thigh * 0.86, mix(-70, -102, p));
    const knee = polar(hip, 62, mix(-28, -52, p));
    const hand = polar(farHip, 46, mix(-92, -122, p));
    return {
      pose: {
        hip,
        knee,
        ankle: shift(ankle, 4, 0),
        foot: -130,
        shoulder,
        hand,
        elbow: armTo(shoulder, hand),
      },
      far: {
        knee: farKnee,
        ankle: polar(farKnee, LENGTH.shin, mix(12, -14, p)),
        foot: mix(-70, -96, p),
        hand: shift(hand, 6, -2),
      },
      back: <Mat from={50} to={390} />,
    };
  },
);

export const standingQuad = sideScene(
  'A person stands on one leg with a hand on a wall and pulls the other heel toward their seat.',
  ['quads'],
  ease('Pull your heel toward your seat', 'Knees together, stand tall'),
  0.85,
  (p) => {
    const farAnkle: Point = [232, 298];
    const hip = polar(farAnkle, 162, -92);
    const shoulder = polar(hip, LENGTH.torso, -88);
    const knee = polar(hip, LENGTH.thigh, mix(84, 92, p));
    const ankle = polar(knee, LENGTH.shin, mix(-168, -116, p));
    const farHand: Point = [342, shoulder[1] + 44];
    const hand = shift(ankle, 2, -4);
    return {
      pose: { hip, knee, ankle, foot: mix(110, 150, p), shoulder, hand, elbow: armTo(shoulder, hand) },
      far: {
        ankle: farAnkle,
        knee: legTo(hip, farAnkle),
        foot: 0,
        hand: farHand,
        elbow: armTo(shoulder, farHand),
      },
      back: wall,
    };
  },
);

export const wallCalf = sideScene(
  'A person leans into a wall with one leg back, keeping that heel on the floor.',
  ['calves'],
  ease('Lean in, heel down', 'Back leg stays straight'),
  0.85,
  (p) => {
    const ankle: Point = [128, 298];
    const hip = polar(ankle, 163, mix(-72, -60, p));
    const knee = polar(ankle, LENGTH.shin, mix(-72, -60, p));
    const shoulder = polar(hip, LENGTH.torso, mix(-76, -70, p));
    const hand: Point = [342, shoulder[1] + 22];
    const farAnkle: Point = [258, 298];
    return {
      pose: { hip, knee, ankle, foot: 0, shoulder, hand, elbow: armTo(shoulder, hand) },
      far: { ankle: farAnkle, knee: legTo(hip, farAnkle), foot: 0, hand: shift(hand, 0, -8) },
      back: wall,
    };
  },
);

export const doorwayChest = sideScene(
  'A person puts one forearm on a door frame with the elbow at shoulder height, then steps gently forward.',
  ['chest'],
  ease('Step through gently', 'Hold, shoulder relaxed'),
  0.87,
  (p) => {
    const ankle: Point = [mix(218, 240, p), 298];
    const hip = polar(ankle, 162, -89);
    const shoulder = polar(hip, LENGTH.torso, -87);
    const elbow: Point = [198, shoulder[1] + 4];
    const farAnkle: Point = [196, 297];
    return {
      pose: { hip, knee: legTo(hip, ankle), ankle, foot: 0, shoulder, elbow, hand: [198, shoulder[1] - 44] },
      far: {
        ankle: farAnkle,
        knee: legTo(hip, farAnkle),
        foot: 6,
        hand: shift(hip, 10, 2),
        elbow: armTo(shoulder, shift(hip, 10, 2)),
      },
      back: <path class="frame" d={`M176-60H194V${FLOOR}H176Z`} />,
    };
  },
);

export const childsPose = sideScene(
  'A person kneels, sits back on their heels and reaches their arms forward along the floor.',
  ['upperBack', 'lowerBack'],
  ease('Sit back and reach forward', 'Let your chest sink'),
  1,
  (p) => {
    const knee: Point = [214, 299];
    const hip = polar(knee, LENGTH.thigh, mix(-140, -154, p));
    const shoulder = polar(hip, LENGTH.torso, mix(-62, 0, p));
    const hand: Point = [mix(228, 322, p), mix(262, 303, p)];
    return {
      pose: {
        hip,
        knee,
        ankle: [136, 301],
        foot: 178,
        shoulder,
        hand,
        elbow: armTo(shoulder, hand, p > 0.6 ? -1 : 1),
        nod: mix(0, 8, p),
        round: 10 * p,
      },
      back: <Mat from={60} to={400} />,
    };
  },
);
