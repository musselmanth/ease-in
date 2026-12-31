// Keeps hands and forearms out of the rest of the body. The body here is a few simple rounded shapes.
import { Vector3 } from 'three';
import { mix } from '../body';
import { clamp, SIDES, v, type Person } from './person';

/** How far to move something `size` wide so it's clear of the trunk, legs and head. */
export function room(person: Person, at: Vector3, size: number): Vector3 {
  const push = new Vector3();
  const limb = (from: string, to: string, thick: [number, number]) => {
    const [a, b] = [person.at(from), person.at(to)];
    const line = b.sub(a);
    const t = clamp(at.clone().sub(a).dot(line) / line.lengthSq());
    const out = at.clone().sub(a).addScaledVector(line, -t);
    const near = mix(thick[0], thick[1], t) + size - out.length();
    if (near > 0) push.add(out.normalize().multiplyScalar(near));
  };
  for (const s of SIDES) {
    limb(`thigh_${s}`, `calf_${s}`, [0.085, 0.06]);
    limb(`calf_${s}`, `foot_${s}`, [0.062, 0.042]);
  }
  // Two slices of trunk, each wider than it is deep.
  for (const [bone, up, wide, deep, tall] of [
    ['pelvis', 0.06, 0.165, 0.115, 0.17],
    ['spine_03', 0.05, 0.17, 0.125, 0.2],
  ] as const) {
    const turned = person.rotation(bone);
    const from = at.clone().sub(person.at(bone)).applyQuaternion(turned.clone().invert());
    from.y -= up;
    const [w, d, h] = [wide + size, deep + size, tall + size];
    const inside = Math.hypot(from.x / w, from.y / h, from.z / d);
    if (inside < 1) {
      // Out the front or the side, whichever is nearer, but never up or down.
      const flat = v(from.x / w ** 2, 0, from.z / d ** 2);
      if (flat.lengthSq() < 1e-9) flat.set(0, 0, 1);
      flat.normalize();
      const edge = 1 / Math.hypot(flat.x / w, flat.z / d);
      push.add(flat.multiplyScalar(edge * (1 - inside)).applyQuaternion(turned));
    }
  }
  const { turned, middle } = person.head();
  const from = at.clone().sub(middle).applyQuaternion(turned.clone().invert());
  const inside = Math.hypot(from.x / (0.078 + size), from.y / (0.12 + size), from.z / (0.099 + size));
  if (inside < 1)
    push.add(
      from
        .normalize()
        .multiplyScalar((1 - inside) * (0.1 + size))
        .applyQuaternion(turned),
    );
  return push;
}
