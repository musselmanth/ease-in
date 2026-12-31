import { FRONT, FrontBody, LENGTH, lerp, mix, pairAt, polar, type Point } from './body';
import { Boom, Cable, Grip, Line, Mat, Seat, Stack } from './props';
import {
  armTo,
  bothSides,
  effortFirst,
  FLOOR,
  legTo,
  onTorso,
  shift,
  sideScene,
  Stage,
  type Phase,
  type Scene,
} from './scene';

const hold = (...labels: string[]): Phase[] =>
  labels.map((label, i) => ({ label, seconds: 2.4, from: i % 2, to: (i + 1) % 2, effort: i % 2 ? 1 : 0.8 }));

export const deadBug = sideScene(
  'A person lies on their back with arms up and knees bent over their hips. They reach one arm back and straighten the opposite leg just above the floor, return, then do the other side.',
  ['abs'],
  bothSides('Opposite arm and leg reach out', 'Lower back stays down', 'Now the other side'),
  1,
  (p) => {
    const hip: Point = [246, 291];
    const shoulder: Point = [150, 291];
    const leg = (reach: number, dx: number) => {
      const knee = polar(shift(hip, dx, 0), LENGTH.thigh, mix(-90, -14, reach));
      const shin = mix(0, -8, reach);
      return { knee, ankle: polar(knee, LENGTH.shin, shin), foot: shin - 85 };
    };
    const arm = (reach: number, dx: number) => {
      const angle = mix(-90, -168, reach);
      return {
        elbow: polar(shift(shoulder, dx, 0), LENGTH.upperArm, angle),
        hand: polar(shift(shoulder, dx, 0), 101, angle),
      };
    };
    const near = Math.max(0, p);
    const far = Math.max(0, -p);
    return {
      pose: { hip, shoulder, ...leg(near, 0), ...arm(far, 0) },
      far: { ...leg(far, 7), ...arm(near, 7) },
      back: <Mat from={50} to={400} />,
    };
  },
);

export const reverseCrunch = sideScene(
  'A person lies on their back with knees bent over their hips. They curl their hips off the floor, bringing their knees toward their chest, then lower slowly.',
  ['abs'],
  effortFirst([
    'Curl your hips off the floor',
    'Knees toward your chest',
    'Lower slowly',
    'Knees over your hips',
  ]),
  1,
  (p) => {
    const shoulder: Point = [160, 291];
    const hip = polar(shoulder, LENGTH.torso, mix(0, -20, p));
    const knee = polar(hip, LENGTH.thigh, mix(-86, -140, p));
    const shin = mix(14, -42, p);
    const ankle = polar(knee, LENGTH.shin, shin);
    return {
      pose: {
        hip,
        knee,
        ankle,
        foot: shin - 70,
        shoulder,
        elbow: [208, 303],
        hand: [250, 305],
        nod: mix(0, 20, p),
        round: 9 * p,
      },
      far: { elbow: [210, 299], hand: [252, 301] },
      back: <Mat from={60} to={390} />,
    };
  },
);

export const birdDog = sideScene(
  'A person on their hands and knees reaches one arm forward and the opposite leg back, holds with level hips, then does the other side.',
  ['abs', 'lowerBack', 'glutes'],
  bothSides('Opposite arm and leg reach out', 'Hips stay level', 'Now the other side'),
  1,
  (p) => {
    const hip: Point = [190, 217];
    const shoulder = polar(hip, LENGTH.torso, -3);
    const leg = (reach: number, dx: number) => {
      const knee = polar(shift(hip, dx, 0), LENGTH.thigh, mix(90, 178, reach));
      const shin = mix(179, 181, reach);
      return { knee, ankle: polar(knee, LENGTH.shin, shin), foot: mix(178, 95, reach) };
    };
    const arm = (reach: number, dx: number) => {
      const from = shift(shoulder, dx, 0);
      const angle = mix(88, -6, reach);
      return { elbow: polar(from, LENGTH.upperArm * 0.93, angle), hand: polar(from, 93, angle) };
    };
    const near = Math.max(0, p);
    const far = Math.max(0, -p);
    return {
      pose: { hip, shoulder, ...leg(near, 0), ...arm(far, 0), nod: -4 },
      far: { ...leg(far, 7), ...arm(near, 7) },
      back: <Mat from={60} to={390} />,
      front: <Line from={shift(hip, 0, -30)} to={shift(shoulder, 0, -30)} show={Math.abs(p)} />,
    };
  },
);

export const plank = sideScene(
  'A person rests on their forearms and toes with their body in one straight line, squeezing their stomach and breathing.',
  ['abs', 'glutes'],
  hold('Breathe in', 'Breathe out and squeeze', 'Keep one straight line', 'Elbows under your shoulders'),
  1,
  (p) => {
    const shoulder: Point = [330, 247 - p];
    const ankle: Point = [73, 278];
    const along = (length: number) => lerp(shoulder, ankle, length / 260);
    return {
      pose: {
        shoulder,
        hip: along(96),
        knee: along(180),
        ankle,
        foot: 80,
        elbow: [330, 301],
        hand: [376, 304],
        nod: 2,
      },
      back: <Mat from={40} to={410} />,
      front: <Line from={shift(along(4), -4, -32)} to={shift(along(235), -4, -26)} />,
    };
  },
);

export const kneePlank = sideScene(
  'A person rests on their forearms and knees with their body straight from head to knees, squeezing their stomach and breathing.',
  ['abs', 'glutes'],
  hold('Breathe in', 'Breathe out and squeeze', 'Straight from head to knees', 'Elbows under your shoulders'),
  1,
  (p) => {
    const shoulder: Point = [306, 247 - p];
    const knee: Point = [133, 297];
    const hip = lerp(shoulder, knee, 96 / 180);
    return {
      pose: {
        shoulder,
        hip,
        knee,
        ankle: polar(knee, LENGTH.shin, -158),
        foot: 112,
        elbow: [306, 301],
        hand: [352, 304],
        nod: 2,
      },
      back: <Mat from={60} to={390} />,
      front: <Line from={shift(shoulder, -8, -32)} to={shift(knee, 4, -28)} />,
    };
  },
);

export const sidePlank: Scene = {
  description:
    'A person lies on their side, facing you, with their elbow under their shoulder. They lift their hips until their body is straight and hold.',
  muscles: ['abs'],
  phases: [
    { label: 'Lift your hips', seconds: 1.4, from: 0, to: 1, effort: 1 },
    { label: 'Hold one straight line', seconds: 3.4, from: 1, to: 1, effort: 1 },
    { label: 'Lower slowly', seconds: 1.4, from: 1, to: 0, effort: 0.5 },
    { label: 'Elbow under your shoulder', seconds: 0.8, from: 0, to: 0, effort: 0.2 },
  ],
  draw(p, effort) {
    const neck: Point = [328, mix(232, 222, p)];
    const hip = polar(neck, 102, mix(147, 165, p));
    const feet = polar(hip, LENGTH.thigh + LENGTH.shin - 4, mix(180.5, 165, p));
    const shoulders = pairAt(neck, hip, FRONT.shoulderDown, FRONT.shoulder);
    const handOnHip = polar(hip, 26, -80);
    return (
      <Stage>
        <Mat from={40} to={400} />
        <FrontBody
          pose={{
            neck,
            hip,
            elbows: [armTo(shoulders[0], handOnHip), [shoulders[1][0] + 2, 301]],
            hands: [handOnHip, [shoulders[1][0] + 34, 304]],
            knees: pairAt(hip, feet, 0.52, 12),
            ankles: pairAt(hip, feet, 1, 9),
          }}
          muscles={[]}
          effort={effort}
          side
        />
      </Stage>
    );
  },
};

export const cableCrunch = sideScene(
  'A person kneels facing a high cable with the rope beside their head. Keeping their hips still, they curl their ribs down toward their hips, then come up slowly.',
  ['abs'],
  effortFirst(['Curl your ribs to your hips', 'Hips stay still', 'Come up slowly', 'Rope beside your head']),
  0.98,
  (p) => {
    const knee: Point = [176, 299];
    const hip = polar(knee, LENGTH.thigh, -100);
    const shoulder = polar(hip, mix(96, 84, p), mix(-74, -22, p));
    const hand = onTorso(hip, shoulder, mix(-30, -14, p), mix(34, 46, p));
    const pulley: Point = [312, 24];
    return {
      pose: {
        hip,
        knee,
        ankle: [96, 301],
        foot: 178,
        shoulder,
        hand,
        elbow: armTo(shoulder, hand),
        nod: mix(4, 46, p),
        round: 20 * p,
      },
      back: (
        <>
          <Stack x={388} lift={p} top={8} />
          <Boom from={308} to={388} y={13} />
          <Mat from={66} to={236} />
          <Cable from={pulley} to={hand} />
        </>
      ),
      front: <Grip at={hand} />,
    };
  },
);

export const abMachine = sideScene(
  'A person sits in an ab crunch machine holding handles by their shoulders. They curl their ribs toward their hips, then come back up slowly.',
  ['abs'],
  effortFirst([
    'Curl your ribs to your hips',
    'Squeeze your stomach',
    'Come up slowly',
    "Don't let the weights touch",
  ]),
  1,
  (p) => {
    const hip: Point = [190, 226];
    const ankle: Point = [272, 298];
    const rest = polar(hip, LENGTH.torso, -96);
    const shoulder = polar(hip, mix(96, 86, p), mix(-94, -60, p));
    const hand = onTorso(hip, shoulder, -8, 36);
    const top = onTorso(hip, shoulder, -34, -26);
    const pivot = shift(hip, -34, -20);
    return {
      pose: {
        hip,
        knee: legTo(hip, ankle),
        ankle,
        foot: 0,
        shoulder,
        hand,
        elbow: armTo(shoulder, hand),
        nod: mix(0, 30, p),
        round: 15 * p,
      },
      back: (
        <>
          <Stack x={62} lift={p} />
          <Seat hip={hip} back={rest} />
          <path
            class="lever"
            d={`M${[pivot, top, hand].map((point) => point.map((v) => v.toFixed(1)).join(' ')).join('L')}`}
          />
        </>
      ),
      front: <Grip at={hand} />,
    };
  },
);

export const pallofPress = sideScene(
  'A person stands side-on to a cable at chest height, holding the handle at their chest. They press it straight out without letting it twist them, hold, then bring it back.',
  ['abs'],
  [
    { label: 'Press straight out', seconds: 1.5, from: 0, to: 1, effort: 0.9 },
    { label: "Hold, don't let it twist you", seconds: 2, from: 1, to: 1, effort: 1 },
    { label: 'Bring it back', seconds: 1.5, from: 1, to: 0, effort: 0.8 },
    { label: 'Handle at your chest', seconds: 0.8, from: 0, to: 0, effort: 0.5 },
  ],
  0.87,
  (p) => {
    const ankle: Point = [180, 298];
    const hip = polar(ankle, 160, -91);
    const shoulder = polar(hip, LENGTH.torso, -88);
    const hand = lerp(shift(shoulder, 38, 34), shift(shoulder, 96, 30), p);
    return {
      pose: { hip, knee: legTo(hip, ankle), ankle, foot: 0, shoulder, hand, elbow: armTo(shoulder, hand) },
      // The machine is beyond the person, so the cable pulls away from you.
      back: (
        <g class="distant">
          <Stack x={330} lift={0.25 + p * 0.5} top={-10} />
          <path class="frame" d={`M286-10H294V${FLOOR}H286ZM286-10H330V-1H286Z`} />
        </g>
      ),
      behind: <Cable from={[290, 66]} to={hand} />,
      front: <Grip at={hand} />,
    };
  },
);
