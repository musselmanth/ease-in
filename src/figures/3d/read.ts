// Reads a flat drawing back into joints and equipment, so both kinds of figure share one description of each
// exercise. The flat drawing says where everything is, and `tune.ts` adds what a side view can't show.
import type { ComponentChildren, VNode } from 'preact';
import { Bar, Plates, Rack } from '../barbell';
import { Body, FrontBody, type FrontPose, type Point, type Pose } from '../body';
import { Band, Bench, Boom, Cable, Dumbbell, Grip, KneePad, Line, Seat, Stack } from '../props';
import type { Scene } from '../scene';

export type Part =
  | { kind: 'stack'; x: number; lift: number; top: number }
  | { kind: 'cable'; from: Point; to: Point }
  | { kind: 'band'; from: Point; to: Point }
  | { kind: 'kneepad'; at: Point; side: 1 | -1 }
  | { kind: 'boom'; from: number; to: number; y: number }
  | { kind: 'grip'; at: Point }
  | { kind: 'dumbbell'; at: Point; turn?: number }
  | { kind: 'barbell'; at: Point }
  | { kind: 'rack'; from: number; to: number; catchAt: number }
  | { kind: 'bench'; from: number; to: number; top: number }
  | { kind: 'seat'; hip: Point; back?: Point }
  | { kind: 'round'; at: Point; radius: number; paint: string }
  | { kind: 'shape'; points: Point[]; paint: string }
  | { kind: 'line'; points: Point[]; paint: string };
/** `far` parts belong to the other side of the body, or stand beyond it. */
export type Placed = Part & { distant?: boolean };

export interface Reading {
  pose?: Pose;
  far?: Pose;
  front?: FrontPose;
  parts: Placed[];
}

/** Follows a path well enough for the straight-sided shapes these drawings use. */
export function follow(d: string): { points: Point[]; closed: boolean }[] {
  const runs: { points: Point[]; closed: boolean }[] = [];
  const tokens = d.match(/[a-zA-Z]|-?\d*\.?\d+(?:e-?\d+)?/g) ?? [];
  let command = '';
  let [x, y] = [0, 0];
  let i = 0;
  const number = () => Number(tokens[i++]);
  while (i < tokens.length) {
    if (/[a-zA-Z]/.test(tokens[i]!)) command = tokens[i++]!;
    if (command === 'Z' || command === 'z') {
      const run = runs.at(-1);
      if (run) run.closed = true;
      continue;
    }
    if (command === 'H') x = number();
    else if (command === 'h') x += number();
    else if (command === 'V') y = number();
    else if (command === 'v') y += number();
    else if (command === 'C') {
      i += 4;
      [x, y] = [number(), number()];
    } else [x, y] = [number(), number()];
    if (command === 'M') {
      runs.push({ points: [[x, y]], closed: false });
      command = 'L';
    } else runs.at(-1)?.points.push([x, y]);
  }
  return runs;
}

type Props = Record<string, any>;
const isNode = (x: unknown): x is VNode<Props> => typeof x === 'object' && x !== null && 'type' in x;

export function read(scene: Scene, p: number): Reading {
  const reading: Reading = { parts: [] };
  const { parts } = reading;

  const visit = (node: ComponentChildren, dx: number, dy: number, distant: boolean) => {
    if (Array.isArray(node)) return node.forEach((child) => visit(child, dx, dy, distant));
    if (!isNode(node)) return;
    const props = node.props as Props;
    const at = ([x, y]: Point): Point => [x + dx, y + dy];
    const add = (part: Part) => void parts.push(distant ? { ...part, distant } : part);
    const { type } = node as { type: unknown };

    if (type === Body) {
      reading.pose = props.pose;
      reading.far = { ...props.pose, ...props.far };
      visit(props.behind, dx, dy, distant);
      return visit(props.between, dx, dy, distant);
    }
    if (type === FrontBody) return void (reading.front = props.pose);
    if (type === Line) return;
    if (type === Stack)
      return add({ kind: 'stack', x: props.x + dx, lift: props.lift, top: props.top ?? 60 });
    if (type === Cable) return add({ kind: 'cable', from: at(props.from), to: at(props.to) });
    if (type === Band) return add({ kind: 'band', from: at(props.from), to: at(props.to) });
    if (type === KneePad) return add({ kind: 'kneepad', at: at(props.at), side: props.side });
    if (type === Boom) return add({ kind: 'boom', from: props.from, to: props.to, y: props.y });
    if (type === Grip) return add({ kind: 'grip', at: at(props.at) });
    if (type === Dumbbell) return add({ kind: 'dumbbell', at: at(props.at), turn: props.turn });
    if (type === Plates) return;
    if (type === Bar) return add({ kind: 'barbell', at: at(props.at) });
    if (type === Rack) return add({ kind: 'rack', from: props.from, to: props.to, catchAt: props.catchAt });
    if (type === Bench) return add({ kind: 'bench', from: props.from, to: props.to, top: props.top });
    if (type === Seat) return add({ kind: 'seat', hip: props.hip, back: props.back });
    // Anything else is made of the shapes below.
    if (typeof type === 'function')
      return visit((type as (props: Props) => ComponentChildren)(props), dx, dy, distant);

    const [paint = ''] = String(props.class ?? '').split(' ');
    if (type === 'path') {
      if (paint === 'cable' || paint === 'guide') return;
      for (const { points, closed } of follow(props.d))
        add({ kind: closed ? 'shape' : 'line', points: points.map(at), paint });
    } else if (type === 'rect') {
      const [x, y, w, h] = [props.x, props.y, props.width, props.height].map(Number) as [
        number,
        number,
        number,
        number,
      ];
      const corners: Point[] = [
        [x, y],
        [x + w, y],
        [x + w, y + h],
        [x, y + h],
      ];
      // A small handle drawn as a rectangle is seen from its end.
      if (paint === 'grip' && w < 40 && h < 14) add({ kind: 'grip', at: at([x + w / 2, y + h / 2]) });
      else add({ kind: 'shape', points: corners.map(at), paint });
    } else if (type === 'circle') {
      // Two circles are a dumbbell seen from its end.
      if (paint === 'plate' && Number(props.r) === 15)
        return add({ kind: 'dumbbell', at: at([Number(props.cx ?? 0), Number(props.cy ?? 0)]) });
      if (paint === 'ring' || (paint === 'grip' && Number(props.r) === 5.5)) return;
      add({
        kind: 'round',
        at: at([Number(props.cx ?? 0), Number(props.cy ?? 0)]),
        radius: Number(props.r),
        paint,
      });
    } else if (type === 'g') {
      const [, x, y] = /translate\(\s*(-?[\d.]+)[ ,]+(-?[\d.]+)/.exec(props.transform ?? '') ?? [];
      // Scaling only makes tall drawings fit, so it means nothing here.
      const moved = !/scale/.test(props.transform ?? '');
      visit(
        props.children,
        dx + (moved ? Number(x ?? 0) : 0),
        dy + (moved ? Number(y ?? 0) : 0),
        distant || paint === 'distant',
      );
    } else visit(props.children, dx, dy, distant);
  };
  visit(scene.draw(p, 1), 0, 0, false);
  return reading;
}
