// Draws any figures at any moment, for checking them by eye. See scripts/figures3d.py.
import {
  Vector3,
  type Group,
  type Mesh,
  type Quaternion,
  type PerspectiveCamera,
  type Scene,
  type SkinnedMesh,
  type WebGLRenderer,
} from 'three';
import type { Person } from '../src/figures/3d/person';
import { Stage } from '../src/figures/3d/stage';
import { SCENES } from '../src/figures/scenes';

const stage = new Stage();
const person = () => (stage as unknown as { person: Person }).person;
document.body.appendChild(stage.canvas);
Object.assign(window, {
  ids: Object.keys(SCENES),
  load: () => stage.load(),
  both: (id: string) => SCENES[id]!.phases.some((phase) => phase.to < 0),
  /** Sudden turns: the biggest change in each limb for one hundredth of the movement, in degrees. */
  jumps(id: string) {
    const scene = SCENES[id]!;
    const low = scene.phases.some((phase) => phase.to < 0) ? -1 : 0;
    const names = ['spine_03', 'head'];
    for (const s of ['l', 'r'])
      for (const n of ['upperarm', 'lowerarm', 'hand', 'thigh', 'calf', 'foot']) names.push(`${n}_${s}`);
    const last: Record<string, Quaternion> = {};
    const worst: Record<string, [number, number]> = {};
    for (let i = low * 100; i <= 100; i++) {
      stage.draw(id, scene, i / 100, 1, 0);
      for (const name of names) {
        const now = person().rotation(name).clone();
        if (last[name]) {
          const turn = (now.angleTo(last[name]!) * 180) / Math.PI;
          if (turn > (worst[name]?.[0] ?? 0)) worst[name] = [Math.round(turn * 10) / 10, i / 100];
        }
        last[name] = now;
      }
    }
    return worst;
  },
  /** How deep hands and forearms go into the rest of the body, and the body into equipment, in centimeters. */
  overlaps(id: string, p: number) {
    stage.draw(id, SCENES[id]!, p, 1, 0);
    const { mesh, names } = person() as unknown as { mesh: SkinnedMesh; names: string[] };
    mesh.updateWorldMatrix(true, true);
    const count = mesh.geometry.getAttribute('position').count;
    const joint = mesh.geometry.getAttribute('skinIndex');
    const at: Vector3[] = [];
    const out: Vector3[] = [];
    for (let i = 0; i < count; i++) {
      at.push(mesh.getVertexPosition(i, new Vector3()).applyMatrix4(mesh.matrixWorld));
      out.push(new Vector3());
    }
    const index = mesh.geometry.index!;
    for (let i = 0; i < index.count; i += 3) {
      const [a, b, c] = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
      const n = at[b]!.clone().sub(at[a]!).cross(at[c]!.clone().sub(at[a]!));
      for (const k of [a, b, c]) out[k]!.add(n);
    }
    const kind = (i: number) => {
      const name = names[joint.getX(i)]!;
      const side = name.at(-1);
      if (/hand|index|middle|ring|pinky|thumb/.test(name)) return `hand_${side}`;
      if (/lowerarm/.test(name)) return `forearm_${side}`;
      if (/upperarm|clavicle/.test(name)) return `upperarm_${side}`;
      if (/thigh|calf|foot|ball/.test(name)) return `leg_${side}`;
      return 'trunk';
    };
    const kinds = at.map((_, i) => kind(i));
    const found: Record<string, number> = {};
    const note = (what: string, depth: number) => {
      const cm = Math.round(depth * 1000) / 10;
      if (cm > (found[what] ?? 0)) found[what] = cm;
    };
    const others: Record<string, number[]> = {};
    kinds.forEach((k, i) => {
      if (/trunk|leg/.test(k) || i % 2 === 0) (others[k] ??= []).push(i);
    });
    const gap = new Vector3();
    for (let i = 0; i < count; i += 3) {
      const k = kinds[i]!;
      if (!/hand|forearm|leg/.test(k)) continue;
      for (const [other, list] of Object.entries(others)) {
        if (other === k || (/leg/.test(k) && !(other === 'leg_l' && k === 'leg_r'))) continue;
        if (k.at(-1) === other.at(-1) && !/leg/.test(other)) continue;
        let near = 0.15 ** 2;
        let closest = -1;
        for (const j of list) {
          const d = at[i]!.distanceToSquared(at[j]!);
          if (d < near) [near, closest] = [d, j];
        }
        if (closest < 0) continue;
        gap.copy(at[i]!).sub(at[closest]!);
        if (gap.dot(out[closest]!) < -0.6 * gap.length() * out[closest]!.length())
          note(`${k}>${other}`, Math.sqrt(near));
      }
      // The head is its own shape.
    }
    const head = person().bones.head!.children[0] as Mesh;
    head.updateWorldMatrix(true, false);
    const into = head.matrixWorld.clone().invert();
    for (let i = 0; i < count; i += 2)
      if (/hand|arm/.test(kinds[i]!)) {
        const q = at[i]!.clone().applyMatrix4(into);
        const r = Math.hypot(q.x / 0.078, q.y / 0.12, q.z / 0.099);
        if (r < 1) note(`${kinds[i]}>head`, (1 - r) * 0.09);
      }
    const group = (stage as unknown as { props: { group: Group } }).props.group;
    group.updateWorldMatrix(true, true);
    for (const part of group.children as Mesh[]) {
      if (!part.visible) continue;
      const type = part.geometry.type;
      const inverse = part.matrixWorld.clone().invert();
      const size = new Vector3().setFromMatrixScale(part.matrixWorld);
      for (let i = 0; i < count; i += 2) {
        const q = at[i]!.clone().applyMatrix4(inverse);
        let depth = 0;
        if (type === 'BoxGeometry')
          depth = Math.min(
            (0.5 - Math.abs(q.x)) * size.x,
            (0.5 - Math.abs(q.y)) * size.y,
            (0.5 - Math.abs(q.z)) * size.z,
          );
        else if (type === 'CylinderGeometry')
          depth = Math.min((1 - Math.hypot(q.x, q.z)) * size.x, (0.5 - Math.abs(q.y)) * size.y);
        else if (type === 'SphereGeometry') depth = (1 - q.length()) * size.x;
        if (depth > 0)
          note(`${kinds[i]}>${type.slice(0, 3)}(${size.toArray().map((x) => x.toFixed(2))})`, depth);
      }
    }
    return found;
  },
  /** The lowest point of the body, in centimeters above the floor. */
  lowest(id: string, p: number) {
    stage.draw(id, SCENES[id]!, p, 1, 0);
    const mesh = (stage as unknown as { person: Person }).person.mesh;
    const at = new Vector3();
    const low: Record<string, number> = { body: 9, arms: 9, feet: 9, legs: 9 };
    const joint = mesh.geometry.getAttribute('skinIndex');
    const names = mesh.skeleton.bones.map((bone) => {
      const found = Object.entries((stage as unknown as { person: Person }).person.bones).find(
        ([, b]) => b === bone,
      )!;
      return /foot|ball/.test(found[0])
        ? 'feet'
        : /thigh|calf/.test(found[0])
          ? 'legs'
          : /arm|hand|_0\d_[lr]/.test(found[0])
            ? 'arms'
            : 'body';
    });
    for (let i = 0; i < mesh.geometry.getAttribute('position').count; i += 2) {
      mesh.getVertexPosition(i, at);
      const group = names[joint.getX(i)]!;
      low[group] = Math.min(low[group]!, at.applyMatrix4(mesh.matrixWorld).y);
    }
    return Object.values(low).map((y) => Math.round(y * 1000) / 10);
  },
  /** How far each joint is turned from standing still, in degrees, split into bend and twist. */
  joints(id: string, p: number) {
    stage.draw(id, SCENES[id]!, p, 1, 0);
    const person = (stage as unknown as { person: Person }).person;
    const out: Record<string, [number, number]> = {};
    const pairs = [
      ['thigh', 'pelvis', 'calf'],
      ['calf', 'thigh', 'foot'],
      ['foot', 'calf', 'ball'],
      ['upperarm', 'spine_03', 'lowerarm'],
      ['lowerarm', 'upperarm', 'hand'],
      ['hand', 'lowerarm', 'middle_01'],
    ];
    for (const s of ['l', 'r'])
      for (const [name, parent, next] of pairs) {
        const from = parent === 'pelvis' || parent === 'spine_03' ? parent : `${parent}_${s}`;
        const own = person
          .rotation(from)
          .clone()
          .invert()
          .multiply(person.rotation(`${name}_${s}`));
        const axis = person.rest[`${next}_${s}`]!.clone().sub(person.rest[`${name}_${s}`]!).normalize();
        const along = new Vector3(own.x, own.y, own.z).dot(axis);
        let twist = (2 * Math.atan2(along, own.w) * 180) / Math.PI;
        if (twist > 180) twist -= 360;
        if (twist < -180) twist += 360;
        const bend = (axis.clone().applyQuaternion(own).angleTo(axis) * 180) / Math.PI;
        if (name === 'upperarm') {
          // Measured from where the elbow would point with nothing twisted.
          const line = person
            .at(`hand_${s}`)
            .sub(person.at(`upperarm_${s}`))
            .normalize();
          const elbow = person.at(`lowerarm_${s}`).sub(person.at(`upperarm_${s}`));
          elbow.addScaledVector(line, -elbow.dot(line));
          twist = (elbow.angleTo(person.easyElbow(line)) * 180) / Math.PI;
        }
        out[`${name}_${s}`] = [Math.round(bend), Math.round(twist)];
      }
    return out;
  },
  /** Both sides of a hand up close. */
  hand(id: string, p: number, side: 'l' | 'r', from: number, width = 300) {
    stage.canvas.style.width = `${width}px`;
    stage.canvas.style.height = `${width}px`;
    stage.draw(id, SCENES[id]!, p, 1, 0);
    const inner = stage as unknown as { camera: PerspectiveCamera; renderer: WebGLRenderer; room: Scene };
    const mesh = person().mesh;
    const at = person().palm[side].clone().applyQuaternion(mesh.quaternion);
    // From the palm side, then the back of the hand.
    const turned = mesh.quaternion.clone().multiply(person().rotation(`hand_${side}`));
    const rest = person().rest;
    const along = rest[`middle_01_${side}`]!.clone().sub(rest[`hand_${side}`]!);
    const facing = rest[`index_01_${side}`]!.clone()
      .sub(rest[`hand_${side}`]!)
      .cross(rest[`pinky_01_${side}`]!.clone().sub(rest[`hand_${side}`]!));
    if (side === 'l') facing.negate();
    const out = facing.normalize().applyQuaternion(turned);
    const across = along.normalize().applyQuaternion(turned).cross(out);
    const eye = out
      .clone()
      .multiplyScalar(from ? -1 : 1)
      .addScaledVector(across, side === 'l' ? -0.75 : 0.75)
      .normalize();
    inner.camera.position.copy(at).addScaledVector(eye, 0.75);
    inner.camera.lookAt(at);
    inner.renderer.render(inner.room, inner.camera);
    return stage.canvas.toDataURL();
  },
  shot(id: string, p: number, turn: number, width = 300) {
    stage.canvas.style.width = `${width}px`;
    stage.canvas.style.height = `${(width * 335) / 450}px`;
    stage.draw(id, SCENES[id]!, p, 1, turn);
    return stage.canvas.toDataURL();
  },
});
