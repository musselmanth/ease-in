// Puts the person and the equipment where one moment of an exercise has them.
import { Quaternion, Vector3 } from 'three';
import { mix, type FrontPose, type Point, type Pose } from '../body';
import { clamp, least, SIDES, sign, turnBy, v, X, Y, Z, type Person, type Side } from './person';
import type { Paint, Props } from './props';
import type { Placed, Reading } from './read';
import { room } from './room';
import type { Rest, Tune } from './tune';

const FLOOR = 313;
const MIDDLE = 225;
/** The flat figure's leg, hip to ankle, in its own units. */
const LEG = 164;
const at = (x: number | [number, number] | undefined, p: number, usual: number) =>
  Array.isArray(x) ? mix(x[0], x[1], clamp(p)) : (x ?? usual);
const gap = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** Meters for each unit of the flat drawing, so the legs match. */
export const scaleOf = (person: Person) =>
  (person.length('thigh_l', 'calf_l') + person.length('calf_l', 'foot_l')) / LEG;

/** Eases from 0 to 1 as `x` goes from `a` to `b`, so nothing switches on or off all at once. */
const ease = (x: number, a: number, b: number) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const between = (a: Point, b: Point, t: number): Point => [mix(a[0], b[0], t), mix(a[1], b[1], t)];

/** Lays a palm on a spot. `out` points away from the body there, and `fingers` along the hand. */
function touch(
  person: Person,
  side: Side,
  spot: Vector3,
  out: Vector3,
  fingers: Vector3,
  elbow: Vector3 | null,
  curl: number,
) {
  const away = out.normalize();
  const along = fingers.addScaledVector(away, -fingers.dot(away)).normalize();
  const wrist = spot.addScaledVector(away, 0.032).addScaledVector(along, -0.085);
  person.arm(side, wrist, elbow, along, () => away.clone().negate(), curl);
}

function restHand(person: Person, side: Side, place: Rest, drawn = v(0, 0, 0)) {
  const x = sign(side);
  if (place === 'frame') {
    // The upper arm goes straight out to the side, and the forearm stands up against a door frame.
    const from = person.at(`upperarm_${side}`);
    const upper = person.length(`upperarm_${side}`, `lowerarm_${side}`);
    const back = Math.max(-0.75 * upper, drawn.z - from.z);
    const elbow = v(x * Math.sqrt(upper ** 2 - back ** 2), 0, back);
    const wrist = from.add(elbow).add(v(0, person.length(`lowerarm_${side}`, `hand_${side}`), 0));
    return person.arm(side, wrist, elbow, Y.clone(), () => Z.clone(), 0.06);
  }
  const turned = (bone: string, a: number, b: number, c: number) =>
    v(a, b, c).applyQuaternion(person.rotation(bone));
  if (place === 'side') {
    const from = person.at(`upperarm_${side}`);
    const arm =
      person.length(`upperarm_${side}`, `lowerarm_${side}`) +
      person.length(`lowerarm_${side}`, `hand_${side}`);
    const wrist = from.add(
      v(x * 0.27, -0.95, 0.06)
        .normalize()
        .multiplyScalar(arm * 0.97),
    );
    return person.arm(side, wrist, null, null, () => v(-x, 0, 0), 0.22);
  }
  if (place === 'hip') {
    const spot = person.at('pelvis').add(turned('pelvis', x * 0.182, 0.085, 0.02));
    return touch(
      person,
      side,
      spot,
      turned('pelvis', x, 0.25, 0.2),
      turned('pelvis', -x * 0.2, -0.45, 0.9),
      turned('pelvis', x, -0.3, -0.35),
      0.25,
    );
  }
  if (place === 'chest') {
    // One forearm crosses over the other.
    const over = side === 'l' ? 0.045 : 0;
    const spot = person
      .at(`upperarm_${side === 'l' ? 'r' : 'l'}`)
      .add(turned('spine_03', x * 0.055, -0.05 - over, 0.1 + over));
    return touch(
      person,
      side,
      spot,
      turned('spine_03', -x * 0.25, 0.1, 1),
      turned('spine_03', -x, 0.55, 0),
      turned('spine_03', x * 0.4, -1, 0.35),
      0.15,
    );
  }
  if (place === 'knee') {
    const spot = person.at('calf_l').add(v(x * 0.034, 0.058, -0.035));
    return touch(person, side, spot, v(x * 0.35, 1, 0.1), v(-x * 0.15, -0.1, 1), v(x, -0.2, -0.6), 0.3);
  }
  const leg = place === 'behind-l' ? 'l' : 'r';
  const [hip, knee] = [person.at(`thigh_${leg}`), person.at(`calf_${leg}`)];
  const line = knee.clone().sub(hip).normalize();
  const back = v(0, -line.z, line.y);
  // One hand holds a little higher than the other.
  const spot = hip
    .lerp(knee, side === 'l' ? 0.66 : 0.82)
    .addScaledVector(back, 0.112)
    .add(v(x * 0.02, 0, 0));
  return touch(person, side, spot, back, v(-x, 0, 0), v(x, -0.6, 0), 0.4);
}

/** Up on one elbow, facing us, with the legs stacked. */
function lieOnSide(person: Person, pose: FrontPose, facing: (point: Point, forward?: number) => Vector3) {
  const hip = facing(pose.hip);
  const up = facing(pose.neck).sub(hip).normalize();
  const rotation = new Quaternion().setFromUnitVectors(Y, up);
  const back = rotation.clone().invert();
  const local = (point: Vector3) => point.clone().applyQuaternion(back);
  person.lay(rotation);
  person.begin(local(hip));
  person.trunk(0, [0, 0, 0], 0, 0);
  // The upper arm stands on the elbow, so the shoulder can't be lower than it is long.
  const low =
    person.length('upperarm_l', 'lowerarm_l') + 0.03 - person.at('upperarm_l').applyQuaternion(rotation).y;
  if (low > 0) {
    person.begin(local(hip.clone().add(v(0, low, 0))));
    person.trunk(0, [0, 0, 0], 0, 0);
  }
  (['r', 'l'] as const).forEach((side, i) => {
    const ankle = facing(pose.ankles[i]!, i ? 6 : -10);
    ankle.y = Math.max(ankle.y, i ? 0.06 : 0.15);
    person.leg(side, local(ankle), v(0, 0, 1), 0, 25, 0);
  });
  const shoulder = person.at('upperarm_l').applyQuaternion(rotation);
  const forearm = person.length('lowerarm_l', 'hand_l');
  person.arm(
    'l',
    local(v(shoulder.x, 0.045, forearm * 0.97)),
    local(v(0, -1, -0.2)),
    local(Z),
    () => local(v(0, -1, 0)),
    0.06,
  );
  restHand(person, 'r', 'hip');
}

export function setPose(person: Person, props: Props, reading: Reading, tune: Tune, p: number) {
  const s = scaleOf(person);
  // Hand and foot spacing is for a person this tall.
  const size = person.length('thigh_l', 'calf_l') / 0.421;
  const place = ([x, y]: Point, side = 0) => v(side, (FLOOR - y) * s, (x - MIDDLE) * s);
  const facing = ([x, y]: Point, forward = 0) => v((x - MIDDLE) * s, (FLOOR - y) * s, forward * s);
  const hands: [Point, Side][] = [];
  let shift = v(0, 0, 0);

  const hipOffset = person.rest.thigh_l!.clone().sub(person.rest.pelvis!).setX(0);

  person.lay(new Quaternion());
  if (reading.front && tune.hold === 'side') lieOnSide(person, reading.front, facing);
  else if (reading.front) {
    const { hip, knees, ankles, elbows, hands: ends, neck } = reading.front;
    const middle = facing(hip);
    // Standing legs are nearly straight, however far apart the feet are.
    if (gap([hip[0] - 13, hip[1]], knees[0]!) > 74) {
      const apart = Math.abs(ankles[0]![0] - hip[0]) * s - Math.abs(person.rest.thigh_l!.x);
      middle.y = Math.max(middle.y, facing(ankles[0]!).y + Math.sqrt((LEG * s * 0.992) ** 2 - apart ** 2));
    }
    person.begin(middle.sub(hipOffset));
    const twist = at(tune.twist, p, 0);
    person.trunk(0, [0, 0, 0], 0, 0, twist);
    const shoulderAt: Point = [0, neck[1] + 13];
    (['r', 'l'] as const).forEach((side, i) => {
      const joint: Point = [hip[0] + sign(side) * 13, hip[1]];
      const depth = Math.sqrt(Math.max(0, 84 ** 2 - gap(joint, knees[i]!) ** 2));
      const seated = depth > 40;
      person.leg(
        side,
        facing(ankles[i]!, seated ? depth : -3).add(v(0, -0.018, 0)),
        v(sign(side) * 0.25, seated ? 1 : 0, 1),
        seated ? 6 : 10,
        0,
        1,
      );
      const shoulder: Point = [neck[0] + sign(side) * 33, shoulderAt[1]];
      const out1 = Math.sqrt(Math.max(0, 54 ** 2 - gap(shoulder, elbows[i]!) ** 2));
      const out2 = Math.sqrt(Math.max(0, 48 ** 2 - gap(elbows[i]!, ends[i]!) ** 2));
      const wrist = facing(ends[i]!, Math.max(tune.forward ? 26 : 12, out1 + out2));
      const elbow = facing(elbows[i]!, out1 - 4)
        .sub(person.at(`upperarm_${side}`))
        .add(v(0, -0.04, -0.03));
      if (tune.hold === 'raise') elbow.set(sign(side) * 0.5, -0.35, -0.8);
      if (tune.twist) {
        // Both hands stay straight out from the chest, whichever way it faces.
        const chest = person.rotation('spine_03');
        const middle = person.at('upperarm_l').add(person.at('upperarm_r')).multiplyScalar(0.5);
        wrist.copy(
          v(sign(side) * 0.05, -0.1, 0.5)
            .applyQuaternion(chest)
            .add(middle),
        );
        elbow.copy(v(sign(side) * 0.8, -0.6, 0).applyQuaternion(chest));
      }
      if (tune.hold === 'front' || tune.hold === 'apart') {
        // Nearly straight arms swing around in front until the hands almost meet.
        const from = person.at(`upperarm_${side}`);
        const x = sign(side);
        wrist.x = x * Math.max(wrist.x * x, 0.075);
        const arm =
          person.length(`upperarm_${side}`, `lowerarm_${side}`) +
          person.length(`lowerarm_${side}`, `hand_${side}`);
        const [across, up] = [wrist.x - from.x, wrist.y - from.y];
        wrist.z = from.z + Math.sqrt(Math.max(0.05 ** 2, (arm * 0.93) ** 2 - across ** 2 - up ** 2));
        elbow.set(x * 0.7, -0.45, -0.6);
      }
      person.arm(
        side,
        wrist,
        elbow,
        null,
        (d) =>
          tune.twist
            ? v(-sign(side), 0, 0).applyQuaternion(person.rotation('spine_03'))
            : tune.hold === 'apart'
              ? v(0, -1, 0)
              : tune.hold === 'front'
                ? d.clone().cross(Y)
                : side === 'l'
                  ? d.clone().cross(Z)
                  : Z.clone().cross(d),
        // An empty hand stays open.
        reading.parts.some((part) => 'at' in part && gap(part.at as Point, ends[i]!) < 30) ||
          tune.hold === 'apart'
          ? 1
          : 0.12,
      );
      hands.push([ends[i]!, side]);
    });
  } else {
    const near = reading.pose!;
    const far: Pose = { ...reading.far! };
    // The near and far limbs are drawn slightly apart to show depth. That isn't part of the pose.
    const apart = (a: Point, b: Point) => ease(gap(a, b), 8, 30);
    const [arms, legs] = [apart(near.hand, far.hand), apart(near.ankle, far.ankle)];
    far.hand = between(near.hand, far.hand, arms);
    far.elbow = between(near.elbow, far.elbow, arms);
    far.ankle = between(near.ankle, far.ankle, legs);

    // The hips carry the lean, and a rounded back spreads along the spine.
    const lean = (Math.atan2(near.shoulder[0] - near.hip[0], near.hip[1] - near.shoulder[1]) * 180) / Math.PI;
    const round = (near.round ?? 0) * 1.5;
    const nod = near.nod ?? 0;
    const hang = (pelvis: Vector3) => {
      person.begin(pelvis);
      person.trunk(lean - round, [round * 0.7, round * 0.7, round * 0.6], nod * 0.5 - 2, nod * 0.5);
    };
    let pelvis = place(near.hip).sub(hipOffset.clone().applyQuaternion(turnBy(X, lean - round)));
    hang(pelvis);
    if (tune.anchor) {
      pelvis = pelvis.add(place(near.shoulder).sub(person.at('upperarm_l').setX(0)));
      // The bar is in the palm, and the drawing's hand is nearer the wrist.
      if (tune.anchor === 'hands') pelvis.y -= (tune.below ? -0.095 : 0.085) * size;
      hang(pelvis);
    }
    shift = person.at('upperarm_l').setX(0).sub(place(near.shoulder));

    if (tune.rise) {
      pelvis = pelvis.clone().add(v(0, at(tune.rise, p, 0), 0));
      hang(pelvis);
    }
    const frame = tune.rest?.r === 'frame';
    const wall = reading.parts.flatMap((part) =>
      part.kind === 'shape' && !frame && isWall(part) ? [Math.min(...part.points.map((q) => q[0]))] : [],
    )[0];

    // Straight arms decide how high a push-up starts.
    if (tune.fixed && tune.toesDown && tune.hold === 'flat') {
      const from = person.at('upperarm_l');
      const to = place(near.hand, at(tune.hands, p, 0.2) * size);
      const arm = (person.length('upperarm_l', 'lowerarm_l') + person.length('lowerarm_l', 'hand_l')) * 0.985;
      const tall = Math.sqrt(Math.max(0, arm ** 2 - (to.x - from.x) ** 2 - (to.z - from.z) ** 2));
      const over = from.y - to.y - 0.022 - tall;
      if (over > 0) hang((pelvis = pelvis.clone().add(v(0, -over, 0))));
    }

    // Arms are only so long, so someone reaching for a wall leans in until they touch it.
    if (wall !== undefined && near.hand[0] > wall - 40 && near.hand[0] < wall + 12) {
      const from = person.at('upperarm_l');
      const to = place(near.hand, (tune.hands as number) * size);
      const arm = (person.length('upperarm_l', 'lowerarm_l') + person.length('lowerarm_l', 'hand_l')) * 0.97;
      const reach = Math.sqrt(Math.max(0, arm ** 2 - (to.x - from.x) ** 2 - (to.y - from.y) ** 2));
      const short = (wall - MIDDLE) * s - 0.062 - from.z - reach;
      if (short > 0) {
        pelvis = pelvis.clone().add(v(0, 0, short));
        // The hips drop if that takes a foot off the floor.
        for (const limb of [near, far]) {
          const foot = place(limb.ankle);
          const behind = pelvis.z + hipOffset.z - foot.z;
          const highest = foot.y + Math.sqrt(Math.max(0, (LEG * s * 0.985) ** 2 - behind ** 2));
          pelvis.y = Math.min(pelvis.y, highest - hipOffset.y);
        }
        hang(pelvis);
      }
    }

    const loaded = reading.parts.some((part) => part.kind === 'dumbbell');
    const stand = () => {
      for (const side of SIDES) {
        const limb = side === 'r' || tune.same ? near : far;
        const x = sign(side);
        const ankle = place(limb.ankle, x * (tune.feet ?? 0.11) * size);
        // Lying face down, the legs reach back until they're nearly straight.
        if (tune.hold === 'w') ankle.z -= 0.07;
        // Knees only bend one way: toward the front of that leg, whichever way the leg points.
        const line = place(limb.ankle).sub(place(limb.hip)).normalize();
        const toes = tune.toes ?? 6;
        const knee = v(x * Math.sin((toes * Math.PI) / 180), line.z, -line.y);
        const pitch = limb.foot;
        const ball = limb.ankle[1] + 24 * Math.sin((pitch * Math.PI) / 180);
        const onFloor = ease(ball, 284, 293) * ease(pitch, 2, 8) * ease(pitch, 84, 76);
        // Nothing goes through the floor.
        if (tune.anchor === 'hands' && tune.handle) ankle.y = Math.max(ankle.y, 0.2);
        // Up on a step, the sole rests on it.
        if (tune.toesDown) ankle.y += 0.04 * ease(limb.ankle[1], 280, 274);
        const flat = tune.toesDown ? 1 : onFloor;
        const step = () => person.leg(side, ankle, knee, toes * ease(Math.abs(pitch), 92, 70), pitch, flat);
        step();
        // Up on the toes, the ball of the foot stays on the floor.
        const planted = Math.max(
          onFloor,
          tune.toesDown ? ease(limb.ankle[1], 274, 280) * ease(Math.abs(pitch), 0, 6) : 0,
        );
        const start = ankle.y;
        if (planted) {
          for (let i = 0; i < 3; i++) {
            ankle.y += person.rest.ball_l!.y - person.at(`ball_${side}`).y;
            step();
          }
          ankle.y = mix(start, ankle.y, planted);
          step();
        }
      }
    };
    stand();
    if (tune.tall) {
      // Knees stay straight, so rising onto the toes lifts the whole body.
      const leg = person.length('thigh_l', 'calf_l') + person.length('calf_l', 'foot_l');
      const [hip, foot] = [person.at('thigh_r'), person.at('foot_r')];
      const flat = (hip.x - foot.x) ** 2 + (hip.z - foot.z) ** 2;
      const up = v(0, foot.y + Math.sqrt((leg * 0.996) ** 2 - flat) - hip.y, 0);
      hang((pelvis = pelvis.clone().add(up)));
      shift.add(up);
      stand();
    }
    if (tune.crossed) {
      // The ankle rests just past the other knee, and the knee falls out to the side.
      const [hip, knee] = [person.at('thigh_l'), person.at('calf_l')];
      const line = knee.clone().sub(hip).normalize();
      const over = hip
        .lerp(knee, 0.86)
        .add(v(0.045, 0, 0))
        .addScaledVector(v(0, line.z, -line.y), 0.105);
      person.leg('r', over, v(-1, 0.1, 0.25), 20, near.foot, 0);
    }

    for (const side of SIDES) {
      const limb = side === 'r' || tune.same ? near : far;
      const x = sign(side);
      const resting = tune.rest?.[side];
      if (resting) {
        restHand(person, side, resting, place(limb.elbow).add(v(0, 0, tune.wallAt?.[1] ?? 0)));
        continue;
      }
      if (tune.wings) {
        // From hanging to level with the back, elbows slightly bent.
        const angle = mix(4, 84, clamp(p)) * (Math.PI / 180);
        const chest = person.rotation('spine_03');
        const down = v(0, -1, 0);
        const level = v(x, 0, 0);
        const way = down.multiplyScalar(Math.cos(angle)).addScaledVector(level, Math.sin(angle));
        const arm = person.length('upperarm_l', 'lowerarm_l') + person.length('lowerarm_l', 'hand_l');
        const from = person.at(`upperarm_${side}`);
        person.arm(
          side,
          from.addScaledVector(way, arm * 0.95),
          v(0, 0, -1)
            .applyQuaternion(chest)
            .add(v(0, 0.6, 0)),
          null,
          () =>
            v(0, 0, 0)
              .addScaledVector(v(-x, 0, 0), Math.cos(angle))
              .add(v(0, -Math.sin(angle), 0)),
          1,
        );
        hands.push([limb.hand, side]);
        continue;
      }
      const spread = at(tune.hands, p, 0.22) * size;
      const wrist = place(limb.hand, x * spread);
      if (!tune.fixed && !tune.anchor) wrist.add(shift);
      if (tune.anchor === 'hands') wrist.y -= (tune.below ? -0.095 : 0.085) * size;
      wrist.z += at(tune.ahead, p, 0);
      if (tune.nudge) wrist.add(v(0, tune.nudge[1], tune.nudge[0]));
      // Hands go to a bar that stays put, instead of the bar going to them.
      const still = reading.parts.find((part) => part.kind === 'barbell');
      const bar = tune.onHips
        ? hipCrease(person)
        : tune.fixed && still?.kind === 'barbell'
          ? place(still.at).add(shift)
          : null;
      const top = reading.parts.find((part) => part.kind === 'shape' && part.paint === 'pad');
      const tableTop = top?.kind === 'shape' ? place([0, Math.min(...top.points.map((q) => q[1]))]).y : 0;
      const onWall = wall !== undefined && limb.hand[0] > wall - 40 && limb.hand[0] < wall + 12;
      // A palm has some thickness.
      if ((tune.hold === 'flat' && !onWall) || (tune.support && side === 'l')) wrist.y += 0.03;
      const onCounter = !!tune.beside && side === 'l';
      if (onCounter) wrist.setX(0.35).setY(wrist.y + 0.05);
      if (tune.grab && limb.ankle[1] < 285)
        wrist.lerp(person.at(`foot_${side}`).add(v(x * 0.04, 0.05, 0.02)), clamp(p * 1.4 - 0.4));
      if (onWall) wrist.z = Math.min(wrist.z, (wall - MIDDLE) * s - 0.062);
      const reach = place(limb.hand).sub(place(limb.shoulder));
      const fold = place(limb.elbow).sub(place(limb.shoulder));
      fold.addScaledVector(reach, -fold.dot(reach) / Math.max(1e-6, reach.lengthSq()));
      // A nearly straight arm says little about where the elbow points.
      const sure = ease(fold.length(), 0.01, 0.07);
      if (fold.length() < 1e-5) fold.set(0, 0, -1);
      const out = at(tune.elbows, p, 0.2);
      const elbow = fold
        .normalize()
        .lerp(person.easyElbow(reach), 1 - sure)
        .multiplyScalar(1 - out)
        .add(v(x * out, 0, 0));
      // An arm that's drawn straight, up or in front, is straight here too.
      const lifted = tune.straight
        ? ease(limb.hand[1], 292, 262)
        : tune.fixed || tune.anchor || tune.one || onWall || onCounter
          ? 0
          : ease(reach.y / reach.length(), -0.6, 0) * ease(reach.length() / s, 72, 101);
      if (lifted)
        for (let i = 0; i < 2; i++) {
          // Reaching lifts the shoulder, so where it ends up is worked out twice.
          person.arm(side, wrist, null, null, (d) => d.clone().cross(X));
          const from = person.at(`upperarm_${side}`);
          const arm =
            person.length(`upperarm_${side}`, `lowerarm_${side}`) +
            person.length(`lowerarm_${side}`, `hand_${side}`);
          const way = wrist.clone().sub(from);
          wrist.copy(from).add(way.setLength(mix(way.length(), arm, lifted)));
        }
      const chest = person.rotation('spine_03');
      const hold = tune.hold ?? 'in';
      if (hold === 'cup')
        person.arm(
          side,
          wrist,
          elbow,
          v(-x * 0.42, 0.78, 0.42).applyQuaternion(chest),
          () => v(-x * 0.75, 0.05, 0.35).applyQuaternion(chest),
          0.34,
        );
      else if (hold === 'w') {
        // Face down, elbows bent beside the ribs and hands beside the head, all lifting together.
        const from = person.at(`upperarm_${side}`);
        const up = mix(-0.05, 0.1, clamp(p));
        person.arm(
          side,
          from.add(v(x * 0.13, up, 0.13)),
          v(x, up * 2, -0.9),
          Z.clone(),
          () => v(0, -1, 0),
          0.06,
        );
      } else if (hold === 'flat' || onWall || onCounter || (tune.support && side === 'l')) {
        // On a wall the fingers point up, and on the floor they point ahead.
        person.arm(
          side,
          wrist,
          elbow,
          onWall ? v(0, 1, 0.12) : Z.clone(),
          () => (onWall ? Z.clone() : v(0, -1, 0)),
          0,
          onWall || onCounter || tune.support ? 0 : ease(limb.hand[1], 262, 292),
        );
      } else {
        // Two hands wrap one handle, one a little further along it than the other.
        const shared = tune.one && reading.parts.find((part) => part.kind === 'dumbbell');
        const turn = shared && shared.kind === 'dumbbell' ? ((shared.turn ?? 90) * Math.PI) / 180 : 0;
        const way = v(0, -Math.sin(turn), Math.cos(turn));
        const both = shared && {
          at: wrist
            .clone()
            .setX(0)
            .addScaledVector(way, 0.075 + x * 0.036),
          fingers: way
            .clone()
            .multiplyScalar(0.55)
            .add(v(0, way.z, -way.y).multiplyScalar(0.85)),
        };
        const solve = () =>
          person.arm(
            side,
            wrist,
            elbow,
            both ? both.fingers.clone() : null,
            (d) =>
              hold === 'over' ? X.clone().cross(d) : hold === 'under' ? d.clone().cross(X) : v(-x, 0, 0),
            hold === 'loose' ? 0.28 : tune.edge ? 0.62 : 1,
          );
        solve();
        if (both)
          for (let i = 0; i < 4; i++) {
            wrist.add(both.at.clone().sub(person.palm[side]));
            solve();
          }
        if (bar)
          for (let i = 0; i < 4; i++) {
            wrist.add(bar.clone().sub(person.palm[side]).setX(0));
            solve();
          }
        if (tune.edge) {
          // Hooked over the edge of a table.
          const mark = reading.parts.find((part) => part.kind === 'shape' && part.paint === 'grip');
          const middle =
            mark?.kind === 'shape' ? mark.points.reduce((sum, q) => sum + q[0], 0) / mark.points.length : 0;
          for (let i = 0; i < 4; i++) {
            wrist.add(
              place([middle, 0], x * (tune.edge + 0.024))
                .setY(tableTop - 0.012)
                .sub(person.palm[side]),
            );
            solve();
          }
        }
        if (!tune.fixed && !tune.anchor && !tune.one && !tune.grab) {
          for (let i = 0; i < 2; i++) {
            const push = room(
              person,
              person.palm[side],
              tune.one || tune.handle ? 0.03 : loaded ? 0.078 : 0.035,
            );
            if (push.lengthSq() < 1e-8) break;
            wrist.add(push);
            solve();
          }
          // The elbow swings out if the forearm would cut through the body.
          const start = elbow.clone();
          const clear = () =>
            [0.3, 0.6].every((t) => {
              const spot = person.at(`lowerarm_${side}`).lerp(person.at(`hand_${side}`), t);
              return room(person, spot, 0.03).length() < 0.004;
            });
          least(1.5, (more) => {
            if (more) {
              elbow.copy(start).add(v(x * more, 0, 0));
              solve();
            }
            return clear();
          });
        }
      }
      hands.push([limb.hand, side]);
    }
  }
  person.apply();
  if (tune.hold === 'side') hands.length = 0;
  setProps(person, props, reading, tune, { s, place, facing, hands, shift });
}

/** Where a bar rests across the front of the hips. */
function hipCrease(person: Person) {
  const [hip, knee] = [person.at('thigh_l').setX(0), person.at('calf_l').setX(0)];
  const line = knee.sub(hip).normalize();
  const out = Z.clone()
    .applyQuaternion(person.rotation('pelvis'))
    .add(v(0, -line.z, line.y).negate())
    .normalize();
  return hip.addScaledVector(out, 0.135);
}

const isWall = (part: Placed) => {
  if (part.kind !== 'shape') return false;
  const xs = part.points.map((q) => q[0]);
  const ys = part.points.map((q) => q[1]);
  return Math.max(...ys) - Math.min(...ys) > 250 && Math.max(...xs) - Math.min(...xs) >= 10;
};

interface Space {
  s: number;
  place: (point: Point, side?: number) => Vector3;
  facing: (point: Point, forward?: number) => Vector3;
  hands: [Point, Side][];
  shift: Vector3;
}

const PAINTS: Record<string, Paint> = {
  frame: 'steel',
  lever: 'steel',
  pad: 'pad',
  'pad-line': 'pad',
  plate: 'weight',
  grip: 'grip',
  mat: 'mat',
};

function setProps(person: Person, props: Props, reading: Reading, tune: Tune, space: Space) {
  const { s, place, hands, shift } = space;
  const front = !!reading.front;
  const where = front ? (p: Point, x = 0) => space.facing(p, x / s) : place;
  const across = front ? X : Z;
  const near = (point: Point, within = 16) =>
    hands
      .filter(([hand]) => gap(hand, point) < within)
      .sort(([a], [b]) => gap(a, point) - gap(b, point))
      .map(([, side]) => side);
  /** Seen from the front, each side of a machine goes with the hand on that side. */
  const held = (point: Point, within = 16): Side[] =>
    hands.some(([hand]) => gap(hand, point) < within) ? [point[0] < MIDDLE ? 'r' : 'l'] : [];
  const { palm, grip } = person;
  const center = palm.l.clone().add(palm.r).multiplyScalar(0.5);
  const beyond = reading.parts.some((part) => part.distant) ? 0.95 : (tune.forward ?? 0);
  const base = where([0, FLOOR]).y;
  const busy = new Set<Side>();
  props.begin();

  const draw = (part: Placed) => {
    const x = part.distant ? beyond : (tune.forward ?? 0);
    switch (part.kind) {
      case 'stack':
        return props.stack(where([part.x, FLOOR], x).setY(base), (FLOOR - part.top) * s, part.lift, across);
      case 'boom': {
        const y = (FLOOR - part.y) * s;
        const [a, b] = [where([part.from, FLOOR], x).setY(y), where([part.to, FLOOR], x).setY(y)];
        return props.block(
          front ? [a.distanceTo(b), 0.05, 0.05] : [0.05, 0.05, a.distanceTo(b)],
          a.lerp(b, 0.5),
          'steel',
        );
      }
      case 'cable': {
        const from = where(part.from, beyond);
        const [side] = near(part.to, 40);
        const together = tune.handle || palm.l.distanceTo(palm.r) < 0.2;
        const ends = !side ? [where(part.to)] : front ? [palm[side]] : together ? [center] : [palm.l, palm.r];
        for (const end of ends) props.bar(from, end, 0.0045, 'steel');
        // The wheel the cable runs over.
        const wide = across === X ? Z : X;
        return props.bar(
          from.clone().addScaledVector(wide, -0.015),
          from.clone().addScaledVector(wide, 0.015),
          0.045,
          'pad',
        );
      }
      case 'band': {
        // From each hand to the foot or door it's around, or straight across between the hands.
        if (front) return props.bar(palm.l, palm.r, 0.007, 'band');
        const [end, foot] = [where(part.to), reading.pose!.ankle];
        for (const side of SIDES) {
          const to =
            gap(part.to, foot) < 40
              ? person
                  .at(`ball_${side}`)
                  .add(tune.feet && part.to[1] > 300 ? v(0, -0.03, 0) : v(0, 0.01, 0.03))
              : end;
          props.bar(palm[side], to, 0.007, 'band');
          if (to !== end && side === 'l')
            props.bar(to, person.at('ball_r').add(to.clone().sub(person.at('ball_l'))), 0.007, 'band');
        }
        return;
      }
      case 'kneepad': {
        const side = part.at[0] < MIDDLE ? 'r' : 'l';
        const [hip, knee] = [person.at(`thigh_${side}`), person.at(`calf_${side}`)];
        const line = knee.clone().sub(hip).normalize();
        const out = v(line.z, 0, -line.x).multiplyScalar(part.side).normalize();
        const middle = hip.lerp(knee, 0.9).addScaledVector(out, 0.09);
        props.block([0.05, 0.15, 0.2], middle, 'pad', new Quaternion().setFromUnitVectors(Z, line));
        return props.bar(
          middle.clone().addScaledVector(line, 0.08),
          v(sign(side) * 0.04, 0.3, 0.22),
          0.018,
          'steel',
        );
      }
      case 'grip': {
        const sides = front ? held(part.at) : near(part.at);
        if (!sides.length) {
          const spot = where(part.at);
          return props.bar(spot.clone().setX(-0.3), spot.clone().setX(0.3), 0.016, 'grip');
        }
        if (tune.handle) {
          const half = tune.handle / 2;
          return props.bar(center.clone().setX(-half), center.clone().setX(half), 0.0155, 'grip');
        }
        for (const side of front ? sides.slice(0, 1) : sides)
          props.bar(
            // Handles to push down on are fixed to the machine, so they stay level.
            palm[side].clone().addScaledVector(tune.below ? Z : grip[side], -0.075),
            palm[side].clone().addScaledVector(tune.below ? Z : grip[side], 0.075),
            tune.below ? 0.023 : 0.016,
            'grip',
          );
        return;
      }
      case 'dumbbell': {
        if (tune.one) {
          const turn = ((part.turn ?? 90) * Math.PI) / 180;
          return props.dumbbell(
            tune.hold === 'cup' ? place(part.at).add(shift) : center.clone(),
            v(0, -Math.sin(turn), Math.cos(turn)),
            1.15,
          );
        }
        const side = near(part.at, 30).find((hand) => !busy.has(hand)) ?? 'r';
        busy.add(side);
        return props.dumbbell(palm[side], grip[side]);
      }
      case 'barbell':
        return props.barbell(
          tune.onHips
            ? hipCrease(person)
            : near(part.at).length && !tune.fixed
              ? center
              : place(part.at)
                  .add(shift)
                  .add(v(0, tune.nudge?.[1] ?? 0, tune.nudge?.[0] ?? 0)),
        );
      case 'rack':
        for (const side of [-0.55, 0.55]) {
          for (const z of tune.halfRack ? [part.from] : [part.from, part.to])
            props.block([0.06, 2.1, 0.06], place([z + 4, FLOOR], side).setY(1.05), 'steel');
          props.bar(
            place([part.from, part.catchAt + 4], side),
            place([part.to + 9, part.catchAt + 4], side),
            0.022,
            'steel',
          );
        }
        return;
      case 'bench': {
        const wide = tune.wide ?? 0.3;
        const x = tune.support ? 0.13 : 0;
        props.cushion(
          place([part.from + 5, part.top + 7], x),
          place([part.to - 5, part.top + 7], x),
          wide,
          14 * s,
        );
        for (const z of [part.from + 23, part.to - 23]) {
          props.bar(place([z, part.top + 12], x), place([z, FLOOR - 4], x), 0.026, 'steel');
          props.block([0.42, 0.04, 0.06], place([z, FLOOR - 4], x), 'steel');
        }
        return;
      }
      case 'seat': {
        const [hx, hy] = part.hip;
        const stool = part.back;
        props.block([0.36, 14 * s, 78 * s], where([hx + (front ? 0 : 9), hy + 29 + (front ? 9 : 0)]), 'pad');
        props.bar(where([hx + 2, hy + 34]), where([hx + 2, FLOOR]), 0.032, 'steel');
        props.block([0.46, 0.04, 70 * s], where([hx + 3, FLOOR - 4]), 'steel');
        if (stool)
          props.cushion(place([hx - 32, hy - 10]), place([stool[0] - 31, stool[1] - 4]), 0.3, 16 * s);
        // One frame holds the seat and the weights together.
        const stack = reading.parts.find((other) => other.kind === 'stack');
        if (stack?.kind === 'stack') {
          const [a, b] = [place([hx, FLOOR - 4]), place([stack.x, FLOOR - 4])];
          props.block([0.07, 0.04, a.distanceTo(b)], a.lerp(b, 0.5), 'steel');
        }
        return;
      }
      case 'round': {
        const paint = PAINTS[part.paint] ?? 'steel';
        if (part.paint === 'plate')
          return props.sphere(
            near(part.at, 40).length ? below(part.at) : where(part.at),
            part.radius * s,
            paint,
          );
        const half = part.paint === 'pad' ? 0.2 : part.paint === 'grip' ? 0.24 : 0.05;
        const spot = where(part.at);
        return props.bar(spot.clone().setX(-half), spot.clone().setX(half), part.radius * s, paint);
      }
      case 'line': {
        const paint = PAINTS[part.paint] ?? 'steel';
        for (let i = 1; i < part.points.length; i++) {
          const [a, b] = [part.points[i - 1]!, part.points[i]!];
          if (part.paint === 'pad-line') {
            // A backrest seen from the front goes behind the person, not through them.
            if (front) props.cushion(where(a).setX(0).setZ(-0.2), where(b).setX(0).setZ(-0.2), 0.3, 0.08);
            else props.cushion(place(a), place(b), 0.3, 15 * s);
            continue;
          }
          const [atA, atB] = [near(a), near(b)];
          const sides =
            front && (atA.length || atB.length) ? held(atA.length ? b : a, 400) : atA.length ? atA : atB;
          const up = v(0, tune.platform ? shift.y : 0, 0);
          if (!sides.length) props.bar(where(a).add(up), where(b).add(up), 0.02, paint);
          else
            for (const side of front ? sides.slice(0, 1) : sides) {
              const apart = front ? 0 : palm[side].x + sign(side) * (tune.below ? 0 : 0.09);
              const end = (point: Point, held: boolean) =>
                held ? (front ? palm[side].clone() : palm[side].clone().setX(apart)) : where(point, apart);
              props.bar(end(a, !!atA.length), end(b, !!atB.length), 0.02, paint);
              // A crossbar joins the two sides at the hinge.
              const hinge = atA.length ? b : a;
              if (!front) props.bar(where(hinge, apart), where(hinge), 0.022, paint);
            }
        }
        return;
      }
      case 'shape': {
        const xs = part.points.map((q) => q[0]);
        const ys = part.points.map((q) => q[1]);
        const wide = Math.max(...xs) - Math.min(...xs);
        // A marked part of a table stands just proud of it.
        const tall = Math.max(...ys) - Math.min(...ys) + (tune.edge && part.paint === 'grip' ? 1.5 : 0);
        const wall = isWall(part);
        const deep = wall
          ? (tune.wall ?? 0.95)
          : part.paint === 'pad'
            ? (tune.wide ?? (wide > 300 ? 0.8 : 0.36))
            : part.paint === 'mat'
              ? 0.62
              : part.paint === 'plate'
                ? 0.25
                : part.paint === 'grip'
                  ? tune.edge
                    ? tune.edge * 2 + 0.01
                    : 0.34
                  : tune.beside
                    ? 0.34
                    : tune.door && tall > 250
                      ? tune.door
                      : 0.06;
        const paint = wall || (tune.door && tall > 250) ? 'wall' : (PAINTS[part.paint] ?? 'steel');
        const side =
          x + (wall ? (tune.wallAt?.[0] ?? 0) : part.paint === 'frame' && tune.beside ? tune.beside : 0);
        const moved =
          part.paint === 'pad'
            ? v(0, (tune.pad?.[1] ?? 0) + (tune.platform ? shift.y : 0), tune.pad?.[0] ?? 0)
            : v(0, 0, wall ? (tune.wallAt?.[1] ?? 0) : 0);
        const centre: Point = [
          (Math.max(...xs) + Math.min(...xs)) / 2,
          (Math.max(...ys) + Math.min(...ys)) / 2,
        ];
        // Pads that rest on each shoulder, or legs at each side.
        if (tune.lap && part.paint === 'pad' && centre[1] < 214) {
          const thigh = place(centre);
          const [hip, knee] = [person.at('thigh_l'), person.at('calf_l')];
          const along = clamp((thigh.z - hip.z) / Math.max(0.05, knee.z - hip.z));
          thigh.y = mix(hip.y, knee.y, along) + 0.092 + (tall * s) / 2;
          return props.block([0.42, tall * s, wide * s], thigh, 'pad');
        }
        const pair =
          part.paint === 'pad' && tune.shoulderPads && centre[1] < 100
            ? 0.15
            : tall > 60 && !wall
              ? tune.pair
              : 0;
        if (pair) {
          for (const x of [-pair, pair])
            props.block(
              [part.paint === 'pad' ? 0.1 : 0.06, tall * s, wide * s],
              // The pads rest right on the shoulders.
              part.paint === 'pad' ? resting(x, tall * s) : where(centre, x),
              paint,
            );
          return;
        }
        // Boxes can move without making a new shape each time.
        if (part.points.length <= 5 || front)
          return props.block(
            front
              ? [wide * s, tall * s, part.paint === 'pad' ? 0.36 : part.paint === 'mat' ? 0.7 : 0.06]
              : [deep, tall * s, wide * s],
            where(centre, front ? (part.paint === 'pad' ? 0.1 : (tune.forward ?? 0)) : side).add(moved),
            paint,
          );
        return props.outline(
          part.points.map(([px, py]) => [(px - MIDDLE) * s, (FLOOR - py) * s]),
          deep,
          side,
          paint,
        );
      }
    }
  };
  /** On top of a shoulder. */
  const resting = (x: number, tall: number) =>
    person
      .at('upperarm_l')
      .setX(x)
      .add(v(0, 0.035 + tall / 2, -0.01));
  /** A bell hanging from both hands, on past the wrists. */
  const below = (point: Point) => {
    const hand = reading.pose!.hand;
    const way = place(point).sub(place(hand)).normalize();
    return center.clone().addScaledVector(way, 0.13);
  };
  reading.parts.forEach(draw);
  props.end();
}
