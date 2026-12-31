// Benches, weights and machines. Every frame asks for the simple shapes it needs, and they come from a pool
// so nothing is made or thrown away while an exercise plays.
import {
  BoxGeometry,
  CylinderGeometry,
  ExtrudeGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  Quaternion,
  Shape,
  SphereGeometry,
  Vector3,
  type BufferGeometry,
  type Material,
} from 'three';
import { v, X, Y } from './person';

const paint = (color: number, roughness: number, metalness = 0) =>
  new MeshStandardMaterial({ color, roughness, metalness });
export const PAINT = {
  steel: paint(0x8fa39a, 0.45, 0.3),
  pad: paint(0x26352f, 0.75),
  weight: paint(0x35443f, 0.5, 0.25),
  /** What to hold or set. */
  grip: paint(0xf5b82e, 0.5),
  band: paint(0x26352f, 0.8),
  mat: paint(0x6f857b, 0.95),
  wall: paint(0xdfe7e2, 0.95),
};
export type Paint = keyof typeof PAINT;

export class Props {
  readonly group = new Group();
  private pool: Mesh[] = [];
  private used = 0;
  private box = new BoxGeometry(1, 1, 1);
  private rod = new CylinderGeometry(1, 1, 1, 20);
  private hex = new CylinderGeometry(1, 1, 1, 8);
  private ball = new SphereGeometry(1, 24, 18);
  private outlines = new Map<string, ExtrudeGeometry>();

  begin() {
    this.used = 0;
  }
  end() {
    for (let i = this.used; i < this.pool.length; i++) this.pool[i]!.visible = false;
  }
  private next(geometry: BufferGeometry, material: Material) {
    let mesh = this.pool[this.used];
    if (!mesh) {
      mesh = new Mesh();
      mesh.castShadow = mesh.receiveShadow = true;
      this.pool.push(mesh);
      this.group.add(mesh);
    }
    this.used++;
    mesh.geometry = geometry;
    mesh.material = material;
    mesh.visible = true;
    mesh.quaternion.identity();
    return mesh;
  }

  block(size: [number, number, number], at: Vector3, paint: Paint, turn?: Quaternion) {
    const mesh = this.next(this.box, PAINT[paint]);
    mesh.scale.set(...size);
    mesh.position.copy(at);
    if (turn) mesh.quaternion.copy(turn);
  }

  /** A round bar between two points. */
  bar(from: Vector3, to: Vector3, radius: number, paint: Paint, flatSides = false) {
    const line = to.clone().sub(from);
    const length = line.length();
    if (length < 1e-4) return;
    const mesh = this.next(flatSides ? this.hex : this.rod, PAINT[paint]);
    mesh.scale.set(radius, length, radius);
    mesh.position.copy(from).addScaledVector(line, 0.5);
    mesh.quaternion.setFromUnitVectors(Y, line.divideScalar(length));
  }

  /** A flat cushion between two points, as wide as asked from side to side. */
  cushion(from: Vector3, to: Vector3, width: number, thick: number, paint: Paint = 'pad') {
    const line = to.clone().sub(from);
    const turn = new Quaternion().setFromUnitVectors(Y, line.clone().normalize());
    this.block([width, line.length() + thick, thick], from.clone().addScaledVector(line, 0.5), paint, turn);
  }

  sphere(at: Vector3, radius: number, paint: Paint) {
    const mesh = this.next(this.ball, PAINT[paint]);
    mesh.scale.setScalar(radius);
    mesh.position.copy(at);
  }

  /** A shape drawn from the side, given a width. `points` are forward and up, in meters. */
  outline(points: [number, number][], width: number, x: number, paint: Paint) {
    const key = `${width}/${points.map((p) => p.map((n) => n.toFixed(3)).join()).join(' ')}`;
    let geometry = this.outlines.get(key);
    if (!geometry) {
      const shape = new Shape();
      points.forEach(([z, y], i) => (i ? shape.lineTo(z, y) : shape.moveTo(z, y)));
      geometry = new ExtrudeGeometry(shape, { depth: width, bevelEnabled: false });
      geometry.translate(0, 0, -width / 2);
      // Drawn looking along the side-to-side axis, so turn it to face that way.
      geometry.rotateY(-Math.PI / 2);
      this.outlines.set(key, geometry);
    }
    this.next(geometry, PAINT[paint]).scale.setScalar(1);
    this.pool[this.used - 1]!.position.set(x, 0, 0);
  }

  dumbbell(at: Vector3, along: Vector3, size = 1) {
    const way = along.clone().normalize();
    const on = (d: number) => at.clone().addScaledVector(way, d * size);
    this.bar(on(-0.07), on(0.07), 0.015 * size, 'grip');
    this.bar(on(-0.115), on(-0.062), 0.056 * size, 'weight', true);
    this.bar(on(0.062), on(0.115), 0.056 * size, 'weight', true);
  }

  barbell(at: Vector3) {
    const on = (x: number) => at.clone().addScaledVector(X, x);
    this.bar(on(-0.98), on(0.98), 0.014, 'steel');
    this.bar(on(-0.42), on(0.42), 0.0155, 'grip');
    for (const side of [-1, 1]) {
      this.bar(on(side * 0.68), on(side * 0.72), 0.2, 'weight');
      this.bar(on(side * 0.725), on(side * 0.75), 0.15, 'weight');
      this.bar(on(side * 0.75), on(side * 0.79), 0.028, 'steel');
    }
  }

  /** Weights in a frame. The yellow pin picks how many plates ride up. `lift` is 0 to 1. */
  stack(at: Vector3, top: number, lift: number, side: Vector3) {
    // `side` is across the frame: the two uprights stand on that line.
    const across = (d: number, y: number) =>
      at
        .clone()
        .addScaledVector(side, d)
        .add(v(0, y, 0));
    const size = (wide: number, high: number, deep: number): [number, number, number] =>
      Math.abs(side.x) > 0.5 ? [wide, high, deep] : [deep, high, wide];
    for (const d of [-0.17, 0.17]) this.block(size(0.045, top, 0.05), across(d, top / 2), 'steel');
    this.block(size(0.39, 0.05, 0.07), across(0, top), 'steel');
    this.block(size(0.44, 0.045, 0.3), across(0, 0.022), 'steel');
    const up = lift * 0.3;
    for (let i = 0; i < 9; i++)
      this.block(
        size(0.25, 0.05, 0.12),
        across(0, 0.09 + i * 0.058 + (i < 4 ? 0 : up)),
        i < 4 ? 'steel' : 'weight',
      );
    this.block(size(0.02, Math.max(0.1, top - 0.6 - up), 0.02), across(0, (top + 0.6 + up) / 2), 'steel');
    // The pin faces the person.
    this.block(size(0.09, 0.018, 0.17), across(0, 0.322 + up), 'grip');
  }
}
