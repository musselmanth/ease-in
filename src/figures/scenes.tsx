import type { JSX } from 'preact';
import { bend, Body, LENGTH, lerp, mix, polar, type Muscle, type Point, type Pose } from './body';

export interface Phase {
  label: string;
  seconds: number;
  /** Where the movement is at the start and end of this phase, from 0 (start) to 1 (far end). */
  from: number;
  to: number;
  /** How hard the muscles are working, 0 to 1. */
  effort: number;
}

export interface Scene {
  description: string;
  muscles: Muscle[];
  phases: Phase[];
  draw: (p: number, effort: number) => JSX.Element;
}

const legPress: Scene = {
  description:
    'A person sits in a leg press machine with their back against the pad. They push the foot plate away until their legs are nearly straight, then let it come back slowly.',
  muscles: ['quads', 'glutes'],
  phases: [
    { label: 'Push through your whole foot', seconds: 1.5, from: 0, to: 1, effort: 1 },
    { label: 'Stop before your knees lock', seconds: 0.7, from: 1, to: 1, effort: 0.8 },
    { label: 'Come back slowly', seconds: 2.8, from: 1, to: 0, effort: 0.7 },
    { label: 'Knees at about a right angle', seconds: 0.6, from: 0, to: 0, effort: 0.4 },
  ],
  draw(p, effort) {
    const hip: Point = [172, 246];
    const ankle: Point = [mix(278, 324, p), 208];
    const knee = bend(hip, ankle, LENGTH.thigh, LENGTH.shin, -1);
    const shoulder = polar(hip, LENGTH.torso, -114);
    const hand: Point = [182, 276];
    const elbow = bend(shoulder, hand, LENGTH.upperArm, LENGTH.forearm, 1);
    const pose: Pose = { hip, knee, ankle, foot: -86, shoulder, elbow, hand, nod: 14 };
    const plate = ankle[0] + 17;
    return (
      <>
        <path class="frame" d="M18 46H86V56H18ZM24 56H30V312H24ZM74 56H80V312H74Z" />
        <path class="cable" d={`M52 56V${166 - p * 40}`} />
        {[4, 5, 6, 7, 8].map((i) => (
          <rect key={i} class="plate unused" x="32" y={166 + i * 15} width="40" height="13" rx="2" />
        ))}
        <g transform={`translate(0 ${(-p * 40).toFixed(1)})`}>
          {[0, 1, 2, 3].map((i) => (
            <rect key={i} class="plate" x="32" y={166 + i * 15} width="40" height="13" rx="2" />
          ))}
          <rect class="grip" x="62" y="214" width="26" height="7" rx="3.5" />
        </g>

        <path class="frame" d="M18 312H432V322H18ZM150 284H164V312H150ZM196 284H210V312H196Z" />
        <path class="frame" d={`M${plate + 8} 230H${plate + 20}V300H${plate + 8}Z`} />
        <rect class="frame" x={plate - 8} y="298" width="46" height="14" rx="4" />
        <path
          class="pad"
          d="M86 116C92 109 103 110 107 118L153 256C155 264 151 270 144 272 137 273 132 269 130 262L83 131C81 125 82 120 86 116Z"
        />
        <rect class="pad" x="134" y="270" width="88" height="16" rx="8" />
        <Body
          pose={pose}
          far={{ ankle: [ankle[0], ankle[1] - 8], knee: [knee[0] + 3, knee[1] - 7] }}
          muscles={legPress.muscles}
          effort={effort}
          between={<rect class="grip" x="166" y="272" width="34" height="9" rx="4.5" />}
        />
        <rect class="grip" x={plate - 1} y="150" width="10" height="94" rx="4" />
      </>
    );
  },
};

const romanianDeadlift: Scene = {
  description:
    'A person stands holding two dumbbells. They push their hips back and lower the dumbbells close to their legs with a flat back, then stand up by driving their hips forward.',
  muscles: ['hamstrings', 'glutes'],
  phases: [
    { label: 'Push your hips straight back', seconds: 2.8, from: 0, to: 1, effort: 0.75 },
    { label: 'Back flat, feel the stretch', seconds: 0.7, from: 1, to: 1, effort: 1 },
    { label: 'Drive your hips forward', seconds: 1.6, from: 1, to: 0, effort: 1 },
    { label: 'Stand tall', seconds: 0.8, from: 0, to: 0, effort: 0.2 },
  ],
  draw(p, effort) {
    const ankle: Point = [222, 298];
    const knee = polar(ankle, LENGTH.shin, mix(-86, -84, p));
    const hip = polar(knee, LENGTH.thigh, mix(-92, -124, p));
    const shoulder = polar(hip, LENGTH.torso, mix(-88, -14, p));
    // The dumbbells stay close to the legs, from the thighs down past the knees.
    const reach = (LENGTH.upperArm + LENGTH.forearm) * 0.985;
    const handX = knee[0] + mix(20, 30, p);
    const hand: Point = [handX, shoulder[1] + Math.sqrt(reach ** 2 - (handX - shoulder[0]) ** 2)];
    const elbow = lerp(
      bend(shoulder, hand, LENGTH.upperArm, LENGTH.forearm, 1),
      lerp(shoulder, hand, 0.53),
      0.4,
    );
    const pose: Pose = { hip, knee, ankle, foot: 0, shoulder, elbow, hand, nod: mix(0, -14, p) };
    const farHand: Point = [hand[0] + 10, hand[1] - 3];
    // Seen end-on, because the palms face the thighs.
    const dumbbell = ([x, y]: Point) => (
      <g transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`}>
        <circle class="plate" r="15" />
        <circle class="grip" r="5.5" />
      </g>
    );
    const above = (point: Point) => polar(point, 29, mix(-88, -14, p) - 90).map((v) => v.toFixed(1));
    return (
      <g transform="translate(29 38) scale(0.87)">
        <path class="cable" d="M0 315H450" />
        <Body
          pose={pose}
          far={{ ankle: [ankle[0] + 10, ankle[1] - 3], knee: [knee[0] + 8, knee[1] - 2], hand: farHand }}
          muscles={romanianDeadlift.muscles}
          effort={effort}
          behind={dumbbell(farHand)}
        />
        {dumbbell(hand)}
        <path
          class="guide"
          style={{ opacity: p }}
          d={`M${above(hip).join(' ')}L${above(shoulder).join(' ')}`}
        />
      </g>
    );
  },
};

export const SCENES: Record<string, Scene> = { 'leg-press': legPress, 'db-rdl': romanianDeadlift };
