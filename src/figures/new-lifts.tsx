import { FrontBody, LENGTH, lerp, mix, polar, type Point } from './body';
import { Band, Boom, Cable, Dumbbell, Grip, KneePad, Mat, Stack } from './props';
import { armTo, effortFirst, FLOOR, legTo, shift, sideScene, Stage, type Phase, type Scene } from './scene';

/* ---- Inner and outer thighs ---- */

/** Sitting and facing us. `open` is how far each knee is from the middle. */
function thighMachine(open: number, side: 1 | -1, muscle: 'innerThighs' | 'outerHips', effort: number) {
  const knees: [Point, Point] = [
    [225 - open, 214],
    [225 + open, 214],
  ];
  const hands: [Point, Point] = [
    [170, 190],
    [280, 190],
  ];
  return (
    <Stage>
      <path class="lever" d={`M150 306H300M225 306V200M170 196V206H280V196`} />
      <path class="pad-line" d="M208 70V190M242 70V190" />
      <rect class="pad" x="180" y="196" width="90" height="16" rx="7" />
      <FrontBody
        pose={{
          neck: [225, 74],
          hip: [225, 176],
          elbows: [
            [172, 138],
            [278, 138],
          ],
          hands,
          knees,
          ankles: [
            [225 - open * 0.92, 296],
            [225 + open * 0.92, 296],
          ],
        }}
        muscles={[muscle]}
        effort={effort}
      />
      {/* Outside the knees to push apart, and inside them to squeeze together. */}
      <KneePad at={knees[0]} side={side === 1 ? -1 : 1} />
      <KneePad at={knees[1]} side={side} />
      <Grip at={hands[0]} />
      <Grip at={hands[1]} />
    </Stage>
  );
}

export const hipAbduction: Scene = {
  description:
    'A person sits facing you with pads against the outsides of their knees. They push their knees apart, then come back together slowly.',
  muscles: ['outerHips'],
  phases: effortFirst(['Push your knees apart', 'Hold for a moment', 'Come back slowly', 'Knees together']),
  draw: (p, effort) => thighMachine(mix(20, 70, p), 1, 'outerHips', effort),
};

export const hipAdduction: Scene = {
  description:
    'A person sits facing you with their knees apart and pads against the insides of their knees. They squeeze their knees together, then open slowly.',
  muscles: ['innerThighs'],
  phases: effortFirst(['Squeeze your knees together', 'Hold for a moment', 'Open slowly', 'A light stretch']),
  draw: (p, effort) => thighMachine(mix(66, 25, p), -1, 'innerThighs', effort),
};

/* ---- The machine that helps ---- */

/** The knee pad on its lever, which pushes up from below. */
const Platform = ({ knee, lift, top }: { knee: Point; lift: number; top: number }) => (
  <>
    <Stack x={384} lift={lift} top={top} />
    <Boom from={330} to={384} y={top + 5} />
    <path class="frame" d={`M328 ${top}h9V${FLOOR}h-9Z`} />
    <path class="lever" d={`M${knee[0] - 20} ${knee[1] + 24}H332`} />
    <rect class="pad" x={knee[0] - 56} y={knee[1] + 13} width="80" height="13" rx="6" />
  </>
);

export const assistedPullUp = sideScene(
  'A person kneels on a padded platform that helps push them up. They pull until their chin is level with the handles, then lower slowly.',
  ['upperBack', 'biceps'],
  effortFirst(['Pull your elbows down', 'Chin level with your hands', 'Lower slowly', 'Arms straight']),
  0.8,
  (p) => {
    const hand: Point = [226, -22];
    const shoulder = lerp([206, 74], [198, 14], p);
    const hip = polar(shoulder, LENGTH.torso, mix(91, 86, p));
    const knee = polar(hip, LENGTH.thigh, 88);
    const ankle = polar(knee, LENGTH.shin, 177);
    return {
      pose: {
        hip,
        knee,
        ankle,
        foot: 100,
        shoulder,
        hand,
        elbow: armTo(shoulder, hand),
        nod: mix(-6, -10, p),
      },
      back: (
        <>
          <Platform knee={knee} lift={1 - p} top={-34} />
          <path class="lever" d="M226 -22H332" />
        </>
      ),
      front: <Grip at={hand} />,
    };
  },
);

export const assistedDip = sideScene(
  'A person kneels on a padded platform with a handle on each side. They bend their elbows to lower themselves, then push back up.',
  ['triceps', 'chest'],
  [
    { label: 'Lower slowly', seconds: 2.7, from: 0, to: 1, effort: 0.7 },
    { label: 'Upper arms about level', seconds: 0.6, from: 1, to: 1, effort: 0.9 },
    { label: 'Push up', seconds: 1.5, from: 1, to: 0, effort: 1 },
    { label: 'Arms straight', seconds: 0.8, from: 0, to: 0, effort: 0.3 },
  ],
  0.88,
  (p) => {
    const hand: Point = [212, 128];
    const shoulder = lerp([210, 28], [226, 78], p);
    const hip = polar(shoulder, LENGTH.torso, mix(93, 104, p));
    const knee = polar(hip, LENGTH.thigh, mix(88, 82, p));
    const ankle = polar(knee, LENGTH.shin, 177);
    return {
      pose: {
        hip,
        knee,
        ankle,
        foot: 100,
        shoulder,
        hand,
        elbow: armTo(shoulder, hand),
        nod: mix(0, -6, p),
      },
      back: (
        <>
          <Platform knee={knee} lift={p} top={-20} />
          <path class="lever" d="M212 128H332" />
        </>
      ),
      front: <Grip at={hand} />,
    };
  },
);

/* ---- Middle ---- */

const step = (label: string, from: number): Phase => ({
  label,
  seconds: 0.95,
  from,
  to: from + 1,
  effort: 0.8,
});

export const farmersCarry: Scene = {
  ...sideScene(
    'A person walks with a heavy dumbbell in each hand, standing tall with short, steady steps.',
    ['abs', 'shoulders'],
    [step('Walk tall', 0), step('Short, steady steps', 1)],
    0.87,
    (p) => {
      // One foot swings forward through the air while the other carries the weight back.
      const leg = (turn: number) => {
        const forward = -Math.cos(turn * Math.PI);
        const lift = Math.max(0, Math.sin(turn * Math.PI)) * 12;
        const behind = Math.max(0, -forward) * (1 - lift / 12);
        const ankle: Point = [222 + forward * 30, 298 - lift - behind * 9];
        return { ankle, foot: behind * 26 };
      };
      const [near, far] = [leg(p), leg(p + 1)];
      const hip: Point = [220, 137 + Math.abs(Math.cos(p * Math.PI)) * 3];
      const shoulder = polar(hip, LENGTH.torso, -87);
      const hand = shift(shoulder, 0, 100);
      return {
        pose: { hip, knee: legTo(hip, near.ankle), ...near, shoulder, hand, elbow: armTo(shoulder, hand) },
        far: { knee: legTo(hip, far.ankle), ...far },
        behind: <Dumbbell at={shift(hand, 7, -3)} turn={0} />,
        front: <Dumbbell at={hand} turn={0} />,
      };
    },
  ),
  cycle: 2,
};

export const cableTwist: Scene = {
  description:
    'A person stands side-on to a cable at chest height, facing you, holding the handle with both arms out in front. They turn away from the machine, then turn back slowly.',
  muscles: ['abs'],
  phases: effortFirst([
    'Turn away from the machine',
    'Hands stay in front of your chest',
    'Turn back slowly',
    'Arms nearly straight',
  ]),
  draw(p, effort) {
    const x = mix(-66, 66, p);
    const hands: [Point, Point] = [
      [225 + x - 5, 78],
      [225 + x + 5, 78],
    ];
    return (
      <Stage scale={0.86}>
        <Stack x={40} lift={0.2 + p * 0.6} top={0} />
        <path class="frame" d={`M82 0H90V${FLOOR}H82ZM40 0H90V9H40Z`} />
        <FrontBody
          pose={{
            neck: [225, 32],
            hip: [225, 134],
            elbows: [
              [205 + x * 0.55, 84],
              [245 + x * 0.55, 84],
            ],
            hands,
            knees: [
              [201, 216],
              [249, 216],
            ],
            ankles: [
              [195, 296],
              [255, 296],
            ],
          }}
          muscles={['abs']}
          effort={effort}
        />
        <Cable from={[92, 78]} to={hands[0]} />
        <Grip at={[225 + x, 78]} />
      </Stage>
    );
  },
};

/* ---- Bands ---- */

export const bandRow = sideScene(
  'A person sits on the floor with their legs out and a band around their feet. They pull the ends to their ribs, then let them go back slowly.',
  ['upperBack', 'biceps'],
  effortFirst([
    'Pull to your ribs',
    'Squeeze your shoulder blades',
    'Let it back slowly',
    'Sit tall, arms straight',
  ]),
  1,
  (p) => {
    const hip: Point = [140, 290];
    const ankle: Point = [299, 294];
    const shoulder = polar(hip, LENGTH.torso, mix(-86, -92, p));
    const hand = lerp(shift(shoulder, 88, 44), shift(shoulder, 34, 56), p);
    return {
      pose: {
        hip,
        knee: legTo(hip, ankle),
        ankle,
        foot: -84,
        shoulder,
        hand,
        elbow: armTo(shoulder, hand),
      },
      back: <Mat from={90} to={330} />,
      between: <Band from={hand} to={[312, 276]} />,
      front: <Grip at={hand} />,
    };
  },
);

export const bandPulldown = sideScene(
  'A person kneels facing a closed door with a band held at the top of it. They pull the ends down until their hands are by their shoulders, then let them rise slowly.',
  ['upperBack', 'biceps'],
  effortFirst(['Pull your elbows down', 'Hands by your shoulders', 'Let it rise slowly', 'Arms straight']),
  0.86,
  (p) => {
    const knee: Point = [176, 299];
    const hip = polar(knee, LENGTH.thigh, -92);
    const shoulder = polar(hip, LENGTH.torso, mix(-90, -98, p));
    const hand = lerp(polar(shoulder, 99, -66), shift(shoulder, 34, -2), p);
    return {
      pose: {
        hip,
        knee,
        ankle: [96, 301],
        foot: 178,
        shoulder,
        hand,
        elbow: armTo(shoulder, hand),
        nod: mix(-8, 0, p),
      },
      back: (
        <>
          <path class="frame" d={`M318 -30h8V${FLOOR}h-8Z`} />
          <Mat from={66} to={236} />
        </>
      ),
      between: <Band from={hand} to={[318, -26]} />,
      front: <Grip at={hand} />,
    };
  },
);

export const bandPullApart: Scene = {
  description:
    'A person faces you holding a band out in front of their chest. With arms nearly straight, they pull their hands apart until the band is close to their chest, then come back slowly.',
  muscles: ['shoulders', 'upperBack'],
  phases: effortFirst([
    'Pull your hands apart',
    'Band near your chest',
    'Come back slowly',
    'Arms nearly straight',
  ]),
  draw(p, effort) {
    const arm = (side: 1 | -1): [Point, Point] => [
      lerp([225 + side * 28, 66], [225 + side * 84, 52], p),
      lerp([225 + side * 26, 76], [225 + side * 128, 58], p),
    ];
    const [left, right] = [arm(-1), arm(1)];
    return (
      <Stage scale={0.86}>
        <FrontBody
          pose={{
            neck: [225, 32],
            hip: [225, 134],
            elbows: [left[0], right[0]],
            hands: [left[1], right[1]],
            knees: [
              [207, 216],
              [243, 216],
            ],
            ankles: [
              [203, 296],
              [247, 296],
            ],
          }}
          muscles={['shoulders']}
          effort={effort}
        />
        <Band from={left[1]} to={right[1]} />
      </Stage>
    );
  },
};

export const bandCurl = sideScene(
  'A person stands on the middle of a band with an end in each hand. They curl their hands up without moving their elbows, then lower slowly.',
  ['biceps'],
  effortFirst(['Curl up', 'Elbows stay by your ribs', 'Lower slowly', 'Arms straight']),
  0.87,
  (p) => {
    const ankle: Point = [215, 298];
    const hip = polar(ankle, 162, -90);
    const shoulder = polar(hip, LENGTH.torso, -89);
    const elbow = shift(shoulder, 0, 53);
    const hand = polar(elbow, LENGTH.forearm, mix(74, -50, p));
    return {
      pose: { hip, knee: legTo(hip, ankle), ankle, foot: 0, shoulder, elbow, hand },
      front: (
        <>
          <Band from={hand} to={[228, 310]} />
          <Grip at={hand} />
        </>
      ),
    };
  },
);
