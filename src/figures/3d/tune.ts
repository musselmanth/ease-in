// What a side view can't show: how far apart the hands and feet are, where the elbows point, and which way the
// palms face. Everything else comes from the flat drawing of the same exercise.

/** Over is palms away or down, under is palms toward you or up, and in is palms facing each other. */
export type Hold =
  'over' | 'under' | 'in' | 'flat' | 'loose' | 'cup' | 'raise' | 'front' | 'side' | 'w' | 'apart';

/** Where a hand rests on the body: on the hip, hanging at the side, across the chest, on the front knee, up
 * against a door frame, or clasped behind a thigh. */
export type Rest = 'hip' | 'side' | 'chest' | 'knee' | 'frame' | 'behind-l' | 'behind-r';

export interface Tune {
  rest?: { l?: Rest; r?: Rest };
  /** The near ankle crosses over the far knee. */
  crossed?: boolean;
  /** Arms swing out to the sides from the shoulders. */
  wings?: boolean;
  hold?: Hold;
  /** Meters from the middle to each hand, or a pair for the start and the far end. */
  hands?: number | [number, number];
  /** How much the elbows point out to the sides, 0 to 1, or a pair. */
  elbows?: number | [number, number];
  /** Meters from the middle to each foot. */
  feet?: number;
  /** Degrees the toes turn out. */
  toes?: number;
  /** One handle for both hands, this long. */
  handle?: number;
  /** Both hands share one dumbbell. */
  one?: boolean;
  /** The hands or shoulders stay where the drawing has them, instead of the hips. */
  anchor?: 'hands' | 'shoulders';
  /** The hands hold something that can't move, so they don't follow the shoulders. */
  fixed?: boolean;
  /** Toes stay flat on whatever they're on while the heels rise. */
  toesDown?: boolean;
  /** Meters to move the hands forward, or the whole body up, at the start and the far end. */
  ahead?: [number, number];
  rise?: [number, number];
  /** Meters forward and up to move a bar and the hands on it. */
  nudge?: [number, number];
  /** Meters forward and up to move a pad so it touches without sinking in. */
  pad?: [number, number];
  /** The bar rests across the front of the hips. */
  onHips?: boolean;
  /** The standing leg stays straight. */
  tall?: boolean;
  /** The hand on the lifted leg's side takes hold of that foot. */
  grab?: boolean;
  /** The far hand and knee rest on a bench, which stands to that side. */
  support?: boolean;
  /** An arm off the floor is held out straight. */
  straight?: boolean;
  /** Pads that press down on the thighs. */
  lap?: boolean;
  /** Both sides copy the near one. */
  same?: boolean;
  /** Only the uprights behind, so they don't hide the person. */
  halfRack?: boolean;
  shoulderPads?: boolean;
  /** Tall frames stand in pairs, this far from the middle. */
  pair?: number;
  /** The knee pad follows the body up and down. */
  platform?: boolean;
  /** How wide a door is. */
  door?: number;
  /** The hands push down on something beside the body, instead of hanging from it. */
  below?: boolean;
  /** Degrees the chest turns, at the start and the far end. */
  twist?: [number, number];
  /** Meters from the middle to the table edge the hands hold. */
  edge?: number;
  /** How far to one side, and forward, a door frame stands. */
  wallAt?: [number, number];
  /** Meters a cable tower stands in front, so the cable passes ahead of the legs. */
  forward?: number;
  /** How wide a wall is. */
  wall?: number;
  /** How wide pads and boxes are. */
  wide?: number;
  /** Moves frames to the far side, for something the person stands beside. */
  beside?: number;
  /** Degrees around from straight ahead to look from. */
  view?: number;
}

const press: Tune = { hold: 'over', hands: [0.24, 0.31], elbows: 0.62 };
const legs: Tune = { hold: 'in', hands: 0.25, elbows: 0.2 };
const seated: Tune = { hold: 'in', hands: 0.24, elbows: 0.15, feet: 0.13 };
const barbell: Tune = { hold: 'over', hands: 0.24, elbows: 0.1, feet: 0.12, view: 48 };
const pushUp: Tune = { hold: 'flat', hands: 0.27, elbows: 0.5, feet: 0.07, fixed: true, toesDown: true };
const kneeling: Tune = { hold: 'flat', hands: 0.17, elbows: 0.1, feet: 0.12, fixed: true };
const supine: Tune = { rise: [-0.03, -0.03], hold: 'flat', hands: 0.3, elbows: 0.4, feet: 0.12, fixed: true };

export const TUNE: Record<string, Tune> = {
  // Legs
  'leg-press': { ...seated, hands: 0.27 },
  'goblet-squat': { hold: 'cup', hands: 0.118, elbows: 0.25, one: true, feet: 0.18, toes: 20 },
  squat: { hold: 'loose', elbows: 0.2, feet: 0.17, toes: 16, hands: [0.27, 0.17] },
  'back-squat': { hold: 'over', hands: 0.37, elbows: 0.35, feet: 0.18, toes: 18, fixed: true, view: 62 },
  'step-up': { ...legs, hands: 0.28 },
  'split-squat': {
    ...legs,
    hold: 'loose',
    hands: 0.2,
    elbows: 0.55,
    feet: 0.12,
    rest: { l: 'hip', r: 'hip' },
  },
  'db-split-squat': { ...legs, feet: 0.12, hands: 0.28 },
  'leg-extension': seated,
  'leg-curl': { ...seated, lap: true },
  'wall-sit': {
    hold: 'loose',
    hands: 0.15,
    elbows: 0.25,
    feet: 0.13,
    view: 40,
    rest: { l: 'side', r: 'side' },
  },
  'db-rdl': { hold: 'over', hands: [0.24, 0.19], elbows: 0.15, feet: 0.11, view: 128 },
  'barbell-rdl': { ...barbell, view: 128 },
  deadlift: { ...barbell, hands: 0.27, elbows: 0.45, rise: [0.075, 0], view: 50 },
  'single-leg-rdl': { hold: 'over', hands: 0.2, elbows: 0.1, feet: 0.05, view: 128 },
  'back-extension': {
    pad: [0.03, -0.02],
    hold: 'loose',
    hands: 0.08,
    elbows: 0.5,
    feet: 0.1,
    rest: { l: 'chest', r: 'chest' },
  },
  'glute-bridge': supine,
  'single-leg-bridge': supine,
  'hip-thrust': {
    anchor: 'shoulders',
    onHips: true,
    rise: [0.035, 0.035],
    hold: 'over',
    hands: 0.34,
    elbows: 0.8,
    feet: 0.16,
    fixed: true,
    wide: 1.0,
    view: 36,
  },
  'hip-abduction': { view: 48 },
  'hip-adduction': { view: 16 },
  'kb-swing': { hold: 'over', hands: 0.06, elbows: 0.15, toes: 12, handle: 0.22, view: 128, feet: 0.235 },
  'machine-calf-raise': {
    tall: true,
    ...seated,
    hands: 0.2,
    feet: 0.1,
    toesDown: true,
    wide: 0.5,
    shoulderPads: true,
    view: 112,
  },
  'db-calf-raise': { tall: true, ...legs, feet: 0.1, toesDown: true, wide: 0.5, view: 118, hands: 0.28 },
  'calf-raise': {
    tall: true,
    hold: 'flat',
    hands: 0.2,
    elbows: 0.2,
    feet: 0.06,
    toesDown: true,
    wide: 0.5,
    view: 122,
  },

  // Pushing
  'chest-press': { hold: 'over', hands: [0.28, 0.23], elbows: 0.6, feet: 0.16, view: 30 },
  'db-bench': press,
  'incline-press': press,
  'floor-press': { ...press, rise: [-0.03, -0.03], elbows: 0.5 },
  'barbell-bench': { hold: 'over', hands: 0.31, elbows: 0.62, feet: 0.2, halfRack: true, view: 42 },
  'push-up': pushUp,
  'close-push-up': { ...pushUp, hands: 0.18, elbows: 0.08 },
  'incline-push-up': { ...pushUp, wide: 0.7 },
  'pike-push-up': { ...pushUp, hands: 0.25, elbows: 0.45 },
  'db-shoulder-press': {
    hold: 'over',
    hands: [0.31, 0.2],
    elbows: 0.8,
    feet: 0.16,
    ahead: [-0.12, 0],
    view: 30,
  },
  'shoulder-press': {
    hold: 'over',
    hands: [0.31, 0.24],
    elbows: 0.8,
    feet: 0.16,
    ahead: [-0.1, 0],
    view: 32,
  },
  'barbell-press': { hold: 'over', hands: 0.24, elbows: 0.3, feet: 0.12, view: 22 },
  'kneeling-press': {
    hold: 'in',
    hands: [0.31, 0.19],
    elbows: 0.35,
    feet: 0.09,
    ahead: [-0.08, 0],
    view: 34,
    rest: { l: 'hip' },
  },
  'triceps-pushdown': { nudge: [0.1, 0], hold: 'over', hands: 0.14, elbows: 0.05, feet: 0.12, handle: 0.42 },
  'triceps-extension': {
    hold: 'in',
    hands: 0.058,
    elbows: 0.4,
    ahead: [0, -0.07],
    one: true,
    feet: 0.16,
    view: 84,
  },
  'assisted-dip': {
    hold: 'in',
    hands: 0.29,
    elbows: 0.15,
    anchor: 'hands',
    below: true,
    platform: true,
    feet: 0.1,
    view: 60,
  },
  'chest-fly': { pad: [0, -0.042], hold: 'front' },
  'lateral-raise': { hold: 'raise' },
  'cable-lateral-raise': { forward: 0.28, hold: 'raise' },
  'jumping-jack': { hold: 'raise' },
  'side-plank': { hold: 'side' },

  // Pulling
  'cable-row': { nudge: [0.03, 0.08], hold: 'in', hands: 0.09, elbows: 0.4, feet: 0.13, view: 78 },
  'row-machine': { pad: [0.038, 0.035], hold: 'in', hands: 0.2, elbows: 0.25, feet: 0.15, view: 100 },
  'db-row': { hold: 'in', support: true, hands: 0.17, elbows: 0.1, feet: 0.1 },
  'barbell-row': { ...barbell, nudge: [0.09, 0], hands: 0.25, elbows: 0.3 },
  'lat-pulldown': { hold: 'over', hands: [0.33, 0.33], elbows: 0.6, handle: 1.05, feet: 0.15, view: 128 },
  'straight-arm-pulldown': { hold: 'over', hands: 0.2, elbows: 0.25, handle: 0.55, feet: 0.12, view: 78 },
  'pull-up': { hold: 'over', hands: 0.29, elbows: 0.6, handle: 1.1, anchor: 'hands', feet: 0.08, view: 118 },
  'assisted-pull-up': {
    hold: 'over',
    hands: 0.29,
    elbows: 0.6,
    anchor: 'hands',

    feet: 0.1,
    view: 118,
  },
  'band-row': { hold: 'in', hands: 0.16, elbows: 0.2, feet: 0.08, view: 60 },
  'band-pulldown': { door: 0.8, hold: 'in', hands: [0.2, 0.27], elbows: 0.45, feet: 0.12, view: 118 },
  'band-pull-apart': { hold: 'apart' },
  'band-curl': { hold: 'under', elbows: 0.05, feet: 0.11, view: 40, hands: 0.24 },
  'table-row': {
    edge: 0.26,
    rise: [0.08, 0.02],
    hold: 'in',
    hands: 0.3,
    elbows: 0.45,
    anchor: 'hands',
    feet: 0.12,
    wide: 0.52,
    pair: 0.22,
  },
  'face-pull': { hold: 'in', hands: [0.085, 0.27], elbows: [0.3, 0.85], feet: 0.12 },
  'reverse-fly': {
    hold: 'in',
    hands: [0.17, 0.66],
    elbows: 0.3,
    feet: 0.12,
    same: true,
    view: 40,
    wings: true,
  },
  'prone-w': { hold: 'w', feet: 0.08, rise: [0.05, 0.02], view: 40 },
  'db-curl': { hold: 'under', elbows: 0.05, feet: 0.11, view: 40, hands: 0.26 },
  'hammer-curl': { hold: 'in', elbows: 0.05, feet: 0.11, view: 40, hands: 0.26 },
  'cable-curl': { ahead: [0.05, 0], hold: 'under', hands: 0.19, elbows: 0.05, handle: 0.55, feet: 0.11 },

  // Middle
  'farmers-carry': { hold: 'in', hands: 0.28, elbows: 0.1, feet: 0.07, toes: 4, view: 40 },
  'cable-twist': { twist: [-48, 42], hold: 'raise', view: 14 },
  'dead-bug': { rise: [-0.03, -0.03], straight: true, hold: 'loose', hands: 0.18, elbows: 0.1, feet: 0.11 },
  'bird-dog': { straight: true, ...kneeling, hands: 0.16 },
  'reverse-crunch': { ...supine, feet: 0.08 },
  plank: { hold: 'flat', hands: 0.15, elbows: 0.1, feet: 0.08, fixed: true, toesDown: true },
  'knee-plank': { hold: 'flat', hands: 0.15, elbows: 0.1, feet: 0.09, fixed: true },
  'cable-crunch': { hold: 'in', hands: 0.1, elbows: 0.4, feet: 0.12 },
  'ab-machine': { hold: 'in', hands: 0.2, elbows: 0.35, feet: 0.14, view: 48 },
  'pallof-press': { hold: 'in', hands: 0.055, elbows: 0.4, feet: 0.16, view: 40 },
  'mountain-climber': { ...pushUp, hands: 0.2, elbows: 0.2 },
  'high-knees': { hold: 'loose', elbows: 0.1, feet: 0.1, hands: 0.26 },

  // Stretches
  'stretch-cat-cow': kneeling,
  'stretch-hip-flexor': {
    hold: 'loose',
    hands: 0.1,
    elbows: 0.4,
    feet: 0.1,
    fixed: true,
    rest: { l: 'knee', r: 'knee' },
  },
  'stretch-hamstring': {
    rise: [-0.03, -0.03],
    hold: 'loose',
    hands: 0.05,
    elbows: 0.4,
    feet: 0.1,
    rest: { l: 'behind-r', r: 'behind-r' },
  },
  'stretch-figure-four': {
    rise: [-0.03, -0.03],
    hold: 'loose',
    hands: 0.08,
    elbows: 0.4,
    feet: 0.1,
    rest: { l: 'behind-l', r: 'behind-l' },
    crossed: true,
  },
  'stretch-quad': { grab: true, hold: 'loose', hands: 0.13, elbows: 0.2, feet: 0.1, view: 70 },
  'stretch-calf': { hold: 'flat', hands: 0.19, elbows: 0.2, feet: 0.1, fixed: true, view: 75 },
  'stretch-chest': {
    hold: 'loose',
    hands: 0.24,
    elbows: 0.1,
    feet: 0.1,
    fixed: true,
    wall: 0.12,
    view: 18,
    wallAt: [-0.515, 0.08],
    rest: { r: 'frame' },
  },
  'stretch-child': { hold: 'flat', hands: 0.17, elbows: 0.4, feet: 0.12, fixed: true },
  'stretch-sit-to-stand': { hold: 'loose', elbows: 0.2, feet: 0.13, wide: 0.42, hands: [0.2, 0.27] },
  'stretch-heel-raise': {
    tall: true,
    hold: 'loose',
    hands: 0.24,
    elbows: 0.15,
    feet: 0.08,
    toesDown: true,
    beside: 0.42,
    view: 125,
  },
  'stretch-heel-to-toe': { hold: 'loose', hands: 0.24, elbows: 0.15, beside: 0.42, feet: 0.03 },
  'stretch-one-foot': { hold: 'loose', hands: 0.24, elbows: 0.15, feet: 0.07, beside: 0.42 },
};
