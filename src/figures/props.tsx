import type { Point } from './body';
import { FLOOR } from './scene';

const n = (v: number) => v.toFixed(1);

/** A weight stack in its frame. The yellow pin sets the weight, and `lift` raises the plates above it. */
export function Stack({ x, lift, top = 60 }: { x: number; lift: number; top?: number }) {
  const base = 178;
  const up = n(-lift * 36);
  return (
    <g transform={`translate(${x} 0)`}>
      <path
        class="frame"
        d={`M-34 ${top}H34V${top + 9}H-34ZM-28 ${top}H-22V${FLOOR}H-28ZM22 ${top}H28V${FLOOR}H22Z`}
      />
      <path class="cable" d={`M0 ${top}V${n(base - lift * 36)}`} />
      {[4, 5, 6, 7, 8].map((i) => (
        <rect key={i} class="plate unused" x="-20" y={base + i * 15} width="40" height="13" rx="2" />
      ))}
      <g transform={`translate(0 ${up})`}>
        {[0, 1, 2, 3].map((i) => (
          <rect key={i} class="plate" x="-20" y={base + i * 15} width="40" height="13" rx="2" />
        ))}
        <rect class="grip" x="8" y={base + 48} width="26" height="7" rx="3.5" />
      </g>
    </g>
  );
}

export const Cable = ({ from, to }: { from: Point; to: Point }) => (
  <>
    <path class="cable" d={`M${n(from[0])} ${n(from[1])}L${n(to[0])} ${n(to[1])}`} />
    <circle class="frame" cx={from[0]} cy={from[1]} r="7" />
  </>
);

/** An arm from a weight stack that holds a pulley up high. */
export const Boom = ({ from, to, y }: { from: number; to: number; y: number }) => (
  <rect class="frame" x={Math.min(from, to)} y={y - 5} width={Math.abs(to - from)} height="10" rx="3" />
);

/** A handle or bar seen end-on. */
export const Grip = ({ at }: { at: Point }) => <circle class="grip" cx={n(at[0])} cy={n(at[1])} r="6.5" />;

/** A dumbbell. Without `turn` it's seen end-on. With it, it's seen from the side at that angle. */
export function Dumbbell({ at, turn }: { at: Point; turn?: number }) {
  if (turn === undefined)
    return (
      <g transform={`translate(${n(at[0])} ${n(at[1])})`}>
        <circle class="plate" r="14" />
        <circle class="grip" r="5" />
      </g>
    );
  return (
    <g transform={`translate(${n(at[0])} ${n(at[1])}) rotate(${n(turn)})`}>
      <rect class="grip" x="-14" y="-3" width="28" height="6" />
      <path class="plate" d="M-26-11H-12V11H-26ZM12-11H26V11H12Z" />
    </g>
  );
}

export function Bench({ from, to, top }: { from: number; to: number; top: number }) {
  const leg = `V${FLOOR}h10V${top + 10}`;
  return (
    <>
      <path class="frame" d={`M${from + 18} ${top + 10}${leg}ZM${to - 28} ${top + 10}${leg}Z`} />
      <rect class="pad" x={from} y={top} width={to - from} height="14" rx="6" />
    </>
  );
}

/** A seat under the hips, with a back pad if `back` gives the shoulder it should reach. */
export function Seat({ hip, back }: { hip: Point; back?: Point }) {
  const y = hip[1] + 22;
  return (
    <>
      <path class="frame" d={`M${hip[0] - 4} ${y + 8}h12V${FLOOR}h-12Z`} />
      <rect class="frame" x={hip[0] - 32} y={FLOOR - 8} width="70" height="8" rx="3" />
      {back && (
        <path class="pad-line" d={`M${n(hip[0] - 32)} ${n(y - 6)}L${n(back[0] - 31)} ${n(back[1] - 8)}`} />
      )}
      <rect class="pad" x={hip[0] - 30} y={y} width="78" height="14" rx="6" />
    </>
  );
}

/** A stretchy band. Its ends follow the hands. */
export const Band = ({ from, to }: { from: Point; to: Point }) => (
  <path class="band" d={`M${n(from[0])} ${n(from[1])}L${n(to[0])} ${n(to[1])}`} />
);

/** A pad on a lever that presses against one side of a knee, seen from the front. */
export const KneePad = ({ at, side }: { at: Point; side: 1 | -1 }) => (
  <rect class="pad" x={n(at[0] + side * 21 - 6)} y={n(at[1] - 24)} width="12" height="40" rx="6" />
);

export const Mat = ({ from, to }: { from: number; to: number }) => (
  <rect class="mat" x={from} y={FLOOR - 1} width={to - from} height="6" rx="3" />
);

export const Line = ({ from, to, show = 1 }: { from: Point; to: Point; show?: number }) => (
  <path class="guide" style={{ opacity: show }} d={`M${n(from[0])} ${n(from[1])}L${n(to[0])} ${n(to[1])}`} />
);
