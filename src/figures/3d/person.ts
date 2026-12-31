// A jointed person made from the MakeHuman base body (CC0, see public/body/LICENSE.md). Each pose sets where
// the hips, hands and feet are, and this works out every joint between them.
import {
  Bone,
  BufferAttribute,
  BufferGeometry,
  CylinderGeometry,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Quaternion,
  Skeleton,
  SkinnedMesh,
  SphereGeometry,
  Uint8BufferAttribute,
  Vector3,
} from 'three';
import { mix, type Muscle } from '../body';

export const v = (x: number, y: number, z: number) => new Vector3(x, y, z);
export const X = v(1, 0, 0);
export const Y = v(0, 1, 0);
export const Z = v(0, 0, 1);
export const turnBy = (axis: Vector3, degrees: number) =>
  new Quaternion().setFromAxisAngle(axis, (degrees * Math.PI) / 180);
export const clamp = (x: number, low = 0, high = 1) => Math.min(high, Math.max(low, x));

/** A rotation whose Y follows a direction and whose X is as close as it can be to a second one. */
const frame = (along: Vector3, side: Vector3) => {
  const y = along.clone().normalize();
  const x = side.clone().addScaledVector(y, -side.dot(y)).normalize();
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, y, x.clone().cross(y)));
};
/** The rotation that takes one pair of directions to another. */
const turn = (fromAlong: Vector3, fromSide: Vector3, along: Vector3, side: Vector3) =>
  frame(along, side).multiply(frame(fromAlong, fromSide).invert());

export type Side = 'l' | 'r';
export const SIDES: Side[] = ['l', 'r'];
export const sign = (s: Side) => (s === 'l' ? 1 : -1);

export interface BodyInfo {
  bones: { name: string; head: number[]; parent: string }[];
  verts: number;
  /** The top of the head. */
  height: number;
}
/** How high an elbow is when it rests on the floor. */
const ELBOW = 0.045;
/** How far joints go, in degrees, for an ordinary limber person. */
const [MOST_HIP, MOST_ANKLE, MOST_SHOULDER, MOST_WRIST, MOST_FOREARM] = [138, 72, 95, 88, 150];
/** Degrees each finger joint bends around a bar, and how much it unbends to lie flat. */
const GRIP = [
  [55, 17],
  [60, 9],
  [60, 7],
] as const;
/** Which way each part of the thumb points, flat and around a bar: along the hand, out from the palm, and
 * toward the index finger. */
const THUMB = [
  [
    [2.2, 0.3, 2.2],
    [2.3, 2.4, 0.7],
  ],
  [
    [2.9, 0.1, 1.8],
    [1.6, 3.4, -1.2],
  ],
  [
    [2.9, 0, 0.9],
    [2.6, 1, -1.4],
  ],
] as const;
/** How a bar slants across the palm. */
const SLANT = 0.19;
/** The last part of a limb's reach, where it eases into being straight. */
const SOFT = 0.06;

/**
 * Keeps a turn under `most` degrees with no sudden flips. Past the limit it comes back toward nothing at half
 * a turn, where either way around is as good as the other.
 */
function fold(angle: number, most: number) {
  const turned = Math.atan2(Math.sin(angle), Math.cos(angle));
  const limit = (most * Math.PI) / 180;
  const size = Math.abs(turned);
  return Math.sign(turned) * Math.min(size, ((Math.PI - size) * limit) / (Math.PI - limit));
}

/** The smallest amount, up to `most`, that makes something true. It's left as the last thing tried. */
export function least(most: number, works: (amount: number) => boolean) {
  if (works(0)) return;
  let [low, high] = [0, most];
  for (let i = 0; i < 14; i++) {
    const middle = (low + high) / 2;
    if (works(middle)) high = middle;
    else low = middle;
  }
  works(high);
}

/** One soft blue for everyone, so the working muscles stand out. */
const BODY = 0x9db4cc;

/** A muscle to light up: a line through it at rest, how thick it is, and whether it faces front or back. */
type Patch = [from: Vector3, to: Vector3, radius: number, facing: number];
const MOST_PATCHES = 8;

export class Person {
  readonly mesh: SkinnedMesh;
  readonly rest: Record<string, Vector3> = {};
  /** The middle of each palm, after posing. */
  readonly palm: Record<Side, Vector3> = { l: v(0, 0, 0), r: v(0, 0, 0) };
  /** The way a bar would run through each hand. */
  readonly grip: Record<Side, Vector3> = { l: v(1, 0, 0), r: v(1, 0, 0) };
  readonly bones: Record<string, Bone> = {};
  private parent: Record<string, string> = {};
  readonly names: string[] = [];
  private turned: Record<string, Quaternion> = {};
  private pelvis = v(0, 0, 0);
  private egg = new Vector3();
  private patches: Record<Muscle, Patch[]>;
  private uniforms = {
    from: { value: Array.from({ length: MOST_PATCHES }, () => v(0, 0, 0)) },
    to: { value: Array.from({ length: MOST_PATCHES }, () => v(0, 0, 0)) },
    radius: { value: new Float32Array(MOST_PATCHES) },
    facing: { value: new Float32Array(MOST_PATCHES) },
    glow: { value: 0 },
  };

  constructor(info: BodyInfo, data: ArrayBuffer) {
    const n = info.verts;
    let at = 0;
    const next = (bytes: number) => (at += bytes) - bytes;
    const position = Float32Array.from(new Int16Array(data, next(n * 6), n * 3), (x) => x / 16000);
    const normal = Float32Array.from(new Int8Array(data, next(n * 3), n * 3), (x) => x / 127);
    const joints = new Uint8Array(data, next(n * 4), n * 4);
    const weights = new Uint8Array(data, next(n * 4), n * 4);
    const faces = new Uint16Array(data.slice(at));

    const list = info.bones.map((b) => {
      const bone = new Bone();
      const head = v(b.head[0]!, b.head[1]!, b.head[2]!);
      this.names.push(b.name);
      this.bones[b.name] = bone;
      this.rest[b.name] = head;
      this.parent[b.name] = b.parent;
      bone.position.copy(head);
      if (b.parent) {
        this.bones[b.parent]!.add(bone);
        bone.position.sub(this.rest[b.parent]!);
      }
      return bone;
    });

    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(position, 3));
    geometry.setAttribute('normal', new BufferAttribute(normal, 3));
    geometry.setAttribute('skinIndex', new Uint8BufferAttribute(joints, 4));
    geometry.setAttribute('skinWeight', new Uint8BufferAttribute(weights, 4, true));
    geometry.setIndex(new BufferAttribute(faces, 1));

    this.mesh = new SkinnedMesh(geometry, this.paint());
    // Shadows falling on the body itself look like marks on it, so it only casts them.
    this.mesh.castShadow = true;
    this.mesh.frustumCulled = false;
    this.mesh.add(this.bones.Root!);
    this.mesh.bind(new Skeleton(list));
    this.addHead(info.height);
    this.patches = this.findMuscles();
  }

  /** Plain, except where a muscle is working. */
  private paint() {
    const material = new MeshStandardMaterial({ color: BODY, roughness: 0.75 });
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, {
        mFrom: this.uniforms.from,
        mTo: this.uniforms.to,
        mRadius: this.uniforms.radius,
        mFacing: this.uniforms.facing,
        glow: this.uniforms.glow,
      });
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vAt;varying vec3 vOut;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt=position;vOut=normal;');
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
varying vec3 vAt;varying vec3 vOut;
uniform vec3 mFrom[${MOST_PATCHES}];uniform vec3 mTo[${MOST_PATCHES}];
uniform float mRadius[${MOST_PATCHES}];uniform float mFacing[${MOST_PATCHES}];uniform float glow;`,
        )
        .replace(
          '#include <color_fragment>',
          `
float lit=0.;
for(int i=0;i<${MOST_PATCHES};i++){
  if(mRadius[i]<=0.)continue;
  vec3 a=mFrom[i],p=vAt;p.x=abs(p.x);vec3 d=mTo[i]-a;
  float t=clamp(dot(p-a,d)/max(dot(d,d),1e-5),0.,1.);
  float r=mRadius[i]*(.55+.45*sin(3.1416*clamp(t*.9+.05,0.,1.)));
  float k=1.-smoothstep(r*.72,r,length(p-a-d*t));
  lit=max(lit,k*(mFacing[i]==0.?1.:smoothstep(-.05,.3,vOut.z*mFacing[i])));
}
diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.80,.10,.07),lit*glow);`,
        );
    };
    return material;
  }

  /** A smooth egg, a little narrower at the chin. */
  private addHead(top: number) {
    const egg = new SphereGeometry(1, 48, 36);
    const points = egg.getAttribute('position');
    const normals = egg.getAttribute('normal');
    for (let i = 0; i < points.count; i++) {
      const [x, y, z] = [points.getX(i), points.getY(i), points.getZ(i)];
      const narrow = 1 - 0.2 * Math.max(0, -y) ** 1.5;
      points.setXYZ(i, x * 0.08 * narrow, y * 0.12, z * 0.099 * narrow);
      const out = v(x / 0.08, y / 0.12, z / 0.099).normalize();
      normals.setXYZ(i, out.x, out.y, out.z);
    }
    const head = new Mesh(egg, new MeshStandardMaterial({ color: BODY, roughness: 0.75 }));
    const joint = this.rest.head!;
    head.position.set(0, top - 0.12 - joint.y, 0.022);
    this.egg.copy(head.position);
    this.bones.head!.add(head);
    const neck = new Mesh(new CylinderGeometry(0.044, 0.044, 0.12, 28), head.material);
    const base = this.rest.neck_01!;
    neck.position
      .copy(joint)
      .sub(base)
      .multiplyScalar(0.7)
      .add(v(0, 0, 0.012));
    neck.quaternion.setFromUnitVectors(Y, joint.clone().sub(base).normalize());
    this.bones.neck_01!.add(neck);
    head.castShadow = neck.castShadow = true;
  }

  private findMuscles(): Record<Muscle, Patch[]> {
    const { thigh_l: hip, calf_l: knee, foot_l: ankle, upperarm_l: shoulder, lowerarm_l: elbow } = this.rest;
    const on = (a: Vector3, b: Vector3, t: number, x: number, y: number, z: number) =>
      a
        .clone()
        .lerp(b, t)
        .add(v(x, y, z));
    const [H, K, A, S, E] = [hip!, knee!, ankle!, shoulder!, elbow!];
    const belly = (x: number, down: number, z: number) => v(x, S.y - down * (S.y - H.y), z);
    return {
      quads: [[on(H, K, 0.12, 0, 0, 0.07), on(H, K, 0.88, 0, 0, 0.055), 0.085, 1]],
      hamstrings: [[on(H, K, 0.22, 0, 0, -0.07), on(H, K, 0.92, 0, 0, -0.05), 0.08, -1]],
      glutes: [[v(0.08, H.y + 0.06, -0.11), v(0.095, H.y - 0.07, -0.11), 0.135, -1]],
      // Between the thighs, and around the side of the hip.
      innerThighs: [[on(H, K, 0.12, -0.06, 0, 0.03), on(H, K, 0.8, -0.05, 0, 0.02), 0.07, 0]],
      outerHips: [[v(H.x + 0.075, H.y + 0.06, 0.015), v(H.x + 0.08, H.y - 0.14, 0.02), 0.095, 0]],
      calves: [[on(K, A, 0.08, 0, 0, -0.05), on(K, A, 0.55, 0, 0, -0.045), 0.07, -1]],
      shoulders: [[on(S, E, -0.05, 0.02, 0.03, 0.02), on(S, E, 0.42, 0.03, 0, 0), 0.075, 0]],
      triceps: [[on(S, E, 0.2, 0, 0, -0.05), on(S, E, 0.85, 0, 0, -0.04), 0.055, -1]],
      biceps: [[on(S, E, 0.25, 0, 0, 0.045), on(S, E, 0.85, 0, 0, 0.04), 0.055, 1]],
      chest: [[v(0.045, S.y - 0.1, 0.11), v(0.13, S.y - 0.075, 0.07), 0.125, 1]],
      abs: [[belly(0.03, 0.42, 0.11), belly(0.03, 0.88, 0.1), 0.085, 1]],
      upperBack: [[v(0.13, S.y - 0.1, -0.07), v(0.08, S.y - 0.31, -0.085), 0.112, -1]],
      lowerBack: [[belly(0.035, 0.85, -0.1), belly(0.04, 0.45, -0.11), 0.05, -1]],
    };
  }

  private set(name: string, rotation: Quaternion) {
    this.turned[name] = rotation;
  }
  /** Which way a bone is turned, in the world. */
  rotation(name: string): Quaternion {
    return this.turned[name] ?? (this.parent[name] ? this.rotation(this.parent[name]) : new Quaternion());
  }
  /** Where a joint is, in the world. */
  at(name: string): Vector3 {
    if (name === 'pelvis' || !this.parent[name]) return this.pelvis.clone();
    const parent = this.parent[name];
    return this.rest[name]!.clone()
      .sub(this.rest[parent]!)
      .applyQuaternion(this.rotation(parent))
      .add(this.at(parent));
  }
  length(a: string, b: string) {
    return this.rest[a]!.distanceTo(this.rest[b]!);
  }

  /** Tips the whole person over, for lying on one side. Everything else is then set as if they stood. */
  lay(rotation: Quaternion) {
    this.mesh.quaternion.copy(rotation);
  }

  begin(pelvis: Vector3) {
    this.turned = {};
    this.pelvis = pelvis;
  }

  /** Tips the hips forward by `pitch` degrees, then bends each part of the spine, the neck and the head. */
  trunk(pitch: number, bends: [number, number, number], neck: number, head: number, twist = 0) {
    this.set('pelvis', turnBy(X, pitch));
    let total = pitch;
    ['spine_01', 'spine_02', 'spine_03'].forEach((name, i) => {
      total += bends[i]!;
      this.set(name, turnBy(Y, (twist * (i + 1)) / 3).multiply(turnBy(X, total)));
    });
    const facing = turnBy(Y, twist);
    this.set('neck_01', facing.clone().multiply(turnBy(X, total + neck)));
    this.set('head', facing.multiply(turnBy(X, total + neck + head)));
  }

  /** Bends the joint between two others so the end lands on a target. `pole` is where that joint points. */
  private reach(a: string, b: string, end: string, target: Vector3, pole: Vector3, restPole: Vector3) {
    const from = this.at(a);
    const [first, second] = [this.length(a, b), this.length(b, end)];
    const line = target.clone().sub(from);
    // Joints ease into being straight. Without this they snap over the last few centimeters.
    const most = (first + second) * 0.998;
    const easy = most * (1 - SOFT);
    const asked = line.length();
    const distance =
      asked < easy ? asked : easy + (most - easy) * (1 - Math.exp((easy - asked) / (most - easy)));
    line.normalize();
    const along = (first ** 2 - second ** 2 + distance ** 2) / (2 * distance);
    const out = Math.sqrt(Math.max(0, first ** 2 - along ** 2));
    const side = pole.clone().addScaledVector(line, -pole.dot(line)).normalize();
    const middle = from.clone().addScaledVector(line, along).addScaledVector(side, out);
    const landed = from.clone().addScaledVector(line, distance);
    const [ra, rb, re] = [this.rest[a]!, this.rest[b]!, this.rest[end]!];
    const restHinge = restPole.clone().cross(re.clone().sub(ra)).normalize();
    const hinge = side.clone().cross(line).normalize();
    this.set(a, turn(rb.clone().sub(ra), restHinge, middle.clone().sub(from), hinge));
    this.set(b, turn(re.clone().sub(rb), restHinge, landed.clone().sub(middle), hinge));
  }

  /** The nearest turn to this one that the joint can really make, given the bone it hangs from. */
  private within(wanted: Quaternion, parent: string, along: Vector3, most: number) {
    const held = this.rotation(parent);
    const apart =
      (along.clone().applyQuaternion(wanted).angleTo(along.clone().applyQuaternion(held)) * 180) / Math.PI;
    return apart > most ? held.clone().slerp(wanted, most / apart) : wanted;
  }

  /**
   * Where the elbow points when the shoulder isn't twisted: down with the arm in front, back with it hanging,
   * and forward with it overhead.
   */
  easyElbow(line: Vector3, asked?: Vector3) {
    const chest = this.rotation('spine_03');
    const reach = line.clone().normalize().applyQuaternion(chest.clone().invert());
    const down = Y.clone().negate();
    const direct = down.clone().applyQuaternion(new Quaternion().setFromUnitVectors(Z, reach));
    // Behind the head, the arm goes up and over, so the elbow points up.
    const over =
      clamp((reach.y + 0.45) / 0.4) *
      clamp(-reach.z / 0.35) *
      clamp((0.75 - Math.abs(reach.x)) / 0.3) *
      (asked ? clamp(asked.y / 0.4 + 0.5) : 1);
    if (over) {
      const flat = v(0, reach.y, reach.z).normalize();
      const angle = Math.atan2(flat.y, flat.z);
      const up = down
        .applyAxisAngle(X, -(angle < -Math.PI / 2 ? angle + 2 * Math.PI : angle))
        .applyQuaternion(new Quaternion().setFromUnitVectors(flat, reach));
      direct.lerp(up, over).normalize();
    }
    return direct.applyQuaternion(chest);
  }

  /** `out` turns the foot away from the middle, `pitch` points the toes down, and `flat` keeps toes level. */
  leg(s: Side, ankle: Vector3, knee: Vector3, out: number, pitch: number, flat: number) {
    const forward = this.rest[`ball_${s}`]!.clone().sub(this.rest[`foot_${s}`]!).setY(0).normalize();
    const angle = (out * Math.PI) / 180;
    const facing = v(Math.sin(angle) * sign(s), 0, Math.cos(angle));
    const bend = () => this.reach(`thigh_${s}`, `calf_${s}`, `foot_${s}`, ankle, knee, forward);
    bend();
    // A thigh stops at the belly. Past that, the foot comes away from the body until it fits.
    const hips = this.rotation('pelvis');
    const down = Y.clone().negate().applyQuaternion(hips);
    const thigh = () =>
      this.at(`calf_${s}`)
        .sub(this.at(`thigh_${s}`))
        .angleTo(down);
    const wanted = ankle;
    least(0.3, (away) => {
      ankle = wanted.clone().addScaledVector(down, away);
      bend();
      return thigh() <= (MOST_HIP * Math.PI) / 180;
    });
    const level = turn(Y, forward, Y, facing);
    const foot = this.within(
      turnBy(v(facing.z, 0, -facing.x), pitch).multiply(level),
      `calf_${s}`,
      forward,
      MOST_ANKLE,
    );
    this.set(`foot_${s}`, foot);
    this.set(`ball_${s}`, foot.clone().slerp(level, flat));
  }

  /**
   * `fingers` is the way the hand points, or null for a straight wrist. `palm` gives the way it faces from
   * that, and `curl` closes the hand.
   */
  arm(
    s: Side,
    wrist: Vector3,
    elbow: Vector3 | null,
    fingers: Vector3 | null,
    palm: (fingers: Vector3) => Vector3,
    curl = 1,
    floor = 0,
  ) {
    const [upper, lower, hand] = [`upperarm_${s}`, `lowerarm_${s}`, `hand_${s}`];
    const { rest } = this;
    // The shoulder blade helps once the arm goes above about 30 degrees.
    const chest = this.rotation('spine_03');
    const up = wrist.clone().sub(this.at(upper)).normalize().dot(Y.clone().applyQuaternion(chest));
    this.set(`clavicle_${s}`, chest.clone().multiply(turnBy(Z, sign(s) * clamp((up + 0.55) / 1.5) * 26)));
    const restPole = rest[lower]!.clone().sub(rest[upper]!.clone().add(rest[hand]!).multiplyScalar(0.5));
    // Shoulders only twist so far, so an elbow asked to point further stops at the limit.
    const line = wrist.clone().sub(this.at(upper)).normalize();
    const asked = elbow?.clone().addScaledVector(line, -elbow.dot(line)).normalize();
    const easy = this.easyElbow(line, asked);
    const pole = easy.clone();
    if (asked) {
      const twisted = asked.angleTo(easy) * (easy.clone().cross(asked).dot(line) < 0 ? -1 : 1);
      pole.applyAxisAngle(line, fold(twisted, MOST_SHOULDER));
    }
    this.reach(upper, lower, hand, wrist, pole, restPole);
    // Elbows rest on the floor instead of sinking into it, by turning out to the side.
    if (floor) {
      const outward = X.clone().multiplyScalar(sign(s)).cross(pole).dot(line) > 0 ? -1 : 1;
      const lowest = ELBOW - (1 - floor) * 0.4;
      const start = pole.clone();
      least(2, (angle) => {
        pole.copy(start).applyAxisAngle(line, outward * angle);
        this.reach(upper, lower, hand, wrist, pole, restPole);
        return this.at(lower).y >= lowest;
      });
    }

    const along = rest[`middle_01_${s}`]!.clone().sub(rest[hand]!);
    const across = rest[`index_01_${s}`]!.clone().sub(rest[hand]!);
    const across0 = across.clone();
    const facing = across.cross(rest[`pinky_01_${s}`]!.clone().sub(rest[hand]!)).normalize();
    facing.multiplyScalar(-sign(s));
    // A straight wrist, unless the hand has somewhere to be. A bar lies across the palm at a slant, so a closed
    // hand tips toward the little finger to hold it square.
    const closed = clamp((curl - 0.5) / 0.5);
    const point = (fingers ?? this.at(hand).sub(this.at(lower))).clone().normalize();
    const inward = palm(point);
    const tip = inward.clone().addScaledVector(point, -inward.dot(point)).normalize();
    point.applyAxisAngle(tip, sign(s) * SLANT * closed);
    const turned = this.within(turn(along, facing, point, inward), lower, along, MOST_WRIST);
    this.set(hand, turned);

    // Turning the palm twists the whole forearm, not just the wrist.
    const axis = rest[hand]!.clone().sub(rest[lower]!).normalize();
    const extra = this.turned[lower]!.clone().invert().multiply(turned);
    let twist = 2 * Math.atan2(extra.x * axis.x + extra.y * axis.y + extra.z * axis.z, extra.w);
    twist = fold(twist, MOST_FOREARM);
    const half = new Quaternion().setFromAxisAngle(axis, twist * 0.5);
    this.set(lower, this.turned[lower]!.clone().multiply(half));

    const knuckles = along.clone().normalize().cross(facing).normalize();
    // Toward the index finger.
    const thumbward = knuckles.clone().multiplyScalar(Math.sign(knuckles.dot(across0)));
    const ahead = along.clone().normalize();
    const pointing = (from: string, to: string) => rest[to]!.clone().sub(rest[from]!).normalize();
    const flat = 1 - clamp(curl / 0.2);
    // Fingers sit side by side, not spread, and a relaxed hand curls more toward the little finger.
    for (const [finger, more] of [
      ['index', 0.8],
      ['middle', 0.95],
      ['ring', 1.1],
      ['pinky', 1.25],
    ] as const) {
      const together = new Quaternion().slerp(
        new Quaternion().setFromUnitVectors(
          pointing(`${finger}_01_${s}`, `${finger}_02_${s}`),
          pointing(`middle_01_${s}`, `middle_02_${s}`),
        ),
        0.75,
      );
      const amount = mix(more, 1, closed) * curl;
      GRIP.forEach(([bend, straighten], i) => {
        const turnedBy = turnBy(knuckles, bend * amount - straighten * flat);
        const held = this.rotation(this.parent[`${finger}_0${i + 1}_${s}`]!).clone();
        this.set(`${finger}_0${i + 1}_${s}`, held.multiply(i ? turnedBy : together.multiply(turnedBy)));
      });
    }
    // The thumb lies beside a flat hand, and wraps over the fingers around a bar.
    THUMB.forEach(([open, wrapped], i) => {
      const name = `thumb_0${i + 1}_${s}`;
      const resting = i < 2 ? pointing(name, `thumb_0${i + 2}_${s}`) : pointing(`thumb_02_${s}`, name);
      const toward = ([a, f, k]: readonly [number, number, number]) =>
        v(0, 0, 0)
          .addScaledVector(ahead, a)
          .addScaledVector(facing, f)
          .addScaledVector(thumbward, k)
          .normalize();
      const way = resting
        .clone()
        .lerp(toward(open), flat)
        .lerp(toward(wrapped), clamp((curl - 0.2) / 0.8))
        .normalize();
      this.set(name, turned.clone().multiply(new Quaternion().setFromUnitVectors(resting, way)));
    });
    this.palm[s]
      .copy(ahead)
      .multiplyScalar(0.0975)
      .addScaledVector(facing, 0.0275)
      .applyQuaternion(turned)
      .add(this.at(hand));
    this.grip[s].copy(thumbward).addScaledVector(ahead, Math.tan(SLANT)).applyQuaternion(turned).normalize();
  }

  /** Where the head is, for keeping hands out of it. */
  head() {
    const turned = this.rotation('head');
    return { turned, middle: this.egg.clone().applyQuaternion(turned).add(this.at('head')) };
  }

  /** Moves the drawn body into the pose. */
  apply() {
    for (const name of this.names) {
      const parent = this.parent[name];
      const world = this.rotation(name);
      this.bones[name]!.quaternion.copy(
        parent ? this.rotation(parent).clone().invert().multiply(world) : world,
      );
    }
    this.bones.pelvis!.position.copy(this.pelvis);
  }

  light(muscles: Muscle[], glow: number) {
    const { from, to, radius, facing } = this.uniforms;
    const all = muscles.flatMap((m) => this.patches[m]).slice(0, MOST_PATCHES);
    radius.value.fill(0);
    all.forEach(([a, b, r, way], i) => {
      from.value[i]!.copy(a);
      to.value[i]!.copy(b);
      radius.value[i] = r;
      facing.value[i] = way;
    });
    this.uniforms.glow.value = glow;
  }
}
