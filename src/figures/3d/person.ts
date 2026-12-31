// A jointed person made from the MakeHuman base body (CC0, see public/body/LICENSE.md). Each pose sets where
// the hips, hands and feet are, and this works out every joint between them.
import {
  Bone,
  BufferAttribute,
  BufferGeometry,
  Color,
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
import type { Muscle } from '../body';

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
  bones: { name: string; head: number[]; tail: number[]; parent: string }[];
  eyes: [number, number, number, number][];
  verts: number;
  waist: number;
  hem: number;
  sleeve: number;
  neck: number[];
  shoe: number;
  height: number;
  /** Head size, next to the usual. */
  hs: number;
  ear: number[];
}
export interface Look {
  skin: number;
  shirt: number;
  shorts: number;
  shoe: number;
  hair: number;
  bun?: boolean;
}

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
  private bones: Record<string, Bone> = {};
  private parent: Record<string, string> = {};
  private names: string[] = [];
  private turned: Record<string, Quaternion> = {};
  private pelvis = v(0, 0, 0);
  private patches: Record<Muscle, Patch[]>;
  private uniforms = {
    from: { value: Array.from({ length: MOST_PATCHES }, () => v(0, 0, 0)) },
    to: { value: Array.from({ length: MOST_PATCHES }, () => v(0, 0, 0)) },
    radius: { value: new Float32Array(MOST_PATCHES) },
    facing: { value: new Float32Array(MOST_PATCHES) },
    glow: { value: 0 },
  };

  constructor(info: BodyInfo, shape: ArrayBuffer, faces: ArrayBuffer, look: Look) {
    const n = info.verts;
    let at = 0;
    const next = (bytes: number) => (at += bytes) - bytes;
    const position = Float32Array.from(new Int16Array(shape, next(n * 6), n * 3), (x) => x / 16000);
    const normal = Float32Array.from(new Int8Array(shape, next(n * 3), n * 3), (x) => x / 127);
    const joints = new Uint8Array(shape, next(n * 4), n * 4);
    const weights = new Uint8Array(shape, next(n * 4), n * 4);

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
    geometry.setIndex(new BufferAttribute(new Uint16Array(faces), 1));
    geometry.setAttribute('zone', new BufferAttribute(this.zones(position, joints, weights), 4));

    this.mesh = new SkinnedMesh(geometry, this.paint(info, look));
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    this.mesh.add(this.bones.Root!);
    this.mesh.bind(new Skeleton(list));
    this.addHead(info, look);
    this.patches = this.findMuscles();
  }

  /** How far down the arm and thigh each point is, and whether it's on an arm or the head. For the clothes. */
  private zones(position: Float32Array, joints: Uint8Array, weights: Uint8Array) {
    const isArm = this.names.map((n) => /arm|hand|index|middle|ring|pinky|thumb/.test(n));
    const isHead = this.names.map((n) => n === 'head');
    const along = (i: number, from: Vector3, to: Vector3) => {
      const line = to.clone().sub(from);
      return (
        v(position[i * 3]!, position[i * 3 + 1]!, position[i * 3 + 2]!)
          .sub(from)
          .dot(line) / line.lengthSq()
      );
    };
    const zone = new Float32Array((position.length / 3) * 4);
    for (let i = 0; i < position.length / 3; i++) {
      const s = position[i * 3]! > 0 ? 'l' : 'r';
      zone[i * 4] = along(i, this.rest[`upperarm_${s}`]!, this.rest[`lowerarm_${s}`]!);
      zone[i * 4 + 1] = along(i, this.rest[`thigh_${s}`]!, this.rest[`calf_${s}`]!);
      for (let k = i * 4; k < i * 4 + 4; k++) {
        if (isArm[joints[k]!]) zone[i * 4 + 2]! += weights[k]! / 255;
        if (isHead[joints[k]!]) zone[i * 4 + 3]! += weights[k]! / 255;
      }
    }
    return zone;
  }

  /** Skin, clothes, hair and working muscles, all painted by where a point is on the body at rest. */
  private paint(info: BodyInfo, look: Look) {
    const material = new MeshStandardMaterial({ roughness: 0.82 });
    const color = (hex: number) => {
      const c = new Color(hex);
      return `vec3(${c.r.toFixed(4)},${c.g.toFixed(4)},${c.b.toFixed(4)})`;
    };
    const f = (x: number) => x.toFixed(4);
    const head = this.rest.head!;
    const [ex, ey, ez] = info.eyes[0]![0] > 0 ? info.eyes[0]! : info.eyes[1]!;
    const [, neckY, neckZ] = info.neck as [number, number, number];
    const hem = f(info.waist - 0.035);
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, {
        mFrom: this.uniforms.from,
        mTo: this.uniforms.to,
        mRadius: this.uniforms.radius,
        mFacing: this.uniforms.facing,
        glow: this.uniforms.glow,
      });
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          '#include <common>\nattribute vec4 zone;varying vec4 vZone;varying vec3 vAt;varying vec3 vOut;',
        )
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvZone=zone;vAt=position;vOut=normal;');
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
varying vec4 vZone;varying vec3 vAt;varying vec3 vOut;
uniform vec3 mFrom[${MOST_PATCHES}];uniform vec3 mTo[${MOST_PATCHES}];
uniform float mRadius[${MOST_PATCHES}];uniform float mFacing[${MOST_PATCHES}];uniform float glow;`,
        )
        .replace(
          '#include <color_fragment>',
          `
vec3 col=${color(look.skin)};float y=vAt.y;bool arm=vZone.z>.5;
bool shirt=arm?vZone.x<${f(info.sleeve)}:(y>${hem}&&vZone.w<.5&&y-.55*(vAt.z-(${f(neckZ)}))+1.6*max(0.,.055-abs(vAt.x))*step(0.,vAt.z-(${f(neckZ)}))<${f(neckY + 0.012)});
bool shorts=!arm&&y<=${hem}&&vZone.y<${f(info.hem)};
if(shirt)col=${color(look.shirt)};if(shorts)col=${color(look.shorts)};
if(y<${f(info.shoe + 0.012)}&&!arm)col=${color(look.shoe)};if(y<.020&&!arm)col=vec3(.86,.88,.85);
if(vZone.w>.4){
  vec3 h=(vAt-vec3(0.,${f(head.y)},${f(head.z)}))/${f(info.hs)};
  float line=-.012+${look.bun ? '.118' : '.121'}*smoothstep(-.045,.085,h.z);
  bool ear=abs(h.x)>.066&&length(vec2((h.z-(${f(info.ear[1]!)}))/.027,(h.y-(${f(info.ear[0]!)}))/.036))<1.;
  if(h.y>line&&!ear)col=${color(look.hair)};
  float bx=abs(vAt.x)-${f(ex + 0.003)};float by=y-${f(ey + 0.0225)}+bx*bx*9.;
  if(abs(bx)<.0175&&abs(by)<.0036*(1.-.35*bx/.0175)&&vAt.z>${f(ez - 0.02)})col=mix(col,${color(look.hair)},.85);
  float mx=abs(vAt.x);float my=y-${f(ey - 0.0665)};
  if(mx<.021&&abs(my-mx*mx*4.)<.0042*(1.-mx/.026)&&vAt.z>${f(ez)})col=mix(col,vec3(.55,.2,.17),.55);
}
float lit=0.;
for(int i=0;i<${MOST_PATCHES};i++){
  if(mRadius[i]<=0.)continue;
  vec3 a=mFrom[i],p=vAt;p.x=abs(p.x);vec3 d=mTo[i]-a;
  float t=clamp(dot(p-a,d)/max(dot(d,d),1e-5),0.,1.);
  float r=mRadius[i]*(.55+.45*sin(3.1416*clamp(t*.9+.05,0.,1.)));
  float k=1.-smoothstep(r*.72,r,length(p-a-d*t));
  lit=max(lit,k*(mFacing[i]==0.?1.:smoothstep(-.05,.3,vOut.z*mFacing[i])));
}
diffuseColor.rgb=mix(col,vec3(.80,.10,.07),lit*glow);`,
        );
    };
    return material;
  }

  private addHead(info: BodyInfo, look: Look) {
    const head = this.bones.head!;
    for (const [x, y, z, r] of info.eyes) {
      const white = new Mesh(
        new SphereGeometry(r * 0.98, 16, 12),
        new MeshStandardMaterial({ color: 0xf4f1ec, roughness: 0.35 }),
      );
      white.position.set(x, y, z).sub(this.rest.head!);
      const pupil = new Mesh(
        new SphereGeometry(r * 0.52, 12, 10),
        new MeshStandardMaterial({ color: 0x2b1c14, roughness: 0.3 }),
      );
      pupil.position.z = r * 0.56;
      white.add(pupil);
      head.add(white);
    }
    if (!look.bun) return;
    const bun = new Mesh(
      new SphereGeometry(0.04 * info.hs, 24, 18),
      new MeshStandardMaterial({ color: look.hair, roughness: 0.85 }),
    );
    bun.position.set(0, 0.125 * info.hs, -0.1 * info.hs);
    bun.castShadow = true;
    head.add(bun);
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
      glutes: [[v(0.085, H.y + 0.05, -0.11), v(0.1, H.y - 0.06, -0.1), 0.105, -1]],
      calves: [[on(K, A, 0.08, 0, 0, -0.05), on(K, A, 0.55, 0, 0, -0.045), 0.07, -1]],
      shoulders: [[on(S, E, -0.05, 0.02, 0.03, 0.02), on(S, E, 0.42, 0.03, 0, 0), 0.075, 0]],
      triceps: [[on(S, E, 0.2, 0, 0, -0.05), on(S, E, 0.85, 0, 0, -0.04), 0.055, -1]],
      biceps: [[on(S, E, 0.25, 0, 0, 0.045), on(S, E, 0.85, 0, 0, 0.04), 0.055, 1]],
      chest: [[v(0.035, S.y - 0.085, 0.1), v(0.14, S.y - 0.045, 0.06), 0.105, 1]],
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
  trunk(pitch: number, bends: [number, number, number], neck: number, head: number) {
    this.set('pelvis', turnBy(X, pitch));
    let total = pitch;
    ['spine_01', 'spine_02', 'spine_03'].forEach((name, i) => {
      total += bends[i]!;
      this.set(name, turnBy(X, total));
    });
    this.set('neck_01', turnBy(X, total + neck));
    this.set('head', turnBy(X, total + neck + head));
  }

  /** Bends the joint between two others so the end lands on a target. `pole` is where that joint points. */
  private reach(a: string, b: string, end: string, target: Vector3, pole: Vector3, restPole: Vector3) {
    const from = this.at(a);
    const [first, second] = [this.length(a, b), this.length(b, end)];
    const line = target.clone().sub(from);
    const distance = Math.min(line.length(), (first + second) * 0.998);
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

  /** `out` turns the foot away from the middle, `pitch` points the toes down, and `flat` keeps toes level. */
  leg(s: Side, ankle: Vector3, knee: Vector3, out: number, pitch: number, flat: boolean) {
    const forward = this.rest[`ball_${s}`]!.clone().sub(this.rest[`foot_${s}`]!).setY(0).normalize();
    const angle = (out * Math.PI) / 180;
    const facing = v(Math.sin(angle) * sign(s), 0, Math.cos(angle));
    this.reach(`thigh_${s}`, `calf_${s}`, `foot_${s}`, ankle, knee, forward);
    const level = turn(Y, forward, Y, facing);
    const foot = turnBy(v(facing.z, 0, -facing.x), pitch).multiply(level);
    this.set(`foot_${s}`, foot);
    this.set(`ball_${s}`, flat ? level : foot);
  }

  /**
   * `fingers` is the way the hand points, or null for a straight wrist. `palm` gives the way it faces from
   * that, and `curl` closes the hand.
   */
  arm(
    s: Side,
    wrist: Vector3,
    elbow: Vector3,
    fingers: Vector3 | null,
    palm: (fingers: Vector3) => Vector3,
    curl = 1,
  ) {
    const [upper, lower, hand] = [`upperarm_${s}`, `lowerarm_${s}`, `hand_${s}`];
    const { rest } = this;
    // The shoulder blade helps once the arm goes above about 30 degrees.
    const chest = this.rotation('spine_03');
    const up = wrist.clone().sub(this.at(upper)).normalize().dot(Y.clone().applyQuaternion(chest));
    this.set(`clavicle_${s}`, chest.clone().multiply(turnBy(Z, sign(s) * clamp((up + 0.55) / 1.5) * 26)));
    const restPole = rest[lower]!.clone().sub(rest[upper]!.clone().add(rest[hand]!).multiplyScalar(0.5));
    this.reach(upper, lower, hand, wrist, elbow, restPole);

    const along = rest[`middle_01_${s}`]!.clone().sub(rest[hand]!);
    const across = rest[`index_01_${s}`]!.clone().sub(rest[hand]!);
    const facing = across.cross(rest[`pinky_01_${s}`]!.clone().sub(rest[hand]!)).normalize();
    facing.multiplyScalar(-sign(s));
    // A straight wrist, unless the hand has somewhere to be.
    const point = fingers ?? this.at(hand).sub(this.at(lower));
    const turned = turn(along, facing, point, palm(point));
    this.set(hand, turned);

    // Turning the palm twists the whole forearm, not just the wrist.
    const axis = rest[hand]!.clone().sub(rest[lower]!).normalize();
    const extra = this.turned[lower]!.clone().invert().multiply(turned);
    let twist = 2 * Math.atan2(extra.x * axis.x + extra.y * axis.y + extra.z * axis.z, extra.w);
    if (twist > Math.PI) twist -= 2 * Math.PI;
    if (twist < -Math.PI) twist += 2 * Math.PI;
    const half = new Quaternion().setFromAxisAngle(axis, twist * 0.5);
    this.set(lower, this.turned[lower]!.clone().multiply(half));

    const knuckles = along.clone().normalize().cross(facing).normalize();
    const curled = (name: string, ...more: Quaternion[]) =>
      this.set(
        name,
        more.reduce((q, m) => q.multiply(m), this.rotation(this.parent[name]!).clone()),
      );
    for (const finger of ['index', 'middle', 'ring', 'pinky'])
      [62, 88, 52].forEach((a, i) => curled(`${finger}_0${i + 1}_${s}`, turnBy(knuckles, a * curl)));
    [22, 30, 38].forEach((a, i) =>
      curled(
        `thumb_0${i + 1}_${s}`,
        turnBy(along.clone().normalize(), sign(s) * a * curl * 0.55),
        turnBy(knuckles, a * curl * 0.5),
      ),
    );
    this.palm[s]
      .copy(along)
      .multiplyScalar(0.92)
      .addScaledVector(facing, 0.028)
      .applyQuaternion(turned)
      .add(this.at(hand));
    this.grip[s].copy(knuckles).applyQuaternion(turned).normalize();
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
