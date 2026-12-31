// A side-view figure facing right, built from joints. Each body part is a smooth shape drawn around the
// line between two joints, so any pose works. Working muscles are drawn on top of the same outline.
import type { ComponentChildren } from 'preact';

export type Point = [x: number, y: number];

export const LENGTH = { thigh: 84, shin: 80, torso: 96, upperArm: 54, forearm: 48 };

export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const lerp = (a: Point, b: Point, t: number): Point => [mix(a[0], b[0], t), mix(a[1], b[1], t)];

/** A point at a distance and an angle in degrees: 0 is right, 90 is down. */
export const polar = ([x, y]: Point, length: number, degrees: number): Point => {
  const r = (degrees * Math.PI) / 180;
  return [x + length * Math.cos(r), y + length * Math.sin(r)];
};

/** Finds the elbow or knee between two joints. `side` picks which way it bends. */
export function bend(from: Point, to: Point, first: number, second: number, side: 1 | -1): Point {
  const dx = to[0] - from[0];
  const dy = to[1] - from[1];
  const d = Math.min(Math.hypot(dx, dy), first + second - 0.01);
  const along = (first ** 2 - second ** 2 + d ** 2) / (2 * d);
  const out = Math.sqrt(Math.max(0, first ** 2 - along ** 2)) * side;
  const a = Math.atan2(dy, dx);
  return [
    from[0] + along * Math.cos(a) - out * Math.sin(a),
    from[1] + along * Math.sin(a) + out * Math.cos(a),
  ];
}

/** Half-widths along each part, evenly spaced from its first joint to its second. */
const PARTS = {
  thigh: { front: [17, 21, 21, 18, 14, 13], back: [21, 23, 20, 16, 13, 12] },
  shin: { front: [13, 13, 12, 10, 8, 7], back: [12, 17, 18, 13, 9, 8] },
  torso: { front: [13, 21, 23, 22, 21, 20], back: [17, 21, 20, 18, 18, 20] },
  upperArm: { front: [14, 15, 14, 12, 10.5], back: [15, 15, 13, 11.5, 10.5] },
  forearm: { front: [10.5, 11, 9.5, 7.5, 6.5], back: [10.5, 10.5, 9, 7.5, 6.5] },
  // Seen from the front, both sides are the same.
  thighFront: { front: [18, 20, 18, 14, 12.5], back: [18, 20, 18, 14, 12.5] },
  shinFront: { front: [12, 14, 12, 8, 7], back: [12, 14, 12, 8, 7] },
  torsoFront: { front: [30, 38, 36, 30, 27, 29], back: [30, 38, 36, 30, 27, 29] },
};
type Part = keyof typeof PARTS;

function sample(widths: number[], t: number) {
  const at = Math.min(Math.max(t, 0), 1) * (widths.length - 1);
  const i = Math.min(Math.floor(at), widths.length - 2);
  return mix(widths[i]!, widths[i + 1]!, at - i);
}

const f = (v: number) => v.toFixed(1);

/** A smooth closed curve through points. */
function closed(points: Point[]) {
  const n = points.length;
  const at = (i: number) => points[(i + n) % n]!;
  let path = `M${f(at(0)[0])} ${f(at(0)[1])}`;
  for (let i = 0; i < n; i++) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    path +=
      `C${f(p1[0] + (p2[0] - p0[0]) / 6)} ${f(p1[1] + (p2[1] - p0[1]) / 6)} ` +
      `${f(p2[0] - (p3[0] - p1[0]) / 6)} ${f(p2[1] - (p3[1] - p1[1]) / 6)} ${f(p2[0])} ${f(p2[1])}`;
  }
  return `${path}Z`;
}

/** A point beside a part: `t` runs along it, and `out` is how far toward its front. */
function beside(a: Point, b: Point, t: number, out: number): Point {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  return [
    mix(a[0], b[0], t) + ((b[1] - a[1]) / length) * out,
    mix(a[1], b[1], t) - ((b[0] - a[0]) / length) * out,
  ];
}

/** The outline of a part, or of a stretch of it. `grow` loosens it, for clothes, and `round` bows it backward. */
function outline(part: Part, a: Point, b: Point, t0 = 0, t1 = 1, grow = 0, round = 0) {
  const { front, back } = PARTS[part];
  const ts = Array.from({ length: 8 }, (_, i) => mix(t0, t1, i / 7));
  const points = ts.map((t) => beside(a, b, t, sample(front, t) + grow - round * Math.sin(Math.PI * t)));
  if (t1 === 1) points.push(beside(a, b, 1.07, 0));
  points.push(
    ...ts.reverse().map((t) => beside(a, b, t, -sample(back, t) - grow - round * Math.sin(Math.PI * t))),
  );
  if (t0 === 0) points.push(beside(a, b, -0.12, 0));
  return closed(points);
}

/** A muscle: a spindle along one side of a part. `depth` is how much of the width it covers. */
function muscle(
  part: Part,
  a: Point,
  b: Point,
  side: 'front' | 'back',
  t0: number,
  t1: number,
  depth: number,
  round = 0,
) {
  const sign = side === 'front' ? 1 : -1;
  const outer: Point[] = [];
  const inner: Point[] = [];
  for (let i = 0; i <= 6; i++) {
    const t = mix(t0, t1, i / 6);
    const width = sample(PARTS[part][side], t) - 1;
    const bow = -round * Math.sin(Math.PI * t);
    const belly = Math.sin((Math.PI * i) / 6) ** 0.7;
    outer.push(beside(a, b, t, sign * width + bow));
    if (i > 0 && i < 6) inner.unshift(beside(a, b, t, sign * width * (1 - depth * belly) + bow));
  }
  return closed([...outer, ...inner]);
}

export interface Pose {
  hip: Point;
  knee: Point;
  ankle: Point;
  /** Degrees the foot is turned. 0 is flat, pointing right. */
  foot: number;
  shoulder: Point;
  elbow: Point;
  hand: Point;
  /** Degrees the head tips forward from in line with the torso. */
  nod?: number;
  /** How far the back rounds, for crunches. */
  round?: number;
}

export type Muscle =
  | 'quads'
  | 'hamstrings'
  | 'glutes'
  /** The insides of the thighs and the outsides of the hips, which only show from the front. */
  | 'innerThighs'
  | 'outerHips'
  | 'chest'
  | 'upperBack'
  | 'lowerBack'
  | 'abs'
  | 'shoulders'
  | 'biceps'
  | 'triceps'
  | 'calves';

const place = ([x, y]: Point, degrees: number) => `translate(${f(x)} ${f(y)}) rotate(${f(degrees)})`;

function Leg({ pose: { hip, knee, ankle, foot } }: { pose: Pose }) {
  return (
    <>
      <path class="skin" d={outline('shin', knee, ankle)} />
      <path class="skin" d={outline('thigh', hip, knee)} />
      <path class="sock" d={outline('shin', knee, ankle, 0.8, 1, 0.8)} />
      <g transform={place(ankle, foot)}>
        <path class="shoe" d="M-11-7C-6-10 5-10 9-6 16-2 30-1 34 6 35 9 35 11 34 13H-13C-15 7-14-2-11-7Z" />
        <path class="sole" d="M-14 11H35V15C35 17-14 17-14 15Z" />
      </g>
      <circle class="shorts" cx={f(hip[0])} cy={f(hip[1])} r="21.5" />
      <path class="shorts" d={outline('thigh', hip, knee, 0, 0.6, 2)} />
    </>
  );
}

function Arm({ pose: { shoulder, elbow, hand } }: { pose: Pose }) {
  return (
    <>
      <path class="skin" d={outline('upperArm', shoulder, elbow)} />
      <path class="skin" d={outline('forearm', elbow, hand)} />
      <circle class="skin" cx={f(hand[0])} cy={f(hand[1])} r="8.5" />
      <path class="shirt sleeve" d={outline('upperArm', shoulder, elbow, 0, 0.55, 2)} />
    </>
  );
}

function Head({ pose: { shoulder, hip, nod = 0 } }: { pose: Pose }) {
  const lean = (Math.atan2(shoulder[0] - hip[0], hip[1] - shoulder[1]) * 180) / Math.PI;
  return (
    <g transform={place(shoulder, lean + nod)}>
      <path class="skin" d="M-10 4C-9-8-10-16-9-26L9-24C8-14 9-6 12 4Z" />
      <path
        class="skin"
        d="M-15-42C-16-58-4-65 6-63 15-62 19-55 18-48L23-40C23-38 20-37 19-37L18-29C17-23 10-22 5-23L-6-25C-12-29-15-35-15-42Z"
      />
      <path
        class="hair"
        d="M-12-30C-19-40-20-56-9-64 1-71 18-68 20-56 14-54 8-56 4-54 3-50 1-48 0-43-4-46-7-43-5-38-7-34-8-31-12-30Z"
      />
      <circle class="eye" cx="13" cy="-45" r="1.7" />
    </g>
  );
}

/**
 * Draws the figure with its working muscles highlighted. `effort` (0 to 1) is how hard they're working.
 * `behind` goes between the far limbs and the body, and `between` goes between the body and the near arm.
 */
export function Body(props: {
  pose: Pose;
  far: Partial<Pose>;
  muscles: Muscle[];
  effort: number;
  behind?: ComponentChildren;
  between?: ComponentChildren;
}) {
  const { pose, muscles, effort } = props;
  const { hip, knee, shoulder, elbow } = pose;
  const far = { ...pose, ...props.far };
  return (
    <>
      <g class="far">
        <Arm pose={far} />
        <Leg pose={far} />
      </g>
      {props.behind}
      <Head pose={pose} />
      <path class="shirt" d={outline('torso', shoulder, hip, 0, 0.94, 0, pose.round)} />
      <Leg pose={pose} />
      <g class="muscles" style={{ opacity: glow(effort) }}>
        {muscles.includes('quads') && <path d={muscle('thigh', hip, knee, 'front', 0.14, 0.97, 0.85)} />}
        {muscles.includes('hamstrings') && <path d={muscle('thigh', hip, knee, 'back', 0.3, 1, 0.85)} />}
        {muscles.includes('glutes') && <path d={muscle('thigh', hip, knee, 'back', -0.08, 0.27, 0.9)} />}
        {muscles.includes('calves') && <path d={muscle('shin', knee, pose.ankle, 'back', 0.04, 0.72, 0.9)} />}
        {muscles.includes('chest') && (
          <path d={muscle('torso', shoulder, hip, 'front', 0.04, 0.44, 0.85, pose.round)} />
        )}
        {muscles.includes('abs') && (
          <path d={muscle('torso', shoulder, hip, 'front', 0.4, 0.92, 0.6, pose.round)} />
        )}
        {muscles.includes('upperBack') && (
          <path d={muscle('torso', shoulder, hip, 'back', 0.03, 0.66, 0.9, pose.round)} />
        )}
        {muscles.includes('lowerBack') && (
          <path d={muscle('torso', shoulder, hip, 'back', 0.55, 0.93, 0.7, pose.round)} />
        )}
      </g>
      {props.between}
      <Arm pose={pose} />
      <ArmMuscles from={shoulder} to={elbow} muscles={muscles} effort={effort} />
    </>
  );
}

const glow = (effort: number) => mix(0.4, 0.95, effort);

function ArmMuscles(props: { from: Point; to: Point; muscles: Muscle[]; effort: number }) {
  const { from, to, muscles } = props;
  return (
    <g class="muscles" style={{ opacity: glow(props.effort) }}>
      {muscles.includes('shoulders') && <path d={outline('upperArm', from, to, 0, 0.42, 1)} />}
      {muscles.includes('biceps') && <path d={muscle('upperArm', from, to, 'front', 0.25, 1, 0.95)} />}
      {muscles.includes('triceps') && <path d={muscle('upperArm', from, to, 'back', 0.2, 1, 0.95)} />}
    </g>
  );
}

/** A pose seen from the front. Pairs are the person's right side (screen left when upright), then left. */
export interface FrontPose {
  neck: Point;
  hip: Point;
  elbows: [Point, Point];
  hands: [Point, Point];
  knees: [Point, Point];
  ankles: [Point, Point];
}

/** The joints beside a line down the body, `out` away from it. */
export const pairAt = (from: Point, to: Point, t: number, out: number): [Point, Point] => [
  beside(from, to, t, -out),
  beside(from, to, t, out),
];
export const FRONT = { shoulder: 33, shoulderDown: 0.13, hip: 13 };

export function FrontBody(props: {
  pose: FrontPose;
  muscles: Muscle[];
  effort: number;
  /** Which arms are working: both, or just one (0 or 1). */
  arm?: 0 | 1;
  /** Highlights the side of the waist nearest the floor when lying on one side. */
  side?: boolean;
}) {
  const { pose, muscles, effort } = props;
  const { neck, hip } = pose;
  const shoulders = pairAt(neck, hip, FRONT.shoulderDown, FRONT.shoulder);
  const hips = pairAt(neck, hip, 1, FRONT.hip);
  const lean = (Math.atan2(neck[0] - hip[0], hip[1] - neck[1]) * 180) / Math.PI;
  const both = [0, 1] as const;
  return (
    <>
      {both.map((i) => (
        <g key={i}>
          <path class="skin" d={outline('shinFront', pose.knees[i], pose.ankles[i])} />
          <path class="skin" d={outline('thighFront', hips[i], pose.knees[i])} />
          <path class="sock" d={outline('shinFront', pose.knees[i], pose.ankles[i], 0.8, 1, 0.8)} />
          <g transform={place(pose.ankles[i], lean)}>
            <path class="shoe" d="M-9-7H9C12 2 14 8 13 13H-13C-14 8-12 2-9-7Z" />
            <path class="sole" d="M-13 11H13V16H-13Z" />
          </g>
          <path class="shorts" d={outline('thighFront', hips[i], pose.knees[i], 0, 0.6, 2)} />
          <g class="muscles" style={{ opacity: glow(effort) }}>
            {muscles.includes('innerThighs') && (
              <path d={muscle('thighFront', hips[i], pose.knees[i], i ? 'back' : 'front', 0.1, 0.95, 0.9)} />
            )}
            {muscles.includes('outerHips') && (
              <path d={muscle('thighFront', hips[i], pose.knees[i], i ? 'front' : 'back', -0.05, 0.5, 0.9)} />
            )}
          </g>
        </g>
      ))}
      <path class="shirt" d={outline('torsoFront', neck, hip, 0, 0.96)} />
      <path class="shorts" d={outline('torsoFront', neck, hip, 0.9, 1.1)} />
      <g transform={place(neck, lean)}>
        <path class="skin" d="M-11 2V-24H11V2C6 9-6 9-11 2Z" />
        <path class="skin" d="M-17-46C-17-62 17-62 17-46 18-30 10-18 0-18-10-18-18-30-17-46Z" />
        <path
          class="hair"
          d="M-18-40C-22-64-8-68 1-67 12-67 21-60 18-40 16-46 15-50 12-53 3-50-6-51-12-53-15-50-16-46-18-40Z"
        />
        <circle class="eye" cx="-6.5" cy="-41" r="1.7" />
        <circle class="eye" cx="6.5" cy="-41" r="1.7" />
      </g>
      {muscles.includes('chest') && (
        <g class="muscles" style={{ opacity: glow(effort) }} transform={place(neck, lean)}>
          <path d="M-3 18C-12 13-28 14-31 27-32 41-14 45-3 39Z" />
          <path d="M3 18C12 13 28 14 31 27 32 41 14 45 3 39Z" />
        </g>
      )}
      {props.side && (
        <g class="muscles" style={{ opacity: glow(effort) }}>
          <path d={muscle('torsoFront', neck, hip, 'front', 0.35, 0.95, 0.6)} />
        </g>
      )}
      {both.map((i) => (
        <g key={i}>
          <Arm pose={{ shoulder: shoulders[i], elbow: pose.elbows[i], hand: pose.hands[i] } as Pose} />
          {(props.arm ?? i) === i && (
            <ArmMuscles from={shoulders[i]} to={pose.elbows[i]} muscles={muscles} effort={effort} />
          )}
        </g>
      ))}
    </>
  );
}
