import type { ComponentChildren, JSX } from 'preact';
import { bend, Body, LENGTH, type Muscle, type Point, type Pose } from './body';

export interface Phase {
  label: string;
  seconds: number;
  /** Where the movement is at the start and end of this phase. 0 is the start and 1 is the far end. */
  from: number;
  to: number;
  /** How hard the muscles are working, 0 to 1. */
  effort: number;
}

export interface Scene {
  description: string;
  muscles: Muscle[];
  phases: Phase[];
  /** For moves that never stop, like walking: this position looks just like 0. */
  cycle?: number;
  draw: (p: number, effort: number) => JSX.Element;
}

type Labels = [go: string, there: string, back: string, start: string];

/** Starts with the hard part, like a press or a pull. */
export const effortFirst = ([go, there, back, start]: Labels): Phase[] => [
  { label: go, seconds: 1.5, from: 0, to: 1, effort: 1 },
  { label: there, seconds: 0.8, from: 1, to: 1, effort: 0.9 },
  { label: back, seconds: 2.7, from: 1, to: 0, effort: 0.7 },
  { label: start, seconds: 0.7, from: 0, to: 0, effort: 0.35 },
];

/** Starts by lowering, like a squat. */
export const lowerFirst = ([go, there, back, start]: Labels): Phase[] => [
  { label: go, seconds: 2.7, from: 0, to: 1, effort: 0.7 },
  { label: there, seconds: 0.6, from: 1, to: 1, effort: 0.9 },
  { label: back, seconds: 1.5, from: 1, to: 0, effort: 1 },
  { label: start, seconds: 0.8, from: 0, to: 0, effort: 0.25 },
];

/** One side, then the other. */
export const bothSides = (reach: string, back: string, other: string): Phase[] => [
  { label: reach, seconds: 2, from: 0, to: 1, effort: 1 },
  { label: reach, seconds: 0.6, from: 1, to: 1, effort: 1 },
  { label: back, seconds: 1.6, from: 1, to: 0, effort: 0.6 },
  { label: other, seconds: 2, from: 0, to: -1, effort: 1 },
  { label: other, seconds: 0.6, from: -1, to: -1, effort: 1 },
  { label: back, seconds: 1.6, from: -1, to: 0, effort: 0.6 },
];

export const FLOOR = 313;

/** The floor, with everything scaled toward it so tall poses fit. */
export function Stage({ scale = 1, children }: { scale?: number; children: ComponentChildren }) {
  return (
    <g transform={`translate(${(1 - scale) * 225} ${(1 - scale) * 322}) scale(${scale})`}>
      <path class="cable" d="M-60 315H510" />
      {children}
    </g>
  );
}

interface Picture {
  pose: Pose;
  /** The far limbs. They copy the near ones, set back a little, unless changed here. */
  far?: Partial<Pose>;
  back?: ComponentChildren;
  behind?: ComponentChildren;
  between?: ComponentChildren;
  front?: ComponentChildren;
}

export const shift = ([x, y]: Point, dx: number, dy: number): Point => [x + dx, y + dy];

/** A scene seen from the side. */
export function sideScene(
  description: string,
  muscles: Muscle[],
  phases: Phase[],
  scale: number,
  picture: (p: number) => Picture,
): Scene {
  return {
    description,
    muscles,
    phases,
    draw(p, effort) {
      const { pose, far, back, behind, between, front } = picture(p);
      const set = {
        knee: shift(pose.knee, 6, -4),
        ankle: shift(pose.ankle, 7, -3),
        elbow: shift(pose.elbow, 7, -3),
        hand: shift(pose.hand, 7, -3),
      };
      return (
        <Stage scale={scale}>
          {back}
          <Body pose={pose} far={{ ...set, ...far }} {...{ muscles, effort, behind, between }} />
          {front}
        </Stage>
      );
    },
  };
}

export const armTo = (shoulder: Point, hand: Point, side: 1 | -1 = 1) =>
  bend(shoulder, hand, LENGTH.upperArm, LENGTH.forearm, side);
export const legTo = (hip: Point, ankle: Point) => bend(hip, ankle, LENGTH.thigh, LENGTH.shin, -1);

/** A point measured from the shoulder in the torso's own directions: `down` toward the hip, `out` to the front. */
export function onTorso(hip: Point, shoulder: Point, down: number, out: number): Point {
  const [dx, dy] = [(hip[0] - shoulder[0]) / LENGTH.torso, (hip[1] - shoulder[1]) / LENGTH.torso];
  return [shoulder[0] + dx * down + dy * out, shoulder[1] + dy * down - dx * out];
}
