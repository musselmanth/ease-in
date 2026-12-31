import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import info from '../../../public/body/person.json';
import { SCENES } from '../scenes';
import { Person, type BodyInfo } from './person';
import { setPose } from './pose';
import { Props } from './props';
import { read } from './read';
import { TUNE } from './tune';

// Only the joints matter here, so the skin can be blank.
const person = new Person(info as BodyInfo, new ArrayBuffer(info.verts * 17));
const props = new Props();
const degrees = (radians: number) => (radians * 180) / Math.PI;

/** How far a joint bends, and how far it twists around the limb. */
function joint(name: string, from: string, next: string) {
  const own = person.rotation(from).clone().invert().multiply(person.rotation(name));
  const limb = person.rest[next]!.clone().sub(person.rest[name]!).normalize();
  let twist = degrees(2 * Math.atan2(new Vector3(own.x, own.y, own.z).dot(limb), own.w));
  if (twist > 180) twist -= 360;
  if (twist < -180) twist += 360;
  return { bend: degrees(limb.clone().applyQuaternion(own).angleTo(limb)), twist: Math.abs(twist) };
}

describe('the 3D figure', () => {
  it.each(Object.keys(SCENES))('only bends the way people do: %s', (id) => {
    const scene = SCENES[id]!;
    for (let p = 0; p <= 1; p += 0.1) {
      setPose(person, props, read(scene, p), TUNE[id] ?? {}, p);
      for (const s of ['l', 'r']) {
        const hip = joint(`thigh_${s}`, 'pelvis', `calf_${s}`);
        const knee = joint(`calf_${s}`, `thigh_${s}`, `foot_${s}`);
        const ankle = joint(`foot_${s}`, `calf_${s}`, `ball_${s}`);
        expect(hip.bend).toBeLessThan(141);
        // A leg turned the wrong way around pinches at the hip.
        expect(hip.twist).toBeLessThan(50);
        expect(knee.bend).toBeLessThan(155);
        expect(knee.twist).toBeLessThan(20);
        expect(ankle.bend).toBeLessThan(75);
        expect(joint(`hand_${s}`, `lowerarm_${s}`, `middle_01_${s}`).bend).toBeLessThan(95);
      }
    }
  });
});
