// Draws any figures at any moment, for checking them by eye. See scripts/figures3d.py.
import { Vector3 } from 'three';
import type { Person } from '../src/figures/3d/person';
import { Stage } from '../src/figures/3d/stage';
import { SCENES } from '../src/figures/scenes';

const stage = new Stage();
document.body.appendChild(stage.canvas);
Object.assign(window, {
  ids: Object.keys(SCENES),
  load: () => stage.load(),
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
  shot(id: string, p: number, turn: number, width = 300) {
    stage.canvas.style.width = `${width}px`;
    stage.canvas.style.height = `${(width * 335) / 450}px`;
    stage.draw(id, SCENES[id]!, p, 1, turn);
    return stage.canvas.toDataURL();
  },
});
